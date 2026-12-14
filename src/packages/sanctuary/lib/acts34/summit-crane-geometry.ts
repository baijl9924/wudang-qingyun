import * as THREE from 'three';

/**
 * Procedural anatomical geometry builder for the Act 4 Golden Summit
 * Song-ink Red-Crowned Cranes (金顶瑞鹤 · 丹顶鹤).
 *
 * Replaces primitive Sphere/Tube/Cone/Cylinder assembly with:
 * - A continuous multi-station lofted fuselage + S-curve neck + sculpted skull
 *   with vertex-baked Xuan-white, Song-ink throat/neck band, cheek & cinnabar crown.
 * - A lofted, laterally compressed tapering crane bill.
 * - A layered 5-plume arched Song-ink tertial bustle & fan tail.
 * - A merged pair of articulated trailing legs (feathered thigh, ankle swell,
 *   slender tarsus, and 3 swept-back trailing toes).
 * - A closed-volume cambered airfoil wing pair (`aSurface` upper/lower attribute)
 *   with swept carpal wrist and shoulder root fairing.
 */

export interface SummitCraneGeometries {
  readonly body: THREE.BufferGeometry;
  readonly beak: THREE.BufferGeometry;
  readonly tail: THREE.BufferGeometry;
  readonly legs: THREE.BufferGeometry;
  readonly wings: THREE.BufferGeometry;
}

interface LoftStation {
  readonly x?: number;
  readonly y: number;
  readonly z: number;
  readonly rx: number;
  readonly ry: number;
  readonly keel?: number;
  readonly crownLift?: number;
}

type RingColorSampler = (
  stationIdx: number,
  stationCount: number,
  theta: number,
  station: LoftStation,
  out: THREE.Color,
) => void;

