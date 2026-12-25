#!/usr/bin/env python3
"""
Reusable 100% Procedural Python/NumPy 3D Organic Sculpting & glTF 2.0 (.glb) Baking Library
for 《青云问道 · 武当》 (wudang-qingyun).

Techniques:
- Vectorized Naive Surface Nets iso-surface extraction on 3D SDF fields
- Inigo Quilez polynomial smooth min/max (smin/smax), capsules, ellipsoids, cones, tori, boxes
- Newton-Raphson surface projection onto exact SDF(p) = 0 + Taubin non-shrinking Laplacian smoothing
- Exact analytical central-difference SDF gradient normals (zero voxel faceting)
- 6-sample Inigo Quilez SDF Ambient Occlusion + ridge curvature baking into COLOR_0 / TEXCOORD_1
- Rotation-Minimizing (Bishop) Frame lofted tubes, tapered dragon/serpent scales, & calligraphic ribbons
- Multi-node glTF 2.0 binary (.glb) writer compatible with Three.js GLTFLoader & standard 3D viewers.
"""
import json
import math
import struct
from pathlib import Path
import numpy as np


# ==============================================================================
# 1. VECTORIZED 3D SDF PRIMITIVES & BOOLEAN OPERATORS (Inigo Quilez)
# ==============================================================================

def smin(a, b, k):
    """Quadratic polynomial smooth minimum (organic blending)."""
    if k <= 1e-8:
        return np.minimum(a, b)
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0.0, 1.0)
    return b * (1.0 - h) + a * h - k * h * (1.0 - h)


def smin_blend(a, b, k):
    """Returns (dist, h) where h in [0, 1] is weight of 'a' (for smooth color/material blending)."""
    if k <= 1e-8:
        h = (a < b).astype(np.float32)
        return np.minimum(a, b), h
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0.0, 1.0)
    d = b * (1.0 - h) + a * h - k * h * (1.0 - h)
    return d, h


def smax(a, b, k):
    """Smooth maximum (smooth intersection / smooth subtraction when used with -b)."""
    return -smin(-a, -b, k)


def sd_sphere(p, c, r):
    d = p - np.asarray(c, dtype=np.float32)
    return np.sqrt(np.sum(d * d, axis=-1) + 1e-12) - float(r)


def sd_ellipsoid(p, c, r):
    """Accurate IQ approximate ellipsoid SDF."""
    q = p - np.asarray(c, dtype=np.float32)
    rv = np.asarray(r, dtype=np.float32)
    k0 = np.sqrt(np.sum((q / rv) ** 2, axis=-1) + 1e-12)
    k1 = np.sqrt(np.sum((q / (rv * rv)) ** 2, axis=-1) + 1e-12)
    return k0 * (k0 - 1.0) / np.maximum(k1, 1e-6)


def sd_rotated_ellipsoid(p, c, r, rx=0.0, ry=0.0, rz=0.0):
    q = p - np.asarray(c, dtype=np.float32)
    if rx != 0.0 or ry != 0.0 or rz != 0.0:
        M = euler_matrix_inv(rx, ry, rz)
        q = q @ M.T
    rv = np.asarray(r, dtype=np.float32)
    k0 = np.sqrt(np.sum((q / rv) ** 2, axis=-1) + 1e-12)
    k1 = np.sqrt(np.sum((q / (rv * rv)) ** 2, axis=-1) + 1e-12)
    return k0 * (k0 - 1.0) / np.maximum(k1, 1e-6)


def sd_capsule(p, a, b, r):
    a = np.asarray(a, dtype=np.float32)
    b = np.asarray(b, dtype=np.float32)
    pa = p - a
    ba = b - a
    baba = float(np.dot(ba, ba))
    h = np.clip(np.sum(pa * ba, axis=-1) / max(baba, 1e-8), 0.0, 1.0)
    diff = pa - h[..., None] * ba
    return np.sqrt(np.sum(diff * diff, axis=-1) + 1e-12) - float(r)


def sd_round_cone(p, a, b, r1, r2):
    """Exact tapered capsule (cone with spherical end caps)."""
    a = np.asarray(a, dtype=np.float32)
    b = np.asarray(b, dtype=np.float32)
    ba = b - a
    l2 = float(np.dot(ba, ba))
    if l2 < 1e-9:
        return sd_sphere(p, a, max(r1, r2))
    rr = float(r1 - r2)
    a2 = l2 - rr * rr
    il2 = 1.0 / l2
    pa = p - a
    y = np.sum(pa * ba, axis=-1)
    z = y - l2
    x_vec = pa * l2 - ba * y[..., None]
    x2 = np.sum(x_vec * x_vec, axis=-1)
    y2 = y * y * l2
    z2 = z * z * l2
    k = np.sign(rr) * rr * rr * x2
    if a2 <= 1e-6:
        # Degenerate cone (sphere dominates)
        return np.minimum(sd_sphere(p, a, r1), sd_sphere(p, b, r2))
    c1 = np.sign(z) * a2 * z2 > k
    c2 = np.sign(y) * a2 * y2 < k
    d_mid = (np.sqrt(np.maximum(x2 * a2 * il2, 0.0)) + y * rr) * il2 - r1
    d_b = np.sqrt(np.maximum(x2 + z2, 0.0)) * il2 - r2
    d_a = np.sqrt(np.maximum(x2 + y2, 0.0)) * il2 - r1
    return np.where(c1, d_b, np.where(c2, d_a, d_mid))


