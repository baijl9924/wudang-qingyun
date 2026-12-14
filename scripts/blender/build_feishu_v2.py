#!/usr/bin/env python3
"""
Refine Model #4 in Blender 4.2 LTS: 南岩小飞鼠 · 武当道袍八卦版
(Wudang Red-and-White Giant Flying Squirrel in Tailored Daoist Robe with 3D Taiji-Bagua)

Output: wudang_feishu.glb / .stl / .blend + 4-angle Cycles+OIDN verification render.

Contract Parity with cloud-ip-apparitions.js, ip-shaders.js, and v7-figurine-shop.js:
- Mesh nodes (10 nodes):
    Body_Plush, Wing_Patagium_L, Wing_Patagium_R, Tail_Plume,
    Eyes_Obsidian, Eye_Catchlights, Nose_And_Whiskers,
    Daoist_Robe, Wudang_Charm_Cord, Wudang_Charm_Gold
- Exact glTF coordinate frame: nose at glTF +Z (= Blender -Y), wings +/-X, up glTF +Y (= Blender +Z).
- Exact UV0 contracts:
    Wing_Patagium_L/R: u = span (0 body -> 1 wingtip), v = chord (0 forelimb -> 1 hindlimb)
    Tail_Plume: u = length (0 base -> 1 tip), origin at g2b(0.0, 0.052, -0.445)
- Features:
    * BVH-conformed tailored Wudang indigo-blue Daoist robe (武当青黛交领道袍) with moon-white
      crossed collar lapels (交领右衽), flared forearm sleeves with white cuffs, side wing-slits
      (开衩) leaving patagium wings 100% unobstructed, wide waist sash & flowing back sash tails.
    * High-relief 3D sculpted Back Taiji-Bagua medallion (玄墨八角卦盘 + 锐利阴阳双鱼 + 鎏金八角框
      + 完整立体先天八卦八组卦象 乾☰兑☱离☲震☳巽☴坎☵艮☶坤☷) conformed flush to the robe back!
    * Matching gilded mini Bagua badges stitched on both Daoist sleeves + gilded chest Taiji-Bagua
      clasp at the crossed collar + crimson silk waist/collar cords!
"""
import math
import os
import sys
import numpy as np
import bpy
import bmesh
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, SCRIPT_DIR)

from wudang_blender_lib import (
    g2b,
    b2g,
    clear_scene,
    make_vcol_pbr_material,
    assign_material,
    set_smooth,
    join_objects,
    catmull_rom,
    bishop_frames,
    create_lofted_tube,
    create_ellipsoid,
    build_scene_bvh,
    compute_vertex_ao_and_curvature,
    write_vcol_and_uv1,
    smart_uv_if_missing,
    export_all_formats,
    render_4angle_sheet,
)

OUT_DIR = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else os.path.expanduser("~/wudang_blender/out")
RENDER_DIR = sys.argv[sys.argv.index("--") + 2] if "--" in sys.argv and len(sys.argv) > sys.argv.index("--") + 2 else os.path.expanduser("~/wudang_blender/renders")


def _bvh_from_obj(obj):
    deps = bpy.context.evaluated_depsgraph_get()
    return BVHTree.FromObject(obj, deps)


def _ray_top_y(bvh, gx, gz, fallback_y=0.175):
    """Raycast downward in glTF +Y->-Y (= Blender +Z->-Z) to get exact dorsal surface glTF Y."""
    hit, nrm, _, _ = bvh.ray_cast(g2b(gx, 1.2, gz), Vector((0.0, 0.0, -1.0)), 2.4)
    if hit is not None:
        return b2g(hit).y, Vector((nrm.x, nrm.z, -nrm.y))
    return fallback_y, Vector((0.0, 1.0, 0.0))


def _ray_bot_y(bvh, gx, gz, fallback_y=-0.135):
    """Raycast upward in glTF -Y->+Y (= Blender -Z->+Z) to get exact ventral surface glTF Y."""
    hit, nrm, _, _ = bvh.ray_cast(g2b(gx, -1.2, gz), Vector((0.0, 0.0, 1.0)), 2.4)
    if hit is not None:
        return b2g(hit).y, Vector((nrm.x, nrm.z, -nrm.y))
    return fallback_y, Vector((0.0, -1.0, 0.0))


def _create_thick_surface_grid(name, grid_top, grid_bot, flip=False):
    """Build a watertight solid cloth panel from 2D grids of Vector points (Blender space)."""
    nu = len(grid_top) - 1
    nv = len(grid_top[0]) - 1
    bm = bmesh.new()
    vt = [[bm.verts.new(grid_top[i][j]) for j in range(nv + 1)] for i in range(nu + 1)]
    vb = [[bm.verts.new(grid_bot[i][j]) for j in range(nv + 1)] for i in range(nu + 1)]

    for i in range(nu):
        for j in range(nv):
            if not flip:
                bm.faces.new((vt[i][j], vt[i + 1][j], vt[i + 1][j + 1], vt[i][j + 1]))
                bm.faces.new((vb[i][j], vb[i][j + 1], vb[i + 1][j + 1], vb[i + 1][j]))
            else:
                bm.faces.new((vt[i][j], vt[i][j + 1], vt[i + 1][j + 1], vt[i + 1][j]))
                bm.faces.new((vb[i][j], vb[i + 1][j], vb[i + 1][j + 1], vb[i][j + 1]))

    def stitch(seq_a, seq_b):
        for k in range(len(seq_a) - 1):
            bm.faces.new((seq_a[k], seq_b[k], seq_b[k + 1], seq_a[k + 1]))

    stitch([vt[i][0] for i in range(nu + 1)], [vb[i][0] for i in range(nu + 1)])
    stitch([vt[nu][j] for j in range(nv + 1)], [vb[nu][j] for j in range(nv + 1)])
    stitch([vt[i][nv] for i in range(nu, -1, -1)], [vb[i][nv] for i in range(nu, -1, -1)])
    stitch([vt[0][j] for j in range(nv, -1, -1)], [vb[0][j] for j in range(nv, -1, -1)])

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    set_smooth(obj, True)
    return obj