function buildLoftedMesh(
  stations: readonly LoftStation[],
  radialSegs: number,
  colorSampler?: RingColorSampler,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const tmpColor = new THREE.Color();
  const count = stations.length;

  for (let i = 0; i < count; i++) {
    const st = stations[i]!;
    const cx = st.x ?? 0;
    const keel = st.keel ?? 0;
    const crownLift = st.crownLift ?? 0;

    for (let j = 0; j < radialSegs; j++) {
      const theta = (j / radialSegs) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      // Subtle avian cross-section: ventral keel on chest, gentle dorsal crown dome on skull
      const ventralWeight = sinT < 0 ? Math.pow(-sinT, 1.6) : 0;
      const dorsalWeight = sinT > 0 ? Math.pow(sinT, 2.2) : 0;
      const px = cx + cosT * st.rx;
      const py = st.y + sinT * st.ry - keel * ventralWeight + crownLift * dorsalWeight;
      const pz = st.z;
      positions.push(px, py, pz);

      if (colorSampler) {
        colorSampler(i, count, theta, st, tmpColor);
        colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
      }
    }
  }

  for (let i = 0; i < count - 1; i++) {
    const rowA = i * radialSegs;
    const rowB = (i + 1) * radialSegs;
    for (let j = 0; j < radialSegs; j++) {
      const jNext = (j + 1) % radialSegs;
      const a = rowA + j;
      const b = rowA + jNext;
      const c = rowB + j;
      const d = rowB + jNext;
      // Outward winding for spine progressing toward +Z
      indices.push(a, b, c, b, d, c);
    }
  }

  // Close back cap (-Z facing)
  const first = stations[0]!;
  const backCenterIdx = positions.length / 3;
  positions.push(first.x ?? 0, first.y, first.z - 0.004);
  if (colorSampler) {
    colorSampler(0, count, 0, first, tmpColor);
    colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
  }
  for (let j = 0; j < radialSegs; j++) {
    const jNext = (j + 1) % radialSegs;
    indices.push(backCenterIdx, jNext, j);
  }

  // Close front cap (+Z facing)
  const last = stations[count - 1]!;
  const frontCenterIdx = positions.length / 3;
  positions.push(last.x ?? 0, last.y, last.z + 0.004);
  if (colorSampler) {
    colorSampler(count - 1, count, 0, last, tmpColor);
    colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
  }
  const lastRow = (count - 1) * radialSegs;
  for (let j = 0; j < radialSegs; j++) {
    const jNext = (j + 1) % radialSegs;
    indices.push(frontCenterIdx, lastRow + j, lastRow + jNext);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  if (colorSampler) {
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  }
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function appendGeometry(
  targetPositions: number[],
  targetColors: number[] | null,
  targetIndices: number[],
  src: THREE.BufferGeometry,
): void {
  const posAttr = src.getAttribute('position');
  const colAttr = targetColors ? src.getAttribute('color') : null;
  const idxAttr = src.getIndex();
  const baseVert = targetPositions.length / 3;

  for (let i = 0; i < posAttr.count; i++) {
    targetPositions.push(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i));
    if (targetColors && colAttr) {
      targetColors.push(colAttr.getX(i), colAttr.getY(i), colAttr.getZ(i));
    }
  }
  if (idxAttr) {
    for (let i = 0; i < idxAttr.count; i++) {
      targetIndices.push(baseVert + idxAttr.getX(i));
    }
  }
  src.dispose();
}

function buildCraneBodyGeometry(): THREE.BufferGeometry {
  const WHITE = new THREE.Color('#f7f2e7');
  const WARM_DORSAL = new THREE.Color('#fbf4e3');
  const COOL_BELLY = new THREE.Color('#e3ddd1');
  const INK = new THREE.Color('#19212a');
  const CROWN = new THREE.Color('#c63326');

  // Continuous anatomical flight spine: rump (-0.34) -> chest -> S-curve neck -> sculpted skull (+0.98)
  const stations: readonly LoftStation[] = [
    { z: -0.34, y: 0.006, rx: 0.022, ry: 0.016 },
    { z: -0.26, y: 0.008, rx: 0.056, ry: 0.038 },
    { z: -0.15, y: 0.004, rx: 0.09, ry: 0.064, keel: 0.006 },
    { z: -0.02, y: 0.003, rx: 0.108, ry: 0.08, keel: 0.016 },
    { z: 0.1, y: 0.007, rx: 0.098, ry: 0.084, keel: 0.02 },
    { z: 0.2, y: 0.016, rx: 0.07, ry: 0.064, keel: 0.01 },
    { z: 0.29, y: 0.028, rx: 0.043, ry: 0.042 },
    { z: 0.39, y: 0.042, rx: 0.032, ry: 0.034 },
    { z: 0.51, y: 0.056, rx: 0.028, ry: 0.03 },
    { z: 0.64, y: 0.067, rx: 0.026, ry: 0.028 },
    { z: 0.76, y: 0.068, rx: 0.027, ry: 0.029 },
    { z: 0.84, y: 0.065, rx: 0.035, ry: 0.036 },
    { z: 0.875, y: 0.0655, rx: 0.04, ry: 0.041, crownLift: 0.006 },
    { z: 0.895, y: 0.065, rx: 0.042, ry: 0.043, crownLift: 0.009 },
    { z: 0.918, y: 0.0635, rx: 0.039, ry: 0.039, crownLift: 0.007 },
    { z: 0.94, y: 0.062, rx: 0.034, ry: 0.034, crownLift: 0.004 },
    { z: 0.978, y: 0.056, rx: 0.018, ry: 0.02 },
  ];

  const smooth = (edge0: number, edge1: number, x: number): number => {
    const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  };

  const bodyLoft = buildLoftedMesh(stations, 16, (_idx, _count, theta, st, out) => {
    const sinT = Math.sin(theta);
    const absCosT = Math.abs(Math.cos(theta));
    const z = st.z;

    // Base soft Xuan-white with subtle dorsal sunrise warmth & cool shaded underside
    out.copy(WHITE);
    if (sinT > 0) {
      out.lerp(WARM_DORSAL, sinT * 0.38);
    } else {
      out.lerp(COOL_BELLY, -sinT * 0.42);
    }

    // Iconic red-crowned crane black throat & fore-neck band wrapping smoothly along the curved neck
    const neckBandZ = smooth(0.28, 0.38, z) * (1.0 - smooth(0.76, 0.87, z));
    const throatMask = 1.0 - smooth(-0.05, 0.45, sinT);
    // White nape runs down the back of the upper neck, dark band wraps broader near lower-mid neck
    const lowerWrap = smooth(0.32, 0.48, z) * (1.0 - smooth(0.56, 0.7, z)) * 0.65;
    const neckInk = THREE.MathUtils.clamp(neckBandZ * Math.max(throatMask, lowerWrap), 0, 1);
    if (neckInk > 0.001) {
      out.lerp(INK, neckInk);
    }

    // Subtle dark lore / eye-mask at front face, preserving luminous white cheek patch on sides
    const loreZ = smooth(0.9, 0.955, z);
    const cheekRelief = smooth(0.45, 0.85, absCosT) * (1.0 - smooth(0.92, 0.965, z));
    const loreInk = THREE.MathUtils.clamp(
      loreZ * (1.0 - cheekRelief * 0.8) * (1.0 - smooth(0.1, 0.55, sinT)),
      0,
      1,
    );
    if (loreInk > 0.001) {
      out.lerp(INK, loreInk * 0.92);
    }

    // Smoothly contoured oval cinnabar-red crown cap spanning multiple skull rings
    const crownZ = smooth(0.855, 0.885, z) * (1.0 - smooth(0.92, 0.952, z));
    const crownTop = smooth(0.52, 0.82, sinT);
    const crownMix = crownZ * crownTop;
    if (crownMix > 0.001) {
      out.lerp(CROWN, crownMix);
    }
  });

  // Merge lofted body + two tiny glossy dark obsidian eye beads at (±0.036, 0.068, 0.928)
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  appendGeometry(positions, colors, indices, bodyLoft);

  const EYE_INK = new THREE.Color('#090d12');
  for (const side of [-1, 1] as const) {
    const eyeGeo = new THREE.SphereGeometry(0.0085, 8, 6);
    eyeGeo.translate(side * 0.036, 0.068, 0.928);
    const eyePos = eyeGeo.getAttribute('position');
    const eyeCol = new Float32Array(eyePos.count * 3);
    for (let i = 0; i < eyePos.count; i++) {
      eyeCol[i * 3 + 0] = EYE_INK.r;
      eyeCol[i * 3 + 1] = EYE_INK.g;
      eyeCol[i * 3 + 2] = EYE_INK.b;
    }
    eyeGeo.setAttribute('color', new THREE.BufferAttribute(eyeCol, 3));
    appendGeometry(positions, colors, indices, eyeGeo);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildCraneBeakGeometry(): THREE.BufferGeometry {
  // Laterally compressed tapering dagger bill with subtle downward culmen curve
  const stations: readonly LoftStation[] = [
    { z: 0.96, y: 0.056, rx: 0.0155, ry: 0.0195 },
    { z: 1.015, y: 0.0555, rx: 0.0115, ry: 0.015 },
    { z: 1.08, y: 0.054, rx: 0.0076, ry: 0.0102 },
    { z: 1.145, y: 0.0515, rx: 0.0042, ry: 0.0056 },
    { z: 1.2, y: 0.0485, rx: 0.0014, ry: 0.0018 },
  ];
  return buildLoftedMesh(stations, 12);
}

function buildCraneTailGeometry(): THREE.BufferGeometry {
  // 5 layered, gently cambered Song-ink tertial & tail plumes forming the signature crane bustle
  const positions: number[] = [];
  const indices: number[] = [];
  const PLUMES: readonly {
    readonly yaw: number;
    readonly length: number;
    readonly width: number;
    readonly yOff: number;
    readonly arch: number;
    readonly tipCurl: number;
  }[] = [
    { yaw: 0.0, length: 0.36, width: 0.088, yOff: 0.018, arch: 0.028, tipCurl: 0.016 },
    { yaw: 0.17, length: 0.34, width: 0.078, yOff: 0.012, arch: 0.022, tipCurl: 0.012 },
    { yaw: -0.17, length: 0.34, width: 0.078, yOff: 0.012, arch: 0.022, tipCurl: 0.012 },
    { yaw: 0.35, length: 0.3, width: 0.068, yOff: 0.005, arch: 0.015, tipCurl: 0.008 },
    { yaw: -0.35, length: 0.3, width: 0.068, yOff: 0.005, arch: 0.015, tipCurl: 0.008 },
  ];

  const LEN_SEGS = 6;
  const WID_SEGS = 3;
  const rootZ = -0.24;

  for (const plume of PLUMES) {
    const baseVert = positions.length / 3;
    const sinY = Math.sin(plume.yaw);
    const cosY = Math.cos(plume.yaw);

    for (let i = 0; i <= LEN_SEGS; i++) {
      const u = i / LEN_SEGS; // 0 root -> 1 plume tip
      const localZ = -u * plume.length;
      const halfW = plume.width * 0.5 * Math.sin(Math.pow(u, 0.55) * Math.PI * 0.92 + 0.14);
      const yCurve =
        plume.yOff + Math.sin(u * Math.PI) * plume.arch + u * u * plume.tipCurl - u * 0.012;

      for (let j = 0; j <= WID_SEGS; j++) {
        const v = j / WID_SEGS;
        const across = (v - 0.5) * 2.0;
        const localX = across * halfW;
        const crossCamber = (1.0 - across * across) * 0.01 * (1.0 - u * 0.6);

        const rx = localX * cosY - localZ * sinY;
        const rz = rootZ + localX * sinY + localZ * cosY;
        positions.push(rx, yCurve + crossCamber, rz);
      }
    }

    const stride = WID_SEGS + 1;
    for (let i = 0; i < LEN_SEGS; i++) {
      for (let j = 0; j < WID_SEGS; j++) {
        const a = baseVert + i * stride + j;
        const b = a + stride;
        const c = a + 1;
        const d = b + 1;
        indices.push(a, c, b, c, d, b);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildCraneLegsGeometry(): THREE.BufferGeometry {
  // Merged trailing crane legs: feathered white tibia thigh -> subtle hock swell -> slender dark tarsus -> 3 trailing toes
  const WHITE = new THREE.Color('#ede7da');
  const INK = new THREE.Color('#1a222b');
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  for (const side of [-1, 1] as const) {
    const legX = side * 0.036;
    // Note: spine ordered from toe base (-0.85) toward thigh root (-0.21) so z strictly increases (+Z) for outward winding!
    const legStations: readonly LoftStation[] = [
      { x: legX * 1.08, z: -0.845, y: -0.056, rx: 0.0062, ry: 0.0062 },
      { x: legX * 1.06, z: -0.7, y: -0.05, rx: 0.0072, ry: 0.0074 },
      { x: legX * 1.04, z: -0.54, y: -0.042, rx: 0.0102, ry: 0.0106 }, // subtle intertarsal ankle swell
      { x: legX * 1.02, z: -0.37, y: -0.036, rx: 0.0092, ry: 0.0096 },
      { x: legX, z: -0.29, y: -0.028, rx: 0.0155, ry: 0.0165 }, // feathered tibia taper
      { x: legX * 0.96, z: -0.21, y: -0.018, rx: 0.022, ry: 0.022 }, // tucked into rump plumage
    ];
    const shaft = buildLoftedMesh(legStations, 10, (_i, _n, _theta, st, out) => {
      const featherMix = THREE.MathUtils.clamp((st.z - -0.35) / 0.1, 0, 1);
      out.copy(INK).lerp(WHITE, featherMix);
    });
    appendGeometry(positions, colors, indices, shaft);

    // 3 slender swept-back trailing toes per foot
    for (const toeSpread of [-0.012, 0, 0.012] as const) {
      const toeLen = toeSpread === 0 ? 0.088 : 0.068;
      const tipX = legX * 1.08 + toeSpread;
      const toeStations: readonly LoftStation[] = [
        { x: tipX, z: -0.845 - toeLen, y: -0.064, rx: 0.0022, ry: 0.0022 },
        {
          x: legX * 1.08 + toeSpread * 0.45,
          z: -0.845 - toeLen * 0.45,
          y: -0.059,
          rx: 0.0036,
          ry: 0.0036,
        },
        { x: legX * 1.08, z: -0.84, y: -0.056, rx: 0.0052, ry: 0.0052 },
      ];
      const toe = buildLoftedMesh(toeStations, 6, (_i, _n, _theta, _st, out) => {
        out.copy(INK);
      });
      appendGeometry(positions, colors, indices, toe);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildCraneWingPairGeometry(): THREE.BufferGeometry {
  // Closed-volume cambered avian airfoil wing pair (upper + lower skin meeting seamlessly at LE/TE)
  const SPAN_SEGS = 18;
  const CHORD_SEGS = 6;
  const WING_SPAN = 1.2;
  const positions: number[] = [];
  const uvs: number[] = [];
  const surfaces: number[] = [];
  const indices: number[] = [];

  const stride = CHORD_SEGS + 1;

  for (const side of [-1, 1] as const) {
    let upperBase = 0;
    let lowerBase = 0;
    for (const surfaceSign of [1, -1] as const) {
      const baseVertex = positions.length / 3;
      if (surfaceSign > 0) upperBase = baseVertex;
      else lowerBase = baseVertex;

      for (let i = 0; i <= SPAN_SEGS; i++) {
        const s = i / SPAN_SEGS; // 0 = tucked shoulder root, 1 = primary wingtip
        // Tuck shoulder root inward (x = ±0.018 at s=0) and fair smoothly into outer wing span
        const rootFair = THREE.MathUtils.smoothstep(s, 0.0, 0.16);
        const x = side * (0.018 + 0.026 * rootFair + s * WING_SPAN);

        // Authentic crane wing planform: slight forward sweep to carpal wrist (~s=0.36), then gentle sweep back to primary tips
        const wristSweep = Math.sin(Math.pow(s, 0.85) * Math.PI * 0.88) * 0.16;
        const leadZ = 0.21 + wristSweep - s * s * 0.38;

        const taper = Math.pow(Math.max(0, 1.0 - s), 0.56);
        const featherNotch = s > 0.7 ? Math.sin((s - 0.7) * 46.0) * 0.022 * (1.0 - s * 0.35) : 0.0;
        // Shorten inner root chord slightly near s=0 so trailing edge stays embedded inside torso
        const rootTuck = 1.0 - THREE.MathUtils.smoothstep(s, 0.0, 0.22);
        const chordWidth =
          0.49 * taper + 0.056 * (1.0 - s * 0.65) + featherNotch - 0.14 * rootTuck * rootTuck;
        const trailZ = leadZ - Math.max(0.032, chordWidth);

        const camberY = Math.sin(s * Math.PI) * 0.054 - s * 0.016;
        const spanThickness = Math.pow(Math.max(0, 1.0 - s), 0.78);

        for (let j = 0; j <= CHORD_SEGS; j++) {
          const c = j / CHORD_SEGS; // 0 = leading edge, 1 = trailing edge
          const z = leadZ + (trailZ - leadZ) * c;
          const arch = Math.sin(c * Math.PI) * 0.032 * (1.0 - s * 0.52);

          // NACA-style avian airfoil thickness: thickest near leading spar (c ~ 0.24), zero at LE & TE for seamless closure
          const chordThickness = Math.sin(Math.pow(c, 0.72) * Math.PI);
          const halfThick = 0.026 * chordThickness * (0.12 + 0.88 * spanThickness);
          const skinOffset = surfaceSign > 0 ? halfThick : -halfThick * 0.62;

          positions.push(x, camberY + arch + skinOffset, z);
          uvs.push(s, c);
          surfaces.push(surfaceSign);
        }
      }

      // Outward normals: upper skin faces +Y, lower skin faces -Y across all 4 wing skins
      const flipWinding = side > 0 !== surfaceSign > 0;
      for (let i = 0; i < SPAN_SEGS; i++) {
        for (let j = 0; j < CHORD_SEGS; j++) {
          const a = baseVertex + i * stride + j;
          const b = a + stride;
          const c = a + 1;
          const d = b + 1;
          if (flipWinding) {
            indices.push(a, c, b, c, d, b);
          } else {
            indices.push(a, b, c, c, b, d);
          }
        }
      }
    }

    // Close root (s=0) and tip (s=1) airfoil cross-sections for a genuinely watertight closed volume
    const addEndCap = (spanIdx: number, outwardSign: 1 | -1): void => {
      const rowOff = spanIdx * stride;
      const faceNegX = outwardSign < 0;
      for (let j = 0; j < CHORD_SEGS; j++) {
        const u0 = upperBase + rowOff + j;
        const u1 = u0 + 1;
        const l0 = lowerBase + rowOff + j;
        const l1 = l0 + 1;
        if (j === 0) {
          if (faceNegX) indices.push(u0, u1, l1);
          else indices.push(u0, l1, u1);
        } else if (j === CHORD_SEGS - 1) {
          if (faceNegX) indices.push(u0, u1, l0);
          else indices.push(u0, l0, u1);
        } else if (faceNegX) {
          indices.push(u0, u1, l0, u1, l1, l0);
        } else {
          indices.push(u0, l0, u1, u1, l0, l1);
        }
      }
    };
    addEndCap(0, -side as 1 | -1);
    addEndCap(SPAN_SEGS, side);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aSurface', new THREE.Float32BufferAttribute(surfaces, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createSummitCraneGeometries(): SummitCraneGeometries {
  return {
    body: buildCraneBodyGeometry(),
    beak: buildCraneBeakGeometry(),
    tail: buildCraneTailGeometry(),
    legs: buildCraneLegsGeometry(),
    wings: buildCraneWingPairGeometry(),
  };
}