def sd_box(p, c, b, rad=0.0):
    q = np.abs(p - np.asarray(c, dtype=np.float32)) - np.asarray(b, dtype=np.float32)
    outside = np.sqrt(np.sum(np.maximum(q, 0.0) ** 2, axis=-1) + 1e-12)
    inside = np.minimum(np.maximum(q[..., 0], np.maximum(q[..., 1], q[..., 2])), 0.0)
    return outside + inside - float(rad)


def sd_torus(p, c, R, r, axis='z'):
    q = p - np.asarray(c, dtype=np.float32)
    if axis == 'z':
        qx = np.sqrt(q[..., 0] ** 2 + q[..., 1] ** 2 + 1e-12) - R
        qy = q[..., 2]
    elif axis == 'y':
        qx = np.sqrt(q[..., 0] ** 2 + q[..., 2] ** 2 + 1e-12) - R
        qy = q[..., 1]
    else:
        qx = np.sqrt(q[..., 1] ** 2 + q[..., 2] ** 2 + 1e-12) - R
        qy = q[..., 0]
    return np.sqrt(qx * qx + qy * qy + 1e-12) - r


def sd_polyline_tapered(p, pts, radii, k_smooth=0.0):
    """Smooth union of tapered round cones along a 3D polyline."""
    pts = np.asarray(pts, dtype=np.float32)
    radii = np.asarray(radii, dtype=np.float32)
    d = sd_round_cone(p, pts[0], pts[1], float(radii[0]), float(radii[1]))
    for i in range(1, len(pts) - 1):
        di = sd_round_cone(p, pts[i], pts[i + 1], float(radii[i]), float(radii[i + 1]))
        d = smin(d, di, k_smooth) if k_smooth > 1e-6 else np.minimum(d, di)
    return d


def euler_matrix_inv(rx, ry, rz):
    """Inverse XYZ Euler rotation matrix (rotates query point into local frame)."""
    cx, sx = math.cos(-rx), math.sin(-rx)
    cy, sy = math.cos(-ry), math.sin(-ry)
    cz, sz = math.cos(-rz), math.sin(-rz)
    Rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]], dtype=np.float32)
    Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]], dtype=np.float32)
    Rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]], dtype=np.float32)
    return (Rx @ Ry @ Rz).astype(np.float32)


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0 + 1e-12), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def catmull_rom_chain(ctrl_pts, samples_per_seg=12, closed=False):
    """Evaluate smooth centripetal-like Catmull-Rom spline through 3D control points."""
    pts = np.asarray(ctrl_pts, dtype=np.float64)
    n = len(pts)
    if n < 2:
        return pts.astype(np.float32)
    if closed:
        ext = np.vstack([pts[-1:], pts, pts[:2]])
        seg_count = n
    else:
        p0 = 2.0 * pts[0] - pts[1]
        pn = 2.0 * pts[-1] - pts[-2]
        ext = np.vstack([p0[None], pts, pn[None]])
        seg_count = n - 1
    out = []
    for i in range(seg_count):
        P0, P1, P2, P3 = ext[i], ext[i + 1], ext[i + 2], ext[i + 3]
        ts = np.linspace(0.0, 1.0, samples_per_seg, endpoint=(i == seg_count - 1 and not closed))
        t2 = ts * ts
        t3 = t2 * ts
        seg = 0.5 * (
            (2.0 * P1)
            + (-P0 + P2) * ts[:, None]
            + (2.0 * P0 - 5.0 * P1 + 4.0 * P2 - P3) * t2[:, None]
            + (-P0 + 3.0 * P1 - 3.0 * P2 + P3) * t3[:, None]
        )
        out.append(seg)
    return np.vstack(out).astype(np.float32)


def sample_curve_arclength(pts, count):
    """Resample 3D polyline uniformly by arc length."""
    pts = np.asarray(pts, dtype=np.float64)
    diffs = np.diff(pts, axis=0)
    lens = np.sqrt(np.sum(diffs * diffs, axis=1))
    cum = np.concatenate([[0.0], np.cumsum(lens)])
    total = cum[-1]
    if total < 1e-9:
        return np.repeat(pts[:1], count, axis=0).astype(np.float32), np.linspace(0.0, 1.0, count, dtype=np.float32)
    s = np.linspace(0.0, total, count)
    out = np.column_stack([np.interp(s, cum, pts[:, k]) for k in range(3)])
    u = (s / total).astype(np.float32)
    return out.astype(np.float32), u


def compute_rmf_frames(pts, init_up=None):
    """
    Rotation-Minimizing (Bishop / Parallel-Transport) Frames along a 3D curve.
    Zero twisting singularities even when the curve loops vertically!
    Returns (T, N, B) arrays of shape (M, 3).
    """
    pts = np.asarray(pts, dtype=np.float64)
    M = len(pts)
    T = np.zeros((M, 3), dtype=np.float64)
    T[0] = pts[1] - pts[0]
    T[-1] = pts[-1] - pts[-2]
    if M > 2:
        T[1:-1] = pts[2:] - pts[:-2]
    T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-12)

    N = np.zeros((M, 3), dtype=np.float64)
    B = np.zeros((M, 3), dtype=np.float64)
    ref = np.array([0.0, 1.0, 0.0], dtype=np.float64) if init_up is None else np.asarray(init_up, dtype=np.float64)
    if abs(np.dot(ref, T[0])) > 0.92:
        ref = np.array([1.0, 0.0, 0.0], dtype=np.float64)
    N[0] = ref - np.dot(ref, T[0]) * T[0]
    N[0] /= max(np.linalg.norm(N[0]), 1e-12)
    B[0] = np.cross(T[0], N[0])

    for i in range(1, M):
        v = np.cross(T[i - 1], T[i])
        s = np.linalg.norm(v)
        if s < 1e-8:
            N[i] = N[i - 1]
        else:
            axis = v / s
            c = np.clip(np.dot(T[i - 1], T[i]), -1.0, 1.0)
            angle = math.atan2(s, c)
            # Rodrigues rotation of N[i-1] around axis by angle
            ni = N[i - 1]
            N[i] = ni * math.cos(angle) + np.cross(axis, ni) * math.sin(angle) + axis * np.dot(axis, ni) * (1.0 - math.cos(angle))
        N[i] -= np.dot(N[i], T[i]) * T[i]
        N[i] /= max(np.linalg.norm(N[i]), 1e-12)
        B[i] = np.cross(T[i], N[i])

    return T.astype(np.float32), N.astype(np.float32), B.astype(np.float32)


