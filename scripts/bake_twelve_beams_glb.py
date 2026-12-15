#!/usr/bin/env python3
"""
Generate a chamfered, multi-node binary glTF 2.0 (.glb) conceptual demonstration
model of Wudang Taizipo Wuyunlou's 「一柱十二梁」(One Pillar, Twelve Beams)
mortise-and-tenon mechanics with baked Vertex Ambient Occlusion (COLOR_0).

Historical & Architectural Note:
- Wuyunlou (五云楼, Taizipo / Fuzhen Guan, built 1412, rebuilt Kangxi era) stands
  on a 60° steep slope of Lion Peak (狮子峰), 5 stories above ground, 15.8 m tall.
- 「一柱十二梁」 is a top-story local timber joinery node where 12 beams intersect
  one column across staggered tiers using pure wooden mortise-and-tenon joints
  (no iron nails or metal ferrules). This model is a conceptual structural-mechanics
  demonstration mounted on a neutral exhibition stone plinth, NOT a 1:1 laser scan
  of the full pavilion.

Zero external 3D dependencies — pure NumPy + standard library glTF 2.0 binary writer.
Outputs: <repo>/public/models/twelve_beams_baked.glb
"""

import json
import math
import os
import struct
from pathlib import Path
import numpy as np

OUT_PATH = str(Path(__file__).resolve().parent.parent / "public" / "models" / "twelve_beams_baked.glb")


class MeshBuilder:
    def __init__(self):
        self.pos = []   # list of (N, 3) float32
        self.nor = []   # list of (N, 3) float32
        self.uv  = []   # list of (N, 2) float32
        self.col = []   # list of (N, 3) float32 (baked AO RGB)
        self.idx = []   # list of (M,) uint32
        self.vcount = 0

    def add_mesh(self, P, N, UV, I, ao=None):
        P = np.asarray(P, dtype=np.float32)
        N = np.asarray(N, dtype=np.float32)
        UV = np.asarray(UV, dtype=np.float32)
        I = np.asarray(I, dtype=np.uint32) + self.vcount
        if ao is None:
            C = np.ones((len(P), 3), dtype=np.float32)
        else:
            ao = np.asarray(ao, dtype=np.float32)
            if ao.ndim == 1:
                C = np.stack([ao, ao, ao], axis=1)
            else:
                C = ao
        self.pos.append(P)
        self.nor.append(N)
        self.uv.append(UV)
        self.col.append(C)
        self.idx.append(I)
        self.vcount += len(P)

    def build(self):
        if self.vcount == 0:
            return None
        return (
            np.concatenate(self.pos, axis=0),
            np.concatenate(self.nor, axis=0),
            np.concatenate(self.uv, axis=0),
            np.concatenate(self.col, axis=0),
            np.concatenate(self.idx, axis=0),
        )


def transform_pts(P, N, mat4):
    R = mat4[:3, :3]
    t = mat4[:3, 3]
    P2 = P @ R.T + t
    inv_R = np.linalg.inv(R)
    N2 = N @ inv_R
    norms = np.linalg.norm(N2, axis=1, keepdims=True)
    N2 = N2 / np.maximum(norms, 1e-6)
    return P2.astype(np.float32), N2.astype(np.float32)


def mat_translate(x, y, z):
    M = np.eye(4, dtype=np.float32)
    M[0, 3], M[1, 3], M[2, 3] = x, y, z
    return M


def mat_rot_y(ang):
    c, s = math.cos(ang), math.sin(ang)
    M = np.eye(4, dtype=np.float32)
    M[0, 0], M[0, 2] = c, s
    M[2, 0], M[2, 2] = -s, c
    return M


def mat_rot_x(ang):
    c, s = math.cos(ang), math.sin(ang)
    M = np.eye(4, dtype=np.float32)
    M[1, 1], M[1, 2] = c, -s
    M[2, 1], M[2, 2] = s, c
    return M


