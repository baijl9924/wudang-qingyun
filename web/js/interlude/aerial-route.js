import * as THREE from 'three';

/**
 * Pure 3D Real-Time Aerial One-Take Flythrough Director for 《青云问道 · 武当》.
 *
 * Continuity guarantee:
 *  - Pre-entry Hero idles live above the 1,612m 3D Tianzhu Golden Summit Sky-Mirror
 *    (tianzhu_golden_hall.glb + gliding Song-ink cranes + swirling sunrise cloud sea).
 *  - Clicking 「踏云入山」 launches seamlessly from the exact live Hero camera with
 *    zero jump-cut, gliding 12.8s down the entire 5-act 3D Wudang mountain axis:
 *      Golden Summit (1612m) -> Three Heaven Gates mist -> Nanyan Cliff (1050m) ->
 *      through Zixiao Sanctuary Hall -> Zixiao Royal Plaza reveal (780m) ->
 *      through Zixiao Archway -> Taiji Cloud Bridge -> Nine-Bend Red Wall (600m) ->
 *      exact Act 0 touchdown at Xuanyue Mirror Pool (180m: [0, 1.42, 5.4]).
 */

export const AERIAL_DURATION_SEC = 12.8;

export const AERIAL_CHAPTERS = [
  {
    id: 'summit',
    title: '云顶破晓',
    era: '1,612 M',
    place: '天柱金顶 · 永乐铜殿',
    verse: '晨光先照天柱顶，云海翻涌六百年。'
  },
  {
    id: 'zixiao',
    title: '穿云紫霄',
    era: '780 M',
    place: '南岩云壑 · 紫霄重檐',
    verse: '穿云掠过南岩壁，重檐丹墀豁然开。'
  },
  {
    id: 'xuanyue',
    title: '落步玄岳',
    era: '180 M',
    place: '九曲丹墙 · 玄岳天镜',
    verse: '循阶落回山门处，一池天光等你启程。'
  }
];

const KEYFRAMES = [
  // u=0.00: Live 3D Hero & Launch — Golden Hall gleaming right-of-center over circular sky-mirror
  { u: 0.00, pos: [-7.8, 21.4, -205.0], look: [-4.6, 20.5, -232.8], fov: 45.5, roll:  0.000, atmoP: 0.94, alt: 1612, mist: 0.00 },
  // u=0.14: Wide dawn bank across Tianzhu Sky-Mirror & circling red-crowned cranes
  { u: 0.14, pos: [ 5.8, 20.6, -197.5], look: [ 0.0, 20.5, -232.8], fov: 48.5, roll: -0.020, atmoP: 0.91, alt: 1612, mist: 0.04 },
  // u=0.25: Sweeping cleanly backward through Three-Heaven-Gates golden cloud pass
  { u: 0.25, pos: [ 0.0, 17.5, -180.5], look: [ 0.0, 18.8, -222.0], fov: 49.5, roll:  0.010, atmoP: 0.77, alt: 1460, mist: 0.42 },
  // u=0.31: Clean centered eye-level pass well below 一天门 lintel beam
  { u: 0.31, pos: [ 0.0, 12.6, -164.5], look: [-0.4, 14.2, -184.0], fov: 48.0, roll: -0.008, atmoP: 0.71, alt: 1260, mist: 0.26 },
  // u=0.37: Ch1 entry — Emerging along Nanyan cliff walkway & overhanging Dragon-Head Incense chasm
  { u: 0.37, pos: [ 0.4, 11.1, -142.0], look: [-1.4, 11.4, -158.0], fov: 47.0, roll: -0.016, atmoP: 0.65, alt: 1050, mist: 0.04 },
  // u=0.44: Descending past Nanyan cliff corridor toward Zixiao rear mountain courtyard
  { u: 0.44, pos: [ 0.0,  9.2, -116.0], look: [ 0.0,  9.0, -138.0], fov: 46.0, roll:  0.008, atmoP: 0.57, alt:  920, mist: 0.18 },
  // u=0.50: Threading center-aisle through the warm lantern-lit 3D Zixiao Sanctuary interior
  { u: 0.50, pos: [ 0.0,  7.10, -98.5], look: [ 0.0,  7.55, -110.0], fov: 45.5, roll: 0.000, atmoP: 0.52, alt:  800, mist: 0.10 },
  // u=0.54: Bursting cleanly out the front doorway under the 「云外清都」 gilded plaque
  { u: 0.54, pos: [ 0.0,  7.05, -89.5], look: [ 0.0,  8.85,  -97.5], fov: 46.5, roll: 0.000, atmoP: 0.48, alt:  785, mist: 0.02 },
  // u=0.61: Grand Zixiao Royal Courtyard reveal — double-eave blue roof, bronze censer & Danbi steps
  { u: 0.61, pos: [-4.2,  8.5,  -74.5], look: [ 0.0,  9.25,  -95.1], fov: 47.5, roll: 0.014, atmoP: 0.44, alt:  780, mist: 0.00 },
  // u=0.69: Ch2 entry — Pulling dead-center through Zixiao Mountain Gate Archway onto Taiji Cloud Bridge
  { u: 0.69, pos: [ 0.0,  5.35, -66.2], look: [ 0.0,  7.50,  -95.1], fov: 46.5, roll: -0.008, atmoP: 0.37, alt: 720, mist: 0.16 },
  // u=0.78: Gliding back over floating Taiji Cloud Bridge & Nine-Bend Vermilion Wall
  { u: 0.78, pos: [-0.8,  2.85, -43.5], look: [ 0.25, 2.35,  -66.5], fov: 46.0, roll:  0.010, atmoP: 0.23, alt: 600, mist: 0.03 },
  // u=0.90: Skimming low over Taizipo mirror water & floating golden ginkgo leaves
  { u: 0.90, pos: [-0.20, 1.78, -14.5], look: [ 0.0,  1.78,  -40.0], fov: 45.0, roll:  0.000, atmoP: 0.08, alt: 320, mist: 0.00 },
  // u=1.00: Exact Act 0 starting pose (CAMERA_ROUTE[0]) — zero-cut handoff to interactive scroll
  { u: 1.00, pos: [ 0.0,  1.42,   5.4], look: [ 0.0,  1.72,  -26.0], fov: 44.5, roll:  0.000, atmoP: 0.00, alt: 180, mist: 0.00 }
];