# ==============================================================================
# 2. VECTORIZED NAIVE SURFACE NETS + NEWTON PROJECTION + TAUBIN SMOOTHING + AO
# ==============================================================================

def evaluate_sdf_batched(sdf_fn, pts, batch_size=262144):
    """Evaluate SDF function in memory-safe vectorized chunks."""
    n = len(pts)
    out = np.empty(n, dtype=np.float32)
    for s in range(0, n, batch_size):
        e = min(s + batch_size, n)
        out[s:e] = sdf_fn(pts[s:e]).astype(np.float32, copy=False)
    return out


def sdf_gradient(sdf_fn, pts, eps=0.0025):
    """Central-difference analytical SDF gradient normals."""
    pts = np.asarray(pts, dtype=np.float32)
    ex = np.array([eps, 0.0, 0.0], dtype=np.float32)
    ey = np.array([0.0, eps, 0.0], dtype=np.float32)
    ez = np.array([0.0, 0.0, eps], dtype=np.float32)
    gx = evaluate_sdf_batched(sdf_fn, pts + ex) - evaluate_sdf_batched(sdf_fn, pts - ex)
    gy = evaluate_sdf_batched(sdf_fn, pts + ey) - evaluate_sdf_batched(sdf_fn, pts - ey)
    gz = evaluate_sdf_batched(sdf_fn, pts + ez) - evaluate_sdf_batched(sdf_fn, pts - ez)
    g = np.stack([gx, gy, gz], axis=-1)
    norm = np.sqrt(np.sum(g * g, axis=-1, keepdims=True) + 1e-12)
    return (g / norm).astype(np.float32)


def sdf_ambient_occlusion(sdf_fn, pts, normals, step_scale=0.08, samples=6, strength=1.15):
    """Inigo Quilez 6-sample multi-scale SDF Ambient Occlusion in [0.18, 1.0]."""
    occ = np.zeros(len(pts), dtype=np.float32)
    weight = 1.0
    for i in range(1, samples + 1):
        h = step_scale * (i * 0.72 + (i * i) * 0.14)
        d = evaluate_sdf_batched(sdf_fn, pts + normals * h)
        occ += np.maximum(h - d, 0.0) * weight / max(h, 1e-5)
        weight *= 0.62
    return np.clip(1.0 - occ * strength * 0.36, 0.16, 1.0).astype(np.float32)


def taubin_smooth(verts, tris, iters=3, lam=0.45, mu=-0.47):
    """Vectorized non-shrinking Taubin Laplacian mesh smoothing."""
    v = verts.astype(np.float64, copy=True)
    n_v = len(v)
    i0, i1, i2 = tris[:, 0], tris[:, 1], tris[:, 2]
    src = np.concatenate([i0, i1, i1, i2, i2, i0])
    dst = np.concatenate([i1, i0, i2, i1, i0, i2])
    deg = np.bincount(src, minlength=n_v).astype(np.float64)
    deg = np.maximum(deg, 1.0)[:, None]
    for _ in range(iters):
        for w in (lam, mu):
            acc = np.zeros_like(v)
            for k in range(3):
                acc[:, k] = np.bincount(src, weights=v[dst, k], minlength=n_v)
            avg = acc / deg
            v = v + w * (avg - v)
    return v.astype(np.float32)