def _create_conformed_prism(name, poly_2d, surface_fn, z_off_bot, z_off_top, subdiv_edge=0, radial_rings=1):
    """
    Create a crisp 3D relief prism from a 2D convex/star-shaped polygon [(u, v), ...] (CCW)
    projected cleanly onto a curved surface via surface_fn(u, v) -> (pos_b, normal_b),
    with optional concentric interior rings so wide patches hug convex curvature with ZERO chord sag!
    """
    pts = list(poly_2d)
    if subdiv_edge > 0:
        dense = []
        n = len(pts)
        for i in range(n):
            p0, p1 = pts[i], pts[(i + 1) % n]
            for s in range(subdiv_edge):
                t = s / subdiv_edge
                dense.append((p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t))
        pts = dense

    bm = bmesh.new()
    n = len(pts)
    cu = sum(p[0] for p in pts) / n
    cv = sum(p[1] for p in pts) / n
    cp, cn = surface_fn(cu, cv)
    c_top = bm.verts.new(cp + cn * z_off_top)
    c_bot = bm.verts.new(cp + cn * z_off_bot)

    rings_top, rings_bot = [], []
    nr = max(1, radial_rings)
    for r_idx in range(1, nr + 1):
        frac = r_idx / nr
        rt, rb = [], []
        for u, v in pts:
            uu = cu + (u - cu) * frac
            vv = cv + (v - cv) * frac
            p, nrm = surface_fn(uu, vv)
            rt.append(bm.verts.new(p + nrm * z_off_top))
            rb.append(bm.verts.new(p + nrm * z_off_bot))
        rings_top.append(rt)
        rings_bot.append(rb)

    # Inner fan
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((c_top, rings_top[0][i], rings_top[0][j]))
        bm.faces.new((c_bot, rings_bot[0][j], rings_bot[0][i]))

    # Concentric rings
    for r_idx in range(nr - 1):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((rings_top[r_idx][i], rings_top[r_idx + 1][i], rings_top[r_idx + 1][j], rings_top[r_idx][j]))
            bm.faces.new((rings_bot[r_idx][i], rings_bot[r_idx][j], rings_bot[r_idx + 1][j], rings_bot[r_idx + 1][i]))

    # Outer side walls
    ot, ob = rings_top[-1], rings_bot[-1]
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((ot[i], ob[i], ob[j], ot[j]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    set_smooth(obj, False)
    return obj


def _create_conformed_ring(name, outer_2d, inner_2d, surface_fn, z_off_bot, z_off_top):
    """Create a crisp 3D closed frame/ring conformed onto a curved surface via surface_fn(u, v)."""
    assert len(outer_2d) == len(inner_2d)
    n = len(outer_2d)
    bm = bmesh.new()
    ot, ob, it, ib = [], [], [], []
    for u, v in outer_2d:
        p, nrm = surface_fn(u, v)
        ot.append(bm.verts.new(p + nrm * z_off_top))
        ob.append(bm.verts.new(p + nrm * z_off_bot))
    for u, v in inner_2d:
        p, nrm = surface_fn(u, v)
        it.append(bm.verts.new(p + nrm * z_off_top))
        ib.append(bm.verts.new(p + nrm * z_off_bot))

    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((it[i], ot[i], ot[j], it[j]))
        bm.faces.new((ob[i], ib[i], ib[j], ob[j]))
        bm.faces.new((ot[i], ob[i], ob[j], ot[j]))
        bm.faces.new((ib[i], it[i], it[j], ib[j]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    set_smooth(obj, False)
    return obj


def _create_conformed_taiji_half(name, R, sign, surface_fn, z_bot, z_top, ny=32, nx=8):
    """
    Build one razor-sharp solid Taiji fish half as a dense parametric (ny x nx) quad grid
    so EVERY interior point conforms cleanly to a convex curved surface with ZERO chord sag!
    sign = +1 -> Yang (White) fish (+x, +y), containing (0, -R/2).
    sign = -1 -> Yin  (Black) fish (-x, -y), containing (0, +R/2).
    """
    bm = bmesh.new()
    # Cosine-spaced y from +R down to -R (poles at iy=0 and iy=ny)
    grid_t, grid_b = [], []
    for iy in range(ny + 1):
        y = R * math.cos(math.pi * iy / ny)
        x_out = math.sqrt(max(0.0, R * R - y * y))
        if y >= 0.0:
            x_in = math.sqrt(max(0.0, (0.5 * R) ** 2 - (y - 0.5 * R) ** 2))
        else:
            x_in = -math.sqrt(max(0.0, (0.5 * R) ** 2 - (y + 0.5 * R) ** 2))

        if iy == 0 or iy == ny:
            u, v = 0.0, sign * y
            p, nrm = surface_fn(u, v)
            vt = bm.verts.new(p + nrm * z_top)
            vb = bm.verts.new(p + nrm * z_bot)
            grid_t.append([vt] * (nx + 1))
            grid_b.append([vb] * (nx + 1))
        else:
            rt, rb = [], []
            for ix in range(nx + 1):
                frac = ix / nx
                x = x_in + frac * (x_out - x_in)
                u, v = sign * x, sign * y
                p, nrm = surface_fn(u, v)
                rt.append(bm.verts.new(p + nrm * z_top))
                rb.append(bm.verts.new(p + nrm * z_bot))
            grid_t.append(rt)
            grid_b.append(rb)

    # Top & bottom faces (triangles at the 2 tip poles, clean quads everywhere else)
    for iy in range(ny):
        for ix in range(nx):
            t00, t01 = grid_t[iy][ix], grid_t[iy][ix + 1]
            t10, t11 = grid_t[iy + 1][ix], grid_t[iy + 1][ix + 1]
            b00, b01 = grid_b[iy][ix], grid_b[iy][ix + 1]
            b10, b11 = grid_b[iy + 1][ix], grid_b[iy + 1][ix + 1]
            if iy == 0:
                bm.faces.new((t00, t10, t11))
                bm.faces.new((b00, b11, b10))
            elif iy == ny - 1:
                bm.faces.new((t00, t10, t01))
                bm.faces.new((b00, b01, b10))
            else:
                bm.faces.new((t00, t10, t11, t01))
                bm.faces.new((b00, b01, b11, b10))

    # Side walls along S-curve (ix=0) and outer semicircle (ix=nx)
    for iy in range(ny):
        bm.faces.new((grid_t[iy][0], grid_b[iy][0], grid_b[iy + 1][0], grid_t[iy + 1][0]))
        bm.faces.new((grid_t[iy + 1][nx], grid_b[iy + 1][nx], grid_b[iy][nx], grid_t[iy][nx]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    set_smooth(obj, False)
    return obj


def _create_hollow_sleeve(
    name,
    pts,
    r_out_fn,
    wall_thick=0.013,
    radial_segs=24,
    profile_fn=None,
    lip_flare=0.004,
):
    """
    Create a watertight, genuinely HOLLOW open-ended Daoist sleeve/cuff shell (outer silk +
    inner dark lining + rolled rounded cuff lip) so furry wrists emerge out of a real open
    sleeve cavity instead of poking through a flat solid plugged disc!
    """
    pts = [Vector(p) for p in pts]
    n = len(pts)
    tangents, normals, binormals = bishop_frames(pts, up_hint=Vector((0, 0, 1)))

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    out_rings, in_rings = [], []

    for i in range(n):
        u = i / max(1, n - 1)
        ro = float(r_out_fn(u)) if callable(r_out_fn) else float(r_out_fn)
        ri = max(0.048, ro - wall_thick)
        ni, bi = normals[i], binormals[i]
        o_ring, i_ring = [], []
        for j in range(radial_segs):
            th = (j / radial_segs) * 2.0 * math.pi
            if profile_fn is not None:
                px, py = profile_fn(u, th)
            else:
                px, py = math.cos(th), math.sin(th)
            o_ring.append(bm.verts.new(pts[i] + ni * (ro * px) + bi * (ro * py)))
            i_ring.append(bm.verts.new(pts[i] + ni * (ri * px) + bi * (ri * py)))
        out_rings.append((u, o_ring))
        in_rings.append((u, i_ring))

    # Rounded rolled rim rings at start (shoulder) and end (open wrist cuff!)
    def _make_mid_rim(idx_end, sign_tan):
        u = out_rings[idx_end][0]
        ro = float(r_out_fn(u)) if callable(r_out_fn) else float(r_out_fn)
        rm = max(0.050, ro - wall_thick * 0.5)
        ni, bi, ti = normals[idx_end], binormals[idx_end], tangents[idx_end]
        ring = []
        for j in range(radial_segs):
            th = (j / radial_segs) * 2.0 * math.pi
            px, py = profile_fn(u, th) if profile_fn is not None else (math.cos(th), math.sin(th))
            ring.append(bm.verts.new(pts[idx_end] + ti * (sign_tan * lip_flare) + ni * (rm * px) + bi * (rm * py)))
        return ring

    rim_start = _make_mid_rim(0, -1.0)
    rim_end = _make_mid_rim(n - 1, +1.0)

    def _bridge(rA, rB, uA, uB, flip=False):
        for j in range(radial_segs):
            jn = (j + 1) % radial_segs
            v0, v1 = j / radial_segs, (j + 1) / radial_segs
            verts = (rA[j], rB[j], rB[jn], rA[jn]) if not flip else (rA[j], rA[jn], rB[jn], rB[j])
            try:
                f = bm.faces.new(verts)
                uvs = [(uA, v0), (uB, v0), (uB, v1), (uA, v1)] if not flip else [(uA, v0), (uA, v1), (uB, v1), (uB, v0)]
                for lp, uv in zip(f.loops, uvs):
                    lp[uv_layer].uv = uv
            except ValueError:
                pass

    for i in range(n - 1):
        _bridge(out_rings[i][1], out_rings[i + 1][1], out_rings[i][0], out_rings[i + 1][0], flip=False)
        _bridge(in_rings[i][1], in_rings[i + 1][1], in_rings[i][0], in_rings[i + 1][0], flip=True)

    # Close rolled lips cleanly at both open ends -> 100% watertight hollow sleeve!
    _bridge(out_rings[-1][1], rim_end, 1.0, 1.0, flip=False)
    _bridge(rim_end, in_rings[-1][1], 1.0, 1.0, flip=False)
    _bridge(in_rings[0][1], rim_start, 0.0, 0.0, flip=False)
    _bridge(rim_start, out_rings[0][1], 0.0, 0.0, flip=False)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    set_smooth(obj, True)
    return obj


def _build_bagua_emblem_parts(
    prefix, surface_fn, R_outer, z_base=0.002, include_trigrams=True, trigram_scale=1.0, relief_scale=1.0
):
    """
    Construct a razor-sharp, museum-grade 3D Taiji-Bagua emblem conformed onto surface_fn(u, v):
    Returns (robe_parts_with_tag, gold_parts).
    """
    robe_tagged = []
    gold_parts = []
    rs = float(relief_scale)

    # 1. Octagonal dark-ink silk backing patch (4 concentric rings -> zero chord sag!)
    oct_out = [(R_outer * math.cos(math.radians(22.5 + 45 * k)), R_outer * math.sin(math.radians(22.5 + 45 * k))) for k in range(8)]
    bg = _create_conformed_prism(f"{prefix}_oct_bg", oct_out, surface_fn, z_base - 0.0025 * rs, z_base + 0.0042 * rs, subdiv_edge=3, radial_rings=4)
    robe_tagged.append((bg, "bagua_bg"))

    # 2. Gilded outer octagonal bezel frame (refined jewelry relief!)
    oct_in = [(p[0] * 0.90, p[1] * 0.90) for p in oct_out]
    gold_parts.append(_create_conformed_ring(f"{prefix}_oct_frame", oct_out, oct_in, surface_fn, z_base + 0.0025 * rs, z_base + 0.0110 * rs))

    # 3. Crisp two-tone 3D Taiji Yin-Yang disc
    R_tj = R_outer * 0.47
    yang_fish = _create_conformed_taiji_half(f"{prefix}_tj_yang", R_tj, +1, surface_fn, z_base + 0.0035 * rs, z_base + 0.0095 * rs, ny=28, nx=7)
    yin_fish = _create_conformed_taiji_half(f"{prefix}_tj_yin", R_tj, -1, surface_fn, z_base + 0.0035 * rs, z_base + 0.0091 * rs, ny=28, nx=7)
    robe_tagged.append((yang_fish, "taiji_yang"))
    robe_tagged.append((yin_fish, "taiji_yin"))

    # Raised opposing Yin-Yang dots
    r_dot = R_tj * 0.19
    dot_poly_top = [(r_dot * math.cos(2 * math.pi * k / 16), 0.5 * R_tj + r_dot * math.sin(2 * math.pi * k / 16)) for k in range(16)]
    dot_poly_bot = [(r_dot * math.cos(2 * math.pi * k / 16), -0.5 * R_tj + r_dot * math.sin(2 * math.pi * k / 16)) for k in range(16)]
    robe_tagged.append((_create_conformed_prism(f"{prefix}_dot_yang", dot_poly_top, surface_fn, z_base + 0.0085 * rs, z_base + 0.0128 * rs), "taiji_yang"))
    robe_tagged.append((_create_conformed_prism(f"{prefix}_dot_yin", dot_poly_bot, surface_fn, z_base + 0.0085 * rs, z_base + 0.0128 * rs), "taiji_yin"))

    # 4. Gilded inner circular bezel framing the Taiji disc
    circ_out = [((R_tj * 1.08) * math.cos(2 * math.pi * k / 32), (R_tj * 1.08) * math.sin(2 * math.pi * k / 32)) for k in range(32)]
    circ_in = [((R_tj * 0.96) * math.cos(2 * math.pi * k / 32), (R_tj * 0.96) * math.sin(2 * math.pi * k / 32)) for k in range(32)]
    gold_parts.append(_create_conformed_ring(f"{prefix}_tj_bezel", circ_out, circ_in, surface_fn, z_base + 0.0035 * rs, z_base + 0.0118 * rs))

    # 5. ALL 8 AUTHENTIC XIANTIAN BAGUA TRIGRAMS (先天八卦: 乾巽坎艮坤震离兑) in crisp 3D raised gold!
    if include_trigrams:
        trigrams = [
            (90.0,  [1, 1, 1]),  # 乾 Qian (Top / Front)
            (135.0, [0, 1, 1]),  # 巽 Xun
            (180.0, [0, 1, 0]),  # 坎 Kan
            (225.0, [0, 0, 1]),  # 艮 Gen
            (270.0, [0, 0, 0]),  # 坤 Kun (Bottom / Rear)
            (315.0, [1, 0, 0]),  # 震 Zhen
            (0.0,   [1, 0, 1]),  # 离 Li
            (45.0,  [1, 1, 0]),  # 兑 Dui
        ]
        radii = [R_outer * 0.615, R_outer * 0.715, R_outer * 0.815]
        bar_thick = R_outer * 0.056 * trigram_scale
        half_len = R_outer * 0.205 * trigram_scale
        gap_half = R_outer * 0.044 * trigram_scale

        for ti, (deg, lines) in enumerate(trigrams):
            ang = math.radians(deg)
            rx, ry = math.cos(ang), math.sin(ang)
            tx, ty = -math.sin(ang), math.cos(ang)

            for li, (r_bar, is_yang) in enumerate(zip(radii, lines)):
                hl = half_len * (0.86 + 0.14 * li)
                segs_t = [(-hl, hl)] if is_yang else [(-hl, -gap_half), (gap_half, hl)]
                for si, (t0, t1) in enumerate(segs_t):
                    r0, r1 = r_bar - bar_thick * 0.5, r_bar + bar_thick * 0.5
                    quad = [
                        (rx * r0 + tx * t0, ry * r0 + ty * t0),
                        (rx * r0 + tx * t1, ry * r0 + ty * t1),
                        (rx * r1 + tx * t1, ry * r1 + ty * t1),
                        (rx * r1 + tx * t0, ry * r1 + ty * t0),
                    ]
                    gold_parts.append(
                        _create_conformed_prism(
                            f"{prefix}_tri_{ti}_{li}_{si}", quad, surface_fn, z_base + 0.0035 * rs, z_base + 0.0115 * rs
                        )
                    )

    return robe_tagged, gold_parts


def build_body_plush():
    """
    Seamless organic Blender-sculpted body (designer-toy / Forbidden City collectible craft):
    - Beloved adorable face with exact eye centers (±0.144, 0.218, 0.602) & :3 smile.
    - Refined dual-wisp lynx ear tufts, sculpted concave ear shells & soft cheek-fluff silhouette locks.
    - Sleek contoured plush nape/neck so the Daoist collar drapes naturally without riding up the skull.
    - Articulated tapered wrists/ankles, cute rounded paw pads & 4 clearly separated plush toes per paw!
    Returns: (body_obj, torso_bvh) where torso_bvh captures neck/chest/belly/rump without skull overhang.
    """
    parts = []
    torso_only_parts = []

    # 1. Head, adorable full squirrel cheeks, soft cheek-fluff tufts & plump :3 whisker-cushion pads
    parts.append(create_ellipsoid("f_cranium", (0.228, 0.236, 0.198), loc=g2b(0.0, 0.238, 0.445), segs=28, rings=18))
    for sx in (-1, 1):
        parts.append(create_ellipsoid(f"f_cheek_{sx}", (0.142, 0.132, 0.112), loc=g2b(sx * 0.148, 0.155, 0.495), segs=22, rings=14))
        parts.append(create_ellipsoid(f"f_brow_{sx}", (0.082, 0.068, 0.052), loc=g2b(sx * 0.098, 0.282, 0.568), segs=18, rings=12))
        # Cute subtle upper-lip whisker cushion puffs flanking the :3 smile philtrum
        parts.append(create_ellipsoid(f"f_wpad_{sx}", (0.044, 0.036, 0.036), loc=g2b(sx * 0.038, 0.145, 0.662), segs=16, rings=12))
        # Soft tactile plush cheek-fluff silhouette locks (staying well behind whiskers z<=0.49!)
        cf1_pts = catmull_rom([
            g2b(sx * 0.196, 0.168, 0.482),
            g2b(sx * 0.238, 0.156, 0.448),
            g2b(sx * 0.258, 0.146, 0.408),
        ], samples_per_seg=4)
        cf2_pts = catmull_rom([
            g2b(sx * 0.186, 0.134, 0.474),
            g2b(sx * 0.226, 0.122, 0.436),
            g2b(sx * 0.242, 0.116, 0.398),
        ], samples_per_seg=4)
        parts.append(create_lofted_tube(f"f_cfluff1_{sx}", cf1_pts, radius_fn=lambda u: 0.032 * ((1.0 - u) ** 0.78) + 0.008, radial_segs=10))
        parts.append(create_lofted_tube(f"f_cfluff2_{sx}", cf2_pts, radius_fn=lambda u: 0.026 * ((1.0 - u) ** 0.80) + 0.007, radial_segs=10))
    parts.append(create_ellipsoid("f_muzzle", (0.096, 0.098, 0.072), loc=g2b(0.0, 0.172, 0.625), segs=20, rings=14))
    parts.append(create_ellipsoid("f_chin", (0.076, 0.074, 0.048), loc=g2b(0.0, 0.116, 0.580), segs=18, rings=12))

    # Graceful 3-lock wind-swept plush crown fur cowlick
    t1_pts = catmull_rom([g2b(0.000, 0.402, 0.468), g2b(0.010, 0.448, 0.434), g2b(0.018, 0.474, 0.378), g2b(0.016, 0.476, 0.332)], samples_per_seg=4)
    t2_pts = catmull_rom([g2b(-0.020, 0.398, 0.445), g2b(-0.034, 0.436, 0.405), g2b(-0.044, 0.452, 0.352)], samples_per_seg=4)
    t3_pts = catmull_rom([g2b(0.024, 0.396, 0.442), g2b(0.040, 0.430, 0.404), g2b(0.048, 0.442, 0.358)], samples_per_seg=4)
    parts.append(create_lofted_tube("f_tuft1", t1_pts, radius_fn=lambda u: 0.033 * ((1.0 - u) ** 0.85) + 0.006, radial_segs=12))
    parts.append(create_lofted_tube("f_tuft2", t2_pts, radius_fn=lambda u: 0.024 * ((1.0 - u) ** 0.88) + 0.005, radial_segs=10))
    parts.append(create_lofted_tube("f_tuft3", t3_pts, radius_fn=lambda u: 0.021 * ((1.0 - u) ** 0.88) + 0.005, radial_segs=10))

    # 2. Sculpted concave ear shells with soft helix rim + dual-wisp layered lynx ear tufts
    for sx in (-1, 1):
        def _ear_cup(p, raw, _sx=sx):
            if raw.y < -0.10 and abs(raw.x) < 0.72 and -0.52 < raw.z < 0.62:
                cup = max(0.0, 1.0 - (abs(raw.x) / 0.72) ** 1.6) * max(0.0, 1.0 - ((raw.z - 0.05) / 0.60) ** 2)
                p.y += 0.038 * cup
            # Subtle rolled outer ear helix rim for designer-toy polish
            r_rim = math.hypot(raw.x, raw.z)
            if r_rim > 0.72 and raw.y < 0.25:
                p.y -= 0.008 * ((r_rim - 0.72) / 0.28)
            return p
        ear = create_ellipsoid(
            f"f_ear_{sx}", (0.078, 0.047, 0.108),
            loc=g2b(sx * 0.172, 0.382, 0.398),
            rot=(0.30, sx * 0.32, sx * -0.36),
            segs=24, rings=18, deform_fn=_ear_cup
        )
        parts.append(ear)
        # Main gracefully swept lynx ear tuft + softer secondary plush ear wisp
        et_main = catmull_rom([
            g2b(sx * 0.188, 0.448, 0.382),
            g2b(sx * 0.214, 0.494, 0.354),
            g2b(sx * 0.228, 0.524, 0.320),
        ], samples_per_seg=4)
        et_sub = catmull_rom([
            g2b(sx * 0.198, 0.432, 0.376),
            g2b(sx * 0.226, 0.468, 0.348),
            g2b(sx * 0.240, 0.490, 0.320),
        ], samples_per_seg=4)
        parts.append(create_lofted_tube(f"f_eartuft_a_{sx}", et_main, radius_fn=lambda u: 0.026 * ((1.0 - u) ** 0.85) + 0.0055, radial_segs=10))
        parts.append(create_lofted_tube(f"f_eartuft_b_{sx}", et_sub, radius_fn=lambda u: 0.019 * ((1.0 - u) ** 0.88) + 0.0045, radial_segs=8))

    # 3. Sleek Contoured Torso (note: in create_lofted_tube along Blender +Y, tuple is (r_vert, r_horiz)!)
    #    Natural plush nape dip (y_top ~0.238 at z=0.24) transitioning smoothly into chest (y_top ~0.226)
    neck = create_lofted_tube(
        "f_neck",
        [g2b(0.0, 0.148, 0.35), g2b(0.0, 0.104, 0.24), g2b(0.0, 0.064, 0.13)],
        radius_fn=lambda u: (0.126 + 0.034 * u, 0.156 + 0.044 * u),
        radial_segs=20,
    )
    chest = create_ellipsoid("f_chest", (0.238, 0.290, 0.174), loc=g2b(0.0, 0.052, 0.12), segs=28, rings=18)
    belly = create_ellipsoid("f_belly", (0.246, 0.320, 0.168), loc=g2b(0.0, 0.028, -0.14), segs=28, rings=18)
    rump = create_ellipsoid("f_rump", (0.194, 0.212, 0.146), loc=g2b(0.0, 0.042, -0.34), segs=24, rings=16)
    for t_obj in (neck, chest, belly, rump):
        parts.append(t_obj)
        torso_only_parts.append(t_obj)

    # Build clean torso-only BVH BEFORE joining with skull so the Daoist collar never rides up the head!
    torso_bvh = build_scene_bvh(torso_only_parts)

    # 4. Sculpted Outstretched Limbs: tapered plush wrists/ankles, soft paw cushions & 4 articulated toes each!
    for sx in (-1, 1):
        arm_pts = catmull_rom([
            g2b(sx * 0.16, 0.048, 0.19),
            g2b(sx * 0.33, 0.042, 0.258),
            g2b(sx * 0.47, 0.034, 0.328),
            g2b(sx * 0.535, 0.028, 0.376),
        ], samples_per_seg=6)
        # Cute shoulder fullness -> gentle tapered plush wrist -> subtle cuff flare into palm
        def _arm_rad(u):
            base = 0.080 * (1.0 - 0.56 * u) + 0.010
            wrist_pinch = -0.008 * math.exp(-((u - 0.80) / 0.16) ** 2)
            return max(0.032, base + wrist_pinch)
        parts.append(create_lofted_tube(f"f_arm_{sx}", arm_pts, radius_fn=_arm_rad, radial_segs=16))
        # Plump rounded forepaw palm + soft underside bean pad cushion
        parts.append(create_ellipsoid(f"f_fpalm_{sx}", (0.054, 0.048, 0.028), loc=g2b(sx * 0.538, 0.027, 0.382), segs=16, rings=12))
        parts.append(create_ellipsoid(f"f_fpad_{sx}", (0.036, 0.032, 0.015), loc=g2b(sx * 0.538, 0.012, 0.382), segs=12, rings=8))
        # 4 clearly separated, plump plush forepaw toes fanning outward-forward with rounded tips
        ftoe_specs = [
            (-0.036, 0.042, 0.0165),
            (-0.013, 0.060, 0.0175),
            ( 0.012, 0.058, 0.0175),
            ( 0.035, 0.040, 0.0162),
        ]
        for ti, (ox, oz, r0) in enumerate(ftoe_specs):
            t_root = g2b(sx * (0.535 + ox * 0.36), 0.025, 0.386 + oz * 0.22)
            t_mid  = g2b(sx * (0.535 + ox * 0.72), 0.026, 0.386 + oz * 0.66)
            t_tip  = g2b(sx * (0.535 + ox),        0.021, 0.386 + oz)
            t_pts = catmull_rom([t_root, t_mid, t_tip], samples_per_seg=3)
            parts.append(create_lofted_tube(f"f_ftoe_{sx}_{ti}", t_pts, radius_fn=lambda u, _r=r0: _r * (1.0 - 0.24 * u), radial_segs=10))
            parts.append(create_ellipsoid(f"f_ftip_{sx}_{ti}", (r0 * 0.78, r0 * 0.78, r0 * 0.74), loc=t_tip, segs=10, rings=8))

        leg_pts = catmull_rom([
            g2b(sx * 0.16, 0.032, -0.27),
            g2b(sx * 0.32, 0.022, -0.365),
            g2b(sx * 0.435, 0.015, -0.460),
            g2b(sx * 0.484, 0.009, -0.518),
        ], samples_per_seg=6)
        # Cute plush thigh -> sculpted trim ankle -> arched hindfoot
        def _leg_rad(u):
            base = 0.090 * (1.0 - 0.58 * u) + 0.012
            ankle_pinch = -0.010 * math.exp(-((u - 0.78) / 0.16) ** 2)
            return max(0.034, base + ankle_pinch)
        parts.append(create_lofted_tube(f"f_leg_{sx}", leg_pts, radius_fn=_leg_rad, radial_segs=16))
        parts.append(create_ellipsoid(f"f_hpalm_{sx}", (0.056, 0.054, 0.028), loc=g2b(sx * 0.486, 0.008, -0.522), segs=16, rings=12))
        parts.append(create_ellipsoid(f"f_hpad_{sx}", (0.038, 0.036, 0.015), loc=g2b(sx * 0.486, -0.006, -0.522), segs=12, rings=8))
        # 4 clearly separated plump hindpaw toes
        htoe_specs = [
            (-0.036, -0.042, 0.0168),
            (-0.013, -0.060, 0.0178),
            ( 0.012, -0.058, 0.0178),
            ( 0.035, -0.040, 0.0165),
        ]
        for ti, (ox, oz, r0) in enumerate(htoe_specs):
            t_root = g2b(sx * (0.484 + ox * 0.36), 0.007, -0.525 + oz * 0.22)
            t_mid  = g2b(sx * (0.484 + ox * 0.72), 0.008, -0.525 + oz * 0.66)
            t_tip  = g2b(sx * (0.484 + ox),        0.003, -0.525 + oz)
            t_pts = catmull_rom([t_root, t_mid, t_tip], samples_per_seg=3)
            parts.append(create_lofted_tube(f"f_htoe_{sx}_{ti}", t_pts, radius_fn=lambda u, _r=r0: _r * (1.0 - 0.24 * u), radial_segs=10))
            parts.append(create_ellipsoid(f"f_htip_{sx}_{ti}", (r0 * 0.78, r0 * 0.78, r0 * 0.74), loc=t_tip, segs=10, rings=8))

    body = join_objects(parts, "Body_Plush", smooth=True)

    rem = body.modifiers.new("Remesh", 'REMESH')
    rem.mode = 'VOXEL'
    rem.voxel_size = 0.0092
    rem.use_smooth_shade = True

    sm = body.modifiers.new("CorrectSmooth", 'SMOOTH')
    sm.factor = 0.44
    sm.iterations = 4

    dec = body.modifiers.new("Decimate", 'DECIMATE')
    dec.ratio = 0.31

    bpy.ops.object.select_all(action='DESELECT')
    body.select_set(True)
    bpy.context.view_layer.objects.active = body
    for m in list(body.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)

    mesh = body.data
    for v in mesh.vertices:
        gp = b2g(v.co)
        ax = abs(gp.x)
        d_eye = math.sqrt((ax - 0.144) ** 2 + (gp.y - 0.218) ** 2 + (gp.z - 0.602) ** 2)
        if d_eye < 0.078:
            t = 1.0 - d_eye / 0.078
            # Smooth cubic recess cup so glossy cabochon eyes seat cleanly without a harsh crease
            t_s = t * t * (3.0 - 2.0 * t)
            push = 0.020 * t_s
            gp.z -= push * 0.72
            gp.x -= math.copysign(push * 0.62, gp.x)
        # Subtle adorable :3 squirrel smile dimple & philtrum right below the pink nose!
        if gp.z > 0.64 and ax < 0.058 and 0.118 < gp.y < 0.162:
            # Vertical philtrum line below nose
            d_phil = abs(ax) / 0.011
            if d_phil < 1.0 and 0.132 < gp.y < 0.156:
                gp.z -= 0.0032 * ((1.0 - d_phil * d_phil) ** 1.5)
            # Gentle upturned :3 smile arcs on both sides
            smile_y = 0.131 + 0.013 * ((ax - 0.022) / 0.026) ** 2
            d_sm = abs(gp.y - smile_y) / 0.0085
            if d_sm < 1.0 and ax < 0.048:
                taper = 1.0 - (ax / 0.048) ** 2.2
                gp.z -= 0.0038 * ((1.0 - d_sm * d_sm) ** 1.5) * taper
        # Keep forehead, eye rims, muzzle & sculpted paws velvety clean (zero micro-ripple!)
        eye_rim_damp = min(1.0, max(0.0, (d_eye - 0.082) / 0.030))
        muzzle_damp = 0.0 if (gp.z > 0.61 and ax < 0.09) else 1.0
        paw_damp = 1.0 - max(0.0, min(1.0, (ax - 0.44) / 0.08))
        face_damp = (1.0 - 0.78 * max(0.0, min(1.0, (gp.z - 0.34) / 0.22))) * eye_rim_damp * muzzle_damp * paw_damp
        fur_w = 0.0018 * face_damp * math.sin(gp.x * 46.0 + gp.z * 32.0) * math.cos(gp.y * 42.0 - gp.z * 28.0)
        v.co = g2b(gp) + v.normal * fur_w
    mesh.update()
    set_smooth(body, True)
    return body, torso_bvh


def build_wing_patagium(side):
    """
    Sleek volumetric plush aerodynamic patagium membrane preserving exact UV0 contract
    (u = span 0..1, v = chord 0..1), with tapered feathered outer rim (ZERO cardboard edge!)
    and graceful camber emerging cleanly BEHIND the open Daoist sleeve onto the russet wrist.
    """
    name = "Wing_Patagium_L" if side > 0 else "Wing_Patagium_R"
    nu, nv = 24, 24

    def _sstep(e0, e1, x):
        t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
        return t * t * (3.0 - 2.0 * t)

    def eval_mid(u, v):
        x_lead = 0.16 + u * (0.535 - 0.16)
        # Stay cleanly behind the hollow Daoist sleeve & cuff (x <= 0.40, u <= 0.66), then sweep into the exposed wrist!
        past_cuff = _sstep(0.66, 0.88, u)
        z_behind_sleeve = 0.042 + u * 0.120
        z_wrist = 0.198 + u * 0.132
        z_lead = z_behind_sleeve * (1.0 - past_cuff) + z_wrist * past_cuff
        y_lead = 0.038 - u * 0.010

        x_trail = 0.16 + u * (0.478 - 0.16)
        z_trail = -0.275 + u * (-0.478 - (-0.275))
        y_trail = 0.024 - u * 0.012

        # Graceful patagium arch + subtle plush feathering micro-scallop along outer fur fringe
        scallop = 0.084 * math.sin(v * math.pi) * (u ** 1.28)
        fur_fringe = 0.0055 * math.sin(v * math.pi * 7.0) * (u ** 2.4) * math.sin(v * math.pi)
        gx = side * ((1.0 - v) * x_lead + v * x_trail + scallop + fur_fringe)
        gz = (1.0 - v) * z_lead + v * z_trail
        # Smooth aerodynamic glide camber with soft upward wingtip washout
        camber = 0.036 * (math.sin(u * math.pi) ** 0.90) * math.sin(v * math.pi)
        tip_lift = 0.009 * (u ** 2.6) * math.sin(v * math.pi)
        gy = (1.0 - v) * y_lead + v * y_trail + camber + tip_lift
        return g2b(gx, gy, gz)

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    top_grid, bot_grid = [], []
    for iu in range(nu + 1):
        u = iu / nu
        tr, br = [], []
        for iv in range(nv + 1):
            v = iv / nv
            p = eval_mid(u, v)
            # Sleek tapered airfoil: soft plush muscle fullness near root, feathered sleek fur taper toward outer rim!
            chord_bell = math.sin(v * math.pi)
            span_taper = (1.0 - 0.66 * (u ** 0.92))
            tip_feath = math.sqrt(max(0.08, 1.0 - max(0.0, (u - 0.78) / 0.22) ** 2))
            thick = (0.025 * span_taper + 0.0085 * chord_bell * (1.0 - 0.45 * u)) * tip_feath
            if iv == 0 or iv == nv:
                thick *= 0.48
            if iu == nu:
                thick = max(0.0045, thick * 0.65)
            tr.append(bm.verts.new(p + Vector((0, 0, thick * 0.62))))
            br.append(bm.verts.new(p - Vector((0, 0, thick * 0.38))))
        top_grid.append(tr)
        bot_grid.append(br)

    for iu in range(nu):
        u0, u1 = iu / nu, (iu + 1) / nu
        for iv in range(nv):
            v0, v1 = iv / nv, (iv + 1) / nv
            f_top = bm.faces.new((top_grid[iu][iv], top_grid[iu + 1][iv], top_grid[iu + 1][iv + 1], top_grid[iu][iv + 1]))
            f_top.loops[0][uv_layer].uv = (u0, v0)
            f_top.loops[1][uv_layer].uv = (u1, v0)
            f_top.loops[2][uv_layer].uv = (u1, v1)
            f_top.loops[3][uv_layer].uv = (u0, v1)
            f_bot = bm.faces.new((bot_grid[iu][iv], bot_grid[iu][iv + 1], bot_grid[iu + 1][iv + 1], bot_grid[iu + 1][iv]))
            f_bot.loops[0][uv_layer].uv = (u0, v0)
            f_bot.loops[1][uv_layer].uv = (u0, v1)
            f_bot.loops[2][uv_layer].uv = (u1, v1)
            f_bot.loops[3][uv_layer].uv = (u1, v0)

    def _stitch(seq_t, seq_b, uv_fn):
        for k in range(len(seq_t) - 1):
            f = bm.faces.new((seq_t[k], seq_b[k], seq_b[k + 1], seq_t[k + 1]))
            for lp, uv in zip(f.loops, uv_fn(k)):
                lp[uv_layer].uv = uv

    _stitch([top_grid[nu][iv] for iv in range(nv + 1)], [bot_grid[nu][iv] for iv in range(nv + 1)], lambda k: ((1, k / nv), (1, k / nv), (1, (k + 1) / nv), (1, (k + 1) / nv)))
    _stitch([top_grid[0][iv] for iv in range(nv, -1, -1)], [bot_grid[0][iv] for iv in range(nv, -1, -1)], lambda k: ((0, 1 - k / nv), (0, 1 - k / nv), (0, 1 - (k + 1) / nv), (0, 1 - (k + 1) / nv)))
    _stitch([top_grid[iu][0] for iu in range(nu, -1, -1)], [bot_grid[iu][0] for iu in range(nu, -1, -1)], lambda k: ((1 - k / nu, 0), (1 - k / nu, 0), (1 - (k + 1) / nu, 0), (1 - (k + 1) / nu, 0)))
    _stitch([top_grid[iu][nv] for iu in range(nu + 1)], [bot_grid[iu][nv] for iu in range(nu + 1)], lambda k: ((k / nu, 1), (k / nu, 1), ((k + 1) / nu, 1), ((k + 1) / nu, 1)))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    set_smooth(obj, True)
    return obj


def build_tail_plume():
    """
    Sleek, graceful, lushly feathered aerodynamic squirrel plume tail preserving EXACT ADR-0003
    pivot g2b(0.0, 0.052, -0.445) and monotonic UV0.u in [0..1] along tail length!
    - Horizontally-broad aerodynamic flying-squirrel rudder plume (~0.60x old turnip girth, ZERO bloat!)
      with a playful upward S-curl brush flourish (`翘尾羽弧`, inspired by ref_04!).
    - Rich sculpted plush fur-tuft ribbing + overlapping multi-tier fur-lock tufts VOXEL-WELDED
      seamlessly into ONE velvety Forbidden City collectible plume with ZERO tube seams!
    """
    pivot_g = Vector((0.0, 0.052, -0.445))
    pts_g = [
        Vector(( 0.000, -0.008,  0.045)),   # Slender supple root tucked cleanly into rump
        Vector(( 0.012,  0.002, -0.175)),   # Flowing slender stem emerging behind hem
        Vector(( 0.036,  0.058, -0.445)),   # Graceful buoyant S-curve midsection
        Vector(( 0.032,  0.156, -0.730)),   # Playful rising aerodynamic arch
        Vector(( 0.006,  0.258, -0.975)),   # Joyous upward plume sweep (`翘尾羽弧`)
        Vector((-0.018,  0.346, -1.132)),   # Curled brush-tip crest
        Vector((-0.022,  0.376, -1.158)),   # Charming upturned fluffy ivory brush tip
    ]
    pts_b = catmull_rom([g2b(p) for p in pts_g], samples_per_seg=10)

    def _plush_flute(u, th):
        env = math.sin(u * math.pi) ** 0.62
        # Bishop orientation along Blender +Y:
        #   first coord (px) -> ni = VERTICAL (glTF +Y, sleek plush depth ~0.78)
        #   second coord (py) -> bi = HORIZONTAL (glTF +X, graceful feathered plume fan ~1.28)
        c_v = math.cos(th)
        s_h = math.sin(th)
        vert_y = c_v * (0.78 + 0.08 * math.sin(u * math.pi))
        if c_v > 0.60:
            vert_y -= 0.052 * (((c_v - 0.60) / 0.40) ** 2) * env
        horiz_x = s_h * (1.26 + 0.15 * math.sin(u * math.pi))
        # Rich sculpted plush fur-tuft ribbing & stepped lateral feather plume waves!
        lock_main = 0.082 * math.cos(th * 8.0 + u * 4.6) * env
        lock_fine = 0.032 * math.sin(th * 13.0 - u * 5.8) * env
        tier_wave = 0.5 + 0.5 * math.sin(u * math.pi * 8.0 - 0.5)
        side_plume = 0.135 * (abs(s_h) ** 1.38) * tier_wave * env
        ruffle = 1.0 + lock_main + lock_fine + side_plume
        return (vert_y * ruffle, horiz_x * ruffle)

    def _tail_rad(u):
        # Sleek supple root (~0.045) -> lush feathered mid-plume (~0.114) -> charming curled brush tip (~0.028)
        swell = (
            0.045
            + 0.074 * (math.sin(min(1.0, u * 0.94) * math.pi) ** 0.75)
            - 0.020 * (u ** 2.6)
        )
        shingle = 0.0085 * math.sin(u * math.pi * 8.0) * math.sin(u * math.pi)
        return max(0.022, swell + shingle)

    tail_parts = [
        create_lofted_tube("Tail_Core", pts_b, radius_fn=_tail_rad, radial_segs=36, profile_fn=_plush_flute)
    ]

    n_c = len(pts_b)
    def _sample_spine(u_val):
        f = max(0.0, min(1.0, u_val)) * (n_c - 1)
        i0 = min(n_c - 2, int(f))
        a = f - i0
        p = pts_b[i0].lerp(pts_b[i0 + 1], a)
        t = (pts_b[i0 + 1] - pts_b[i0]).normalized()
        return p, t

    # Sculpted overlapping multi-tier lateral feather-lock plumes sweeping organically backward & up
    lateral_tiers = [
        (0.15, 0.23, 0.098,  0.004, 0.041),
        (0.34, 0.25, 0.140,  0.004, 0.047),
        (0.53, 0.24, 0.142,  0.006, 0.045),
        (0.71, 0.21, 0.108,  0.008, 0.038),
    ]
    for ti, (u0, du, x_sp, y_off, r0) in enumerate(lateral_tiers):
        for sx in (-1, 1):
            p0, _ = _sample_spine(u0)
            p1, _ = _sample_spine(u0 + du * 0.50)
            p2, _ = _sample_spine(min(0.985, u0 + du))
            l0 = p0 + Vector((sx * x_sp * 0.42, 0.0, y_off))
            l1 = p1 + Vector((sx * x_sp * 1.04, 0.0, y_off + 0.006))
            l2 = p2 + Vector((sx * x_sp * 0.80, 0.014, y_off + 0.014))
            lock_pts = catmull_rom([l0, l1, l2], samples_per_seg=4)
            tail_parts.append(
                create_lofted_tube(
                    f"tail_fluff_side_{ti}_{sx}",
                    lock_pts,
                    radius_fn=lambda u, _r=r0: (_r * 0.68 * ((1.0 - u) ** 0.72) + 0.006, _r * ((1.0 - u) ** 0.68) + 0.007),
                    radial_segs=12,
                )
            )

    # Soft tucked dorsal plume locks hugging the rising S-curl cleanly (zero spiky lumps!)
    dorsal_tiers = [
        (0.23, 0.25,  0.010, 0.044, 0.042),
        (0.45, 0.26, -0.008, 0.052, 0.044),
        (0.67, 0.24,  0.006, 0.044, 0.038),
    ]
    for di, (u0, du, x_off, z_lift, r0) in enumerate(dorsal_tiers):
        p0, _ = _sample_spine(u0)
        p1, _ = _sample_spine(u0 + du * 0.52)
        p2, _ = _sample_spine(min(0.99, u0 + du))
        d_pts = catmull_rom([
            p0 + Vector((x_off * 0.3, 0.0, z_lift * 0.36)),
            p1 + Vector((x_off,       0.0, z_lift * 0.86)),
            p2 + Vector((x_off * 0.5, 0.012, z_lift * 0.64)),
        ], samples_per_seg=4)
        tail_parts.append(
            create_lofted_tube(
                f"tail_fluff_top_{di}",
                d_pts,
                radius_fn=lambda u, _r=r0: (_r * 0.62 * ((1.0 - u) ** 0.76) + 0.006, _r * 1.18 * ((1.0 - u) ** 0.70) + 0.007),
                radial_segs=12,
            )
        )

    # Playful upturned curled ivory-cream brush-tip plume apex extending cleanly to local z ≈ -1.168
    p_tip0, _ = _sample_spine(0.80)
    p_tip1, _ = _sample_spine(0.92)
    p_tip2 = g2b(-0.024, 0.398, -1.168)
    tip_pts = catmull_rom([p_tip0, p_tip1, p_tip2], samples_per_seg=5)
    tail_parts.append(
        create_lofted_tube(
            "tail_brush_tip",
            tip_pts,
            radius_fn=lambda u: (0.050 * ((1.0 - u) ** 0.56) + 0.007, 0.068 * ((1.0 - u) ** 0.52) + 0.008),
            radial_segs=16,
        )
    )

    tail = join_objects(tail_parts, "Tail_Plume", smooth=True)

    # Voxel-weld core + all overlapping fur-lock tufts into ONE seamless velvety plush sculpt (ZERO tube seams!)
    rem = tail.modifiers.new("Remesh", 'REMESH')
    rem.mode = 'VOXEL'
    rem.voxel_size = 0.0092
    rem.use_smooth_shade = True

    sm = tail.modifiers.new("TailSmooth", 'SMOOTH')
    sm.factor = 0.36
    sm.iterations = 2

    dec = tail.modifiers.new("TailDecimate", 'DECIMATE')
    dec.ratio = 0.25

    bpy.ops.object.select_all(action='DESELECT')
    tail.select_set(True)
    bpy.context.view_layer.objects.active = tail
    for m in list(tail.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)
    set_smooth(tail, True)

    # Enforce 100% consistent monotonic UV0.u in [0..1] across the seamlessly welded feathered plume
    # so ip-shaders.ts and summit-feishu-spirit.ts bend the entire tail smoothly!
    mesh = tail.data
    if "UVMap" not in mesh.uv_layers:
        mesh.uv_layers.new(name="UVMap")
    uv_data = mesh.uv_layers["UVMap"].data
    for poly in mesh.polygons:
        for li in poly.loop_indices:
            vi = mesh.loops[li].vertex_index
            gp = b2g(mesh.vertices[vi].co)
            u_t = max(0.0, min(1.0, (0.045 - gp.z) / 1.213))
            # Continuous seam-free V coordinate (avoids atan2 0->1 wrap discontinuity under WebGL2 bump dFdx/dFdy)
            v_t = max(0.0, min(1.0, 0.5 + gp.x * 2.2))
            uv_data[li].uv = (u_t, v_t)
    mesh.update()

    # Exact ADR-0003 tail pivot!
    tail.location = g2b(pivot_g)
    return tail


def _create_eye_catchlight_cap(
    name,
    eye_center_g,
    eye_radii_b,
    dir_g,
    ang_radius,
    off_in=0.0005,
    off_out=0.0018,
    rings=4,
    segs=24,
):
    """
    Build a thin, glossy spherical-cap highlight lens conformed flush to the exact surface
    of the eye ellipsoid (ZERO bulging sphere protrusion in side/top profile & ZERO overlap
    with Eyes_Obsidian, even during Act-3 vertical eye-blink scaling).
    """
    rx, ry, rz = eye_radii_b
    cb = g2b(eye_center_g)
    d0 = Vector((float(dir_g[0]), float(-dir_g[2]), float(dir_g[1]))).normalized()
    ref = Vector((0.0, 0.0, 1.0)) if abs(d0.z) < 0.92 else Vector((1.0, 0.0, 0.0))
    t1 = ref.cross(d0).normalized()
    t2 = d0.cross(t1).normalized()

    def surf_pt_and_nrm(u_vec):
        p = cb + Vector((rx * u_vec.x, ry * u_vec.y, rz * u_vec.z))
        n = Vector((u_vec.x / rx, u_vec.y / ry, u_vec.z / rz)).normalized()
        return p, n

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    p0, n0 = surf_pt_and_nrm(d0)
    c_top = bm.verts.new(p0 + n0 * off_out)
    c_bot = bm.verts.new(p0 + n0 * off_in)

    rings_t, rings_b = [], []
    rings_uv = []
    for ri in range(1, rings + 1):
        frac = ri / rings
        phi = frac * ang_radius
        cphi, sphi = math.cos(phi), math.sin(phi)
        # Smooth lenticular dome tapering gently to a crisp edge flush with the cornea
        dome = math.cos(frac * math.pi * 0.5) ** 0.75
        h_top = off_in + 0.0002 + (off_out - off_in - 0.0002) * dome
        rt, rb, ruv = [], [], []
        for si in range(segs):
            th = (si / segs) * 2.0 * math.pi
            u_vec = (d0 * cphi + (t1 * math.cos(th) + t2 * math.sin(th)) * sphi).normalized()
            p, n = surf_pt_and_nrm(u_vec)
            rt.append(bm.verts.new(p + n * h_top))
            rb.append(bm.verts.new(p + n * off_in))
            ruv.append((0.5 + 0.45 * frac * math.cos(th), 0.5 + 0.45 * frac * math.sin(th)))
        rings_t.append(rt)
        rings_b.append(rb)
        rings_uv.append(ruv)

    for si in range(segs):
        sj = (si + 1) % segs
        ft = bm.faces.new((c_top, rings_t[0][si], rings_t[0][sj]))
        ft.loops[0][uv_layer].uv = (0.5, 0.5)
        ft.loops[1][uv_layer].uv = rings_uv[0][si]
        ft.loops[2][uv_layer].uv = rings_uv[0][sj]
        fb = bm.faces.new((c_bot, rings_b[0][sj], rings_b[0][si]))
        fb.loops[0][uv_layer].uv = (0.5, 0.5)
        fb.loops[1][uv_layer].uv = rings_uv[0][sj]
        fb.loops[2][uv_layer].uv = rings_uv[0][si]

    for ri in range(rings - 1):
        for si in range(segs):
            sj = (si + 1) % segs
            ft = bm.faces.new((rings_t[ri][si], rings_t[ri + 1][si], rings_t[ri + 1][sj], rings_t[ri][sj]))
            ft.loops[0][uv_layer].uv = rings_uv[ri][si]
            ft.loops[1][uv_layer].uv = rings_uv[ri + 1][si]
            ft.loops[2][uv_layer].uv = rings_uv[ri + 1][sj]
            ft.loops[3][uv_layer].uv = rings_uv[ri][sj]
            fb = bm.faces.new((rings_b[ri][si], rings_b[ri][sj], rings_b[ri + 1][sj], rings_b[ri + 1][si]))
            fb.loops[0][uv_layer].uv = rings_uv[ri][si]
            fb.loops[1][uv_layer].uv = rings_uv[ri][sj]
            fb.loops[2][uv_layer].uv = rings_uv[ri + 1][sj]
            fb.loops[3][uv_layer].uv = rings_uv[ri + 1][si]

    ot, ob, ouv = rings_t[-1], rings_b[-1], rings_uv[-1]
    for si in range(segs):
        sj = (si + 1) % segs
        fs = bm.faces.new((ot[si], ob[si], ob[sj], ot[sj]))
        fs.loops[0][uv_layer].uv = ouv[si]
        fs.loops[1][uv_layer].uv = ouv[si]
        fs.loops[2][uv_layer].uv = ouv[sj]
        fs.loops[3][uv_layer].uv = ouv[sj]

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    set_smooth(obj, True)
    return obj


def build_face_details():
    """Eyes_Obsidian, Eye_Catchlights (conformed flush dual sparkle), and Nose_And_Whiskers."""
    eye_radii_b = (0.066, 0.064, 0.066)
    eye_parts, catch_parts = [], []
    for sx in (-1, 1):
        eye_center_g = Vector((sx * 0.144, 0.218, 0.602))
        eye_parts.append(create_ellipsoid(f"eye_{sx}", eye_radii_b, loc=g2b(eye_center_g), segs=32, rings=22))
        # Conformed glossy highlight lenses hugging the exact eye dome (+0.5..1.8mm -> ZERO bulge/overlap!)
        catch_parts.append(
            _create_eye_catchlight_cap(
                f"catch1_{sx}",
                eye_center_g,
                eye_radii_b,
                dir_g=Vector((sx * 0.26, 0.44, 0.860)).normalized(),
                ang_radius=0.29,
                off_in=0.0005,
                off_out=0.0018,
                rings=4,
                segs=24,
            )
        )
        catch_parts.append(
            _create_eye_catchlight_cap(
                f"catch2_{sx}",
                eye_center_g,
                eye_radii_b,
                dir_g=Vector((-sx * 0.16, -0.34, 0.926)).normalized(),
                ang_radius=0.140,
                off_in=0.0005,
                off_out=0.0016,
                rings=3,
                segs=18,
            )
        )
    eyes = join_objects(eye_parts, "Eyes_Obsidian", smooth=True)
    catches = join_objects(catch_parts, "Eye_Catchlights", smooth=True)

    nw_parts = [create_ellipsoid("nose_btn", (0.032, 0.026, 0.024), loc=g2b(0.0, 0.174, 0.718), segs=20, rings=14)]
    # Smoothly swept whiskers rooted cleanly in the muzzle whisker-pads, well below the eyes
    # (Y <= 0.146 vs Eye Y_min = 0.152, >22mm 3D eye clearance) and curving completely clear
    # in front of the puffy cheeks (ZERO eye clipping & ZERO cheek re-entry!), compact enough
    # for durable 115mm physical figurine merchandise!
    whisker_specs = [
        # Upper whisker: roots cleanly in muzzle pad, sweeps gently outward & slightly up outside cheek
        [(0.056, 0.142, 0.674), (0.112, 0.142, 0.662), (0.188, 0.143, 0.641), (0.264, 0.146, 0.606)],
        # Middle whisker: slightly longest graceful central arc
        [(0.056, 0.133, 0.672), (0.115, 0.131, 0.660), (0.196, 0.128, 0.638), (0.278, 0.123, 0.601)],
        # Lower whisker: shorter gentle downward sweep
        [(0.054, 0.123, 0.664), (0.110, 0.118, 0.652), (0.184, 0.109, 0.630), (0.256, 0.098, 0.594)],
    ]
    for sx in (-1, 1):
        for wi, ctrl_g in enumerate(whisker_specs):
            w_pts = catmull_rom([g2b(sx * x, y, z) for (x, y, z) in ctrl_g], samples_per_seg=6)
            nw_parts.append(
                create_lofted_tube(
                    f"whisk_{sx}_{wi}",
                    w_pts,
                    radius_fn=lambda u: 0.0040 * (1.0 - 0.62 * u) + 0.0014,
                    radial_segs=10,
                )
            )
    nose_whisk = join_objects(nw_parts, "Nose_And_Whiskers", smooth=True)
    return eyes, catches, nose_whisk


def build_daoist_robe_and_bagua(body, torso_bvh=None):
    """
    Tailored Wudang Daoist Robe (Daoist_Robe) + Crimson Cord/Tassels (Wudang_Charm_Cord)
    + Gleaming 3D Gilded Bagua Trigrams & Medallions (Wudang_Charm_Gold).

    - Uses `torso_bvh` (neck/chest/belly/rump without overhanging cranium) so the white-trimmed
      indigo Daoist collar hugs the shoulders & nape organically (ZERO stiff blue plastic funnel!).
    - Sculpted wind-rippled silk pleats & gracefully rounded Ming tunic hem (ZERO boxy cardboard flap!).
    - Razor-sharp 3D Back Taiji-Bagua (先天八卦), sleeve mini-Bagua, and gilded chest clasp!
    """
    body_bvh = _bvh_from_obj(body)
    dorsal_bvh = torso_bvh if torso_bvh is not None else body_bvh

    robe_tagged_objs = []   # list of (obj, tag_name) for sharp zero-bleed coloring!
    cord_parts = []
    gold_parts = []

    def _sstep(e0, e1, x):
        t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
        return t * t * (3.0 - 2.0 * t)

    # -------------------------------------------------------------------------
    # A) DORSAL DAOIST ROBE BACK MANTLE & WIND-RIPPLED ROUNDED HEM (武当道青后袍 + 月白滚边)
    #    Drapes naturally from the anatomical nape base (z=+0.235) down to a gracefully
    #    curved, wind-pleated rear hem (z=-0.435 at center curving softly to -0.378 at flanks)!
    # -------------------------------------------------------------------------
    nu_back, nv_back = 24, 26
    bt_grid, bb_grid = [], []
    for iv in range(nv_back + 1):
        v = iv / nv_back  # 0 = nape base, 1 = curved rear hem
        # Tailored width hugging shoulders & hips naturally (no boxy flaring flap!)
        half_w = 0.146 + 0.080 * math.sin(min(1.0, v * 1.12) * math.pi) + 0.012 * (v ** 1.35)
        row_t, row_b = [], []
        for iu in range(nu_back + 1):
            u = (iu / nu_back) * 2.0 - 1.0  # -1..+1 left-to-right
            gx = u * half_w
            # Gently curved shoulder neckline at front & rounded tunic hem at rear (no 90-deg cardboard corners!)
            gz_front = 0.232 + 0.036 * (u * u)
            gz_rear  = -0.432 + 0.056 * (u * u)
            gz = gz_front * (1.0 - v) + gz_rear * v

            # Raycast torso_bvh (skull-free!) so the nape sits cleanly flush on neck/shoulders!
            q_gx = max(-0.19, min(0.19, gx * 0.88))
            q_gz = max(-0.39, min(0.24, gz))
            y_surf, _ = _ray_top_y(dorsal_bvh, q_gx, q_gz, fallback_y=0.175)
            # Keep nape contour sleek and organically nested beneath the back of the head!
            nape_cap = 0.246 + 0.010 * (1.0 - abs(u))
            if v < 0.25:
                nape_blend = 1.0 - _sstep(0.0, 0.25, v)
                y_surf = y_surf * (1.0 - nape_blend) + min(y_surf, nape_cap) * nape_blend

            # Graceful flank drape curving cleanly over the sides while staying safely above wing roots!
            flank_drop = 0.052 * (abs(u) ** 2.15) * (1.0 - 0.25 * v)
            # Natural wind-rippled silk drape pleats behind the waist sash (v > 0.56), flowing smoothly with zero duck-tail step!
            hem_t = _sstep(0.56, 1.0, v)
            wind_pleats = (
                0.0075 * math.cos(u * math.pi * 4.0) * (1.0 - 0.28 * u * u)
                + 0.0030 * math.cos(u * math.pi * 2.0)
            ) * hem_t
            # Gentle sleek contour over the slender tail root (no stiff upward flip!)
            tail_arch = 0.007 * math.exp(-((u / 0.36) ** 2)) * _sstep(0.75, 1.0, v)
            # Subtle collar-edge settle right at v=0 so fabric hugs the neck skin cleanly
            nape_tuck = -0.010 * (1.0 - _sstep(0.0, 0.14, v))
            gy_outer = max(0.096, y_surf + 0.022 + nape_tuck - flank_drop + wind_pleats + tail_arch)

            # Supple lined silk thickness tapering cleanly toward the fluttering hem edge
            thick = 0.0135 * (1.0 - 0.36 * hem_t)
            if abs(u) > 0.88:
                thick *= 0.82
            row_t.append(g2b(gx, gy_outer, gz))
            row_b.append(g2b(gx, gy_outer - thick, gz))
        bt_grid.append(row_t)
        bb_grid.append(row_b)

    robe_back = _create_thick_surface_grid("robe_back_mantle", bt_grid, bb_grid, flip=False)
    robe_tagged_objs.append((robe_back, "robe_silk_back"))

    # Continuous single-piece sleek moon-white silk perimeter trim (left slit -> rounded rear hem -> right slit!)
    perim_raw = (
        [bt_grid[iv][0] for iv in range(3, nv_back + 1, 2)]
        + [bt_grid[nv_back][iu] + Vector((0, 0, 0.0012)) for iu in range(1, nu_back)]
        + [bt_grid[iv][nu_back] for iv in range(nv_back, 2, -2)]
    )
    perim_smooth = catmull_rom(perim_raw, samples_per_seg=2)
    robe_tagged_objs.append(
        (create_lofted_tube("robe_perim_trim", perim_smooth, radius_fn=lambda u: (0.0082, 0.0048), radial_segs=8), "robe_white_trim")
    )

    # -------------------------------------------------------------------------
    # B) VENTRAL CHEST & BELLY ROBE APRON (前襟) + ORGANIC DRAPED CROSS-COLLAR (交领右衽)
    # -------------------------------------------------------------------------
    nu_f, nv_f = 18, 18
    ft_grid, fb_grid = [], []
    for iv in range(nv_f + 1):
        v = iv / nv_f  # 0 = throat (z=+0.34), 1 = lower belly hem (z=-0.34)
        gz = 0.34 - v * 0.68
        half_w = 0.140 + 0.065 * math.sin(v * math.pi)
        row_t, row_b = [], []
        for iu in range(nu_f + 1):
            u = (iu / nu_f) * 2.0 - 1.0
            gx = u * half_w
            q_gx = max(-0.18, min(0.18, gx * 0.90))
            q_gz = max(-0.34, min(0.32, gz))
            y_surf, _ = _ray_bot_y(body_bvh, q_gx, q_gz, fallback_y=-0.13)
            # Curve softly up toward flanks strictly below the wing roots (ZERO wing clip!)
            flank_up = 0.040 * (abs(u) ** 2.1)
            gy_outer = min(-0.022, y_surf - 0.026 + flank_up)
            row_t.append(g2b(gx, gy_outer, gz))          # outer (downward facing)
            row_b.append(g2b(gx, gy_outer + 0.014, gz))  # inner (against belly)
        ft_grid.append(row_t)
        fb_grid.append(row_b)

    robe_front = _create_thick_surface_grid("robe_front_apron", ft_grid, fb_grid, flip=True)
    robe_tagged_objs.append((robe_front, "robe_silk_front"))

    # Tailored organically draped Ming Daoist White Cross-Collar hugging the nape & shoulders!
    # At nape (ang=0): gy=0.258, gz=0.240 (sits flush atop neck fur y=0.247, ZERO stiff funnel wall!)
    collar_nape_pts = []
    for k in range(27):
        t = k / 26.0
        ang = math.radians(-112.0 + 224.0 * t)
        sa = math.sin(ang)
        ca = math.cos(ang)
        gx = sa * 0.172
        # Smooth organic neckline: low resting nape (0.258) sweeping gracefully down over shoulders to chest (0.070)
        gy_n = 0.124 + ca * 0.134
        gz_n = 0.242 + (1.0 - ca) * 0.072
        collar_nape_pts.append(g2b(gx, gy_n, gz_n))
    robe_tagged_objs.append(
        (create_lofted_tube("collar_white_nape", collar_nape_pts, radius_fn=lambda u: (0.0165 * (0.90 + 0.18 * math.sin(u * math.pi)), 0.0095), radial_segs=12), "robe_white_trim")
    )

    # Crossed chest lapels (authentic 交领右衽: wearer's LEFT +X crosses OVER wearer's RIGHT -X)
    lapel_L = catmull_rom([
        g2b( 0.156, 0.074, 0.342),
        g2b( 0.112, 0.010, 0.366),
        g2b( 0.032, -0.058, 0.330),
        g2b(-0.055, -0.118, 0.215),
        g2b(-0.115, -0.142, 0.065),
    ], samples_per_seg=6)
    lapel_R = catmull_rom([
        g2b(-0.156, 0.074, 0.342),
        g2b(-0.112, 0.010, 0.366),
        g2b(-0.025, -0.050, 0.324),
        g2b( 0.038, -0.098, 0.245),
    ], samples_per_seg=6)
    robe_tagged_objs.append((create_lofted_tube("lapel_white_L", lapel_L, radius_fn=lambda u: (0.0165 * (1.0 - 0.16 * u), 0.0092), radial_segs=10), "robe_white_trim"))
    robe_tagged_objs.append((create_lofted_tube("lapel_white_R", lapel_R, radius_fn=lambda u: (0.0155 * (1.0 - 0.18 * u), 0.0088), radial_segs=10), "robe_white_trim"))

    # Subtle inner dark-indigo silk collar piping tucked neatly behind white nape edge (zero front gap!)
    lining_pts = [p + Vector((0, 0.005, 0.002)) for p in collar_nape_pts[4:-4]]
    robe_tagged_objs.append((create_lofted_tube("collar_indigo_inner", lining_pts, radius_fn=lambda u: (0.0085, 0.0055), radial_segs=8), "robe_sash_dark"))

    # -------------------------------------------------------------------------
    # C) HOLLOW OPEN-CUFF DAOIST FOREARM SLEEVES + ROLLED MOON-WHITE CUFFS (敞口道袖与月白袖口)
    #    Genuinely hollow with real fabric wall thickness -> russet wrists emerge naturally!
    # -------------------------------------------------------------------------
    sleeve_objs = []
    for sx in (-1, 1):
        sl_pts = catmull_rom([
            g2b(sx * 0.150, 0.052, 0.190),
            g2b(sx * 0.232, 0.048, 0.220),
            g2b(sx * 0.312, 0.044, 0.252),
            g2b(sx * 0.376, 0.040, 0.280),
        ], samples_per_seg=6)
        def _sleeve_prof(u, th):
            rx = 0.96 + 0.10 * u
            ry = 0.90 + 0.08 * u
            return (math.cos(th) * rx, math.sin(th) * ry)
        # Main indigo hollow sleeve ends cleanly inside the white cuff (single crisp color seam, ZERO arm poke!)
        sl = _create_hollow_sleeve(
            f"dao_sleeve_{sx}", sl_pts[:-1],
            r_out_fn=lambda u: 0.095 - 0.004 * math.sin(u * math.pi) + 0.005 * u,
            wall_thick=0.010, radial_segs=24, profile_fn=_sleeve_prof, lip_flare=0.002
        )
        robe_tagged_objs.append((sl, "robe_silk_sleeve"))
        sleeve_objs.append((sx, sl))

        # Seamless hollow open rolled moon-white cuff band crowning the sleeve wrist!
        cuff_pts = [sl_pts[-4], sl_pts[-3], sl_pts[-2], sl_pts[-1]]
        cuff = _create_hollow_sleeve(
            f"dao_cuff_{sx}", cuff_pts,
            r_out_fn=lambda u: 0.102 + 0.0035 * math.sin(u * math.pi),
            wall_thick=0.014, radial_segs=24, profile_fn=_sleeve_prof, lip_flare=0.004
        )
        robe_tagged_objs.append((cuff, "robe_white_trim"))

    # -------------------------------------------------------------------------
    # D) WIDE DAOIST WAIST SASH (腰带) + WIND-SWEPT SILK RIBBON TAILS (飘带)
    #    Hugs the tailored waist cleanly behind the Back Bagua with gracefully curved ribbons!
    # -------------------------------------------------------------------------
    sash_back_pts = []
    for k in range(21):
        u = (k / 20.0) * 2.0 - 1.0
        gx = u * 0.226
        gz = -0.258 - 0.016 * (u * u)
        q_gx = max(-0.19, min(0.19, gx * 0.88))
        y_surf, _ = _ray_top_y(dorsal_bvh, q_gx, gz, fallback_y=0.165)
        gy = max(0.096, y_surf + 0.031 - 0.044 * (abs(u) ** 2.15))
        sash_back_pts.append(g2b(gx, gy, gz))
    robe_tagged_objs.append((create_lofted_tube("waist_sash_back", sash_back_pts, radius_fn=lambda u: (0.022, 0.012), radial_segs=12), "robe_sash_dark"))

    # Delicate white silk piping borders framing the dark waist sash
    sash_pipe_f = [p + Vector((0, -0.020, 0.002)) for p in sash_back_pts[1:-1]]
    sash_pipe_b = [p + Vector((0, 0.020, 0.002)) for p in sash_back_pts[1:-1]]
    robe_tagged_objs.append((create_lofted_tube("sash_pipe_f", sash_pipe_f, radius_fn=lambda u: 0.0058, radial_segs=8), "robe_white_trim"))
    robe_tagged_objs.append((create_lofted_tube("sash_pipe_b", sash_pipe_b, radius_fn=lambda u: 0.0058, radial_segs=8), "robe_white_trim"))

    # Twin flowing Daoist sash ribbons hugging cleanly over the pleated rear hem with gentle wind-drape!
    for sx in (-1, 1):
        r_pts = catmull_rom([
            g2b(sx * 0.098, 0.172, -0.262),
            g2b(sx * 0.132, 0.160, -0.332),
            g2b(sx * 0.146, 0.148, -0.398),
            g2b(sx * 0.134, 0.142, -0.448),
        ], samples_per_seg=5)
        robe_tagged_objs.append((create_lofted_tube(f"sash_tail_{sx}", r_pts, radius_fn=lambda u: (0.016 * (1.0 - 0.25 * u), 0.0048), radial_segs=8), "robe_sash_dark"))
        gold_parts.append(create_ellipsoid(f"sash_tip_gold_{sx}", (0.010, 0.016, 0.007), loc=r_pts[-1], segs=10, rings=8))

    # -------------------------------------------------------------------------
    # E) #1 HERO FOCAL POINT: LARGE 3D SCULPTED BACK TAIJI-BAGUA EMBLEM (背部大太极八卦)
    # -------------------------------------------------------------------------
    robe_back_bvh = _bvh_from_obj(robe_back)

    def back_bagua_surface(u, v):
        gx = u
        gz = -0.022 + v
        hit, nrm, _, _ = robe_back_bvh.ray_cast(g2b(gx, 1.2, gz), Vector((0.0, 0.0, -1.0)), 2.4)
        if hit is not None:
            nn = nrm.normalized() if nrm.z >= 0 else -nrm.normalized()
            nn = (nn * 0.60 + Vector((0.0, 0.0, 1.0)) * 0.40).normalized()
            return hit, nn
        return g2b(gx, 0.220, gz), Vector((0.0, 0.0, 1.0))

    bg_robe_parts, bg_gold_parts = _build_bagua_emblem_parts(
        "back_bagua", back_bagua_surface, R_outer=0.164, z_base=0.0020, include_trigrams=True, trigram_scale=1.06, relief_scale=0.62
    )
    robe_tagged_objs.extend(bg_robe_parts)
    gold_parts.extend(bg_gold_parts)

    # -------------------------------------------------------------------------
    # F) #2 MINI TIGHTLY-CONFORMED TAIJI-BAGUA MEDALLIONS ON BOTH DAOIST SLEEVES
    #    Low-profile embroidered jewelry relief hugging upper sleeve top cleanly!
    # -------------------------------------------------------------------------
    for sx, sl_obj in sleeve_objs:
        sl_bvh = _bvh_from_obj(sl_obj)
        cx, cz = sx * 0.268, 0.234

        def sleeve_bagua_surface(u, v, _bvh=sl_bvh, _sx=sx, _cx=cx, _cz=cz):
            gx = _cx + u * 0.85
            gz = _cz + v * 0.85
            ray_dir = Vector((-0.18 * _sx, 0.0, -0.98)).normalized()
            ray_orig = g2b(gx, 0.55, gz) - ray_dir * 0.25
            hit, nrm, _, _ = _bvh.ray_cast(ray_orig, ray_dir, 1.5)
            if hit is not None:
                nn = nrm.normalized()
                if nn.dot(-ray_dir) < 0:
                    nn = -nn
                return hit, (nn * 0.65 + (-ray_dir) * 0.35).normalized()
            return g2b(gx, 0.135, gz), Vector((0.18 * _sx, 0.0, 0.98)).normalized()

        sl_robe_parts, sl_gold_parts = _build_bagua_emblem_parts(
            f"sleeve_bagua_{sx}", sleeve_bagua_surface, R_outer=0.034, z_base=0.0012, include_trigrams=False, relief_scale=0.48
        )
        robe_tagged_objs.extend(sl_robe_parts)
        gold_parts.extend(sl_gold_parts)

    # -------------------------------------------------------------------------
    # G) #3 GILDED CHEST TAIJI-BAGUA CLASP (胸前太极八卦金扣) + CRIMSON CORD/TASSEL
    #    Seated neatly at the crossed collar Y-intersection + crimson waist tie cord!
    # -------------------------------------------------------------------------
    center_g = Vector((0.0, 0.002, 0.410))
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.068, depth=0.022, location=g2b(center_g), rotation=(math.radians(78), 0, math.radians(22.5)))
    disc = bpy.context.active_object
    disc.name = "chest_bagua_disc"
    bev = disc.modifiers.new("Bevel", 'BEVEL')
    bev.width = 0.006
    bev.segments = 2
    gold_parts.append(disc)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.064, minor_radius=0.009, major_segments=24, minor_segments=10, location=g2b(center_g), rotation=(math.radians(78), 0, 0))
    gold_parts.append(bpy.context.active_object)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.018, minor_radius=0.0055, major_segments=16, minor_segments=8, location=g2b(0.0, 0.068, 0.402), rotation=(0, math.radians(90), 0))
    gold_parts.append(bpy.context.active_object)
    # Raised 3D Taiji S-curve & yin-yang dots on chest medallion
    taiji_pts = catmull_rom([
        g2b(0.0, 0.042, 0.425),
        g2b(0.018, 0.021, 0.426),
        g2b(0.0, 0.002, 0.424),
        g2b(-0.018, -0.019, 0.421),
        g2b(0.0, -0.040, 0.418),
    ], samples_per_seg=5)
    gold_parts.append(create_lofted_tube("chest_taiji_s", taiji_pts, radius_fn=lambda u: 0.0055, radial_segs=8))
    gold_parts.append(create_ellipsoid("chest_tj_d1", (0.009, 0.006, 0.009), loc=g2b(0.0, 0.021, 0.426), segs=10, rings=8))
    gold_parts.append(create_ellipsoid("chest_tj_d2", (0.009, 0.006, 0.009), loc=g2b(0.0, -0.019, 0.420), segs=10, rings=8))

    # Gilded waist-clasp bead at back center of waist sash
    gold_parts.append(create_ellipsoid("waist_clasp_gold", (0.032, 0.026, 0.016), loc=sash_back_pts[len(sash_back_pts) // 2] + Vector((0, 0, 0.012)), segs=14, rings=10))

    # Crimson Daoist silk cord + chest tassel + waist knot accent (Wudang_Charm_Cord)
    # Front cord loop holding chest Taiji medallion
    cord_front = catmull_rom([
        g2b(-0.11, 0.055, 0.365),
        g2b(-0.04, 0.072, 0.402),
        g2b(0.0, 0.070, 0.405),
        g2b(0.04, 0.072, 0.402),
        g2b(0.11, 0.055, 0.365),
    ], samples_per_seg=5)
    cord_parts.append(create_lofted_tube("chest_cord_loop", cord_front, radius_fn=lambda u: 0.0095, radial_segs=8))
    # Sculpted Chinese knot bead + gilded collar + 6-strand flowing crimson silk tassel!
    cord_parts.append(create_ellipsoid("charm_knot_bead", (0.015, 0.015, 0.013), loc=g2b(0.0, -0.062, 0.400), segs=12, rings=8))
    gold_parts.append(create_ellipsoid("charm_tassel_cap", (0.014, 0.014, 0.009), loc=g2b(0.0, -0.074, 0.394), segs=12, rings=8))
    for ti in range(6):
        ang = (ti / 6.0) * 2.0 * math.pi
        ox, oz_s = math.cos(ang) * 0.013, math.sin(ang) * 0.009
        st_pts = catmull_rom([
            g2b(ox * 0.35, -0.076, 0.392 + oz_s * 0.35),
            g2b(ox * 0.85, -0.106, 0.374 + oz_s * 0.85),
            g2b(ox * 1.25, -0.138, 0.348 + oz_s * 1.15),
        ], samples_per_seg=4)
        cord_parts.append(create_lofted_tube(f"charm_tassel_{ti}", st_pts, radius_fn=lambda u: 0.0052 * (1.0 - 0.35 * u), radial_segs=6))

    # Lush crimson silk Daoist waist sash belt + sculpted bow loops + twin fluttering ribbon tails!
    # Echoes ref_04's vivid imperial-crimson Daoist belt pop while staying cleanly clear of Back Bagua & tail root!
    waist_mid = sash_back_pts[len(sash_back_pts) // 2] + Vector((0, 0, 0.015))
    waist_cord_pts = [p + Vector((0, 0, 0.013)) for p in sash_back_pts[1:-1]]
    cord_parts.append(
        create_lofted_tube("waist_red_cord", waist_cord_pts, radius_fn=lambda u: (0.0145, 0.0078), radial_segs=10)
    )
    # Sculpted pleated silk center knot resting proudly atop waist clasp
    cord_parts.append(create_ellipsoid("waist_red_knot", (0.024, 0.018, 0.014), loc=waist_mid + Vector((0, 0.004, 0.004)), segs=12, rings=8))
    for sx in (-1, 1):
        # Generous sculpted crimson silk bow loops sweeping cleanly left/right behind the Back Bagua
        w_loop = catmull_rom([
            waist_mid + Vector((0, 0.002, 0.002)),
            waist_mid + Vector((sx * 0.046, -0.006, 0.018)),
            waist_mid + Vector((sx * 0.078,  0.022, 0.015)),
            waist_mid + Vector((sx * 0.058,  0.044, 0.007)),
            waist_mid + Vector((sx * 0.022,  0.026, 0.004)),
            waist_mid + Vector((0, 0.004, 0.002)),
        ], samples_per_seg=4)
        cord_parts.append(
            create_lofted_tube(
                f"waist_bow_{sx}", w_loop,
                radius_fn=lambda u: (0.0145 * (0.72 + 0.45 * math.sin(u * math.pi)), 0.0068),
                radial_segs=8,
            )
        )
        # Twin gracefully billowing crimson silk ribbon tails draping snugly over the pleated rear hem!
        rt_pts = catmull_rom([
            waist_mid + Vector((sx * 0.016, 0.012,  0.002)),
            waist_mid + Vector((sx * 0.058, 0.072, -0.016)),
            waist_mid + Vector((sx * 0.102, 0.138, -0.036)),
            waist_mid + Vector((sx * 0.120, 0.200, -0.046)),
            waist_mid + Vector((sx * 0.102, 0.244, -0.049)),
        ], samples_per_seg=4)
        cord_parts.append(
            create_lofted_tube(
                f"waist_ribbon_tail_{sx}", rt_pts,
                radius_fn=lambda u: (0.0052 * (1.0 - 0.15 * u), 0.0165 * (0.78 + 0.36 * math.sin(u * math.pi * 0.85))),
                radial_segs=8,
            )
        )

    # Tag every vertex of each robe sub-object BEFORE joining so colors stay 100% razor-sharp!
    TAG_IDS = {
        "robe_silk_back": 0,
        "robe_silk_front": 1,
        "robe_silk_sleeve": 2,
        "robe_white_trim": 3,
        "robe_sash_dark": 4,
        "bagua_bg": 5,
        "taiji_yang": 6,
        "taiji_yin": 7,
    }
    for obj, tag in robe_tagged_objs:
        # Triangulate & clean needle/zero-area degenerate triangles before tagging -> 0 degenerate faces in glTF!
        bm_cl = bmesh.new()
        bm_cl.from_mesh(obj.data)
        bmesh.ops.triangulate(bm_cl, faces=bm_cl.faces)
        bmesh.ops.dissolve_degenerate(bm_cl, dist=5e-4, edges=bm_cl.edges)
        tiny = [f for f in bm_cl.faces if f.calc_area() < 5e-7]
        if tiny:
            bmesh.ops.delete(bm_cl, geom=tiny, context='FACES')
        bm_cl.to_mesh(obj.data)
        bm_cl.free()
        obj.data.update()
        tid = TAG_IDS[tag]
        attr = obj.data.attributes.new(name="RobePartTag", type='INT', domain='POINT')
        attr.data.foreach_set("value", [tid] * len(obj.data.vertices))

    # Join robe parts while preserving the per-vertex RobePartTag attribute!
    robe_objs_only = [o for o, _ in robe_tagged_objs]
    bpy.ops.object.select_all(action='DESELECT')
    for o in robe_objs_only:
        o.select_set(True)
    bpy.context.view_layer.objects.active = robe_objs_only[0]
    for o in robe_objs_only:
        for mod in list(o.modifiers):
            bpy.context.view_layer.objects.active = o
            bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.context.view_layer.objects.active = robe_objs_only[0]
    bpy.ops.object.join()
    robe = bpy.context.active_object
    robe.name = "Daoist_Robe"

    cord = join_objects(cord_parts, "Wudang_Charm_Cord", smooth=True)
    gold = join_objects(gold_parts, "Wudang_Charm_Gold", smooth=False)
    return robe, cord, gold


def main():
    clear_scene()

    body, torso_bvh = build_body_plush()
    wing_l = build_wing_patagium(+1)
    wing_r = build_wing_patagium(-1)
    tail = build_tail_plume()
    eyes, catches, nose_whisk = build_face_details()
    robe, cord, gold = build_daoist_robe_and_bagua(body, torso_bvh=torso_bvh)

    all_objs = [body, wing_l, wing_r, tail, eyes, catches, nose_whisk, robe, cord, gold]
    for o in [body, eyes, catches, nose_whisk, robe, cord, gold]:
        smart_uv_if_missing(o)

    print("Computing BVH raytraced AO for Daoist-Robed Bagua Feishu...")
    bvh = build_scene_bvh(all_objs)

    # Authentic Red-and-White Giant Flying Squirrel (红白鼯鼠) + Wudang Daoist Indigo Robe Palette!
    C_RUSSET_DEEP = np.array([0.48, 0.14, 0.08])
    C_RUSSET_MAIN = np.array([0.76, 0.27, 0.14])
    C_RUSSET_WARM = np.array([0.89, 0.41, 0.22])
    C_CREAM_PURE  = np.array([0.98, 0.95, 0.89])
    C_EAR_PINK    = np.array([0.84, 0.52, 0.44])
    C_BLUSH       = np.array([0.95, 0.60, 0.54])
    C_PAW_TAUPE   = np.array([0.86, 0.73, 0.62])

    # Wudang Daoist Robe Silk Palette (鲜明武当道青蓝 + 素净月白滚边 + 纯净黑白太极!)
    C_ROBE_INDIGO = np.array([0.16, 0.36, 0.62])
    C_ROBE_DEEP   = np.array([0.08, 0.20, 0.40])
    C_ROBE_HI     = np.array([0.30, 0.52, 0.78])
    C_ROBE_WHITE  = np.array([0.96, 0.96, 0.94])
    C_ROBE_SASH   = np.array([0.09, 0.14, 0.24])
    C_BAGUA_BG    = np.array([0.05, 0.08, 0.14])
    C_TAIJI_YANG  = np.array([0.99, 0.98, 0.94])
    C_TAIJI_YIN   = np.array([0.03, 0.04, 0.06])

    def smoothstep(e0, e1, x):
        if e0 == e1:
            return 0.0
        if e0 > e1:
            t = max(0.0, min(1.0, (e0 - x) / (e0 - e1)))
        else:
            t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
        return t * t * (3.0 - 2.0 * t)

    def col_body(pos, nrm, ao, curv, uv0):
        gp = b2g(pos)
        ax = abs(gp.x)
        # Ultra-clean, smooth symmetrical Red-and-White Giant Flying Squirrel coat (ZERO jagged forehead blotches!)
        is_belly = smoothstep(0.08, -0.04, gp.y) * smoothstep(0.46, 0.30, gp.z)
        # Smooth oval cream-white facial mask covering cheeks, chin & muzzle cleanly below the chestnut crown cap
        face_cap_y = 0.275 - 0.095 * (ax / 0.24) ** 2 + 0.045 * smoothstep(0.50, 0.70, gp.z)
        is_face_mask = smoothstep(0.38, 0.56, gp.z) * smoothstep(face_cap_y + 0.045, face_cap_y - 0.045, gp.y)
        white_w = max(is_belly, is_face_mask)
        paw_w = smoothstep(0.45, 0.54, ax)
        ear_in = smoothstep(0.33, 0.41, gp.y) * smoothstep(0.12, 0.19, ax) * smoothstep(0.39, 0.44, gp.z)
        d_blush = math.hypot(ax - 0.185, gp.y - 0.162) + abs(gp.z - 0.55) * 1.25
        blush_w = smoothstep(0.115, 0.025, d_blush) * 0.42
        # Soft warm rose-cocoa tint inside the sculpted :3 smile & philtrum crease!
        smile_w = 0.0
        if gp.z > 0.65 and ax < 0.050 and 0.120 < gp.y < 0.158:
            sy = 0.131 + 0.013 * ((ax - 0.022) / 0.026) ** 2
            s_arc = smoothstep(0.0070, 0.0012, abs(gp.y - sy)) * smoothstep(0.050, 0.036, ax)
            s_phil = smoothstep(0.0070, 0.0012, ax) * smoothstep(0.130, 0.138, gp.y) * smoothstep(0.158, 0.150, gp.y)
            smile_w = max(s_arc, s_phil * 0.78) * 0.54
        # Smooth velvety chestnut-russet dorsal & crown fur (no harsh curvature speckles on forehead!)
        crown_soft = smoothstep(0.34, 0.52, gp.z)
        russet = (
            C_RUSSET_DEEP * (1.0 - smoothstep(0.0, 0.24, ax)) * 0.25
            + C_RUSSET_MAIN * 0.75
            + C_RUSSET_WARM * max(0.0, curv - 0.52) * (0.36 * (1.0 - crown_soft * 0.72))
        )
        c = russet * (1.0 - white_w) + C_CREAM_PURE * white_w
        c = c * (1.0 - paw_w * 0.72) + C_PAW_TAUPE * (paw_w * 0.72)
        c = c * (1.0 - ear_in * 0.80) + C_EAR_PINK * (ear_in * 0.80)
        c = c * (1.0 - blush_w) + C_BLUSH * blush_w
        c = c * (1.0 - smile_w) + np.array([0.56, 0.30, 0.27]) * smile_w
        # Gentle soft plush AO (0.68..1.00 so face & throat never turn muddy dark brown!)
        c *= (0.68 + 0.32 * ao)
        return tuple(np.clip(c, 0.06, 0.99))

    def col_wing(pos, nrm, ao, curv, uv0):
        u, v = uv0
        y_lead = 0.038 - u * 0.010
        y_trail = 0.024 - u * 0.012
        camber = 0.036 * (math.sin(u * math.pi) ** 0.90) * math.sin(v * math.pi) + 0.009 * (u ** 2.6) * math.sin(v * math.pi)
        mid_z = (1.0 - v) * y_lead + v * y_trail + camber
        is_top = smoothstep(-0.0025, 0.0035, pos.z - mid_z)
        # Soft feathery cream-fur fringe transition along outer patagium edge
        rim_white = smoothstep(0.80, 0.96, u)
        top_col = C_RUSSET_MAIN * (1.0 - 0.30 * u) + C_RUSSET_WARM * (0.30 * u)
        top_col = top_col * (1.0 - rim_white * 0.88) + C_CREAM_PURE * (rim_white * 0.88)
        c = C_CREAM_PURE * (1.0 - is_top) + top_col * is_top
        c *= (0.56 + 0.44 * ao)
        return tuple(np.clip(c, 0.05, 0.99))

    def col_tail(pos, nrm, ao, curv, uv0):
        u = max(0.0, min(1.0, float(uv0[0])))
        gn = Vector((nrm.x, nrm.z, -nrm.y)).normalized()
        # Luminous soft ivory-cream brush tip over final 28% + delicate plush cream belly-edge transition (echoing ref_04!)
        tip_w = smoothstep(0.68, 0.91, u)
        under_cream = smoothstep(0.05, -0.72, gn.y) * smoothstep(0.12, 0.45, u) * 0.52
        cream_mix = max(tip_w, under_cream)
        # Highlight sculpted plush fur-tuft ribbing with sunlit chestnut-amber sheen & rich crevice depth!
        ridge_hi = max(0.0, curv - 0.49) * 0.54
        crevice_deep = max(0.0, 0.49 - curv) * 0.36
        mid_col = (
            C_RUSSET_DEEP * ((1.0 - u) * 0.24 + crevice_deep)
            + C_RUSSET_MAIN * (0.76 - crevice_deep * 0.45)
            + C_RUSSET_WARM * (0.30 * math.sin(u * math.pi) + ridge_hi)
        )
        c = mid_col * (1.0 - cream_mix) + C_CREAM_PURE * cream_mix
        c *= (0.56 + 0.44 * ao)
        return tuple(np.clip(c, 0.05, 0.99))

    # Read per-vertex RobePartTag so every fabric trim & Taiji fish half gets RAZOR-SHARP color!
    tag_attr = robe.data.attributes.get("RobePartTag")
    robe_tags = [0] * len(robe.data.vertices)
    if tag_attr is not None:
        tag_attr.data.foreach_get("value", robe_tags)
    # Remove custom temp attribute before glTF export so GLB stays ultra-clean
    if tag_attr is not None:
        robe.data.attributes.remove(tag_attr)

    # Custom color baker for Daoist_Robe using vertex index (writes exact 'Color' attr in linear space!)
    def bake_robe_colors():
        ao, curv = compute_vertex_ao_and_curvature(robe, scene_bvh=bvh, ao_dist=0.30, n_rays=20)
        mesh = robe.data
        if "UVMap" not in mesh.uv_layers:
            mesh.uv_layers.new(name="UVMap")
        if "UVMap_AO" not in mesh.uv_layers:
            mesh.uv_layers.new(name="UVMap_AO")
        if "Color" in mesh.color_attributes:
            mesh.color_attributes.remove(mesh.color_attributes["Color"])
        # POINT domain FLOAT_COLOR: immune to Blender 3.4.1 CORNER glTF index bug, exact linear RGBA!
        mesh.color_attributes.new(name="Color", type='FLOAT_COLOR', domain='POINT')

        mesh.uv_layers.active = mesh.uv_layers["UVMap"]
        mesh.uv_layers.active_index = mesh.uv_layers.find("UVMap")
        mesh.uv_layers["UVMap"].active_render = True
        col_attr = mesh.color_attributes["Color"]
        mesh.color_attributes.active_color = col_attr
        mesh.color_attributes.render_color_index = mesh.color_attributes.find("Color")

        uv1_data = mesh.uv_layers["UVMap_AO"].data
        col_data = col_attr.data

        vcols_lin = []
        for vi, v in enumerate(mesh.vertices):
            tid = robe_tags[vi]
            a = float(ao[vi])
            cv = float(curv[vi])
            gp = b2g(v.co)
            if tid in (0, 1, 2):  # Luminous Wudang Daoist Indigo Silk
                weave = 0.5 + 0.5 * math.sin(gp.x * 68.0 + gp.z * 52.0) * math.cos(gp.z * 74.0 - gp.x * 48.0)
                base = C_ROBE_DEEP * (1.0 - a) * 0.35 + C_ROBE_INDIGO * (0.65 + 0.35 * a) + C_ROBE_HI * (max(0.0, cv - 0.48) * 0.42 + weave * 0.07)
                c = base * (0.64 + 0.36 * a)
            elif tid == 3:  # Crisp Moon-White Collar / Cuff / Hem Trim
                c = C_ROBE_WHITE * (0.82 + 0.18 * a)
            elif tid == 4:  # Deep Ink Waist Sash & Tails
                c = C_ROBE_SASH * (0.70 + 0.30 * a)
            elif tid == 5:  # Octagonal Bagua Medallion Backing
                c = C_BAGUA_BG * (0.80 + 0.20 * a)
            elif tid == 6:  # Razor-Sharp Taiji Yang Fish (Pure Bright Ivory, ZERO dulling!)
                c = C_TAIJI_YANG
            else:           # Razor-Sharp Taiji Yin Fish (Pure Deep Obsidian!)
                c = C_TAIJI_YIN
            lin = tuple(float(x) / 12.92 if x <= 0.04045 else ((float(x) + 0.055) / 1.055) ** 2.4 for x in np.clip(c, 0.02, 0.99))
            vcols_lin.append(lin)
            col_data[vi].color = (lin[0], lin[1], lin[2], 1.0)

        for poly in mesh.polygons:
            for li in poly.loop_indices:
                vi = mesh.loops[li].vertex_index
                uv1_data[li].uv = (float(ao[vi]), float(curv[vi]))
        mesh.update()

    bake_robe_colors()
    assign_material(robe, make_vcol_pbr_material("MAT_Feishu_DaoistRobe", roughness=0.58, sheen=0.70, sheen_roughness=0.45, bump_scale=85.0, bump_strength=0.04))

    specs = [
        (body, col_body, make_vcol_pbr_material("MAT_Feishu_Fur", roughness=0.86, sheen=0.85, sheen_roughness=0.55, bump_scale=65.0, bump_strength=0.06)),
        (wing_l, col_wing, make_vcol_pbr_material("MAT_Feishu_WingL", roughness=0.84, sheen=0.80, sheen_roughness=0.55, bump_scale=60.0, bump_strength=0.05)),
        (wing_r, col_wing, make_vcol_pbr_material("MAT_Feishu_WingR", roughness=0.84, sheen=0.80, sheen_roughness=0.55, bump_scale=60.0, bump_strength=0.05)),
        (tail, col_tail, make_vcol_pbr_material("MAT_Feishu_Tail", roughness=0.88, sheen=0.90, sheen_roughness=0.52, bump_scale=55.0, bump_strength=0.07)),
        (eyes, lambda p, n, ao, cv, uv: (0.045, 0.030, 0.025), make_vcol_pbr_material("MAT_Feishu_Eyes", roughness=0.04, metallic=0.05, coat=1.0, coat_roughness=0.02)),
        (catches, lambda p, n, ao, cv, uv: (1.0, 0.99, 0.96), make_vcol_pbr_material("MAT_Feishu_Catch", roughness=0.05, emission=(1.0, 0.99, 0.96), emission_strength=0.4)),
        (nose_whisk, lambda p, n, ao, cv, uv: (0.46, 0.16, 0.15) if (abs(b2g(p).x) < 0.042 and b2g(p).z > 0.685) else (0.95, 0.92, 0.87), make_vcol_pbr_material("MAT_Feishu_Nose", roughness=0.36)),
        (cord, lambda p, n, ao, cv, uv: tuple(np.clip((np.array([0.78, 0.12, 0.10]) + np.array([0.14, 0.07, 0.05]) * max(0.0, cv - 0.50)) * (0.56 + 0.44 * ao), 0.08, 0.96)), make_vcol_pbr_material("MAT_Feishu_Cord", roughness=0.48, sheen=0.58)),
        (gold, lambda p, n, ao, cv, uv: tuple(np.clip(np.array([0.96, 0.78, 0.36]) * (0.68 + 0.32 * ao), 0.18, 0.99)), make_vcol_pbr_material("MAT_Feishu_Gold", metallic=0.92, roughness=0.20, coat=0.28)),
    ]

    for o, cfn, mat in specs:
        ao, curv = compute_vertex_ao_and_curvature(o, scene_bvh=bvh, ao_dist=0.35, n_rays=20)
        write_vcol_and_uv1(o, cfn, ao_arr=ao, curv_arr=curv)
        assign_material(o, mat)

    out_base = os.path.join(OUT_DIR, "wudang_feishu")
    export_all_formats(all_objs, out_base, export_stl=True, save_blend=True)

    render_4angle_sheet(
        all_objs,
        os.path.join(RENDER_DIR, "preview_feishu.png"),
        title="04 Nanyan Feishu · Daoist Robe & Bagua",
        samples=48,
        angles=[
            ("Hero 3/4", -38, 26, 2.55),
            ("Front Face", 0, 14, 2.38),
            ("Side Glide", -86, 18, 2.55),
            ("Top-Back Bagua", 150, 48, 2.45),
        ],
    )


if __name__ == "__main__":
    main()