function clamp01(v) {
  return Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
}

function smooth01(a, b, x) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

// Non-uniform parameter curve helper using centripetal CatmullRomCurve3 + piece-wise Hermite scalars
const posCurve = new THREE.CatmullRomCurve3(
  KEYFRAMES.map((k) => new THREE.Vector3(...k.pos)),
  false,
  'centripetal',
  0.5
);
const lookCurve = new THREE.CatmullRomCurve3(
  KEYFRAMES.map((k) => new THREE.Vector3(...k.look)),
  false,
  'centripetal',
  0.5
);

// Build cumulative chord-length mapping from keyframe u -> uniform curve t so spline speed honors keyframe pacing
const KEY_COUNT = KEYFRAMES.length;
function mapUToCurveT(u) {
  const uc = clamp01(u);
  let i = 0;
  while (i < KEY_COUNT - 2 && KEYFRAMES[i + 1].u < uc) i++;
  const a = KEYFRAMES[i], b = KEYFRAMES[i + 1];
  const segU = clamp01((uc - a.u) / Math.max(1e-5, b.u - a.u));
  return (i + segU) / (KEY_COUNT - 1);
}

function sampleScalar(u, prop) {
  const uc = clamp01(u);
  let i = 0;
  while (i < KEY_COUNT - 2 && KEYFRAMES[i + 1].u < uc) i++;
  const a = KEYFRAMES[i], b = KEYFRAMES[i + 1];
  const t = clamp01((uc - a.u) / Math.max(1e-5, b.u - a.u));
  const s = t * t * (3 - 2 * t);
  return THREE.MathUtils.lerp(a[prop], b[prop], s);
}

const tmpPos = new THREE.Vector3();
const tmpLook = new THREE.Vector3();

/**
 * Live 60fps Hero Camera hovering serenely above the 1,612m Tianzhu Golden Summit.
 * Desktop frames the cast-bronze Golden Hall gracefully to the right of the editorial typography;
 * Portrait mobile centers the Golden Hall majestically above the bottom title block.
 */