def extract_surface_nets(
    sdf_fn,
    bmin,
    bmax,
    res=(88, 88, 88),
    newton_steps=3,
    taubin_iters=2,
    ao_scale=0.10,
    ao_strength=1.15,
    uv_fn=None,
    color_fn=None,
    mask_fn=None,
):
    """
    Fast vectorized Naive Surface Nets iso-surface extraction + Newton projection +
    Taubin smoothing + exact analytical SDF normals + IQ SDF AO baking.
    Returns a MeshData dict: positions, normals, uvs, uv1s, colors, indices.
    """
    bmin = np.asarray(bmin, dtype=np.float32)
    bmax = np.asarray(bmax, dtype=np.float32)
    if isinstance(res, int):
        nx = ny = nz = res
    else:
        nx, ny, nz = int(res[0]), int(res[1]), int(res[2])

    xs = np.linspace(bmin[0], bmax[0], nx, dtype=np.float32)
    ys = np.linspace(bmin[1], bmax[1], ny, dtype=np.float32)
    zs = np.linspace(bmin[2], bmax[2], nz, dtype=np.float32)
    dx = float(xs[1] - xs[0])
    dy = float(ys[1] - ys[0])
    dz = float(zs[1] - zs[0])
    cell_size = np.array([dx, dy, dz], dtype=np.float32)

    gx, gy, gz = np.meshgrid(xs, ys, zs, indexing='ij')
    grid_pts = np.stack([gx, gy, gz], axis=-1).reshape(-1, 3)
    vals = evaluate_sdf_batched(sdf_fn, grid_pts).reshape(nx, ny, nz)

    # 8 corners of every cell (nx-1, ny-1, nz-1)
    c000 = vals[:-1, :-1, :-1]
    c100 = vals[1:, :-1, :-1]
    c010 = vals[:-1, 1:, :-1]
    c110 = vals[1:, 1:, :-1]
    c001 = vals[:-1, :-1, 1:]
    c101 = vals[1:, :-1, 1:]
    c011 = vals[:-1, 1:, 1:]
    c111 = vals[1:, 1:, 1:]

    corners = np.stack([c000, c100, c010, c110, c001, c101, c011, c111], axis=-1)
    inside_cnt = np.sum(corners < 0.0, axis=-1)
    active_mask = (inside_cnt > 0) & (inside_cnt < 8)
    ai, aj, ak = np.nonzero(active_mask)
    if len(ai) == 0:
        raise ValueError("SDF surface is empty within bounding box!")

    # Map active cell (i, j, k) -> vertex index
    cell_to_v = np.full((nx - 1, ny - 1, nz - 1), -1, dtype=np.int32)
    cell_to_v[ai, aj, ak] = np.arange(len(ai), dtype=np.int32)

    # 12 cube edges (local corner index pairs + local offsets)
    corner_offs = np.array([
        [0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0],
        [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1],
    ], dtype=np.float32)
    edges = [
        (0, 1), (2, 3), (4, 5), (6, 7),
        (0, 2), (1, 3), (4, 6), (5, 7),
        (0, 4), (1, 5), (2, 6), (3, 7),
    ]
    ac = corners[ai, aj, ak]  # (M, 8)
    pos_acc = np.zeros((len(ai), 3), dtype=np.float32)
    cnt_acc = np.zeros((len(ai), 1), dtype=np.float32)
    for e0, e1 in edges:
        v0 = ac[:, e0]
        v1 = ac[:, e1]
        cross = (v0 < 0.0) != (v1 < 0.0)
        if not np.any(cross):
            continue
        t = np.zeros_like(v0)
        denom = v0[cross] - v1[cross]
        t[cross] = np.clip(v0[cross] / np.where(np.abs(denom) > 1e-8, denom, 1e-8), 0.0, 1.0)
        p_edge = corner_offs[e0] + t[:, None] * (corner_offs[e1] - corner_offs[e0])
        pos_acc[cross] += p_edge[cross]
        cnt_acc[cross] += 1.0

    local_pos = pos_acc / np.maximum(cnt_acc, 1.0)
    verts = bmin[None, :] + (np.stack([ai, aj, ak], axis=-1).astype(np.float32) + local_pos) * cell_size[None, :]

    # Generate quads for every sign-changing interior grid edge along X, Y, Z
    # Edge along X: connects grid vertices (i, j, k) and (i+1, j, k), surrounded by 4 cells:
    # (i, j-1, k-1), (i, j, k-1), (i, j, k), (i, j-1, k)
    quads = []

    def add_axis_quads(vA, vB, c_cells):
        cross = (vA < 0.0) != (vB < 0.0)
        if not np.any(cross):
            return
        q0 = c_cells[0][cross]
        q1 = c_cells[1][cross]
        q2 = c_cells[2][cross]
        q3 = c_cells[3][cross]
        valid = (q0 >= 0) & (q1 >= 0) & (q2 >= 0) & (q3 >= 0)
        if not np.any(valid):
            return
        q0, q1, q2, q3 = q0[valid], q1[valid], q2[valid], q3[valid]
        flip = (vA[cross][valid] >= 0.0)  # outward orientation (CCW when looking from outside)
        # When vA < 0 (inside) and vB >= 0 (outside), +axis points outward
        q = np.stack([q0, q1, q2, q3], axis=-1)
        q_rev = np.stack([q0, q3, q2, q1], axis=-1)
        quads.append(np.where(flip[:, None], q_rev, q))

    # X-edges: i in [0..nx-2], j in [1..ny-2], k in [1..nz-2]
    # Looking from +X toward -X, CCW around +X axis is (j-1,k-1) -> (j,k-1) -> (j,k) -> (j-1,k)
    add_axis_quads(
        vals[:-1, 1:-1, 1:-1], vals[1:, 1:-1, 1:-1],
        (cell_to_v[:, :-1, :-1], cell_to_v[:, 1:, :-1], cell_to_v[:, 1:, 1:], cell_to_v[:, :-1, 1:])
    )
    # Y-edges: i in [1..nx-2], j in [0..ny-2], k in [1..nz-2]
    # Looking from +Y toward -Y, CCW around +Y axis is (i-1,k-1) -> (i-1,k) -> (i,k) -> (i,k-1)
    add_axis_quads(
        vals[1:-1, :-1, 1:-1], vals[1:-1, 1:, 1:-1],
        (cell_to_v[:-1, :, :-1], cell_to_v[:-1, :, 1:], cell_to_v[1:, :, 1:], cell_to_v[1:, :, :-1])
    )
    # Z-edges: i in [1..nx-2], j in [1..ny-2], k in [0..nz-2]
    # Looking from +Z toward -Z, CCW around +Z axis is (i-1,j-1) -> (i,j-1) -> (i,j) -> (i-1,j)
    add_axis_quads(
        vals[1:-1, 1:-1, :-1], vals[1:-1, 1:-1, 1:],
        (cell_to_v[:-1, :-1, :], cell_to_v[1:, :-1, :], cell_to_v[1:, 1:, :], cell_to_v[:-1, 1:, :])
    )

    all_quads = np.vstack(quads).astype(np.int32)
    # Split each quad along shorter diagonal for crisp curvature
    d02 = np.sum((verts[all_quads[:, 0]] - verts[all_quads[:, 2]]) ** 2, axis=-1)
    d13 = np.sum((verts[all_quads[:, 1]] - verts[all_quads[:, 3]]) ** 2, axis=-1)
    use02 = d02 <= d13
    t1 = np.where(use02[:, None], all_quads[:, [0, 1, 2]], all_quads[:, [0, 1, 3]])
    t2 = np.where(use02[:, None], all_quads[:, [0, 2, 3]], all_quads[:, [1, 2, 3]])
    tris = np.vstack([t1, t2]).astype(np.uint32)

    # Taubin smooth then Newton-project onto exact SDF = 0
    if taubin_iters > 0:
        verts = taubin_smooth(verts, tris, iters=taubin_iters, lam=0.42, mu=-0.44)

    eps_g = max(min(dx, dy, dz) * 0.22, 0.0012)
    max_step = max(dx, dy, dz) * 0.85
    for _ in range(newton_steps):
        f = evaluate_sdf_batched(sdf_fn, verts)
        n = sdf_gradient(sdf_fn, verts, eps=eps_g)
        step = np.clip(f, -max_step, max_step)
        verts = verts - step[:, None] * n

    if taubin_iters > 0:
        # One final micro-smooth + micro-project eliminates tiny creases
        verts = taubin_smooth(verts, tris, iters=1, lam=0.28, mu=-0.29)
        f = evaluate_sdf_batched(sdf_fn, verts)
        n = sdf_gradient(sdf_fn, verts, eps=eps_g)
        verts = verts - np.clip(f, -max_step * 0.5, max_step * 0.5)[:, None] * n

    # Exact analytical SDF normals (smooth, artifact-free!)
    normals = sdf_gradient(sdf_fn, verts, eps=eps_g)

    # Verify winding matches analytical SDF outward normals; flip globally if inverted
    v0, v1, v2 = verts[tris[:, 0]], verts[tris[:, 1]], verts[tris[:, 2]]
    fn = np.cross(v1 - v0, v2 - v0)
    an = normals[tris[:, 0]] + normals[tris[:, 1]] + normals[tris[:, 2]]
    if float(np.mean(np.sum(fn * an, axis=-1))) < 0.0:
        tris = tris[:, [0, 2, 1]].copy()

    # Bake IQ multi-scale SDF Ambient Occlusion
    ao = sdf_ambient_occlusion(sdf_fn, verts, normals, step_scale=ao_scale, samples=6, strength=ao_strength)

    # Estimate subtle ridge/convexity curvature from local SDF Laplacian
    f_c = evaluate_sdf_batched(sdf_fn, verts)
    f_out = evaluate_sdf_batched(sdf_fn, verts + normals * (ao_scale * 0.45))
    f_in = evaluate_sdf_batched(sdf_fn, verts - normals * (ao_scale * 0.45))
    # For convex ridge, moving outward increases SDF faster than moving inward decreases it, wait:
    # actually average of neighbor normals vs center or Laplacian = (f_out + f_in - 2*f_c)
    ridge = np.clip(0.5 + (f_out + f_in - 2.0 * f_c) / (ao_scale * 0.35 + 1e-6), 0.0, 1.0).astype(np.float32)

    if uv_fn is not None:
        uvs = np.asarray(uv_fn(verts, normals), dtype=np.float32)
    else:
        # Clean cylindrical/spherical fallback UVs
        span = np.maximum(bmax - bmin, 1e-4)
        u = np.arctan2(verts[:, 0] - 0.5 * (bmin[0] + bmax[0]), verts[:, 2] - 0.5 * (bmin[2] + bmax[2])) / (2.0 * math.pi) + 0.5
        v = np.clip((verts[:, 1] - bmin[1]) / span[1], 0.0, 1.0)
        uvs = np.stack([u, v], axis=-1).astype(np.float32)

    mask = np.asarray(mask_fn(verts, normals, ao), dtype=np.float32) if mask_fn is not None else ridge
    uv1s = np.stack([ao, mask], axis=-1).astype(np.float32)

    if color_fn is not None:
        colors = np.clip(np.asarray(color_fn(verts, normals, ao), dtype=np.float32), 0.0, 1.0)
    else:
        colors = np.stack([ao, ao, ao], axis=-1).astype(np.float32)

    return {
        "positions": verts.astype(np.float32),
        "normals": normals.astype(np.float32),
        "uvs": uvs.astype(np.float32),
        "uv1s": uv1s.astype(np.float32),
        "colors": colors.astype(np.float32),
        "indices": tris.astype(np.uint32),
    }


