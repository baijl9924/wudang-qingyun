/**
 * Wudang Shichen 3D Exhibit — Procedural Ming Black Walnut `翘头案` Easel & Scholar Seal Geometries
 */

import * as THREE from 'three';

/** Build an exact-dimension beveled rounded-rectangle slab in XZ (Y from 0..thickness). */
export function createBeveledSlabGeo(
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
export function createSlottedTabletopGeo(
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
export function createQiaotouWingGeo(side: 1 | -1, zDepth: number): THREE.ExtrudeGeometry {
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
export function createMingCutawayApronGeo(): THREE.ExtrudeGeometry {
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
export function createBrassCloudSpandrelGeo(side: 1 | -1): THREE.ExtrudeGeometry {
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
export function createSealKnopHandleGeo(): THREE.LatheGeometry {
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