def make_beveled_box(wx, wy, wz, bevel=0.012, uv_scale=1.2):
    """
    Create a crisp architectural chamfered box (all 12 edges beveled!) with clean planar UVs
    and smooth bevel transitions so studio specular highlights catch every timber edge.
    """
    bx = min(bevel, wx * 0.22)
    by = min(bevel, wy * 0.22)
    bz = min(bevel, wz * 0.22)
    hx, hy, hz = wx * 0.5, wy * 0.5, wz * 0.5

    # Build a 4-point-per-axis beveled grid extruded along Z, or clean subdivided rounded-bevel cube
    # Use a 6-face grid (4x4 per face) projected onto the rounded-bevel super-box for watertight shading!
    res = 4
    t = np.array([-1.0, -0.82, 0.82, 1.0], dtype=np.float32)
    # Better: use 6 steps so bevel strips are crisp & flat faces stay perfectly planar
    u_steps = np.array([-1.0, -0.92, -0.84, 0.84, 0.92, 1.0], dtype=np.float32)

    def map_bevel(a, h, b):
        # Maps [-1, 1] -> [-h, h] with explicit chamfer knees at +/-0.84
        out = np.zeros_like(a)
        s = np.sign(a)
        aa = np.abs(a)
        inner = aa <= 0.84
        out[inner] = s[inner] * (aa[inner] / 0.84) * (h - b)
        mid = (~inner) & (aa <= 0.92)
        out[mid] = s[mid] * ((h - b) + ((aa[mid] - 0.84) / 0.08) * (b * 0.65))
        outer = aa > 0.92
        out[outer] = s[outer] * ((h - b * 0.35) + ((aa[outer] - 0.92) / 0.08) * (b * 0.35))
        return out

    # Actually simpler & cleaner: loft 6 z-slices of an 8-point chamfered XY octagon!
    # Cross-section in XY (8 chamfered vertices around perimeter)
    def xy_ring(hw, hh, ch):
        return np.array([
            [ hw - ch,  hh],
            [ hw,       hh - ch],
            [ hw,      -hh + ch],
            [ hw - ch, -hh],
            [-hw + ch, -hh],
            [-hw,      -hh + ch],
            [-hw,       hh - ch],
            [-hw + ch,  hh],
        ], dtype=np.float32)

    z_slices = [
        (-hz,      hx - bx, hy - by, 0.002),
        (-hz + bz, hx,      hy,      bx),
        ( hz - bz, hx,      hy,      bx),
        ( hz,      hx - bx, hy - by, 0.002),
    ]
    rings = []
    for z, rx, ry, ch in z_slices:
        xy = xy_ring(rx, ry, min(ch, rx * 0.45, ry * 0.45))
        ring = np.column_stack([xy, np.full(8, z, dtype=np.float32)])
        rings.append(ring)

    P_list, N_list, UV_list, I_list = [], [], [], []
    vc = 0

    def add_quad(v0, v1, v2, v3, u_axis, v_axis):
        nonlocal vc
        e1 = v1 - v0
        e2 = v2 - v0
        n = np.cross(e1, e2)
        nl = np.linalg.norm(n)
        if nl < 1e-8:
            return
        n = n / nl
        quad = np.stack([v0, v1, v2, v3], axis=0)
        P_list.append(quad)
        N_list.append(np.tile(n, (4, 1)))
        uvs = np.stack([
            [np.dot(v, u_axis) * uv_scale + 0.5, np.dot(v, v_axis) * uv_scale + 0.5]
            for v in quad
        ], axis=0)
        UV_list.append(uvs)
        I_list.append(np.array([vc, vc + 1, vc + 2, vc, vc + 2, vc + 3], dtype=np.uint32))
        vc += 4

    # Side strips between consecutive z_slices
    for s in range(len(rings) - 1):
        r0, r1 = rings[s], rings[s + 1]
        for k in range(8):
            kn = (k + 1) % 8
            v0, v1, v2, v3 = r0[k], r0[kn], r1[kn], r1[k]
            # Pick clean UV basis
            edge = v1 - v0
            el = np.linalg.norm(edge)
            ua = edge / max(el, 1e-6)
            va = np.array([0.0, 0.0, 1.0], dtype=np.float32)
            # Flip winding so outward normal faces outside
            add_quad(v0, v3, v2, v1, ua, va)

    # End caps (z = -hz facing -Z, z = +hz facing +Z)
    for end_idx, sign in [(0, -1.0), (-1, 1.0)]:
        r = rings[end_idx]
        center = np.array([0.0, 0.0, r[0, 2]], dtype=np.float32)
        n = np.array([0.0, 0.0, sign], dtype=np.float32)
        c_idx = vc
        P_list.append(center[None, :])
        N_list.append(n[None, :])
        UV_list.append(np.array([[0.5, 0.5]], dtype=np.float32))
        vc += 1
        base = vc
        P_list.append(r)
        N_list.append(np.tile(n, (8, 1)))
        UV_list.append(np.column_stack([r[:, 0] * uv_scale + 0.5, r[:, 1] * uv_scale + 0.5]))
        vc += 8
        tris = []
        for k in range(8):
            kn = (k + 1) % 8
            if sign > 0:
                tris.extend([c_idx, base + kn, base + k])
            else:
                tris.extend([c_idx, base + k, base + kn])
        I_list.append(np.array(tris, dtype=np.uint32))

    return (
        np.concatenate(P_list, axis=0).astype(np.float32),
        np.concatenate(N_list, axis=0).astype(np.float32),
        np.concatenate(UV_list, axis=0).astype(np.float32),
        np.concatenate(I_list, axis=0).astype(np.uint32),
    )


def make_lathe(profile_ry, segs=32, smooth_y=True, uv_v_scale=1.0, lotus_lobes=0, lotus_amp=0.0, lotus_y_range=(0.0, 0.0)):
    """
    Revolve a list of (r, y) points around Y axis. Optional lotus-petal radial relief!
    """
    m = len(profile_ry)
    P = np.zeros((m, segs + 1, 3), dtype=np.float32)
    UV = np.zeros((m, segs + 1, 2), dtype=np.float32)
    arc = [0.0]
    for i in range(1, m):
        dr = profile_ry[i][0] - profile_ry[i - 1][0]
        dy = profile_ry[i][1] - profile_ry[i - 1][1]
        arc.append(arc[-1] + math.hypot(dr, dy))
    total_arc = max(arc[-1], 1e-5)

    y0_l, y1_l = lotus_y_range
    for i, (r_base, y) in enumerate(profile_ry):
        lotus_w = 0.0
        if lotus_lobes > 0 and y1_l > y0_l and y0_l <= y <= y1_l:
            u = (y - y0_l) / (y1_l - y0_l)
            lotus_w = math.sin(u * math.pi)
        for j in range(segs + 1):
            th = (j / segs) * math.tau
            r = r_base
            if lotus_w > 0.0:
                petal = abs(math.cos(th * lotus_lobes * 0.5)) ** 1.4
                r += lotus_amp * lotus_w * petal
            P[i, j] = [r * math.cos(th), y, r * math.sin(th)]
            UV[i, j] = [j / segs * 2.0, (arc[i] / total_arc) * uv_v_scale]

    P_flat = P.reshape(-1, 3)
    UV_flat = UV.reshape(-1, 2)
    tris = []
    for i in range(m - 1):
        for j in range(segs):
            a = i * (segs + 1) + j
            b = a + 1
            c = (i + 1) * (segs + 1) + j
            d = c + 1
            # In right-handed Y-up space, (r cos th, y, r sin th) winds clockwise around +Y,
            # so outward-facing CCW triangles are (a, d, b) and (a, c, d)!
            tris.extend([a, d, b, a, c, d])
    I = np.array(tris, dtype=np.uint32)

    # Compute smooth vertex normals from triangle areas
    N = np.zeros_like(P_flat)
    v0 = P_flat[I[0::3]]
    v1 = P_flat[I[1::3]]
    v2 = P_flat[I[2::3]]
    fn = np.cross(v1 - v0, v2 - v0)
    np.add.at(N, I[0::3], fn)
    np.add.at(N, I[1::3], fn)
    np.add.at(N, I[2::3], fn)
    # Weld seam normals (j=0 and j=segs)
    N_grid = N.reshape(m, segs + 1, 3)
    seam = N_grid[:, 0] + N_grid[:, segs]
    N_grid[:, 0] = seam
    N_grid[:, segs] = seam
    N = N_grid.reshape(-1, 3)
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-6)
    return P_flat, N.astype(np.float32), UV_flat, I