# ==============================================================================
# 3. PARAMETRIC HIGH-CRAFT MESH BUILDERS (SWEPT TUBES, RIBBONS, SHELLS)
# ==============================================================================

def compute_smooth_normals(verts, tris):
    """Area-weighted smooth vertex normals."""
    v = verts.astype(np.float64)
    n = np.zeros_like(v)
    v0, v1, v2 = v[tris[:, 0]], v[tris[:, 1]], v[tris[:, 2]]
    fn = np.cross(v1 - v0, v2 - v0)
    np.add.at(n, tris[:, 0], fn)
    np.add.at(n, tris[:, 1], fn)
    np.add.at(n, tris[:, 2], fn)
    l = np.sqrt(np.sum(n * n, axis=-1, keepdims=True) + 1e-12)
    return (n / l).astype(np.float32)


def make_swept_tube(
    curve_pts,
    radial_segs=28,
    profile_fn=None,
    color_fn=None,
    uv1_fn=None,
    init_up=None,
    cap_start=True,
    cap_end=True,
):
    """
    Sweep a custom cross-section along a 3D curve using Rotation-Minimizing Frames.
    profile_fn(u, theta) -> (r_N, r_B) local offsets along N and B axes.
    Great for muscular coiled serpents with dorsal ridges/scales, pine branches,
    tapered fluffy tails, Daoist sashes, and Qi ribbons!
    """
    pts = np.asarray(curve_pts, dtype=np.float32)
    M = len(pts)
    T, N, B = compute_rmf_frames(pts, init_up=init_up)

    diffs = np.diff(pts, axis=0)
    lens = np.sqrt(np.sum(diffs * diffs, axis=1))
    cum = np.concatenate([[0.0], np.cumsum(lens)])
    u_arr = (cum / max(cum[-1], 1e-8)).astype(np.float32)

    S = radial_segs + 1  # duplicate seam column for clean UV wrap
    thetas = np.linspace(0.0, 2.0 * math.pi, S, dtype=np.float32)
    UU, TT = np.meshgrid(u_arr, thetas, indexing='ij')  # (M, S)

    if profile_fn is None:
        rN = 0.1 * np.cos(TT)
        rB = 0.1 * np.sin(TT)
    else:
        rN, rB = profile_fn(UU, TT)

    pos = pts[:, None, :] + rN[:, :, None] * N[:, None, :] + rB[:, :, None] * B[:, None, :]
    uvs = np.stack([UU, TT / (2.0 * math.pi)], axis=-1).astype(np.float32)

    pos_flat = pos.reshape(-1, 3).astype(np.float32)
    uv_flat = uvs.reshape(-1, 2).astype(np.float32)

    tris = []
    for i in range(M - 1):
        r0 = i * S
        r1 = (i + 1) * S
        for j in range(radial_segs):
            a = r0 + j
            b = r0 + j + 1
            c = r1 + j
            d = r1 + j + 1
            tris.append((a, c, b))
            tris.append((b, c, d))

    extra_pos = []
    extra_uv = []
    base_v = len(pos_flat)
    if cap_start:
        extra_pos.append(pts[0])
        extra_uv.append([0.0, 0.5])
        c_idx = base_v
        base_v += 1
        for j in range(radial_segs):
            tris.append((c_idx, j, j + 1))
    if cap_end:
        extra_pos.append(pts[-1])
        extra_uv.append([1.0, 0.5])
        c_idx = base_v
        base_v += 1
        r_last = (M - 1) * S
        for j in range(radial_segs):
            tris.append((c_idx, r_last + j + 1, r_last + j))

    if extra_pos:
        pos_flat = np.vstack([pos_flat, np.asarray(extra_pos, dtype=np.float32)])
        uv_flat = np.vstack([uv_flat, np.asarray(extra_uv, dtype=np.float32)])

    tris = np.asarray(tris, dtype=np.uint32)
    normals = compute_smooth_normals(pos_flat, tris)
    # Check outward orientation relative to centerline
    ring_centers = np.repeat(pts, S, axis=0)
    radial_vec = pos_flat[:M * S] - ring_centers
    if float(np.mean(np.sum(radial_vec * normals[:M * S], axis=-1))) < 0.0:
        tris = tris[:, [0, 2, 1]].copy()
        normals = -normals

    if color_fn is not None:
        colors = np.clip(np.asarray(color_fn(pos_flat, normals, uv_flat), dtype=np.float32), 0.0, 1.0)
    else:
        colors = np.ones((len(pos_flat), 3), dtype=np.float32)

    if uv1_fn is not None:
        uv1s = np.asarray(uv1_fn(pos_flat, normals, uv_flat), dtype=np.float32)
    else:
        uv1s = np.ones((len(pos_flat), 2), dtype=np.float32)

    return {
        "positions": pos_flat.astype(np.float32),
        "normals": normals.astype(np.float32),
        "uvs": uv_flat.astype(np.float32),
        "uv1s": uv1s.astype(np.float32),
        "colors": colors.astype(np.float32),
        "indices": tris.astype(np.uint32),
    }