export function sampleHeroIdlePose({ t = 0, aspect = 1.6, mouse = null, prefersReduced = false } = {}) {
  const isPortrait = aspect < 1.0;
  const mx = prefersReduced || !mouse ? 0 : mouse.x;
  const my = prefersReduced || !mouse ? 0 : mouse.y;
  const driftX = prefersReduced ? 0 : Math.sin(t * 0.22) * 1.15;
  const driftY = prefersReduced ? 0 : Math.cos(t * 0.17) * 0.28;
  const driftZ = prefersReduced ? 0 : Math.sin(t * 0.14 + 0.6) * 0.65;

  const baseX = isPortrait ? 0.0 : -7.8;
  const baseY = isPortrait ? 22.2 : 21.4;
  const baseZ = isPortrait ? -198.0 : -205.0;
  const lookX = isPortrait ? 0.0 : -4.6;
  const lookY = isPortrait ? 18.8 : 20.5;

  tmpPos.set(baseX + driftX - mx * 0.85, baseY + driftY + my * 0.35, baseZ + driftZ);
  tmpLook.set(lookX - mx * 0.45, lookY + my * 0.28, -232.8);

  return {
    pos: tmpPos,
    look: tmpLook,
    fov: isPortrait ? 57.0 : 45.5,
    roll: prefersReduced ? 0 : -mx * 0.008,
    atmoP: 0.94,
    alt: 1612,
    mistBoost: 0.0
  };
}

/**
 * Sample the 12.8s real-time 3D aerial one-take spline at normalized progress u in [0, 1].
 * Automatically blends out smoothly from the exact launch pose (heroStartPos/Look) over u in [0, 0.07]
 * and enforces strict center-aisle clearance through Zixiao Hall doorway & Zixiao Archway.
 */
export function sampleAerialFlythrough(u, { aspect = 1.6, heroStartPos = null, heroStartLook = null } = {}) {
  const uc = clamp01(u);
  // Gentle cinema ease-in at launch and long feather-light ease-out at Act 0 touchdown
  const shapedU = uc < 0.08
    ? (uc * uc) / 0.08 * 0.45 + uc * 0.55
    : (uc > 0.88 ? 0.88 + (1 - Math.pow(1 - (uc - 0.88) / 0.12, 1.45)) * 0.12 : uc);
  const ct = mapUToCurveT(shapedU);

  posCurve.getPoint(ct, tmpPos);
  lookCurve.getPoint(ct, tmpLook);

  // Zero-cut blend from exact live Hero camera at launch (u: 0 -> 0.09)
  if (heroStartPos && heroStartLook && uc < 0.09) {
    const k = 1 - smooth01(0.0, 0.09, uc);
    tmpPos.lerp(heroStartPos, k);
    tmpLook.lerp(heroStartLook, k);
  }

  // Strict center-aisle corridor safety clamps through Three Heaven Gates (z in [-183, -162]),
  // Zixiao Hall doorway (z in [-104.5, -92.5]) & Zixiao Mountain Gate Archway (z in [-69.0, -64.0])
  const gatePin = smooth01(-184.5, -181.0, tmpPos.z) * (1 - smooth01(-164.0, -160.5, tmpPos.z));
  if (gatePin > 0.001) {
    const stairFrac = clamp01((-tmpPos.z - 163.0) / 19.5);
    const safeGateY = 12.15 + stairFrac * 5.65;
    tmpPos.x *= 1 - gatePin * 0.90;
    tmpPos.y = THREE.MathUtils.lerp(tmpPos.y, safeGateY, gatePin * 0.92);
  }
  const hallPin = smooth01(-105.5, -102.0, tmpPos.z) * (1 - smooth01(-94.0, -90.5, tmpPos.z));
  if (hallPin > 0.001) {
    tmpPos.x *= 1 - hallPin * 0.92;
    tmpPos.y = THREE.MathUtils.lerp(tmpPos.y, 7.12, hallPin * 0.88);
  }
  const archPin = smooth01(-70.0, -67.5, tmpPos.z) * (1 - smooth01(-65.0, -62.5, tmpPos.z));
  if (archPin > 0.001) {
    tmpPos.x *= 1 - archPin * 0.88;
    tmpPos.y = THREE.MathUtils.lerp(tmpPos.y, 5.40, archPin * 0.78);
  }

  const isPortrait = aspect < 1.0;
  const baseFov = sampleScalar(shapedU, 'fov');
  return {
    pos: tmpPos,
    look: tmpLook,
    fov: isPortrait ? Math.min(58.0, baseFov + 5.5 * (1 - uc * 0.6)) : baseFov,
    roll: sampleScalar(shapedU, 'roll'),
    atmoP: sampleScalar(shapedU, 'atmoP'),
    alt: Math.round(sampleScalar(shapedU, 'alt')),
    mistBoost: sampleScalar(shapedU, 'mist')
  };
}