def make_extruded_profile(poly_yz, width_x, uv_scale=1.2, bevel=0.0075):
    """
    Extrude a 2D closed polygon in (y, z) plane symmetrically along X in [-width_x/2, +width_x/2]
    with TRUE 3D 45-degree chamfered bevel strips along both +X and -X rims so HDRI specular
    highlights catch every Ming timber arris cleanly (zero razor-sharp 90-deg CG edges!).
    """
    pts = np.asarray(poly_yz, dtype=np.float32)  # (K, 2) -> (y, z)
    K = len(pts)
    hx = width_x * 0.5
    bev = min(float(bevel), hx * 0.28)

    area = 0.0
    for k in range(K):
        kn = (k + 1) % K
        area += pts[k, 1] * pts[kn, 0] - pts[kn, 1] * pts[k, 0]
    if area < 0:
        pts = pts[::-1].copy()

    cy_s, cz_s = pts.mean(axis=0)
    edge_dirs = []
    for k in range(K):
        kn = (k + 1) % K
        dy = float(pts[kn, 0] - pts[k, 0])
        dz = float(pts[kn, 1] - pts[k, 1])
        el = math.hypot(dy, dz)
        if el < 1e-7:
            edge_dirs.append((0.0, 1.0))
        else:
            ny, nz = dz / el, -dy / el
            mid_y = (pts[k, 0] + pts[kn, 0]) * 0.5 - cy_s
            mid_z = (pts[k, 1] + pts[kn, 1]) * 0.5 - cz_s
            if ny * mid_y + nz * mid_z < 0:
                ny, nz = -ny, -nz
            edge_dirs.append((ny, nz))

    inset_pts = np.zeros_like(pts)
    for k in range(K):
        kp = (k - 1) % K
        ny = edge_dirs[kp][0] + edge_dirs[k][0]
        nz = edge_dirs[kp][1] + edge_dirs[k][1]
        nl = math.hypot(ny, nz)
        if nl < 1e-6:
            vy = pts[k, 0] - cy_s
            vz = pts[k, 1] - cz_s
            vl = max(math.hypot(vy, vz), 1e-6)
            ny, nz = vy / vl, vz / vl
        else:
            ny, nz = ny / nl, nz / nl
        dist_c = math.hypot(pts[k, 0] - cy_s, pts[k, 1] - cz_s)
        step = min(bev, dist_c * 0.28)
        inset_pts[k, 0] = pts[k, 0] - ny * step
        inset_pts[k, 1] = pts[k, 1] - nz * step

    P_list, N_list, UV_list, I_list = [], [], [], []
    vc = 0

    def add_oriented_quad(v0, v1, v2, v3, ref_out, u0, u1, v_len):
        nonlocal vc
        n = np.cross(v1 - v0, v2 - v0)
        nl = np.linalg.norm(n)
        if nl < 1e-8:
            return
        n = n / nl
        if np.dot(n, ref_out) < 0:
            v1, v3 = v3, v1
            n = -n
        P_list.append(np.stack([v0, v1, v2, v3], axis=0))
        N_list.append(np.tile(n, (4, 1)))
        UV_list.append(np.array([
            [u0, 0.0],
            [u1, 0.0],
            [u1, v_len],
            [u0, v_len]
        ], dtype=np.float32))
        I_list.append(np.array([vc, vc + 1, vc + 2, vc, vc + 2, vc + 3], dtype=np.uint32))
        vc += 4

    hx_in = hx - bev
    for k in range(K):
        kn = (k + 1) % K
        y0, z0 = float(pts[k, 0]), float(pts[k, 1])
        y1, z1 = float(pts[kn, 0]), float(pts[kn, 1])
        iy0, iz0 = float(inset_pts[k, 0]), float(inset_pts[k, 1])
        iy1, iz1 = float(inset_pts[kn, 0]), float(inset_pts[kn, 1])
        seg_l = math.hypot(y1 - y0, z1 - z0)
        if seg_l < 1e-7:
            continue
        out_y, out_z = edge_dirs[k]

        add_oriented_quad(
            np.array([-hx_in, y0, z0], dtype=np.float32),
            np.array([ hx_in, y0, z0], dtype=np.float32),
            np.array([ hx_in, y1, z1], dtype=np.float32),
            np.array([-hx_in, y1, z1], dtype=np.float32),
            np.array([0.0, out_y, out_z], dtype=np.float32),
            0.0, (hx_in * 2.0) * uv_scale, seg_l * uv_scale
        )
        add_oriented_quad(
            np.array([hx_in, y0,  z0],  dtype=np.float32),
            np.array([hx,    iy0, iz0], dtype=np.float32),
            np.array([hx,    iy1, iz1], dtype=np.float32),
            np.array([hx_in, y1,  z1],  dtype=np.float32),
            np.array([0.707, out_y * 0.707, out_z * 0.707], dtype=np.float32),
            0.0, bev * 1.414 * uv_scale, seg_l * uv_scale
        )
        add_oriented_quad(
            np.array([-hx,    iy0, iz0], dtype=np.float32),
            np.array([-hx_in, y0,  z0],  dtype=np.float32),
            np.array([-hx_in, y1,  z1],  dtype=np.float32),
            np.array([-hx,    iy1, iz1], dtype=np.float32),
            np.array([-0.707, out_y * 0.707, out_z * 0.707], dtype=np.float32),
            0.0, bev * 1.414 * uv_scale, seg_l * uv_scale
        )

    cy, cz = float(inset_pts[:, 0].mean()), float(inset_pts[:, 1].mean())
    for sign in [-1.0, 1.0]:
        x = sign * hx
        n = np.array([sign, 0.0, 0.0], dtype=np.float32)
        c_idx = vc
        P_list.append(np.array([[x, cy, cz]], dtype=np.float32))
        N_list.append(n[None, :])
        UV_list.append(np.array([[cz * uv_scale + 0.5, cy * uv_scale + 0.5]], dtype=np.float32))
        vc += 1
        base = vc
        cap_pts = np.column_stack([np.full(K, x, dtype=np.float32), inset_pts[:, 0], inset_pts[:, 1]])
        P_list.append(cap_pts)
        N_list.append(np.tile(n, (K, 1)))
        UV_list.append(np.column_stack([inset_pts[:, 1] * uv_scale + 0.5, inset_pts[:, 0] * uv_scale + 0.5]))
        vc += K
        tris = []
        eA = cap_pts[0] - np.array([x, cy, cz], dtype=np.float32)
        eB = cap_pts[1] - np.array([x, cy, cz], dtype=np.float32)
        flip_cap = (np.cross(eA, eB)[0] * sign) < 0
        for k in range(K):
            kn = (k + 1) % K
            if flip_cap:
                tris.extend([c_idx, base + kn, base + k])
            else:
                tris.extend([c_idx, base + k, base + kn])
        I_list.append(np.array(tris, dtype=np.uint32))

    return (
        np.concatenate(P_list, axis=0).astype(np.float32),
        np.concatenate(N_list, axis=0).astype(np.float32),
        np.concatenate(UV_list, axis=0).astype(np.float32),
        np.concatenate(I_list, axis=0).astype(np.uint32),
    )