def make_double_sided_ribbon(
    curve_pts,
    width_fn,
    thickness_fn=None,
    twist_fn=None,
    cross_segs=10,
    init_up=None,
    color_fn=None,
    uv1_fn=None,
):
    """
    True 3D volumetric ribbon / flowing Daoist sash / calligraphic Qi stroke with smooth
    elliptical bevel cross-section (never paper-thin 0-thickness backface glitches!).
    """
    pts = np.asarray(curve_pts, dtype=np.float32)

    def prof(UU, TT):
        w = width_fn(UU)
        th = thickness_fn(UU) if thickness_fn is not None else (w * 0.16)
        r_n = w * np.cos(TT)
        r_b = th * np.sin(TT)
        if twist_fn is not None:
            # Rotate the elliptical cross-section within the (N, B) frame.
            # (Previously the twisted frame was computed here but never
            # passed to make_swept_tube, which recomputes its own frames,
            # so twist_fn silently had no effect on the baked geometry.)
            tw = twist_fn(UU)
            ct = np.cos(tw)
            st = np.sin(tw)
            r_n, r_b = r_n * ct - r_b * st, r_n * st + r_b * ct
        return r_n, r_b

    return make_swept_tube(
        pts,
        radial_segs=cross_segs,
        profile_fn=prof,
        color_fn=color_fn,
        uv1_fn=uv1_fn,
        init_up=init_up,
        cap_start=True,
        cap_end=True,
    )


