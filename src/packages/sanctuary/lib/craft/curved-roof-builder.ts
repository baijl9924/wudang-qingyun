import * as THREE from 'three';
import { addMergedByMaterial } from './geometry-utils';
import { onMingArchKitReady, swapGeometrySafe } from './ming-arch-kit';

/**
 * Curved Ming Glazed Eave & Architectural Hip-and-Gable Roof Builders (反宇举折 · 歇山飞檐).
 * Generates UV-aligned barrel-tile flutes, underside timber soffits, merged corner hip ridges,
 * instanced wadang drip-ends, and Ming arch-kit Chiwen ridge finials.
 */

export interface CurvedArchRoofOptions {
  readonly width?: number;
  readonly halfSpanZ?: number;
  readonly rise?: number;
  readonly yBase?: number;
  readonly zCenter?: number;
  readonly castShadow?: boolean;
  readonly ceramicChiwen?: boolean;
  readonly gentleCorners?: boolean;
}

export function makeMingCurvedEaveGeo(
  lenZ: number,
  span: number,
  rise = 0.52,
  upkick = 0.055,
  thick = 0.09,
  dirX = 1,
): THREE.BufferGeometry {
  const segS = 8;
  const halfL = lenZ * 0.5;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const evalProfile = (s: number): readonly [number, number] => {
    const x = dirX * s * span;
    const baseCurve = Math.pow(1.0 - s, 2.25) * rise;
    const lipT = Math.max(0, (s - 0.66) / 0.34);
    const y = baseCurve + lipT * lipT * upkick;
    return [x, y];
  };

  type Vec3 = readonly [number, number, number];
  const addQuad = (
    p0: Vec3,
    p1: Vec3,
    p2: Vec3,
    p3: Vec3,
    u0: number,
    v0: number,
    u1: number,
    v1: number,
    flip = false,
  ): void => {
    const base = positions.length / 3;
    positions.push(...p0, ...p1, ...p2, ...p3);
    uvs.push(u0, v0, u1, v0, u1, v1, u0, v1);
    if (!flip) indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    else indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
  };

  const uRep = lenZ * 0.22;
  const vRep = Math.max(0.32, span * 0.34);

  // Material group 0: Top Glazed Barrel Tiles + Outer Drip-Tile Lip (瓦当滴水)
  const tileStartIdx = indices.length;
  for (let i = 0; i < segS; i++) {
    const s0 = i / segS;
    const s1 = (i + 1) / segS;
    const [x0, y0] = evalProfile(s0);
    const [x1, y1] = evalProfile(s1);
    const flipTop = dirX < 0;
    addQuad(
      [x0, y0, -halfL],
      [x0, y0, halfL],
      [x1, y1, halfL],
      [x1, y1, -halfL],
      0,
      s0 * vRep,
      uRep,
      s1 * vRep,
      flipTop,
    );
  }
  const [xe, ye] = evalProfile(1.0);
  addQuad(
    [xe, ye, -halfL],
    [xe, ye, halfL],
    [xe, ye - thick, halfL],
    [xe, ye - thick, -halfL],
    0,
    0,
    uRep,
    0.16,
    dirX < 0,
  );
  const tileCount = indices.length - tileStartIdx;

  // Material group 1: Warm Dark Ming Cedar Timber Underside Soffit & Gable Ends
  const soffitStartIdx = indices.length;
  for (let i = 0; i < segS; i++) {
    const s0 = i / segS;
    const s1 = (i + 1) / segS;
    const [x0, y0] = evalProfile(s0);
    const [x1, y1] = evalProfile(s1);
    const flipTop = dirX < 0;
    addQuad(
      [x0, y0 - thick, -halfL],
      [x0, y0 - thick, halfL],
      [x1, y1 - thick, halfL],
      [x1, y1 - thick, -halfL],
      0,
      s0 * 1.4,
      lenZ * 0.45,
      s1 * 1.4,
      !flipTop,
    );
    addQuad(
      [x0, y0, halfL],
      [x0, y0 - thick, halfL],
      [x1, y1 - thick, halfL],
      [x1, y1, halfL],
      s0,
      1,
      s1,
      0,
      dirX < 0,
    );
    addQuad(
      [x0, y0, -halfL],
      [x0, y0 - thick, -halfL],
      [x1, y1 - thick, -halfL],
      [x1, y1, -halfL],
      s0,
      1,
      s1,
      0,
      dirX > 0,
    );
  }
  const soffitCount = indices.length - soffitStartIdx;

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.addGroup(tileStartIdx, tileCount, 0);
  geo.addGroup(soffitStartIdx, soffitCount, 1);
  geo.computeVertexNormals();
  return geo;
}