def bake_architectural_ao(world_pos, world_nor, occluder_boxes, floor_y=0.0, is_movable=False):
    """
    Clean Architectural Cavity AO Baker:
    - Static pillar/base parts receive full floor contact + mortise cavity AO.
    - Movable beams & dougong crown receive ONLY local form hemisphere shading (zero stale
      pillar-contact stains baked into COLOR_0 so exploded beams look crisp & luminous under
      real-time Three.js PCFSoftShadowMap + HDRI IBL!).
    """
    P = world_pos
    N = world_nor
    ao = np.ones(len(P), dtype=np.float32)

    if is_movable:
        hemi = 0.84 + 0.16 * np.clip(N[:, 1] * 0.5 + 0.5, 0.0, 1.0)
        return np.clip(ao * hemi, 0.72, 1.0).astype(np.float32)

    hemi = 0.68 + 0.32 * np.clip(N[:, 1] * 0.5 + 0.5, 0.0, 1.0)
    ao *= hemi

    h_floor = np.maximum(0.0, P[:, 1] - floor_y)
    ao *= (0.54 + 0.46 * np.clip(h_floor / 0.28, 0.0, 1.0))

    for (cx, cy, cz, hx, hy, hz, weight) in occluder_boxes:
        dx = np.maximum(0.0, np.abs(P[:, 0] - cx) - hx)
        dy = np.maximum(0.0, np.abs(P[:, 1] - cy) - hy)
        dz = np.maximum(0.0, np.abs(P[:, 2] - cz) - hz)
        d = np.sqrt(dx * dx + dy * dy + dz * dz)
        inside = (d < 1e-4)
        occ = np.where(inside, 0.0, np.exp(-d / 0.13) * weight)
        ao *= (1.0 - np.clip(occ, 0.0, 0.36))

    return np.clip(ao, 0.38, 1.0).astype(np.float32)


def add_transformed(builder, geom, mat4, occ_boxes, floor_y=0.0, ao_tint=(1.0, 0.98, 0.95), is_movable=False):
    P, N, UV, I = geom
    Pw, Nw = transform_pts(P, N, mat4)
    ao = bake_architectural_ao(Pw, Nw, occ_boxes, floor_y, is_movable=is_movable)
    C = np.stack([ao * ao_tint[0], ao * ao_tint[1], ao * ao_tint[2]], axis=1).astype(np.float32)
    builder.add_mesh(Pw, Nw, UV, I, C)