def make_uv_sphere(center, radius, seg_u=28, seg_v=20, color=(1.0, 1.0, 1.0), ao=1.0, mask=0.5, scale=(1.0, 1.0, 1.0)):
    """High-precision UV sphere (for glossy clearcoat eyes, catchlights, medallions)."""
    c = np.asarray(center, dtype=np.float32)
    sc = np.asarray(scale, dtype=np.float32) * float(radius)
    u = np.linspace(0.0, 1.0, seg_u + 1, dtype=np.float32)
    v = np.linspace(0.0, 1.0, seg_v + 1, dtype=np.float32)
    UU, VV = np.meshgrid(u, v, indexing='ij')
    phi = UU * 2.0 * math.pi
    theta = VV * math.pi
    sx = np.sin(theta) * np.cos(phi)
    sy = np.cos(theta)
    sz = np.sin(theta) * np.sin(phi)
    pos = np.stack([sx * sc[0] + c[0], sy * sc[1] + c[1], sz * sc[2] + c[2]], axis=-1).reshape(-1, 3)
    nrm = np.stack([sx / sc[0], sy / sc[1], sz / sc[2]], axis=-1).reshape(-1, 3)
    nrm /= np.maximum(np.linalg.norm(nrm, axis=-1, keepdims=True), 1e-8)
    uvs = np.stack([UU, VV], axis=-1).reshape(-1, 2)
    tris = []
    S = seg_v + 1
    for i in range(seg_u):
        for j in range(seg_v):
            a = i * S + j
            b = (i + 1) * S + j
            c_i = i * S + j + 1
            d = (i + 1) * S + j + 1
            tris.append((a, b, c_i))
            tris.append((b, d, c_i))
    tris = np.asarray(tris, dtype=np.uint32)
    # Check outward normal alignment
    v0, v1, v2 = pos[tris[:, 0]], pos[tris[:, 1]], pos[tris[:, 2]]
    fn = np.cross(v1 - v0, v2 - v0)
    if float(np.mean(np.sum(fn * nrm[tris[:, 0]], axis=-1))) < 0.0:
        tris = tris[:, [0, 2, 1]].copy()
    colors = np.tile(np.asarray(color, dtype=np.float32), (len(pos), 1))
    uv1s = np.tile(np.array([ao, mask], dtype=np.float32), (len(pos), 1))
    return {
        "positions": pos.astype(np.float32),
        "normals": nrm.astype(np.float32),
        "uvs": uvs.astype(np.float32),
        "uv1s": uv1s.astype(np.float32),
        "colors": colors.astype(np.float32),
        "indices": tris,
    }


def merge_meshes(mesh_list):
    """Merge multiple MeshData dicts into a single unified MeshData."""
    pos, nrm, uvs, uv1s, cols, idx = [], [], [], [], [], []
    offset = 0
    for m in mesh_list:
        pos.append(m["positions"])
        nrm.append(m["normals"])
        uvs.append(m["uvs"])
        uv1s.append(m["uv1s"])
        cols.append(m["colors"])
        idx.append(m["indices"].astype(np.uint32) + offset)
        offset += len(m["positions"])
    return {
        "positions": np.vstack(pos).astype(np.float32),
        "normals": np.vstack(nrm).astype(np.float32),
        "uvs": np.vstack(uvs).astype(np.float32),
        "uv1s": np.vstack(uv1s).astype(np.float32),
        "colors": np.vstack(cols).astype(np.float32),
        "indices": np.vstack(idx).astype(np.uint32),
    }


def transform_mesh(mesh, translation=(0, 0, 0), rotation=(0, 0, 0), scale=(1, 1, 1)):
    """Apply scale -> XYZ Euler rotation -> translation to a MeshData copy."""
    rx, ry, rz = rotation
    cx, sx = math.cos(rx), math.sin(rx)
    cy, sy = math.cos(ry), math.sin(ry)
    cz, sz = math.cos(rz), math.sin(rz)
    Rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]], dtype=np.float32)
    Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]], dtype=np.float32)
    Rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]], dtype=np.float32)
    R = (Rz @ Ry @ Rx).astype(np.float32)
    sc = np.asarray(scale, dtype=np.float32)
    tr = np.asarray(translation, dtype=np.float32)
    pos = (mesh["positions"] * sc[None, :]) @ R.T + tr[None, :]
    nrm = (mesh["normals"] / np.where(np.abs(sc) > 1e-6, sc, 1.0)[None, :]) @ R.T
    nrm /= np.maximum(np.linalg.norm(nrm, axis=-1, keepdims=True), 1e-8)
    tris = mesh["indices"].copy()
    if float(sc[0] * sc[1] * sc[2]) < 0.0:
        tris = tris[:, [0, 2, 1]].copy()
    return {
        "positions": pos.astype(np.float32),
        "normals": nrm.astype(np.float32),
        "uvs": mesh["uvs"].copy(),
        "uv1s": mesh["uv1s"].copy(),
        "colors": mesh["colors"].copy(),
        "indices": tris,
    }