export function createCurvedArchRoofBuilder({
  timberMat,
  glazedTileMat,
  eaveSoffitMat,
}: {
  readonly timberMat: THREE.Material;
  readonly glazedTileMat: THREE.Material;
  readonly eaveSoffitMat: THREE.Material;
}): (parent: THREE.Object3D, options?: CurvedArchRoofOptions) => THREE.Group {
  const sharedRidgeBeastMat = new THREE.MeshStandardMaterial({
    color: 0x1a3036,
    roughness: 0.78,
    metalness: 0.04,
    envMapIntensity: 0.14,
  });
  const sharedAntiqueChiwenMat = new THREE.MeshStandardMaterial({
    color: 0x7c7054,
    roughness: 0.56,
    metalness: 0.34,
    envMapIntensity: 0.34,
  });

  return function addCurvedArchRoof(
    parent: THREE.Object3D,
    {
      width = 14.0,
      halfSpanZ = 1.05,
      rise = 0.72,
      yBase = 6.2,
      zCenter = 0.0,
      castShadow = true,
      ceramicChiwen = false,
      gentleCorners = false,
    }: CurvedArchRoofOptions = {},
  ): THREE.Group {
    const grp = new THREE.Group();
    grp.position.set(0, yBase, zCenter);

    const timberBeam = new THREE.Mesh(
      new THREE.BoxGeometry(width - 0.55, 0.2, halfSpanZ * 1.15),
      timberMat,
    );
    timberBeam.position.y = -0.06;
    timberBeam.castShadow = castShadow;
    timberBeam.receiveShadow = true;
    grp.add(timberBeam);

    const rafterCount = Math.max(8, Math.floor(width * 1.6));
    const rGeo = new THREE.BoxGeometry(0.065, 0.065, halfSpanZ * 1.88);
    const instRafters = new THREE.InstancedMesh(rGeo, timberMat, rafterCount + 1);
    const rDummy = new THREE.Object3D();
    for (let i = 0; i <= rafterCount; i++) {
      const rx = -width * 0.46 + (i / rafterCount) * (width * 0.92);
      rDummy.position.set(rx, 0.01, 0);
      rDummy.updateMatrix();
      instRafters.setMatrixAt(i, rDummy.matrix);
    }
    instRafters.instanceMatrix.needsUpdate = true;
    grp.add(instRafters);

    const eaveMats = [glazedTileMat, eaveSoffitMat];
    const isGrandRoof = rise >= 1.35;
    const upkickAmt = isGrandRoof ? (gentleCorners ? 0.14 : 0.3) : 0.095;
    const ridgeSpan = isGrandRoof ? width * (gentleCorners ? 0.68 : 0.6) : width + 0.16;

    if (isGrandRoof) {
      // Watertight 4-sided Ming concave hip-and-gable roof (反宇飞檐歇山顶) with gracefully swept upturned corners & zero dark flat end-cap slabs!
      const hw = width * 0.5;
      const hz = halfSpanZ;
      const rHalf = ridgeSpan * 0.5;
      const segS = 8;
      const segU = 12;
      const cornerKick = gentleCorners ? 0.24 : 0.56;
      const thick = 0.12;
      const positions: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];

      const evalCornerLift = (edgeFrac: number): number => {
        const t = Math.abs(edgeFrac);
        return t * t * t * cornerKick;
      };
      const evalY = (s: number, edgeFrac: number): number => {
        const base = Math.pow(1.0 - s, 2.45) * rise;
        const lipT = Math.max(0, (s - 0.54) / 0.46);
        return base + lipT * lipT * (upkickAmt + evalCornerLift(edgeFrac));
      };

      const buildSlopeGrid = (
        evalPt: (u: number, s: number) => readonly [number, number, number],
        uScale: number,
        vScale: number,
        flip: boolean,
        yOffset: number,
      ): void => {
        const baseIdx = positions.length / 3;
        for (let iu = 0; iu <= segU; iu++) {
          const u = iu / segU;
          for (let is = 0; is <= segS; is++) {
            const s = is / segS;
            const [px, py, pz] = evalPt(u, s);
            positions.push(px, py + yOffset, pz);
            uvs.push(u * uScale, s * vScale);
          }
        }
        const stride = segS + 1;
        for (let iu = 0; iu < segU; iu++) {
          for (let is = 0; is < segS; is++) {
            const a = baseIdx + iu * stride + is;
            const b = baseIdx + (iu + 1) * stride + is;
            const c = baseIdx + (iu + 1) * stride + (is + 1);
            const d = baseIdx + iu * stride + (is + 1);
            if (!flip) indices.push(a, d, c, a, c, b);
            else indices.push(a, c, d, a, b, c);
          }
        }
      };

      const evalFront = (u: number, s: number): readonly [number, number, number] => {
        const ef = u * 2 - 1;
        const x = THREE.MathUtils.lerp(ef * rHalf, ef * hw, s);
        const z = s * hz;
        return [x, evalY(s, ef), z];
      };
      const evalBack = (u: number, s: number): readonly [number, number, number] => {
        const ef = u * 2 - 1;
        const x = THREE.MathUtils.lerp(ef * rHalf, ef * hw, s);
        const z = -s * hz;
        return [x, evalY(s, ef), z];
      };
      const evalRight = (u: number, s: number): readonly [number, number, number] => {
        const ef = u * 2 - 1;
        const x = THREE.MathUtils.lerp(rHalf, hw, s);
        const z = s * ef * hz;
        return [x, evalY(s, ef), z];
      };
      const evalLeft = (u: number, s: number): readonly [number, number, number] => {
        const ef = u * 2 - 1;
        const x = THREE.MathUtils.lerp(-rHalf, -hw, s);
        const z = s * ef * hz;
        return [x, evalY(s, ef), z];
      };

      const uTileMain = width * 0.19;
      const vTileMain = Math.max(0.55, halfSpanZ * 0.34);
      const uTileEnd = halfSpanZ * 0.42;
      const vTileEnd = Math.max(0.45, (hw - rHalf) * 0.34);

      const tileStart = indices.length;
      buildSlopeGrid(evalFront, uTileMain, vTileMain, false, 0);
      buildSlopeGrid(evalBack, uTileMain, vTileMain, true, 0);
      buildSlopeGrid(evalRight, uTileEnd, vTileEnd, true, 0);
      buildSlopeGrid(evalLeft, uTileEnd, vTileEnd, false, 0);
      const tileCount = indices.length - tileStart;

      const sofStart = indices.length;
      buildSlopeGrid(evalFront, width * 0.45, 1.4, true, -thick);
      buildSlopeGrid(evalBack, width * 0.45, 1.4, false, -thick);
      buildSlopeGrid(evalRight, halfSpanZ * 0.9, 1.4, false, -thick);
      buildSlopeGrid(evalLeft, halfSpanZ * 0.9, 1.4, true, -thick);
      const sofCount = indices.length - sofStart;

      const hipRoofGeo = new THREE.BufferGeometry();
      hipRoofGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      hipRoofGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      hipRoofGeo.setIndex(indices);
      hipRoofGeo.addGroup(tileStart, tileCount, 0);
      hipRoofGeo.addGroup(sofStart, sofCount, 1);
      hipRoofGeo.computeVertexNormals();
      const hipRoofMesh = new THREE.Mesh(hipRoofGeo, eaveMats);
      hipRoofMesh.castShadow = castShadow;
      hipRoofMesh.receiveShadow = true;
      grp.add(hipRoofMesh);

      // Sweeping concave corner hip ridges + upturned flying-eave corner finials aligned exactly with the 4 hip seams!
      const instTipCaps = new THREE.InstancedMesh(
        new THREE.SphereGeometry(0.082, 8, 6),
        glazedTileMat,
        4,
      );
      const instBeasts = new THREE.InstancedMesh(
        new THREE.SphereGeometry(0.048, 7, 5),
        sharedRidgeBeastMat,
        12,
      );
      const cornerDummy = new THREE.Object3D();
      const hipRidgeMeshes: THREE.Mesh[] = [];
      let tipIdx = 0;
      let beastIdx = 0;
      for (const sd of [-1, 1] as const) {
        for (const sz of [-1, 1] as const) {
          const hipPts: THREE.Vector3[] = [];
          for (let k = 0; k <= 6; k++) {
            const s = k / 6;
            const px = sd * THREE.MathUtils.lerp(rHalf, hw * 1.02, s);
            const pz = sz * s * hz * 1.02;
            const py = evalY(s, 1.0) + 0.05;
            hipPts.push(new THREE.Vector3(px, py, pz));
          }
          const hipCurve = new THREE.CatmullRomCurve3(hipPts);
          const hipRidge = new THREE.Mesh(
            new THREE.TubeGeometry(hipCurve, 14, 0.078, 6, false),
            glazedTileMat,
          );
          hipRidgeMeshes.push(hipRidge);
          cornerDummy.position.set(sd * hw * 1.03, upkickAmt + cornerKick + 0.06, sz * hz * 1.03);
          cornerDummy.scale.set(1.18, 0.88, 1.18);
          cornerDummy.updateMatrix();
          instTipCaps.setMatrixAt(tipIdx++, cornerDummy.matrix);
          for (let bIdx = 0; bIdx < 3; bIdx++) {
            const bs = 0.7 + bIdx * 0.095;
            const bx = sd * THREE.MathUtils.lerp(rHalf, hw * 1.01, bs);
            const bz = sz * bs * hz * 1.01;
            const by = evalY(bs, 1.0) + 0.09;
            const bScale = bIdx === 2 ? 1.18 : 0.94;
            cornerDummy.position.set(bx, by, bz);
            cornerDummy.scale.set(0.85 * bScale, 1.35 * bScale, 0.95 * bScale);
            cornerDummy.updateMatrix();
            instBeasts.setMatrixAt(beastIdx++, cornerDummy.matrix);
          }
        }
      }
      addMergedByMaterial(grp, hipRidgeMeshes, { castShadow: false, receiveShadow: false });
      instTipCaps.instanceMatrix.needsUpdate = true;
      instBeasts.instanceMatrix.needsUpdate = true;
      grp.add(instTipCaps, instBeasts);

      // Sculpted 3D cylindrical barrel-tile ribs (筒瓦) synced 1:1 with our 12-column glazed ceramic texture!
      const ribCols = Math.max(24, Math.round(uTileMain * 12));
      const ribPos: number[] = [];
      const ribUvs: number[] = [];
      const ribIdx: number[] = [];
      const ribR = 0.068;
      const ribSegs = 6;
      for (let i = 0; i < ribCols; i++) {
        const u = (i + 0.5) / ribCols;
        const ef = u * 2 - 1;
        for (let k = 0; k < ribSegs; k++) {
          const s0 = k / ribSegs;
          const s1 = (k + 1) / ribSegs;
          const [x0, y0, z0] = evalFront(u, s0);
          const [x1, y1, z1] = evalFront(u, s1);
          const b = ribPos.length / 3;
          // Bold 3D half-round barrel-tile crests aligned on every ceramic tile column catching bright dawn sky glints
          ribPos.push(
            x0 - ribR,
            y0 + 0.002,
            z0,
            x0,
            y0 + ribR * 1.85,
            z0,
            x0 + ribR,
            y0 + 0.002,
            z0,
            x1 - ribR,
            y1 + 0.002,
            z1,
            x1,
            y1 + ribR * 1.85,
            z1,
            x1 + ribR,
            y1 + 0.002,
            z1,
          );
          const uTile = u * uTileMain;
          ribUvs.push(
            uTile - 0.03,
            s0 * vTileMain,
            uTile,
            s0 * vTileMain,
            uTile + 0.03,
            s0 * vTileMain,
            uTile - 0.03,
            s1 * vTileMain,
            uTile,
            s1 * vTileMain,
            uTile + 0.03,
            s1 * vTileMain,
          );
          ribIdx.push(b + 0, b + 3, b + 4, b + 0, b + 4, b + 1);
          ribIdx.push(b + 1, b + 4, b + 5, b + 1, b + 5, b + 2);
          void ef;
        }
      }
      const ribGeo = new THREE.BufferGeometry();
      ribGeo.setAttribute('position', new THREE.Float32BufferAttribute(ribPos, 3));
      ribGeo.setAttribute('uv', new THREE.Float32BufferAttribute(ribUvs, 2));
      ribGeo.setIndex(ribIdx);
      ribGeo.computeVertexNormals();
      const ribMesh = new THREE.Mesh(ribGeo, glazedTileMat);
      ribMesh.castShadow = castShadow;
      ribMesh.receiveShadow = true;
      grp.add(ribMesh);

      // Sculpted cylindrical eave drip tile-ends (瓦当) curving along the front & side eave lips
      const wadangCount = Math.floor(width / 0.34);
      const instWadang = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.068, 0.068, 0.12, 8),
        glazedTileMat,
        wadangCount,
      );
      const wdDummy = new THREE.Object3D();
      for (let i = 0; i < wadangCount; i++) {
        const u = i / Math.max(1, wadangCount - 1);
        const ef = u * 2 - 1;
        const wx = ef * hw * 0.96;
        const wy = evalY(1.0, ef) - 0.04;
        wdDummy.position.set(wx, wy, hz + 0.02);
        wdDummy.rotation.set(Math.PI * 0.5, 0, 0);
        wdDummy.updateMatrix();
        instWadang.setMatrixAt(i, wdDummy.matrix);
      }
      instWadang.instanceMatrix.needsUpdate = true;
      grp.add(instWadang);
    } else {
      const slopeFGeo = makeMingCurvedEaveGeo(width, halfSpanZ, rise, upkickAmt, 0.11, 1);
      const slopeF = new THREE.Mesh(slopeFGeo, eaveMats);
      slopeF.rotation.y = -Math.PI / 2;
      slopeF.castShadow = castShadow;
      slopeF.receiveShadow = true;
      grp.add(slopeF);

      const slopeBGeo = makeMingCurvedEaveGeo(width, halfSpanZ, rise, upkickAmt, 0.11, -1);
      const slopeB = new THREE.Mesh(slopeBGeo, eaveMats);
      slopeB.rotation.y = -Math.PI / 2;
      slopeB.castShadow = castShadow;
      slopeB.receiveShadow = true;
      grp.add(slopeB);
    }

    const ridgeMain = new THREE.Mesh(
      new THREE.BoxGeometry(ridgeSpan, isGrandRoof ? 0.24 : 0.15, isGrandRoof ? 0.26 : 0.18),
      glazedTileMat,
    );
    ridgeMain.position.y = rise + (isGrandRoof ? 0.08 : 0.05);
    const chiwenMat = ceramicChiwen ? glazedTileMat : sharedAntiqueChiwenMat;
    const ridgeGold = new THREE.Mesh(
      new THREE.BoxGeometry(ridgeSpan + 0.12, isGrandRoof ? 0.1 : 0.07, 0.14),
      chiwenMat,
    );
    ridgeGold.position.y = rise + (isGrandRoof ? 0.22 : 0.15);
    grp.add(ridgeMain, ridgeGold);

    const chiwenHalfX = isGrandRoof ? ridgeSpan * 0.5 - 0.08 : width * 0.5 - 0.04;
    const chiwenScale = ceramicChiwen ? (isGrandRoof ? 1.28 : 0.84) : isGrandRoof ? 1.48 : 0.92;
    const chiwenPairs: Array<{ mesh: THREE.Mesh; sd: -1 | 1 }> = [];
    for (const sd of [-1, 1] as const) {
      const chiwen = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.42, 0.18), chiwenMat);
      chiwen.position.set(sd * (chiwenHalfX + 0.04), rise + 0.3, 0);
      chiwen.rotation.z = sd * -0.26;
      grp.add(chiwen);
      chiwenPairs.push({ mesh: chiwen, sd });
    }
    onMingArchKitReady((kit) => {
      for (const { mesh, sd } of chiwenPairs) {
        swapGeometrySafe(mesh, kit.chiwen);
        mesh.position.set(sd * chiwenHalfX, rise + (isGrandRoof ? 0.22 : 0.14), 0);
        mesh.rotation.set(0, sd === 1 ? 0 : Math.PI, 0);
        mesh.scale.setScalar(chiwenScale);
      }
    });

    parent.add(grp);
    return grp;
  };
}