def make_octagonal_pillar(profile_ry, segs=8, uv_v_scale=3.2):
    """
    Build a crisp flat-faceted Ming octagonal timber column (八角收分楠木主柱)
    with hard architectural facet normals so light catches all 8 dressed planes cleanly
    instead of smearing into a lathe-turned candlestick pole.
    """
    m = len(profile_ry)
    arc = [0.0]
    for i in range(1, m):
        dr = profile_ry[i][0] - profile_ry[i - 1][0]
        dy = profile_ry[i][1] - profile_ry[i - 1][1]
        arc.append(arc[-1] + math.hypot(dr, dy))
    total_arc = max(arc[-1], 1e-5)

    P_list, N_list, UV_list, I_list = [], [], [], []
    vc = 0
    for i in range(m - 1):
        r0, y0 = profile_ry[i]
        r1, y1 = profile_ry[i + 1]
        v0_uv = (arc[i] / total_arc) * uv_v_scale
        v1_uv = (arc[i + 1] / total_arc) * uv_v_scale
        for j in range(segs):
            th0 = (j / segs) * math.tau
            th1 = ((j + 1) / segs) * math.tau
            p00 = np.array([r0 * math.cos(th0), y0, r0 * math.sin(th0)], dtype=np.float32)
            p01 = np.array([r0 * math.cos(th1), y0, r0 * math.sin(th1)], dtype=np.float32)
            p11 = np.array([r1 * math.cos(th1), y1, r1 * math.sin(th1)], dtype=np.float32)
            p10 = np.array([r1 * math.cos(th0), y1, r1 * math.sin(th0)], dtype=np.float32)
            # Outward normal in right-handed Y-up space
            n = np.cross(p10 - p00, p01 - p00)
            nl = np.linalg.norm(n)
            if nl < 1e-7:
                continue
            n = n / nl
            # Ensure outward radial orientation
            mid = (p00 + p01 + p11 + p10) * 0.25
            if r0 > 0.01 and r1 > 0.01 and (n[0] * mid[0] + n[2] * mid[2]) < 0:
                n = -n
                quad = np.stack([p00, p01, p11, p10], axis=0)
            else:
                quad = np.stack([p00, p10, p11, p01], axis=0)
            u0 = (j / segs) * 2.0
            u1 = ((j + 1) / segs) * 2.0
            if np.array_equal(quad[1], p10):
                uvs = np.array([[u0, v0_uv], [u0, v1_uv], [u1, v1_uv], [u1, v0_uv]], dtype=np.float32)
            else:
                uvs = np.array([[u0, v0_uv], [u1, v0_uv], [u1, v1_uv], [u0, v1_uv]], dtype=np.float32)
            P_list.append(quad)
            N_list.append(np.tile(n, (4, 1)))
            UV_list.append(uvs)
            I_list.append(np.array([vc, vc + 1, vc + 2, vc, vc + 2, vc + 3], dtype=np.uint32))
            vc += 4

    return (
        np.concatenate(P_list, axis=0).astype(np.float32),
        np.concatenate(N_list, axis=0).astype(np.float32),
        np.concatenate(UV_list, axis=0).astype(np.float32),
        np.concatenate(I_list, axis=0).astype(np.uint32),
    )