def srgb_to_linear(rgb):
    """Convert sRGB [0,1] array or tuple to linear RGB for glTF 2.0 COLOR_0 / baseColorFactor."""
    arr = np.asarray(rgb, dtype=np.float32)
    return np.where(arr <= 0.04045, arr / 12.92, np.power((arr + 0.055) / 1.055, 2.4)).astype(np.float32)


# ==============================================================================
# 4. MULTI-NODE GLTF 2.0 BINARY (.GLB) EXPORTER
# ==============================================================================

def write_glb(out_path, parts, materials):
    """
    Write multi-node glTF 2.0 binary (.glb).
    parts: list of dicts:
      {
        "name": str,
        "mesh": MeshData,
        "material": int,
        "translation": [x, y, z] (optional),
      }
    materials: list of glTF 2.0 material dicts.
    """
    bin_buf = bytearray()
    buffer_views = []
    accessors = []
    meshes = []
    nodes = []

    def append_bytes(raw_bytes, target=None):
        while len(bin_buf) % 4 != 0:
            bin_buf.append(0)
        offset = len(bin_buf)
        bin_buf.extend(raw_bytes)
        bv = {"buffer": 0, "byteOffset": offset, "byteLength": len(raw_bytes)}
        if target is not None:
            bv["target"] = target
        bv_idx = len(buffer_views)
        buffer_views.append(bv)
        return bv_idx

    def add_accessor(arr, comp_type, acc_type, target=None, include_minmax=False):
        raw = np.ascontiguousarray(arr).tobytes()
        bv_idx = append_bytes(raw, target=target)
        acc = {
            "bufferView": bv_idx,
            "componentType": comp_type,
            "count": int(arr.shape[0]),
            "type": acc_type,
        }
        if include_minmax:
            acc["min"] = [float(x) for x in np.min(arr, axis=0)]
            acc["max"] = [float(x) for x in np.max(arr, axis=0)]
        idx = len(accessors)
        accessors.append(acc)
        return idx

    total_tris = 0
    for part in parts:
        m = part["mesh"]
        pos = np.ascontiguousarray(m["positions"], dtype=np.float32)
        nrm = np.ascontiguousarray(m["normals"], dtype=np.float32)
        if not (np.all(np.isfinite(pos)) and np.all(np.isfinite(nrm))):
            raise ValueError(f"Non-finite vertex data in part '{part['name']}'")
        uv0 = np.ascontiguousarray(m["uvs"], dtype=np.float32)
        uv1 = np.ascontiguousarray(m["uv1s"], dtype=np.float32)
        col = np.ascontiguousarray(m["colors"], dtype=np.float32)
        idx = np.ascontiguousarray(m["indices"].reshape(-1), dtype=np.uint32)
        total_tris += len(idx) // 3

        pos_acc = add_accessor(pos, 5126, "VEC3", target=34962, include_minmax=True)
        nrm_acc = add_accessor(nrm, 5126, "VEC3", target=34962)
        uv0_acc = add_accessor(uv0, 5126, "VEC2", target=34962)
        uv1_acc = add_accessor(uv1, 5126, "VEC2", target=34962)
        col_acc = add_accessor(col, 5126, "VEC3", target=34962)

        if len(pos) < 65535:
            idx_acc = add_accessor(idx.astype(np.uint16), 5123, "SCALAR", target=34963)
        else:
            idx_acc = add_accessor(idx, 5125, "SCALAR", target=34963)

        mesh_idx = len(meshes)
        meshes.append({
            "name": part["name"],
            "primitives": [{
                "attributes": {
                    "POSITION": pos_acc,
                    "NORMAL": nrm_acc,
                    "TEXCOORD_0": uv0_acc,
                    "TEXCOORD_1": uv1_acc,
                    "COLOR_0": col_acc,
                },
                "indices": idx_acc,
                "material": int(part.get("material", 0)),
            }],
        })
        node = {"name": part["name"], "mesh": mesh_idx}
        if "translation" in part:
            node["translation"] = [float(x) for x in part["translation"]]
        nodes.append(node)

    # Pad binary chunk to 4-byte boundary
    while len(bin_buf) % 4 != 0:
        bin_buf.append(0)

    gltf = {
        "asset": {"version": "2.0", "generator": "wudang-qingyun procedural sculptor"},
        "scene": 0,
        "scenes": [{"name": "WudangSculpture", "nodes": list(range(len(nodes)))}],
        "nodes": nodes,
        "meshes": meshes,
        "materials": materials,
        "accessors": accessors,
        "bufferViews": buffer_views,
        "buffers": [{"byteLength": len(bin_buf)}],
    }

    json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(json_bytes) % 4 != 0:
        json_bytes += b" "

    total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_buf)
    header = struct.pack("<III", 0x46546C67, 2, total_len)
    json_hdr = struct.pack("<II", len(json_bytes), 0x4E4F534A)
    bin_hdr = struct.pack("<II", len(bin_buf), 0x004E4942)

    out_path = Path(out_path)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with open(out_path, "wb") as f:
        f.write(header)
        f.write(json_hdr)
        f.write(json_bytes)
        f.write(bin_hdr)
        f.write(bin_buf)

    size_kb = out_path.stat().st_size / 1024.0
    print(f"[GLB] Wrote {out_path.name}: {len(parts)} nodes, {total_tris:,} tris, {size_kb:.1f} KB")
    return out_path