def build_scene_nodes():
    """
    Returns dict of named nodes -> { 'mat': material_idx, 'builder': MeshBuilder, 'extras': dict }
    Architectural Cutaway Edition (五云楼榫卯力学示意模型 · 纯木结构):
    Materials:
      0 = Aged_Nanmu_Timber   (octagonal tapered main pillar & 12 varied Ming beams)
      1 = Carved_Bluestone    (compact low lotus-drum column base, zero bulky double plinth!)
      2 = Aged_Hardwood_Wedge (pure timber dovetail locking wedges, collar & purlin pins — ZERO metal!)
      3 = Mortise_Cavity      (deep recessed mortise slots inside the 8 column facets)
      4 = Vermilion_Dougong   (authentic compact Ming 一斗三升 dougong capital, zero flat waffle tray!)
    """
    nodes = {}

    # Shared architectural occluders for realistic joint AO baking
    occ_pillar = [
        (0.0, 1.38, 0.0, 0.165, 1.24, 0.165, 0.34),  # central octagonal pillar
        (0.0, 0.12, 0.0, 0.34,  0.12, 0.34,  0.30),  # low lotus column base
        (0.0, 2.52, 0.0, 0.44,  0.22, 0.44,  0.32),  # compact dougong capital
    ]

    # 1. Compact Ming Carved Lotus-Drum Column Base (低矮素雅覆盆柱础, y = 0.00 -> 0.22m, eliminates double-plinth bulk!)
    b_stone = MeshBuilder()
    drum_profile = [
        (0.001, 0.00), (0.34, 0.00), (0.34, 0.045), (0.315, 0.068),
        (0.285, 0.078), (0.275, 0.115), (0.245, 0.165), (0.205, 0.195),
        (0.182, 0.215), (0.001, 0.215)
    ]
    g_drum = make_lathe(drum_profile, segs=32, uv_v_scale=1.2, lotus_lobes=16, lotus_amp=0.012, lotus_y_range=(0.08, 0.195))
    add_transformed(b_stone, g_drum, np.eye(4, dtype=np.float32), occ_pillar, floor_y=0.0)

    g_oct = make_lathe([(0.001, 0.00), (0.38, 0.00), (0.38, 0.045), (0.345, 0.065), (0.001, 0.065)], segs=8, uv_v_scale=0.9)
    add_transformed(b_stone, g_oct, mat_rot_y(math.pi / 8.0), occ_pillar, floor_y=0.0)
    nodes["Base_ExhibitionPedestal"] = {"mat": 1, "builder": b_stone, "meta": {"kind": "base"}}

    # Low carved hardwood column-foot mortise collar (纯木柱脚榫箍, ZERO metal!)
    b_base_wood = MeshBuilder()
    g_collar = make_octagonal_pillar([(0.175, 0.205), (0.192, 0.222), (0.192, 0.252), (0.172, 0.268)], segs=8, uv_v_scale=0.6)
    add_transformed(b_base_wood, g_collar, mat_rot_y(math.pi / 8.0), occ_pillar, floor_y=0.0)
    nodes["Base_HardwoodCollar"] = {"mat": 2, "builder": b_base_wood, "meta": {"kind": "base"}}

    # 2. Central Tapered Flat-Faceted Octagonal Nanmu Master Pillar (八角收分楠木主柱, crisp dressed faces!)
    b_pillar = MeshBuilder()
    pil_profile = [
        (0.168, 0.22), (0.166, 0.56),
        (0.161, 1.05), (0.154, 1.58), (0.146, 2.12),
        (0.140, 2.46), (0.128, 2.50)
    ]
    g_pil = make_octagonal_pillar(pil_profile, segs=8, uv_v_scale=3.4)
    add_transformed(b_pillar, g_pil, mat_rot_y(math.pi / 8.0), occ_pillar, floor_y=0.0)
    # Column neck bevel collar (柱头卷杀木箍)
    g_neck = make_octagonal_pillar([(0.144, 2.38), (0.156, 2.40), (0.156, 2.44), (0.142, 2.46)], segs=8, uv_v_scale=0.5)
    add_transformed(b_pillar, g_neck, mat_rot_y(math.pi / 8.0), occ_pillar, floor_y=0.0)
    nodes["Pillar_Core"] = {"mat": 0, "builder": b_pillar, "meta": {"kind": "pillar"}}

    # 3. Recessed Dark Mortise Pockets (真卯眼槽 — crisp staggered slots visible on all 8 column facets during explode!)
    # Authentic Chinese timber framing hierarchy: orthogonal 0°/90° primary tie-beams + 45° diagonal hip-beams + 0°/90° upper eave cantilevers!
    b_mortise = MeshBuilder()
    tier_specs = [
        # (tier_idx, y_h, count, ang_offset, beam_len, beam_w, beam_h, style)
        (0, 0.84, 4, 0.0,             1.12, 0.120, 0.178, "main_tie"),
        (1, 1.38, 4, math.pi / 4.0,   1.04, 0.106, 0.158, "diagonal_moon"),
        (2, 1.92, 4, 0.0,             0.94, 0.094, 0.142, "upper_eave"),
    ]
    for tier_idx, yh, cnt, aoff, blen, bw, bh, _ in tier_specs:
        for k in range(cnt):
            # Alternate subtle asymmetric cantilever lengths within each tier for authentic structural rhythm
            ang = aoff + k * (math.pi / 2.0)
            g_slot = make_beveled_box(bw * 1.12, bh * 1.06, 0.056, bevel=0.004)
            M = mat_rot_y(ang) @ mat_translate(0.0, yh, 0.142)
            add_transformed(b_mortise, g_slot, M, occ_pillar, floor_y=0.0, ao_tint=(0.40, 0.37, 0.35))
    nodes["Pillar_MortiseSlots"] = {"mat": 3, "builder": b_mortise, "meta": {"kind": "pillar"}}

    # 4. Twelve Differentiated Ming Timber Beams + Sculpted Queti Brackets + Dovetail Tenons + Hardwood Wedges
    for tier_idx, yh, cnt, aoff, base_len, bw, bh, style in tier_specs:
        for k in range(cnt):
            ang = aoff + k * (math.pi / 2.0)
            dx, dz = math.sin(ang), math.cos(ang)
            # Subtle structural span differentiation (primary axis slightly longer than cross-tie)
            blen = base_len * (1.06 if (k % 2 == 0) else 0.92)
            b_beam = MeshBuilder()
            b_wedge = MeshBuilder()

            z_in = 0.025
            z_neck = 0.148
            z_out = blen
            hh = bh * 0.5
            if style == "main_tie":
                # Heavy Ming primary tie-beam (穿枋主梁) with bold rectangular spine, carved underside & scrolled nose
                poly = [
                    ( hh * 0.66, z_in),
                    ( hh * 0.66, z_neck),
                    ( hh,        z_neck + 0.012),
                    ( hh,        z_out - 0.08),
                    ( hh * 0.62, z_out),
                    (-hh * 0.36, z_out),
                    (-hh * 0.88, z_out - 0.09),
                    (-hh * 1.06, (z_neck + z_out) * 0.42),
                    (-hh,        z_neck + 0.012),
                    (-hh * 0.66, z_neck),
                    (-hh * 0.66, z_in),
                ]
            elif style == "diagonal_moon":
                # Sweeping diagonal Ming Moon-Beam cantilever (斜插月梁 + 卷杀霸王拳端头)
                poly = [
                    ( hh * 0.64, z_in),
                    ( hh * 0.64, z_neck),
                    ( hh * 0.96, z_neck + 0.012),
                    ( hh * 1.12, (z_neck + z_out) * 0.46),
                    ( hh * 0.90, z_out - 0.08),
                    ( hh * 0.48, z_out),
                    (-hh * 0.18, z_out + 0.02),
                    (-hh * 0.72, z_out - 0.10),
                    (-hh * 0.84, (z_neck + z_out) * 0.48),
                    (-hh * 1.04, z_neck + 0.018),
                    (-hh * 0.64, z_neck),
                    (-hh * 0.64, z_in),
                ]
            else:
                # Upper eave cantilever beam (承檐挑梁) with crisp upturned Ming rafter beak (起翘梁头)
                poly = [
                    ( hh * 0.66, z_in),
                    ( hh * 0.66, z_neck),
                    ( hh,        z_neck + 0.012),
                    ( hh * 1.04, z_out - 0.10),
                    ( hh * 1.46, z_out + 0.01),
                    ( hh * 0.34, z_out + 0.04),
                    (-hh * 0.56, z_out - 0.08),
                    (-hh,        z_neck + 0.012),
                    (-hh * 0.66, z_neck),
                    (-hh * 0.66, z_in),
                ]

            g_body = make_extruded_profile(poly, bw, uv_scale=1.6, bevel=0.0085)
            M_beam = mat_rot_y(ang) @ mat_translate(0.0, yh, 0.0)
            add_transformed(b_beam, g_body, M_beam, occ_pillar, floor_y=0.0, is_movable=True)

            # Stepped Dovetail Tenon Tongue (燕尾榫头 — prominently visible when exploded!)
            g_tenon = make_beveled_box(bw * 0.64, bh * 0.50, 0.15, bevel=0.007)
            add_transformed(b_beam, g_tenon, M_beam @ mat_translate(0.0, 0.0, 0.075), occ_pillar, floor_y=0.0, ao_tint=(0.86, 0.81, 0.74), is_movable=True)
            # Flared dovetail end cheek (燕尾榫端微扩)
            g_dove = make_beveled_box(bw * 0.76, bh * 0.56, 0.042, bevel=0.006)
            add_transformed(b_wedge, g_dove, M_beam @ mat_translate(0.0, 0.0, 0.025), occ_pillar, floor_y=0.0, is_movable=True)

            # Sculpted Ming Queti Bracket (雀替) tucked gracefully beneath every lower & mid beam-column corner
            if style in ("main_tie", "diagonal_moon"):
                q_reach = 0.48 if style == "main_tie" else 0.42
                q_drop = -0.26 if style == "main_tie" else -0.22
                q_poly = [
                    (0.00,          0.152),
                    (0.00,          q_reach),
                    (q_drop * 0.18, q_reach - 0.02),
                    (q_drop * 0.36, q_reach * 0.76),
                    (q_drop * 0.62, q_reach * 0.56),
                    (q_drop * 0.88, 0.198),
                    (q_drop,        0.152),
                ]
                g_queti = make_extruded_profile(q_poly, bw * 0.74, uv_scale=2.0, bevel=0.006)
                add_transformed(b_beam, g_queti, M_beam @ mat_translate(0.0, -hh * 0.90, 0.0), occ_pillar, floor_y=0.0, is_movable=True)

            # Carved outer timber dou-saddle block (外端坐斗托木) + pure hardwood locking wedge (穿榫硬木楔)
            g_pad = make_beveled_box(bw * 1.42, 0.052, 0.13, bevel=0.008)
            add_transformed(b_beam, g_pad, M_beam @ mat_translate(0.0, hh + 0.024, z_out - 0.16), occ_pillar, floor_y=0.0, is_movable=True)

            # Vertical hardwood locking pin (暗榫木销) + upper cross-wedge at pillar cheek
            g_pin = make_beveled_box(0.028, bh * 1.44, 0.028, bevel=0.005)
            add_transformed(b_wedge, g_pin, M_beam @ mat_translate(0.0, 0.02, 0.215), occ_pillar, floor_y=0.0, is_movable=True)
            g_cheek = make_beveled_box(bw * 1.18, 0.030, 0.068, bevel=0.005)
            add_transformed(b_wedge, g_cheek, M_beam @ mat_translate(0.0, hh + 0.015, 0.215), occ_pillar, floor_y=0.0, is_movable=True)

            node_name = f"Beam_T{tier_idx}_{k}"
            nodes[node_name] = {
                "mat": 0,
                "builder": b_beam,
                "meta": {"kind": "beam", "tier": tier_idx, "y": round(yh, 4), "dir": [round(dx, 4), round(dz, 4)]}
            }
            nodes[f"{node_name}_Wedge"] = {
                "mat": 2,
                "builder": b_wedge,
                "meta": {"kind": "beam", "tier": tier_idx, "y": round(yh, 4), "dir": [round(dx, 4), round(dz, 4)]}
            }

    # 5. Sculpted Compact Ming 「一斗三升」 Dougong Capital Crown (removes bulky flat square waffle tray!)
    #    Clean traditional Ludou + 2 tiers of curved Huagong/Nidaogong arms + Sansheng blocks + Ang cantilevers
    b_dougong = MeshBuilder()
    b_dg_wood = MeshBuilder()
    DG_Y = 2.40

    # Ludou (栌斗 — crisp octagonal-chamfered square bearing capital)
    ludou_prof = [(0.001, DG_Y), (0.145, DG_Y), (0.235, DG_Y + 0.115), (0.235, DG_Y + 0.165), (0.001, DG_Y + 0.165)]
    g_ludou = make_octagonal_pillar(ludou_prof, segs=4, uv_v_scale=1.2)
    add_transformed(b_dougong, g_ludou, mat_rot_y(math.pi / 4.0), occ_pillar, floor_y=0.0, is_movable=True)

    # Two refined tiers of curved bracket arms (华拱 / 瓜子拱 / 泥道拱) + Sansheng blocks (散斗)
    for dy, span, arm_w, arm_h in [
        (0.165, 0.66, 0.072, 0.082),
        (0.285, 0.92, 0.066, 0.078),
    ]:
        for ang in [0.0, math.pi / 2.0]:
            hspan = span * 0.5
            g_arm_poly = [
                ( arm_h * 0.5, -hspan),
                ( arm_h * 0.5,  hspan),
                (-arm_h * 0.05, hspan),
                (-arm_h * 0.5,  hspan - 0.075),
                (-arm_h * 0.5, -hspan + 0.075),
                (-arm_h * 0.05,-hspan),
            ]
            g_arm = make_extruded_profile(g_arm_poly, arm_w, uv_scale=1.8, bevel=0.006)
            M_arm = mat_rot_y(ang) @ mat_translate(0.0, DG_Y + dy, 0.0)
            add_transformed(b_dougong, g_arm, M_arm, occ_pillar, floor_y=0.0, is_movable=True)
            for z_blk in [-hspan + 0.055, 0.0, hspan - 0.055]:
                g_sb = make_beveled_box(0.088, 0.058, 0.088, bevel=0.009)
                add_transformed(
                    b_dg_wood if z_blk != 0 else b_dougong,
                    g_sb,
                    M_arm @ mat_translate(0.0, arm_h * 0.76, z_blk),
                    occ_pillar,
                    floor_y=0.0,
                    is_movable=True
                )

    # Four graceful inclined Ming Ang lever cantilevers (斜昂挑檐 — true structural silhouette, zero flat box tray!)
    for ang in [0.0, math.pi / 2.0, math.pi, 1.5 * math.pi]:
        ang_poly = [
            ( 0.042, -0.22),
            ( 0.036,  0.46),
            (-0.024,  0.58),
            (-0.048,  0.48),
            (-0.038, -0.22),
        ]
        g_ang = make_extruded_profile(ang_poly, 0.058, uv_scale=1.8, bevel=0.006)
        M_ang = mat_rot_y(ang + math.pi / 4.0) @ mat_translate(0.0, DG_Y + 0.37, 0.0) @ mat_rot_x(-0.18)
        add_transformed(b_dg_wood, g_ang, M_ang, occ_pillar, floor_y=0.0, is_movable=True)

    # Central finial tie-block (脊瓜柱顶斗) crowning the capital cleanly
    g_top_cap = make_beveled_box(0.24, 0.078, 0.24, bevel=0.012)
    add_transformed(b_dougong, g_top_cap, mat_translate(0.0, DG_Y + 0.42, 0.0), occ_pillar, floor_y=0.0, is_movable=True)

    nodes["Dougong_Crown"] = {"mat": 4, "builder": b_dougong, "meta": {"kind": "crown"}}
    nodes["Dougong_HardwoodAccent"] = {"mat": 2, "builder": b_dg_wood, "meta": {"kind": "crown"}}

    return nodes


def export_glb(nodes, out_path):
    bin_chunks = bytearray()
    buffer_views = []
    accessors = []
    meshes = []
    gltf_nodes = []

    def append_bytes(raw_bytes, target=None):
        # 4-byte align
        while len(bin_chunks) % 4 != 0:
            bin_chunks.append(0)
        offset = len(bin_chunks)
        bin_chunks.extend(raw_bytes)
        bv = {"buffer": 0, "byteOffset": offset, "byteLength": len(raw_bytes)}
        if target is not None:
            bv["target"] = target
        bv_idx = len(buffer_views)
        buffer_views.append(bv)
        return bv_idx

    materials = [
        {"name": "Aged_Nanmu_Timber", "pbrMetallicRoughness": {"baseColorFactor": [0.46, 0.25, 0.14, 1.0], "metallicFactor": 0.04, "roughnessFactor": 0.54}},
        {"name": "Carved_Bluestone",  "pbrMetallicRoughness": {"baseColorFactor": [0.36, 0.40, 0.45, 1.0], "metallicFactor": 0.06, "roughnessFactor": 0.78}},
        {"name": "Aged_Hardwood_Wedge","pbrMetallicRoughness": {"baseColorFactor": [0.30, 0.16, 0.09, 1.0], "metallicFactor": 0.02, "roughnessFactor": 0.62}},
        {"name": "Mortise_Cavity",    "pbrMetallicRoughness": {"baseColorFactor": [0.10, 0.06, 0.04, 1.0], "metallicFactor": 0.02, "roughnessFactor": 0.92}},
        {"name": "Vermilion_Dougong", "pbrMetallicRoughness": {"baseColorFactor": [0.55, 0.18, 0.14, 1.0], "metallicFactor": 0.04, "roughnessFactor": 0.48}},
    ]

    total_tris = 0
    total_verts = 0

    for name, info in nodes.items():
        built = info["builder"].build()
        if built is None:
            continue
        P, N, UV, C, I = built
        total_verts += len(P)
        total_tris += len(I) // 3

        bv_p = append_bytes(P.tobytes(), 34962)
        bv_n = append_bytes(N.tobytes(), 34962)
        bv_u = append_bytes(UV.tobytes(), 34962)
        bv_c = append_bytes(C.tobytes(), 34962)
        bv_i = append_bytes(I.tobytes(), 34963)

        acc_p = len(accessors)
        accessors.append({
            "bufferView": bv_p, "componentType": 5126, "count": len(P), "type": "VEC3",
            "min": P.min(axis=0).tolist(), "max": P.max(axis=0).tolist()
        })
        acc_n = len(accessors)
        accessors.append({"bufferView": bv_n, "componentType": 5126, "count": len(N), "type": "VEC3"})
        acc_u = len(accessors)
        accessors.append({"bufferView": bv_u, "componentType": 5126, "count": len(UV), "type": "VEC2"})
        acc_c = len(accessors)
        accessors.append({"bufferView": bv_c, "componentType": 5126, "count": len(C), "type": "VEC3"})
        acc_i = len(accessors)
        accessors.append({"bufferView": bv_i, "componentType": 5125, "count": len(I), "type": "SCALAR"})

        mesh_idx = len(meshes)
        meshes.append({
            "name": name,
            "primitives": [{
                "attributes": {"POSITION": acc_p, "NORMAL": acc_n, "TEXCOORD_0": acc_u, "COLOR_0": acc_c},
                "indices": acc_i,
                "material": info["mat"]
            }]
        })
        gltf_nodes.append({
            "name": name,
            "mesh": mesh_idx,
            "extras": info["meta"]
        })

    while len(bin_chunks) % 4 != 0:
        bin_chunks.append(0)

    gltf = {
        "asset": {"version": "2.0", "generator": "Wudang Twelve-Beams AO Baker (Python)"},
        "scene": 0,
        "scenes": [{"name": "Wudang_TwelveBeams", "nodes": list(range(len(gltf_nodes)))}],
        "nodes": gltf_nodes,
        "meshes": meshes,
        "materials": materials,
        "accessors": accessors,
        "bufferViews": buffer_views,
        "buffers": [{"byteLength": len(bin_chunks)}]
    }

    json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(json_bytes) % 4 != 0:
        json_bytes += b" "

    total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_chunks)
    Path(out_path).parent.mkdir(parents=True, exist_ok=True)
    with open(out_path, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, total_len))          # glTF header
        f.write(struct.pack("<II", len(json_bytes), 0x4E4F534A))        # JSON chunk
        f.write(json_bytes)
        f.write(struct.pack("<II", len(bin_chunks), 0x004E4942))        # BIN chunk
        f.write(bin_chunks)

    print(f"EXPORTED {out_path}: {os.path.getsize(out_path)/1024:.1f} KB | nodes={len(gltf_nodes)} | verts={total_verts} | tris={total_tris}")


if __name__ == "__main__":
    nodes = build_scene_nodes()
    export_glb(nodes, OUT_PATH)
