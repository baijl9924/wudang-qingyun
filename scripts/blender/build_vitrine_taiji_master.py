#!/usr/bin/env python3
"""
Vitrine Luxury Exhibit #02 (Epilogue Collector Edition ONLY):
云深见势 · 孤崖宗师 (Pass 2 — AI-Reference-Guided Song/Ming Museum Masterpiece v8)

Dedicated museum-grade sculpture for `wudang-figurines.json` -> `/models/vitrine_taiji_master.glb`
(does NOT alter Act 1's mist-apparition `wudang_taiji_master.glb`!).

Modeled directly after the approved Palace Museum concept reference sheet (`ref_02_taiji_master`):
1. Dynamic Open-Front Martial Bow-Stance Taiji Master (`Master_Figure` + `Master_Sashes`):
   - Authentic anatomical wide martial bow-stance (`宽阔弓步`): crisp ~95° bent forward-left
     lead knee with vertical draped shin and braced wide trailing right leg, clad in deeply pleated
     loose ivory-white Daoist trousers (`月白宽松道裤`) gathered into ankle cuffs & dark Ming
     cloud-boots (`云履`) — ZERO balloon/banana legs!
   - Crisp moon-white cross-collared inner Daoist tunic (`中衣交领`) visible across chest, framed
     by a **SINGLE CONTINUOUS OPEN-FRONT CELADON-INDIGO MING CRANE-CLOAK (`青黛开襟鹤氅`)**
     sweeping seamlessly from the open front split around the right flank and across the entire
     wind-blown rear skirt with deep sculpted diagonal `吴带当风` cloth folds!
   - Dynamic Yunshou arms: raised forward right cloud-hand (`高位立掌`) with vertical-pleated
     hanging wide sleeve; lowered cupping left Dantian hand (`低位托按`) with soft, wind-billowing
     wide celadon sleeve curving gracefully rightward — ZERO detached fins!
   - Dignified Ming bronze-inspired sculpted immortal face (`垂帘含光`), neatly combed swept-back
     silver-white hair & topknot (`银发道髻`), seamlessly rooted 5-strand fluted silver beard,
     and double-tiered Ming openwork 8-petal gilded lotus crown (`鎏金仰莲冠`) + Ruyi hairpin.
2. Intimate Single-Stream 3D Swirling Figure-8 Golden Taiji Qi Ribbon (`Taiji_Qi_Ribbons`):
   - One bold, lush, liquid-gold brushed silk ribbon with raised golden edge rails looping
     intimately around the raised right wrist, sweeping in a dynamic S-curve across the chest above
     the lowered palm, swirling out to the right (`X_max ≈ +0.91`), and bridging cleanly behind
     the Master's shoulders!
3. Compact Left-Flank Song Ma Yuan Cliff Pine (`Pine_Trunk` + `Pine_Canopy` — Unobstructed Crown!):
   - Rugged gnarled twisting trunk rising on the left cliff crag (`X_min ≈ -0.94`, balanced with
     `X_max ≈ +0.91` for dead-center turntable seating!) with 9 braided exposed clawing roots,
     pale weathered deadwood jin snags (`舍利枯枝`), and 5 fuller, warm olive-emerald feathery
     Song pine-needle dome canopies cresting to the upper-left so the gilded crown stands clean!
4. Overhanging Fractured `大斧劈皴` Cliff Crag + Bold Curling Celadon Cloud Scrolls (`Cliff_Rock`):
   - Steep multi-faceted dark quartzite cliff overhang with mossy crevices nested inside the
     sleek stepped dark-rosewood circular gallery plinth (`Plinth_Base`) with antique brass trim
     rings (`Gilt_Accents`), hugged by deeply sculpted multi-layered curling celadon cloud scrolls.
"""
import math
import os
import sys
import numpy as np
import bpy
import bmesh
from mathutils import Vector, Euler, Matrix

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
    create_lofted_tube,
    create_lathe,
    create_ellipsoid,
    build_scene_bvh,
    compute_vertex_ao_and_curvature,
    write_vcol_and_uv1,
    smart_uv_if_missing,
    srgb_to_linear_rgb,
    export_all_formats,
    render_4angle_sheet,
)

OUT_DIR = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else os.path.expanduser("~/wudang_blender/out")
RENDER_DIR = sys.argv[sys.argv.index("--") + 2] if "--" in sys.argv and len(sys.argv) > sys.argv.index("--") + 2 else os.path.expanduser("~/wudang_blender/renders")


# ==============================================================================
# BLENDER 5.3 COMPATIBLE SHADING, UV & GEOMETRY HELPERS
# ==============================================================================

def _apply_edge_split_sharp(obj, angle_deg=30.0):
    """Blender 5.3 crisp normal split across sharp architectural / axe-cut ridges."""
    set_smooth(obj, True)
    mod = obj.modifiers.new("EdgeSplitSharp", 'EDGE_SPLIT')
    mod.use_edge_angle = True
    mod.split_angle = math.radians(angle_deg)
    mod.use_edge_sharp = True
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)


def _apply_triplanar_uvs(obj, scale=0.82):
    """Stretch-free world-space triplanar box-projection UVMap for crisp procedural PBR bumps."""
    mesh = obj.data
    if "UVMap" not in mesh.uv_layers:
        mesh.uv_layers.new(name="UVMap")
    uv_layer = mesh.uv_layers["UVMap"].data
    verts = mesh.vertices
    for poly in mesh.polygons:
        n = poly.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for li in poly.loop_indices:
            co = verts[mesh.loops[li].vertex_index].co
            if az >= ax and az >= ay:
                u, v = co.x * scale, co.y * scale
            elif ax >= ay and ax >= az:
                u, v = co.y * scale, co.z * scale
            else:
                u, v = co.x * scale, co.z * scale
            uv_layer[li].uv = (u, v)
    mesh.update()


def _tag_object_int(obj, attr_name, tag_val):
    attr = obj.data.attributes.get(attr_name)
    if attr is None:
        attr = obj.data.attributes.new(name=attr_name, type='INT', domain='POINT')
    attr.data.foreach_set("value", [int(tag_val)] * len(obj.data.vertices))


def _join_tagged_objects(tagged_list, out_name, attr_name="PartTag", smooth=True):
    """Join [(obj, tag_int), ...] while preserving exact per-vertex integer part tags."""
    objs = []
    for obj, tag_val in tagged_list:
        if obj is None:
            continue
        if obj.modifiers:
            bpy.ops.object.select_all(action='DESELECT')
            obj.select_set(True)
            bpy.context.view_layer.objects.active = obj
            for m in list(obj.modifiers):
                bpy.ops.object.modifier_apply(modifier=m.name)
        _tag_object_int(obj, attr_name, tag_val)
        objs.append(obj)

    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    res = bpy.context.view_layer.objects.active
    res.name = out_name
    res.data.name = f"{out_name}_Mesh"
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if smooth is not None:
        set_smooth(res, smooth)
    return res


def _create_calligraphic_ribbon(
    name,
    pts_b,
    width_fn,
    thick_fn,
    up_hint=Vector((0, 0, 1)),
    twist_fn=None,
    profile_mode="gold_silk",
):
    """Watertight museum-sculpted liquid-gold silk / calligraphy ribbon."""
    pts = [Vector(p) for p in pts_b]
    n = len(pts)

    tangents = []
    for i in range(n):
        t = pts[min(n - 1, i + 1)] - pts[max(0, i - 1)]
        t = t.normalized() if t.length > 1e-8 else Vector((0, 0, 1))
        tangents.append(t)

    ref = up_hint if abs(tangents[0].dot(up_hint)) < 0.88 else Vector((1, 0, 0))
    n0 = (ref - tangents[0] * ref.dot(tangents[0])).normalized()
    normals = [n0]
    binormals = [tangents[0].cross(n0).normalized()]
    for i in range(1, n):
        t_prev, t_cur = tangents[i - 1], tangents[i]
        axis = t_prev.cross(t_cur)
        sa = axis.length
        ca = max(-1.0, min(1.0, t_prev.dot(t_cur)))
        if sa > 1e-7:
            rot = Matrix.Rotation(math.atan2(sa, ca), 3, axis.normalized())
            ni = (rot @ normals[-1]).normalized()
        else:
            ni = normals[-1].copy()
        ni = (ni - t_cur * ni.dot(t_cur)).normalized()
        normals.append(ni)
        binormals.append(t_cur.cross(ni).normalized())

    if profile_mode == "gold_silk":
        prof = [
            (-1.00,  0.00),
            (-0.88,  0.90),
            (-0.55,  0.76),
            ( 0.00,  0.54),
            ( 0.55,  0.76),
            ( 0.88,  0.90),
            ( 1.00,  0.00),
            ( 0.88, -0.90),
            ( 0.55, -0.76),
            ( 0.00, -0.54),
            (-0.55, -0.76),
            (-0.88, -0.90),
        ]
    else:
        prof = [
            (-1.00,  0.00),
            (-0.68,  0.52),
            (-0.24,  0.86),
            ( 0.00,  1.05),
            ( 0.24,  0.86),
            ( 0.68,  0.52),
            ( 1.00,  0.00),
            ( 0.62, -0.54),
            ( 0.00, -0.92),
            (-0.62, -0.54),
        ]
    n_p = len(prof)

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    rings = []

    for i in range(n):
        u = i / max(1, n - 1)
        w = max(0.0024, float(width_fn(u) if callable(width_fn) else width_fn))
        th = max(0.0018, float(thick_fn(u) if callable(thick_fn) else thick_fn))
        tw = float(twist_fn(u)) if callable(twist_fn) else 0.0
        ni = normals[i] * math.cos(tw) + binormals[i] * math.sin(tw)
        bi = -normals[i] * math.sin(tw) + binormals[i] * math.cos(tw)
        ring = []
        for pw, pt in prof:
            ring.append(bm.verts.new(pts[i] + ni * (pw * w * 0.5) + bi * (pt * th * 0.5)))
        rings.append((u, ring))

    for i in range(n - 1):
        u0, r0 = rings[i]
        u1, r1 = rings[i + 1]
        for j in range(n_p):
            jn = (j + 1) % n_p
            f = bm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))
            f.loops[0][uv_layer].uv = (u0, j / n_p)
            f.loops[1][uv_layer].uv = (u1, j / n_p)
            f.loops[2][uv_layer].uv = (u1, (j + 1) / n_p)
            f.loops[3][uv_layer].uv = (u0, (j + 1) / n_p)

    c0 = bm.verts.new(pts[0] - tangents[0] * 0.014)
    r0 = rings[0][1]
    for j in range(n_p):
        bm.faces.new((c0, r0[(j + 1) % n_p], r0[j]))

    c1 = bm.verts.new(pts[-1] + tangents[-1] * 0.016)
    r1 = rings[-1][1]
    for j in range(n_p):
        bm.faces.new((c1, r1[j], r1[(j + 1) % n_p]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    set_smooth(obj, True)
    return obj


# ==============================================================================
# 1. SLEEK DARK-ROSEWOOD PLINTH, OVERHANGING `大斧劈皴` CLIFF & CURLING CLOUDS
# ==============================================================================

def _create_axe_cut_crag(
    name,
    center_g,
    radii_g,
    cleave_planes=None,
    n_sides=24,
    n_tiers=10,
    seed=1.0,
    shear_xz=(0.0, 0.0),
    top_flat=0.82,
    overhang=0.14,
    tilt_deg=(0.0, 0.0),
):
    """Overhanging Song `大斧劈皴` Wudang quartzite crag with bold oblique cleavage planes."""
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    cx, cy, cz = center_g
    rx, ry, rz = radii_g
    sh_x, sh_z = shear_xz
    tx, tz = math.radians(tilt_deg[0]), math.radians(tilt_deg[1])

    if cleave_planes is None:
        cleave_planes = [
            (Vector(( 0.84,  0.32,  0.44)).normalized(), 0.85),
            (Vector((-0.78,  0.38,  0.49)).normalized(), 0.83),
            (Vector(( 0.22,  0.36,  0.90)).normalized(), 0.86),
            (Vector((-0.34,  0.42, -0.84)).normalized(), 0.84),
            (Vector(( 0.70, -0.34, -0.63)).normalized(), 0.84),
        ]

    rings = []
    for ti in range(n_tiers):
        v = ti / max(1, n_tiers - 1)
        if v < 0.22:
            sc_r = 0.96 - 0.08 * (v / 0.22)
        elif v < 0.86:
            tm = (v - 0.22) / 0.64
            strata = 0.085 * math.sin(tm * math.pi * 3.0 + seed) + 0.045 * abs(math.cos(tm * math.pi * 2.0 - seed))
            sc_r = 0.88 + overhang * (tm ** 0.78) + strata
        else:
            tt = (v - 0.86) / 0.14
            sc_r = (0.88 + overhang) * (1.0 - (1.0 - top_flat) * (tt ** 1.15))

        ring = []
        for k in range(n_sides):
            u = k / n_sides
            a = u * 2.0 * math.pi + seed * 0.43
            slant = v * 0.92
            f1 = abs(math.sin(a * 2.5 + seed * 1.3 + slant))
            f2 = abs(math.cos(a * 4.0 - seed * 2.1 + slant * 1.4))
            f3 = math.sin(a * 6.0 + seed * 3.1 - slant * 0.7)
            ridge = 0.24 * (1.0 - f1) + 0.15 * f2 + 0.070 * f3 - 0.14
            r_m = sc_r * (0.96 + ridge)

            lx = math.cos(a) * r_m
            lz_loc = math.sin(a) * r_m
            if ti == 0:
                ly_loc = -1.0
            elif ti == n_tiers - 1:
                ly_loc = 1.0 + 0.020 * math.sin(a * 3.0 + seed)
            else:
                ly_loc = (v * 2.0 - 1.0) + 0.080 * math.sin(a * 3.0 + seed + v * 2.6)

            p_loc = Vector((lx, ly_loc, lz_loc))
            for c_norm, c_dist in cleave_planes:
                d = p_loc.dot(c_norm)
                if d > c_dist:
                    p_loc -= c_norm * ((d - c_dist) * 0.95)

            if ti == 0:
                p_loc.y = -1.0
            elif ti == n_tiers - 1:
                p_loc.y = min(1.02, max(0.92, p_loc.y))

            gx = cx + sh_x * (v - 0.5) * ry + p_loc.x * rx + p_loc.y * ry * 0.5 * math.sin(tz)
            gz = cz + sh_z * (v - 0.5) * ry + p_loc.z * rz + p_loc.y * ry * 0.5 * math.sin(tx)
            gy = cy + p_loc.y * ry * 0.5
            ring.append(bm.verts.new(g2b(gx, gy, gz)))
        rings.append((v, ring))

    for ti in range(n_tiers - 1):
        v0, r0 = rings[ti]
        v1, r1 = rings[ti + 1]
        for k in range(n_sides):
            kn = (k + 1) % n_sides
            f = bm.faces.new((r0[k], r0[kn], r1[kn], r1[k]))
            f.loops[0][uv_layer].uv = (k / n_sides, v0)
            f.loops[1][uv_layer].uv = ((k + 1) / n_sides, v0)
            f.loops[2][uv_layer].uv = ((k + 1) / n_sides, v1)
            f.loops[3][uv_layer].uv = (k / n_sides, v1)

    top_r = rings[-1][1]
    tc = sum((v.co for v in top_r), Vector((0, 0, 0))) / len(top_r)
    tc.z += 0.004
    c_top = bm.verts.new(tc)
    for k in range(n_sides):
        bm.faces.new((c_top, top_r[k], top_r[(k + 1) % n_sides]))

    bot_r = rings[0][1]
    bc = sum((v.co for v in bot_r), Vector((0, 0, 0))) / len(bot_r)
    c_bot = bm.verts.new(bc)
    for k in range(n_sides):
        bm.faces.new((c_bot, bot_r[(k + 1) % n_sides], bot_r[k]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    _apply_edge_split_sharp(obj, angle_deg=24.0)
    return obj


def _create_sculpted_song_cloud_cluster(name, anchor_g, yaw_deg=0.0, scale=1.0, flip_x=1.0):
    """Bold, deeply sculpted multi-layered curling celadon Song cloud scroll cluster (`高浮雕多层卷云`)."""
    parts = []
    S = scale
    fx = flip_x
    rot_m = Matrix.Rotation(math.radians(yaw_deg), 3, 'Y')
    hc = Vector(anchor_g)

    def _wpt(lx, ly, lz):
        return g2b(hc + rot_m @ Vector((lx * fx * S, ly * S, lz * S)))

    def _cloud_ridge_prof(u, th):
        ca, sa = math.cos(th), math.sin(th)
        groove = 1.0 + 0.14 * math.cos(th * 3.0)
        return (ca * 1.15 * groove, sa * 0.85 * groove)

    sp1 = []
    for k in range(28):
        t = k / 27.0
        ang = t * 2.55 * math.pi + 0.45
        r = 0.135 * (1.0 - 0.78 * (t ** 0.92))
        sp1.append(_wpt(0.02 + math.cos(ang) * r, 0.045 + math.sin(ang) * r * 0.74, 0.036 + 0.030 * math.sin(t * math.pi * 0.85) + 0.015 * t))
    parts.append(create_lofted_tube(
        f"{name}_vol1", sp1,
        radius_fn=lambda u: (0.044 * S * (1.0 - 0.56 * u) + 0.010 * S, 0.032 * S * (1.0 - 0.52 * u) + 0.008 * S),
        radial_segs=14, profile_fn=_cloud_ridge_prof
    ))

    wave_pts = catmull_rom([
        _wpt(-0.28, -0.025, -0.015), _wpt(-0.14, 0.005, 0.052),
        _wpt( 0.04, -0.018,  0.068), _wpt( 0.22, 0.012, 0.046),
        _wpt( 0.36,  0.042,  0.004), _wpt( 0.44, 0.018, -0.038),
    ], samples_per_seg=6)
    parts.append(create_lofted_tube(
        f"{name}_wave_lo", wave_pts,
        radius_fn=lambda u: (0.048 * S * (0.45 + 0.65 * math.sin(u * math.pi * 0.90)), 0.034 * S * (0.45 + 0.60 * math.sin(u * math.pi * 0.90))),
        radial_segs=14, profile_fn=_cloud_ridge_prof
    ))

    sp2 = []
    for k in range(22):
        t = k / 21.0
        ang = -t * 2.25 * math.pi - 0.3
        r = 0.095 * (1.0 - 0.76 * t)
        sp2.append(_wpt(-0.175 + math.cos(ang) * r, 0.015 + math.sin(ang) * r * 0.76, 0.026 + 0.024 * math.sin(t * math.pi)))
    parts.append(create_lofted_tube(
        f"{name}_vol2", sp2,
        radius_fn=lambda u: (0.036 * S * (1.0 - 0.56 * u) + 0.009 * S, 0.026 * S * (1.0 - 0.52 * u) + 0.007 * S),
        radial_segs=12, profile_fn=_cloud_ridge_prof
    ))

    sp3 = []
    for k in range(22):
        t = k / 21.0
        ang = t * 2.15 * math.pi + 1.1
        r = 0.088 * (1.0 - 0.76 * t)
        sp3.append(_wpt(0.235 + math.cos(ang) * r, 0.022 + math.sin(ang) * r * 0.72, 0.022 + 0.022 * math.sin(t * math.pi)))
    parts.append(create_lofted_tube(
        f"{name}_vol3", sp3,
        radius_fn=lambda u: (0.034 * S * (1.0 - 0.58 * u) + 0.008 * S, 0.024 * S * (1.0 - 0.54 * u) + 0.006 * S),
        radial_segs=12, profile_fn=_cloud_ridge_prof
    ))

    crest_pts = catmull_rom([
        _wpt(-0.22, 0.070, -0.018), _wpt(-0.08, 0.105, 0.014),
        _wpt( 0.10, 0.092,  0.016), _wpt( 0.25, 0.068, -0.015),
    ], samples_per_seg=5)
    parts.append(create_lofted_tube(
        f"{name}_crest", crest_pts,
        radius_fn=lambda u: (0.036 * S * (0.45 + 0.65 * math.sin(u * math.pi)), 0.024 * S * (0.45 + 0.60 * math.sin(u * math.pi))),
        radial_segs=12, profile_fn=_cloud_ridge_prof
    ))

    return join_objects(parts, name, smooth=True)


def build_plinth_and_song_cliff():
    """Sleek stepped dark-rosewood pedestal (`Plinth_Base`) + fractured cliff & curling celadon clouds (`Cliff_Rock`)."""
    gilt_parts = []

    plinth_profile = [
        (0.858, 0.000),
        (0.870, 0.010),
        (0.870, 0.028),
        (0.852, 0.042),
        (0.824, 0.056),
        (0.816, 0.082),
        (0.822, 0.104),
        (0.844, 0.118),
        (0.854, 0.132),
        (0.848, 0.146),
        (0.832, 0.156),
    ]
    plinth_main = create_lathe("plinth_body", plinth_profile, segments=88, cap_bottom=True, cap_top=True, smooth=True)
    _apply_edge_split_sharp(plinth_main, angle_deg=34.0)
    plinth = join_objects([plinth_main], "Plinth_Base", smooth=None)

    for y_r, r_m, r_t in [(0.146, 0.850, 0.0068), (0.114, 0.842, 0.0052), (0.032, 0.866, 0.0060)]:
        bpy.ops.mesh.primitive_torus_add(
            major_radius=r_m, minor_radius=r_t, major_segments=64, minor_segments=10,
            location=g2b(0.0, y_r, 0.0),
        )
        t_obj = bpy.context.active_object
        set_smooth(t_obj, True)
        gilt_parts.append(t_obj)

    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.016, minor_radius=0.0034, major_segments=20, minor_segments=8,
        location=g2b(0.0, 0.080, 0.822),
        rotation=(math.radians(90), 0.0, 0.0),
    )
    med = bpy.context.active_object
    set_smooth(med, True)
    gilt_parts.append(med)
    gilt_parts.append(create_lofted_tube("plinth_taiji_s", [
        g2b(0.000, 0.094, 0.824), g2b(0.005, 0.087, 0.825),
        g2b(0.000, 0.080, 0.825), g2b(-0.005, 0.073, 0.825), g2b(0.000, 0.066, 0.824),
    ], radius_fn=0.0024, radial_segs=6))

    cliff_tagged = []
    cleave_A = [
        (Vector(( 0.84,  0.34,  0.42)).normalized(), 0.83),
        (Vector((-0.78,  0.40,  0.48)).normalized(), 0.81),
        (Vector(( 0.20,  0.32,  0.92)).normalized(), 0.85),
        (Vector((-0.32,  0.40, -0.85)).normalized(), 0.83),
        (Vector(( 0.68, -0.34, -0.65)).normalized(), 0.82),
    ]
    cleave_B = [
        (Vector(( 0.88,  0.26, -0.39)).normalized(), 0.79),
        (Vector((-0.82,  0.32,  0.47)).normalized(), 0.78),
        (Vector(( 0.24,  0.48,  0.84)).normalized(), 0.81),
        (Vector((-0.44,  0.28, -0.85)).normalized(), 0.79),
        (Vector(( 0.34, -0.44,  0.83)).normalized(), 0.82),
    ]
    cleave_C = [
        (Vector(( 0.74,  0.46,  0.48)).normalized(), 0.77),
        (Vector((-0.86,  0.32, -0.39)).normalized(), 0.78),
        (Vector(( 0.12,  0.40,  0.90)).normalized(), 0.81),
        (Vector(( 0.64, -0.36,  0.67)).normalized(), 0.82),
    ]

    rock_specs = [
        ("crag_bedrock",     ( 0.05, 0.275,  0.00), (0.63, 0.255, 0.50), cleave_A, 26, 10, 1.4, ( 0.04, -0.03), 0.86, 0.10, (0, 0)),
        ("crag_hero_ledge",  ( 0.21, 0.375,  0.02), (0.53, 0.365, 0.42), cleave_A, 28, 11, 2.9, ( 0.10,  0.05), 0.88, 0.18, (2, 4)),
        ("crag_right_eave",  ( 0.53, 0.385,  0.04), (0.27, 0.335, 0.32), cleave_B, 22, 10, 4.5, ( 0.26,  0.04), 0.84, 0.20, (3, 11)),
        ("crag_pine_peak",   (-0.44, 0.380, -0.08), (0.30, 0.440, 0.33), cleave_B, 24, 11, 6.1, (-0.16, -0.08), 0.66, 0.15, (-4, -7)),
        ("crag_left_spur",   (-0.54, 0.245,  0.14), (0.20, 0.205, 0.22), cleave_C, 18,  8, 7.6, (-0.10,  0.10), 0.62, 0.10, (4, -6)),
        ("crag_front_wall",  ( 0.17, 0.310,  0.30), (0.38, 0.325, 0.22), cleave_C, 22, 10, 9.2, ( 0.06,  0.18), 0.80, 0.16, (7, 3)),
        ("crag_rear_massif", ( 0.05, 0.355, -0.30), (0.49, 0.395, 0.24), cleave_A, 24, 10, 10.8, ( 0.02, -0.14), 0.78, 0.14, (-6, 0)),
        ("crag_talus_FR",    ( 0.44, 0.230,  0.32), (0.21, 0.175, 0.19), cleave_B, 18,  8, 12.4, ( 0.12,  0.14), 0.66, 0.10, (5, 7)),
        ("crag_talus_RR",    ( 0.45, 0.270, -0.26), (0.23, 0.245, 0.21), cleave_C, 18,  8, 13.9, ( 0.10, -0.12), 0.68, 0.12, (-5, 7)),
        ("crag_stance_pad",  ( 0.22, 0.516,  0.03), (0.48, 0.084, 0.31), cleave_A, 28,  7, 15.6, ( 0.02,  0.02), 0.90, 0.05, (0, 0)),
    ]
    for rname, cg, rg, clv, ns, nt, sd, sh, tf, ov, tlt in rock_specs:
        cliff_tagged.append((_create_axe_cut_crag(
            rname, cg, rg, cleave_planes=clv, n_sides=ns, n_tiers=nt,
            seed=sd, shear_xz=sh, top_flat=tf, overhang=ov, tilt_deg=tlt,
        ), 0))

    cliff_tagged.append((_create_sculpted_song_cloud_cluster(
        "cloud_front_L", anchor_g=(-0.42, 0.295, 0.36), yaw_deg=-34.0, scale=1.06, flip_x=1.0
    ), 1))
    cliff_tagged.append((_create_sculpted_song_cloud_cluster(
        "cloud_side_L",  anchor_g=(-0.62, 0.285, -0.02), yaw_deg=-94.0, scale=0.90, flip_x=-1.0
    ), 1))
    cliff_tagged.append((_create_sculpted_song_cloud_cluster(
        "cloud_rear_R",  anchor_g=( 0.34, 0.290, -0.44), yaw_deg=148.0, scale=0.98, flip_x=1.0
    ), 1))

    cliff = _join_tagged_objects(cliff_tagged, "Cliff_Rock", attr_name="CliffTag", smooth=None)
    return plinth, cliff, gilt_parts


# ==============================================================================
# 2. COMPACT LEFT-FLANK SONG MA YUAN CLIFF PINE (BALANCED X_min ≈ -0.94!)
# ==============================================================================

def _create_pine_needle_rosette(name, center_g, radius_xz, height_y, tilt_euler_g=(0.0, 0.0, 0.0), n_fronds=16, seed=0.0):
    """Lush, finely serrated 3D sculpted Song botanical pine-needle fan rosette (`细针松簇`)."""
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    segs = n_fronds * 2
    rot_m = Euler(tilt_euler_g, 'YXZ').to_matrix()
    center_v = Vector(center_g)

    ring_defs = [
        (0.24, 0.20,  0.64,  0.52, 0.20),
        (0.64, 0.48,  0.94,  0.62, 0.52),
        (1.00, 0.60,  0.66,  0.26, 0.90),
        (0.84, 0.54,  0.10,  0.00, 0.72),
        (0.30, 0.26, -0.22, -0.22, 0.28),
    ]
    frond_r_jit = [1.0 + 0.14 * math.sin(j * 1.87 + seed * 3.17) + 0.06 * math.cos(j * 4.1 - seed) for j in range(segs)]
    frond_y_jit = [1.0 + 0.14 * math.cos(j * 2.52 - seed * 1.7) for j in range(segs)]

    rings = []
    for ri, (rt, rn, yt, yn, uvr) in enumerate(ring_defs):
        row = []
        for j in range(segs):
            is_tip = (j % 2 == 0)
            ang = (2.0 * math.pi * j) / segs + seed * 0.7 + (0.035 * math.sin(j + seed) if is_tip else 0.0)
            r_base = (rt if is_tip else rn) * frond_r_jit[j]
            y_base = (yt if is_tip else yn) * frond_y_jit[j]
            lx = math.cos(ang) * radius_xz * r_base * (1.06 + 0.08 * math.cos(ang - seed))
            lz = math.sin(ang) * radius_xz * r_base * 0.88
            ly = height_y * y_base
            row.append(bm.verts.new(g2b(center_v + rot_m @ Vector((lx, ly, lz)))))
        rings.append((uvr, row))

    top_hub = bm.verts.new(g2b(center_v + rot_m @ Vector((0.0, height_y * 0.54, 0.0))))
    bot_hub = bm.verts.new(g2b(center_v + rot_m @ Vector((0.0, -height_y * 0.32, 0.0))))

    r_first = rings[0][1]
    for j in range(segs):
        bm.faces.new((top_hub, r_first[(j + 1) % segs], r_first[j]))
    for ri in range(len(rings) - 1):
        u0, r0 = rings[ri]
        u1, r1 = rings[ri + 1]
        for j in range(segs):
            jn = (j + 1) % segs
            f = bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
            f.loops[0][uv_layer].uv = (u0, j / segs)
            f.loops[1][uv_layer].uv = (u0, (j + 1) / segs)
            f.loops[2][uv_layer].uv = (u1, (j + 1) / segs)
            f.loops[3][uv_layer].uv = (u1, j / segs)
    r_last = rings[-1][1]
    for j in range(segs):
        bm.faces.new((bot_hub, r_last[j], r_last[(j + 1) % segs]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    set_smooth(obj, True)
    return obj


def _create_bark_tube(name, pts_b, radius_fn, radial_segs=20, bark_amp=0.23, twist_rate=22.0, uv_v_scale=2.4):
    """Deeply furrowed dragon-scale ancient pine bark (`龙鳞老皮`) with fiber-aligned UVs."""
    def _bark_prof(u, th):
        tw = u * twist_rate
        r1 = abs(math.sin(th * 5.0 + tw)) ** 0.70
        r2 = math.cos(th * 9.0 - tw * 0.6)
        r3 = math.sin(th * 3.0 + u * 11.0)
        scale_notch = 0.058 * math.sin(u * 44.0 + th * 2.0)
        bulge = 0.068 * math.sin(u * math.pi * 7.0)
        disp = bark_amp * (0.64 * r1 + 0.24 * r2 + 0.18 * r3 - 0.35) + bulge + scale_notch
        return (math.cos(th) * (1.0 + disp), math.sin(th) * (0.92 + disp))

    obj = create_lofted_tube(
        name, pts_b, radius_fn=radius_fn, radial_segs=radial_segs, profile_fn=_bark_prof, smooth=True
    )
    mesh = obj.data
    if "UVMap" in mesh.uv_layers:
        uvd = mesh.uv_layers["UVMap"].data
        for i in range(len(uvd)):
            u_old, v_old = uvd[i].uv
            uvd[i].uv = (v_old * 1.4, u_old * uv_v_scale)
    mesh.update()
    return obj


def build_bonsai_cliff_pine():
    """
    Compact, Rugged Left-Flank Song Ma Yuan Cliff Pine (`左岸虬松 · 不遮顶冠`):
    Tuned cleanly so `X_min ≈ -0.945` balances `X_max ≈ +0.915` (`abs(sum) < 0.04` -> DEAD CENTER!).
    """
    trunk_tagged = []
    canopy_parts = []

    main_ctrl = [
        (-0.44, 0.56, -0.06),
        (-0.54, 0.72, -0.10),
        (-0.40, 0.96, -0.14),
        (-0.55, 1.24, -0.10),
        (-0.47, 1.54, -0.14),
        (-0.54, 1.80, -0.09),
        (-0.39, 2.02, -0.08),
    ]
    main_pts = catmull_rom([g2b(p) for p in main_ctrl], samples_per_seg=7)
    trunk_tagged.append((_create_bark_tube(
        "pine_main_trunk", main_pts,
        radius_fn=lambda u: 0.116 * ((1.0 - 0.84 * u) ** 0.82) + 0.012 + 0.022 * math.exp(-((u - 0.03) / 0.06) ** 2),
        radial_segs=22, bark_amp=0.24, twist_rate=22.0, uv_v_scale=4.2
    ), 0))

    for ki, (kx, ky, kz, kr) in enumerate([
        (-0.41, 0.96, -0.14, 0.066),
        (-0.54, 1.25, -0.10, 0.058),
        (-0.53, 1.79, -0.09, 0.044),
    ]):
        trunk_tagged.append((create_ellipsoid(
            f"pine_burl_{ki}", (kr, kr * 0.85, kr * 0.90), loc=g2b(kx, ky, kz), segs=12, rings=8
        ), 0))

    root_specs = [
        [(-0.44, 0.62, -0.06), (-0.52, 0.56,  0.04), (-0.56, 0.45,  0.14), (-0.52, 0.34,  0.22)],
        [(-0.44, 0.62, -0.06), (-0.34, 0.57,  0.06), (-0.26, 0.50,  0.14), (-0.20, 0.44,  0.18)],
        [(-0.44, 0.61, -0.06), (-0.32, 0.56, -0.04), (-0.22, 0.51, -0.02), (-0.16, 0.46,  0.02)],
        [(-0.44, 0.61, -0.06), (-0.58, 0.54, -0.02), (-0.64, 0.42,  0.05), (-0.62, 0.30,  0.10)],
        [(-0.44, 0.61, -0.06), (-0.60, 0.52, -0.14), (-0.66, 0.38, -0.16), (-0.63, 0.25, -0.14)],
        [(-0.44, 0.60, -0.06), (-0.52, 0.52, -0.22), (-0.56, 0.38, -0.28), (-0.52, 0.26, -0.30)],
        [(-0.44, 0.60, -0.06), (-0.36, 0.53, -0.20), (-0.30, 0.41, -0.28), (-0.26, 0.30, -0.32)],
        [(-0.46, 0.60, -0.02), (-0.44, 0.52,  0.10), (-0.40, 0.40,  0.20)],
        [(-0.46, 0.60, -0.09), (-0.62, 0.49, -0.08), (-0.68, 0.35, -0.04)],
    ]
    for ri, rctrl in enumerate(root_specs):
        rpts = catmull_rom([g2b(p) for p in rctrl], samples_per_seg=5)
        trunk_tagged.append((_create_bark_tube(
            f"pine_root_{ri}", rpts,
            radius_fn=lambda u: 0.043 * (1.0 - 0.72 * u) + 0.007,
            radial_segs=10, bark_amp=0.18, twist_rate=12.0, uv_v_scale=2.0
        ), 0))

    limb_specs = [
        ([(-0.54, 1.24, -0.10), (-0.66, 1.28, -0.03), (-0.74, 1.34,  0.04)], 0.044, [
            [(-0.66, 1.29, -0.02), (-0.78, 1.33,  0.00), (-0.82, 1.36,  0.03)],
            [(-0.69, 1.30,  0.00), (-0.70, 1.35,  0.13)],
            [(-0.64, 1.28, -0.04), (-0.60, 1.34, -0.08)],
        ]),
        ([(-0.51, 1.60, -0.12), (-0.62, 1.68, -0.13), (-0.68, 1.74, -0.12)], 0.039, [
            [(-0.62, 1.68, -0.13), (-0.74, 1.74, -0.06)],
            [(-0.64, 1.70, -0.12), (-0.60, 1.75, -0.22)],
        ]),
        ([(-0.49, 1.88, -0.09), (-0.43, 1.98, -0.09), (-0.37, 2.05, -0.08)], 0.041, [
            [(-0.43, 1.98, -0.09), (-0.53, 2.04, -0.04)],
            [(-0.41, 2.01, -0.08), (-0.27, 2.06, -0.06)],
            [(-0.41, 2.00, -0.09), (-0.39, 2.06, -0.18)],
        ]),
        ([(-0.47, 1.66, -0.12), (-0.32, 1.74, -0.14), (-0.20, 1.82, -0.14)], 0.034, [
            [(-0.30, 1.75, -0.14), (-0.14, 1.83, -0.10)],
            [(-0.28, 1.76, -0.14), (-0.24, 1.82, -0.24)],
        ]),
        ([(-0.51, 1.38, -0.12), (-0.51, 1.44, -0.24), (-0.47, 1.48, -0.33)], 0.035, [
            [(-0.50, 1.44, -0.25), (-0.58, 1.48, -0.32)],
            [(-0.49, 1.46, -0.28), (-0.38, 1.49, -0.34)],
        ]),
    ]
    for li, (lctrl, r0, sub_twigs) in enumerate(limb_specs):
        lpts = catmull_rom([g2b(p) for p in lctrl], samples_per_seg=5)
        trunk_tagged.append((_create_bark_tube(
            f"pine_limb_{li}", lpts,
            radius_fn=lambda u, r=r0: r * (1.0 - 0.65 * u) + 0.007,
            radial_segs=12, bark_amp=0.18, twist_rate=12.0, uv_v_scale=1.8
        ), 0))
        for ti, tctrl in enumerate(sub_twigs):
            tpts = catmull_rom([g2b(p) for p in tctrl], samples_per_seg=4)
            trunk_tagged.append((_create_bark_tube(
                f"pine_twig_{li}_{ti}", tpts,
                radius_fn=lambda u: 0.014 * (1.0 - 0.60 * u) + 0.004,
                radial_segs=8, bark_amp=0.12, twist_rate=6.0, uv_v_scale=1.2
            ), 0))

    jin_specs = [
        ([(-0.42, 0.96, -0.14), (-0.34, 1.04, -0.12), (-0.28, 1.12, -0.10)], 0.024),
        ([(-0.34, 1.04, -0.12), (-0.31, 1.09, -0.18)], 0.013),
        ([(-0.55, 1.18, -0.10), (-0.64, 1.22, -0.18), (-0.70, 1.25, -0.22)], 0.017),
    ]
    for ji, (jctrl, jr0) in enumerate(jin_specs):
        jpts = catmull_rom([g2b(p) for p in jctrl], samples_per_seg=5)
        trunk_tagged.append((_create_bark_tube(
            f"pine_jin_{ji}", jpts,
            radius_fn=lambda u, r=jr0: r * ((1.0 - 0.92 * u) ** 0.78) + 0.002,
            radial_segs=10, bark_amp=0.25, twist_rate=20.0, uv_v_scale=1.5
        ), 1))

    def _add_lush_pine_dome(prefix, center_g, span_x, span_z, height_h, n_outer=8, n_mid=4, seed=0.0, lean_xz=(0.0, 0.0)):
        cx, cy, cz = center_g
        lx, lz = lean_xz
        for k in range(n_outer):
            a = seed + (2.0 * math.pi * k) / n_outer + 0.14 * math.sin(k * 2.7 + seed)
            dist_m = 0.56 + 0.15 * math.sin(k * 1.9 + seed * 1.3)
            px = cx + math.cos(a) * span_x * dist_m + lx * 0.025
            pz = cz + math.sin(a) * span_z * dist_m + lz * 0.025
            py = cy + 0.014 * math.sin(k * 2.3 + seed) - 0.012 * (dist_m - 0.55)
            r_ros = (span_x + span_z) * 0.5 * (0.44 + 0.07 * math.cos(k * 3.1 + seed))
            h_ros = height_h * (0.68 + 0.12 * math.sin(k * 2.1))
            canopy_parts.append(_create_pine_needle_rosette(
                f"{prefix}_out_{k}", (px, py, pz), r_ros, h_ros,
                tilt_euler_g=(math.sin(a) * 0.16 + lz * 0.08, a * 0.7 + seed, -math.cos(a) * 0.16 - lx * 0.08),
                n_fronds=15 + (k % 2), seed=seed + k * 1.37
            ))
        for k in range(n_mid):
            a = seed + 0.68 + (2.0 * math.pi * k) / n_mid
            px = cx + math.cos(a) * span_x * 0.30 + lx * 0.02
            pz = cz + math.sin(a) * span_z * 0.30 + lz * 0.02
            py = cy + height_h * 0.52 + 0.014 * math.cos(k * 2.5 + seed)
            r_ros = (span_x + span_z) * 0.5 * (0.46 + 0.06 * math.sin(k * 1.7))
            canopy_parts.append(_create_pine_needle_rosette(
                f"{prefix}_mid_{k}", (px, py, pz), r_ros, height_h * 0.85,
                tilt_euler_g=(math.sin(a) * 0.10, a + seed * 1.1, -math.cos(a) * 0.10),
                n_fronds=16, seed=seed + 7.3 + k * 2.11
            ))
        canopy_parts.append(_create_pine_needle_rosette(
            f"{prefix}_top", (cx + lx * 0.015, cy + height_h * 0.94, cz + lz * 0.015),
            (span_x + span_z) * 0.5 * 0.42, height_h * 0.82,
            tilt_euler_g=(lz * 0.06, seed * 1.7, -lx * 0.06),
            n_fronds=16, seed=seed + 15.1
        ))

    # Compact harmonious left-flank domes -> X_min ≈ -0.94 (dead-center balance vs X_max ≈ +0.92!)
    dome_specs = [
        ("dome_low_L",     (-0.68, 1.36,  0.03), 0.21, 0.19, 0.078, 8, 4, 0.6, (-0.4,  0.2)),
        ("dome_mid_L",     (-0.63, 1.75, -0.11), 0.23, 0.20, 0.084, 8, 4, 2.2, (-0.3, -0.2)),
        ("dome_crown_top", (-0.39, 2.08, -0.08), 0.30, 0.25, 0.100, 9, 5, 4.1, ( 0.0,  0.0)),
        ("dome_upper_R",   (-0.20, 1.85, -0.14), 0.20, 0.18, 0.072, 7, 3, 6.0, ( 0.3, -0.2)),
        ("dome_rear_L",    (-0.47, 1.50, -0.32), 0.21, 0.19, 0.076, 7, 3, 7.9, (-0.2, -0.4)),
    ]
    for dname, cg, sx, sz, hh, no, nm, sd, ln in dome_specs:
        _add_lush_pine_dome(dname, cg, sx, sz, hh, n_outer=no, n_mid=nm, seed=sd, lean_xz=ln)

    trunk = _join_tagged_objects(trunk_tagged, "Pine_Trunk", attr_name="TrunkTag", smooth=True)
    canopy = join_objects(canopy_parts, "Pine_Canopy", smooth=True)
    return trunk, canopy


# ==============================================================================
# 3. OPEN-FRONT BOW-STANCE MASTER, DEEP-FOLD IVORY TROUSERS, UNIFIED CLOAK & QI
# ==============================================================================

def _create_anatomical_trouser_leg(name, hip_g, knee_g, ankle_g, radial_segs=30, seed=0.0):
    """
    Create an authentic Ming martial bow-stance loose ivory Daoist trouser leg (`月白宽松道裤`):
    - Crisp anatomical 2-segment knee bend (thigh -> distinct bent knee joint -> vertical shin ->
      gathered ankle cuff, ZERO smooth curved banana tube!)
    - BOLD sculpted gravity-draped vertical/diagonal cloth folds & knee tension wrinkles!
    """
    # Build piecewise-smooth anatomical centerline with TIGHT knee bend (`crisp martial knee`, NOT wide arc!)
    p_hip = Vector(hip_g)
    p_knee = Vector(knee_g)
    p_ank = Vector(ankle_g)
    ctrl_pts = [
        p_hip,
        p_hip.lerp(p_knee, 0.42) + Vector((0.0, -0.015, 0.015)),
        p_hip.lerp(p_knee, 0.84) + Vector((0.0,  0.008, 0.012)),
        p_knee,
        p_knee.lerp(p_ank, 0.18) + Vector((0.0,  0.000, 0.008)),
        p_knee.lerp(p_ank, 0.62) + Vector((0.0,  0.000, -0.004)),
        p_ank,
    ]
    pts_b = catmull_rom([g2b(p) for p in ctrl_pts], samples_per_seg=5)

    def _leg_rad(u):
        # Tailored hip -> fuller pleated knee drape -> puffy ankle gather -> snug ankle cuff (`束口裤`)!
        if u < 0.48:
            # Thigh tapering subtly toward knee
            t = u / 0.48
            return 0.088 - 0.006 * t + 0.008 * math.sin(t * math.pi)
        elif u < 0.88:
            # Loose draped calf flaring slightly above ankle binding
            t = (u - 0.48) / 0.40
            return 0.082 + 0.010 * math.sin(t * math.pi * 0.90) - 0.012 * (t ** 1.8)
        else:
            # Crisp cinched ankle gather tucking cleanly into dark Ming cloth cloud-boot!
            t = (u - 0.88) / 0.12
            return 0.070 * (1.0 - 0.34 * (t ** 1.15))

    def _pant_folds(u, th):
        # BOLD, CRISP sculpted drapery folds (vertical hanging flutes + knee-bend diagonal tension creases!)
        env = math.sin(min(1.0, u * 1.06) * math.pi * 0.94)
        # Skewed ridge-and-valley silk fold profile so ivory trousers catch dramatic shadows!
        p1 = th * 5.0 + u * 2.2 + seed
        p2 = th * 9.0 - u * 1.8 - seed
        fold = (0.165 * (math.sin(p1) + 0.30 * math.sin(2.0 * p1 - 0.5)) + 0.075 * math.cos(p2)) * env
        # Diagonal knee-crease ripples right around the bent knee (`u ≈ 0.46`)!
        knee_crease = 0.075 * math.sin((u - 0.46) * 34.0 + th * 1.5) * math.exp(-((u - 0.46) / 0.14) ** 2)
        # Soft pooling cloth gathers right above ankle cuff (`u ≈ 0.82`)
        ank_pool = 0.085 * math.sin((u - 0.78) * 38.0) * math.exp(-((u - 0.83) / 0.08) ** 2)
        m = 1.0 + fold + knee_crease + ank_pool
        return (math.cos(th) * m * 1.02, math.sin(th) * m * 0.95)

    return create_lofted_tube(name, pts_b, radius_fn=_leg_rad, radial_segs=radial_segs, profile_fn=_pant_folds, smooth=True)


def _create_sweeping_cloak_panel(name, grid_pts_g, thickness=0.013):
    """Build a thick, watertight, manifold cloth drapery sheet from a `(n_u × n_v)` glTF point grid."""
    n_u = len(grid_pts_g)
    n_v = len(grid_pts_g[0])
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    v_grid = [[bm.verts.new(g2b(grid_pts_g[iu][iv])) for iv in range(n_v)] for iu in range(n_u)]
    for iu in range(n_u - 1):
        for iv in range(n_v - 1):
            f = bm.faces.new((v_grid[iu][iv], v_grid[iu][iv + 1], v_grid[iu + 1][iv + 1], v_grid[iu + 1][iv]))
            f.loops[0][uv_layer].uv = (iv / (n_v - 1), iu / (n_u - 1))
            f.loops[1][uv_layer].uv = ((iv + 1) / (n_v - 1), iu / (n_u - 1))
            f.loops[2][uv_layer].uv = ((iv + 1) / (n_v - 1), (iu + 1) / (n_u - 1))
            f.loops[3][uv_layer].uv = (iv / (n_v - 1), (iu + 1) / (n_u - 1))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    sol = obj.modifiers.new("Solidify", 'SOLIDIFY')
    sol.thickness = thickness
    sol.offset = 0.0
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=sol.name)
    set_smooth(obj, True)
    return obj


def _create_ming_draped_sleeve(name, pts_g, top_rad_fn, drop_fn, width_ratio_fn, radial_segs=34, cavity_depth=0.13, wind_vec_g=Vector((0.0, 0.0, 0.0))):
    """Deeply pleated gravity-draped hollow Ming wide sleeve (`明代重褶垂袖`) with natural wind billow."""
    pts_b = [g2b(p) for p in pts_g]
    wind_b = g2b(wind_vec_g)
    n = len(pts_b)
    world_up = Vector((0, 0, 1))

    tangents, rights, ups = [], [], []
    for i in range(n):
        t = pts_b[min(n - 1, i + 1)] - pts_b[max(0, i - 1)]
        t = t.normalized() if t.length > 1e-8 else Vector((1, 0, 0))
        r = t.cross(world_up)
        r = r.normalized() if r.length > 1e-5 else Vector((0, -1, 0))
        u_v = r.cross(t).normalized()
        if u_v.z < 0:
            u_v = -u_v
            r = -r
        tangents.append(t)
        rights.append(r)
        ups.append(u_v)

    def _eval_ring(p_c, r_v, u_v, u_along, scale_mult=1.0, pleat_mult=1.0):
        rad_top = float(top_rad_fn(u_along)) * scale_mult
        drop_h = float(drop_fn(u_along)) * scale_mult
        w_rat = float(width_ratio_fn(u_along))
        pts_ring = []
        for j in range(radial_segs):
            th = (2.0 * math.pi * j) / radial_segs
            ca, sa = math.cos(th), math.sin(th)
            if sa >= 0.0:
                wrinkle = 0.06 * pleat_mult * math.sin(u_along * math.pi * 5.0 + th * 3.0) * math.sin(u_along * math.pi)
                px = rad_top * ca * (0.94 + wrinkle)
                py = rad_top * sa * (0.88 + wrinkle * 0.5)
                w_off = Vector((0, 0, 0))
            else:
                down = -sa
                env_u = math.sin(min(1.0, u_along * 1.08) * math.pi * 0.94)
                fold_diag = u_along * 14.0 - down * 3.2
                sheet_wave = 0.022 * pleat_mult * (math.sin(fold_diag) + 0.35 * math.sin(2.0 * fold_diag - 0.6)) * (down ** 0.78) * env_u
                face_flute = 0.016 * pleat_mult * (math.cos(u_along * 16.0 + abs(ca) * 2.2) + 0.3 * math.sin(u_along * 25.0)) * (down ** 0.65) * env_u
                hem_scallop = 0.020 * pleat_mult * math.sin(fold_diag * 1.05) * (down ** 1.15) * env_u
                lat_taper = (1.0 - (1.0 - w_rat) * (down ** 0.82))
                sign_side = 1.0 if ca >= 0.0 else -1.0
                px = rad_top * ca * lat_taper + sign_side * face_flute * (0.35 + 0.65 * abs(ca)) + sheet_wave
                py = -(rad_top * 0.76 * down + drop_h * (down ** 1.16)) + hem_scallop
                w_off = wind_b * (down ** 1.35) * math.sin(min(1.0, u_along * 1.08) * math.pi * 0.90)
            pts_ring.append(p_c + r_v * px + u_v * py + w_off)
        return pts_ring

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    rings = []

    for i in range(n):
        u = i / max(1, n - 1)
        rings.append((u * 0.78, [bm.verts.new(p) for p in _eval_ring(pts_b[i], rights[i], ups[i], u)]))

    t_end, r_end, u_end, p_end = tangents[-1], rights[-1], ups[-1], pts_b[-1]
    for d_ax, sc_m, uv_u, pm in [
        ( 0.003, 0.985, 0.80, 0.90),
        ( 0.004, 0.935, 0.83, 0.78),
        (-0.004, 0.890, 0.86, 0.68),
        (-cavity_depth * 0.48, 0.68, 0.92, 0.42),
        (-cavity_depth,        0.42, 0.99, 0.20),
    ]:
        rings.append((uv_u, [bm.verts.new(p) for p in _eval_ring(p_end + t_end * d_ax, r_end, u_end, 1.0, sc_m, pm)]))

    for i in range(len(rings) - 1):
        u0, r0 = rings[i]
        u1, r1 = rings[i + 1]
        for j in range(radial_segs):
            jn = (j + 1) % radial_segs
            f = bm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))
            f.loops[0][uv_layer].uv = (u0, j / radial_segs)
            f.loops[1][uv_layer].uv = (u1, j / radial_segs)
            f.loops[2][uv_layer].uv = (u1, (j + 1) / radial_segs)
            f.loops[3][uv_layer].uv = (u0, (j + 1) / radial_segs)

    c_sh = bm.verts.new(pts_b[0] - tangents[0] * 0.01)
    for j in range(radial_segs):
        bm.faces.new((c_sh, rings[0][1][(j + 1) % radial_segs], rings[0][1][j]))
    c_in = bm.verts.new(p_end - t_end * (cavity_depth + 0.01))
    for j in range(radial_segs):
        bm.faces.new((c_in, rings[-1][1][j], rings[-1][1][(j + 1) % radial_segs]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    sleeve_obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(sleeve_obj)
    set_smooth(sleeve_obj, True)
    return sleeve_obj


def _create_sculpted_sage_head(name, hc_g, head_yaw_deg=-6.0, head_pitch_deg=2.5):
    """Dignified Ming Bronze Immortal Portrait Head (`垂帘含光`)."""
    rx, ry, rz = 0.070, 0.081, 0.095

    def _face_sculpt(p, raw):
        nx, ny, nz = raw.x, raw.y, raw.z
        front = max(0.0, -ny)

        if nz > 0.05 and abs(nx) > 0.52:
            temple = math.exp(-((nz - 0.30) / 0.25) ** 2) * max(0.0, abs(nx) - 0.52)
            p.x -= math.copysign(0.0082 * temple, nx)

        if nz < -0.10:
            t_jaw = min(1.0, (-nz - 0.10) / 0.90)
            p.x *= 1.0 - 0.32 * (t_jaw ** 1.30)
            jaw_corner = math.exp(-((nz + 0.36) / 0.16) ** 2) * math.exp(-((abs(nx) - 0.62) / 0.18) ** 2)
            p.x += math.copysign(0.0046 * jaw_corner, nx)
            chin = math.exp(-((nz + 0.72) / 0.20) ** 2) * math.exp(-(nx / 0.30) ** 2)
            p.y -= 0.0110 * (front ** 1.8) * chin

        brow_arch_z = 0.285 - 0.045 * ((abs(nx) - 0.26) ** 2)
        brow = math.exp(-((nz - brow_arch_z) / 0.095) ** 2) * math.exp(-(nx / 0.58) ** 2) * (front ** 1.4)
        p.y -= 0.0076 * brow

        cheek = math.exp(-((nz + 0.05) / 0.16) ** 2) * math.exp(-((abs(nx) - 0.48) / 0.20) ** 2) * (front ** 1.1)
        p.x += math.copysign(0.0070 * cheek, nx)
        p.y -= 0.0062 * cheek
        cheek_sub = math.exp(-((nz + 0.30) / 0.15) ** 2) * math.exp(-((abs(nx) - 0.44) / 0.18) ** 2) * (front ** 1.3)
        p.y += 0.0042 * cheek_sub

        if front > 0.30:
            ax = abs(nx)
            socket = math.exp(-(((ax - 0.33) / 0.18) ** 2 + ((nz - 0.115) / 0.115) ** 2))
            p.y += 0.0114 * socket * front
            lid_curve = 0.135 - 0.028 * (((ax - 0.33) / 0.15) ** 2)
            upper_lid = math.exp(-((ax - 0.33) / 0.145) ** 2) * math.exp(-((nz - lid_curve) / 0.046) ** 2)
            p.y -= 0.0088 * upper_lid * front
            slit_z = 0.088 - 0.012 * (((ax - 0.33) / 0.14) ** 2)
            slit = math.exp(-((ax - 0.33) / 0.135) ** 2) * math.exp(-((nz - slit_z) / 0.019) ** 2)
            p.y += 0.0058 * slit * front
            lower_lid = math.exp(-((ax - 0.33) / 0.135) ** 2) * math.exp(-((nz - 0.052) / 0.036) ** 2)
            p.y -= 0.0042 * lower_lid * front

        if front > 0.42 and -0.26 < nz < 0.28:
            t_n = max(0.0, min(1.0, (0.22 - nz) / 0.36))
            bridge = math.exp(-((nz - 0.02) / 0.21) ** 2) * math.exp(-(nx / (0.092 + 0.035 * t_n)) ** 2)
            tip = math.exp(-((nz + 0.145) / 0.068) ** 2) * math.exp(-(nx / 0.115) ** 2)
            p.y -= (0.0158 * bridge * (0.35 + 0.65 * t_n) + 0.0182 * tip) * (front ** 1.9)
            alar = math.exp(-((nz + 0.155) / 0.048) ** 2) * math.exp(-((abs(nx) - 0.135) / 0.055) ** 2)
            p.y -= 0.0066 * alar * (front ** 1.9)
            p.x += math.copysign(0.0036 * alar, nx)
            nostril = math.exp(-((nz + 0.195) / 0.026) ** 2) * math.exp(-((abs(nx) - 0.092) / 0.038) ** 2)
            p.y += 0.0045 * nostril * (front ** 1.9)

        if front > 0.46:
            phil = math.exp(-((nz + 0.275) / 0.052) ** 2) * math.exp(-(nx / 0.048) ** 2)
            p.y += 0.0028 * phil * front
            bow_dip = 0.010 * math.exp(-(nx / 0.06) ** 2)
            ulip = math.exp(-((nz + 0.352 + bow_dip) / 0.038) ** 2) * math.exp(-(nx / 0.205) ** 2)
            p.y -= 0.0068 * ulip * (front ** 1.9)
            smile_z = -0.395 + 0.018 * min(1.0, (abs(nx) / 0.20) ** 2)
            ml = math.exp(-((nz - smile_z) / 0.017) ** 2) * math.exp(-(nx / 0.205) ** 2)
            p.y += 0.0052 * ml * (front ** 1.9)
            llip = math.exp(-((nz + 0.442) / 0.042) ** 2) * math.exp(-(nx / 0.175) ** 2)
            p.y -= 0.0060 * llip * (front ** 1.9)

        return p

    head = create_ellipsoid(name, (rx, ry, rz), loc=(0, 0, 0), segs=44, rings=32, deform_fn=_face_sculpt, smooth=True)
    head.rotation_euler = Euler((math.radians(-head_pitch_deg), 0.0, math.radians(head_yaw_deg)), 'XYZ')
    head.location = g2b(hc_g)
    bpy.ops.object.select_all(action='DESELECT')
    head.select_set(True)
    bpy.context.view_layer.objects.active = head
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return head


def _create_lotus_petal(name, center_b, angle_z, radius_out=0.042, height=0.048, width=0.023, curl_in=0.008):
    """Crisp Ming openwork upward-cupped pointed lotus crown petal (`仰莲瓣`)."""
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    n_u, n_v = 7, 5
    grid = []
    ca, sa = math.cos(angle_z), math.sin(angle_z)
    r_dir, t_dir, z_dir = Vector((ca, sa, 0.0)), Vector((-sa, ca, 0.0)), Vector((0.0, 0.0, 1.0))

    for i in range(n_u):
        u = i / (n_u - 1)
        w_u = width * (math.sin(u * math.pi) ** 0.70) * (1.0 - 0.16 * u)
        rad_curve = radius_out + 0.006 * math.sin(u * math.pi) - curl_in * (u ** 2.1)
        row = []
        for j in range(n_v):
            v = (j / (n_v - 1)) * 2.0 - 1.0
            cup = -0.0036 * (v * v) + 0.0025 * (1.0 - abs(v)) * math.sin(u * math.pi)
            row.append(bm.verts.new(center_b + r_dir * (rad_curve + cup) + t_dir * (v * w_u * 0.5) + z_dir * (u * height)))
        grid.append((u, row))

    for i in range(n_u - 1):
        u0, r0 = grid[i]
        u1, r1 = grid[i + 1]
        for j in range(n_v - 1):
            f = bm.faces.new((r0[j], r0[j + 1], r1[j + 1], r1[j]))
            f.loops[0][uv_layer].uv = (u0, j / (n_v - 1))
            f.loops[1][uv_layer].uv = (u0, (j + 1) / (n_v - 1))
            f.loops[2][uv_layer].uv = (u1, (j + 1) / (n_v - 1))
            f.loops[3][uv_layer].uv = (u1, j / (n_v - 1))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    sol = obj.modifiers.new("Solidify", 'SOLIDIFY')
    sol.thickness = 0.0040
    sol.offset = 0.0
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=sol.name)
    set_smooth(obj, True)
    return obj


def build_sculptural_taiji_master():
    """
    AI-Reference-Guided Open-Front Martial Bow-Stance Taiji Master (`Master_Figure`),
    flowing celadon waist girdle & sashes (`Master_Sashes`), intimate SINGLE-STREAM 3D
    swirling figure-8 golden Taiji Qi silk ribbon (`Taiji_Qi_Ribbons`), and gilded crown/clasp.
    """
    fig_tagged = []
    # 0=celadon_cloak, 1=ivory_tunic_trousers, 2=skin, 3=silver_hair, 4=silver_beard,
    # 5=boot_upper, 6=brow, 7=boot_sole
    sash_parts = []
    qi_parts = []
    gilt_parts = []

    y0 = 0.556
    xm = 0.225  # Balanced right of compact left pine -> global X center ≈ 0.00!
    zm = 0.040

    # --------------------------------------------------------------------------
    # 1. Grounded Wide Martial Bow-Stance Cloud-Boots & Anatomical Pleated Ivory Trousers!
    # --------------------------------------------------------------------------
    def _build_cloud_boot(bname, loc_g, yaw_rad):
        def _boot_upper(p, raw):
            if raw.z < -0.25:
                p.z = -0.022
            if raw.y < -0.40:
                t_toe = (-raw.y - 0.40) / 0.60
                p.z += 0.015 * (t_toe ** 1.45)
                p.x *= 1.0 - 0.24 * (t_toe ** 1.2)
            return p

        def _boot_sole(p, raw):
            if raw.z < -0.35:
                p.z = -0.010
            if raw.y < -0.45:
                t_toe = (-raw.y - 0.45) / 0.55
                p.z += 0.008 * (t_toe ** 1.5)
                p.x *= 1.0 - 0.22 * (t_toe ** 1.2)
            return p

        up_obj = create_ellipsoid(
            f"{bname}_up", (0.050, 0.104, 0.035),
            loc=g2b(loc_g[0], loc_g[1] + 0.027, loc_g[2]), rot=(0, 0, yaw_rad),
            segs=20, rings=10, deform_fn=_boot_upper
        )
        sole_obj = create_ellipsoid(
            f"{bname}_sole", (0.053, 0.108, 0.012),
            loc=g2b(loc_g[0], loc_g[1] + 0.009, loc_g[2]), rot=(0, 0, yaw_rad),
            segs=20, rings=8, deform_fn=_boot_sole
        )
        return up_obj, sole_obj

    foot_L_g = Vector((xm - 0.30, y0, zm + 0.09))   # (-0.075, 0.556, +0.13) -> crisp vertical shin below knee!
    foot_R_g = Vector((xm + 0.32, y0, zm - 0.06))   # (+0.545, 0.556, -0.02) -> strong braced wide trailing stance!
    bL_u, bL_s = _build_cloud_boot("boot_lead",  foot_L_g, -0.36)
    bR_u, bR_s = _build_cloud_boot("boot_trail", foot_R_g,  0.58)
    fig_tagged.extend([(bL_u, 5), (bL_s, 7), (bR_u, 5), (bR_s, 7)])

    y_waist = y0 + 0.585  # 1.141

    # Tailored ivory trouser pelvis seat tucked neatly inside the waist & cloak!
    fig_tagged.append((create_ellipsoid(
        "trouser_pelvis", (0.140, 0.108, 0.120), loc=g2b(xm, y_waist - 0.085, zm + 0.01), segs=20, rings=12
    ), 1))

    # Lead Bent Bow-Stance Ivory Trouser Leg (crisp ~95° martial knee + vertical draped shin, ZERO banana!)
    fig_tagged.append((_create_anatomical_trouser_leg(
        "trouser_lead",
        hip_g=(xm - 0.055, y_waist - 0.05, zm + 0.02),
        knee_g=(xm - 0.275, y0 + 0.315, zm + 0.145),
        ankle_g=(xm - 0.300, y0 + 0.032, zm + 0.090),
        radial_segs=30, seed=1.3
    ), 1))

    # Braced Trailing Ivory Trouser Leg (strong athletic angle, revealed cleanly beneath front/rear cloak split!)
    fig_tagged.append((_create_anatomical_trouser_leg(
        "trouser_trail",
        hip_g=(xm + 0.065, y_waist - 0.05, zm - 0.01),
        knee_g=(xm + 0.215, y0 + 0.300, zm - 0.025),
        ankle_g=(xm + 0.315, y0 + 0.032, zm - 0.060),
        radial_segs=28, seed=4.1
    ), 1))

    # --------------------------------------------------------------------------
    # 2. Crisp Moon-White Inner Daoist Tunic (`中衣交领`) + Open-Front Upper Cloak Mantle!
    # --------------------------------------------------------------------------
    torso_y_min = y_waist - 0.025
    torso_y_max = y0 + 1.005
    rx_waist, rz_waist = 0.122, 0.096

    def _torso_frame(u):
        gy = torso_y_min + u * (torso_y_max - torso_y_min)
        gx = xm + 0.008 * math.sin(u * math.pi)
        gz = zm + 0.010 * math.sin(u * math.pi * 0.85)
        yaw = math.radians(-8.0 + 4.0 * u)
        sh_curve = math.sin(u * math.pi * 0.88) ** 0.82
        neck_taper = (max(0.0, (u - 0.76) / 0.24)) ** 1.55
        rx = rx_waist * 0.96 + 0.072 * sh_curve - 0.074 * neck_taper
        rz = rz_waist * 0.96 + 0.028 * sh_curve - 0.040 * neck_taper
        return gx, gy, gz, rx, rz, yaw

    def _torso_surface_g(u, th_local, extra_out=0.0):
        gx, gy, gz, rx, rz, yaw = _torso_frame(u)
        fold = 0.030 * math.sin(th_local * 6.0 + u * 2.4) * math.sin(u * math.pi)
        lx = rx * math.cos(th_local) * (1.0 + fold) + math.cos(th_local) * extra_out
        lz = rz * math.sin(th_local) * (1.0 + fold) + math.sin(th_local) * extra_out
        cy, sy = math.cos(yaw), math.sin(yaw)
        return Vector((gx + lx * cy + lz * sy, gy, gz - lx * sy + lz * cy))

    def _build_inner_tunic():
        bm = bmesh.new()
        uv_layer = bm.loops.layers.uv.new("UVMap")
        n_u, n_v = 22, 36
        rings = []
        for i in range(n_u):
            u = i / (n_u - 1)
            rings.append((u, [bm.verts.new(g2b(_torso_surface_g(u, (2.0 * math.pi * j) / n_v, 0.0))) for j in range(n_v)]))
        for i in range(n_u - 1):
            u0, r0 = rings[i]
            u1, r1 = rings[i + 1]
            for j in range(n_v):
                jn = (j + 1) % n_v
                f = bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
                f.loops[0][uv_layer].uv = (j / n_v, u0)
                f.loops[1][uv_layer].uv = ((j + 1) / n_v, u0)
                f.loops[2][uv_layer].uv = ((j + 1) / n_v, u1)
                f.loops[3][uv_layer].uv = (j / n_v, u1)
        gx0, gy0, gz0, _, _, _ = _torso_frame(0.0)
        gx1, gy1, gz1, _, _, _ = _torso_frame(1.0)
        c0, c1 = bm.verts.new(g2b(gx0, gy0, gz0)), bm.verts.new(g2b(gx1, gy1, gz1))
        for j in range(n_v):
            jn = (j + 1) % n_v
            bm.faces.new((c0, rings[0][1][jn], rings[0][1][j]))
            bm.faces.new((c1, rings[-1][1][j], rings[-1][1][jn]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        mesh = bpy.data.meshes.new("inner_white_tunic_Mesh")
        bm.to_mesh(mesh)
        bm.free()
        obj = bpy.data.objects.new("inner_white_tunic", mesh)
        bpy.context.scene.collection.objects.link(obj)
        set_smooth(obj, True)
        return obj

    fig_tagged.append((_build_inner_tunic(), 1))

    def _build_torso_ribbon(cname, spec_u_th_off, width_fn, thick=0.011):
        pts_g = [_torso_surface_g(u, th, off) for (u, th, off) in spec_u_th_off]
        pts_b = catmull_rom([g2b(p) for p in pts_g], samples_per_seg=6)
        n = len(pts_b)
        bm = bmesh.new()
        uv_layer = bm.loops.layers.uv.new("UVMap")
        prof = [(-1.0, -0.45), (-0.75, 0.72), (0.0, 1.0), (0.75, 0.72), (1.0, -0.45), (0.6, -1.0), (-0.6, -1.0)]
        n_p = len(prof)
        rings = []
        for i in range(n):
            u_l = i / max(1, n - 1)
            p_b = pts_b[i]
            t = (pts_b[min(n - 1, i + 1)] - pts_b[max(0, i - 1)]).normalized()
            p_g = b2g(p_b)
            u_t = max(0.0, min(1.0, (p_g.y - torso_y_min) / (torso_y_max - torso_y_min)))
            gx_c, _, gz_c, _, _, _ = _torso_frame(u_t)
            out_b = (p_b - g2b(gx_c, p_g.y, gz_c))
            out_b.z *= 0.25
            out_b = (out_b - t * out_b.dot(t))
            out_b = out_b.normalized() if out_b.length > 1e-6 else Vector((0, -1, 0))
            side_b = t.cross(out_b).normalized()
            w = float(width_fn(u_l) if callable(width_fn) else width_fn)
            rings.append((u_l, [bm.verts.new(p_b + side_b * (pw * w * 0.5) + out_b * (pt * thick * 0.5)) for pw, pt in prof]))
        for i in range(n - 1):
            u0, r0 = rings[i]
            u1, r1 = rings[i + 1]
            for j in range(n_p):
                jn = (j + 1) % n_p
                f = bm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))
                f.loops[0][uv_layer].uv = (u0, j / n_p)
                f.loops[1][uv_layer].uv = (u1, j / n_p)
                f.loops[2][uv_layer].uv = (u1, (j + 1) / n_p)
                f.loops[3][uv_layer].uv = (u0, (j + 1) / n_p)
        for end_idx, sign in ((0, -1.0), (-1, 1.0)):
            r_e = rings[end_idx][1]
            c_e = bm.verts.new(pts_b[end_idx])
            for j in range(n_p):
                jn = (j + 1) % n_p
                bm.faces.new((c_e, r_e[jn], r_e[j]) if sign < 0 else (c_e, r_e[j], r_e[jn]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        mesh = bpy.data.meshes.new(f"{cname}_Mesh")
        bm.to_mesh(mesh)
        bm.free()
        obj = bpy.data.objects.new(cname, mesh)
        bpy.context.scene.collection.objects.link(obj)
        set_smooth(obj, True)
        return obj

    fig_tagged.append((_build_torso_ribbon("tunic_collar_R", [
        (0.97, -math.pi * 0.50, 0.008), (0.94, math.pi * 1.12, 0.009),
        (0.88, math.pi * 0.78, 0.010), (0.68, math.pi * 0.58, 0.009), (0.48, math.pi * 0.44, 0.007),
    ], lambda u: 0.019, thick=0.009), 1))
    fig_tagged.append((_build_torso_ribbon("tunic_collar_L", [
        (0.97, -math.pi * 0.50, 0.009), (0.94, -math.pi * 0.12, 0.010),
        (0.88, math.pi * 0.22, 0.011), (0.64, math.pi * 0.44, 0.012),
        (0.36, math.pi * 0.64, 0.011), (0.10, math.pi * 0.76, 0.009),
    ], lambda u: 0.021, thick=0.010), 1))

    # Open-Front Celadon-Indigo Upper Crane-Cloak Shell wrapping smoothly up around the back of neck!
    n_u_c, n_v_c = 22, 34
    upper_cloak_grid = []
    for iu in range(n_u_c):
        u = iu / (n_u_c - 1)
        open_half = math.pi * (0.18 + 0.10 * math.sin(u * math.pi * 0.92))
        th_start = math.pi * 0.50 + open_half
        th_end   = math.pi * 2.50 - open_half
        row = []
        for iv in range(n_v_c):
            v = iv / (n_v_c - 1)
            th = th_start + v * (th_end - th_start)
            edge_roll = 0.011 * (math.exp(-(v / 0.10) ** 2) + math.exp(-((1.0 - v) / 0.10) ** 2))
            back_fold = 0.012 * math.sin(v * math.pi * 6.0 + u * 2.2) * math.sin(u * math.pi) * math.sin(v * math.pi)
            p_g = _torso_surface_g(u, th, 0.014 + edge_roll + back_fold)
            # Gentle raised Ming stand-collar at back of neck (`u > 0.88`) so neck-to-hair transition is seamless!
            if u > 0.88 and math.sin(th) < 0.0:
                p_g.y += 0.024 * ((u - 0.88) / 0.12) * (-math.sin(th))
            row.append(p_g)
        upper_cloak_grid.append(row)
    fig_tagged.append((_create_sweeping_cloak_panel("upper_celadon_cloak", upper_cloak_grid, thickness=0.012), 0))

    # --------------------------------------------------------------------------
    # 3. SINGLE CONTINUOUS UNIFIED OPEN-FRONT LOWER CELADON CRANE-CLOAK (`一体式开襟飘摆`)!
    #    Eliminates ALL disconnected flaps & rear-view gaps:
    #    Wraps seamlessly from front-center diagonal edge (leaving bent ivory lead leg BOLDLY exposed!)
    #    -> across front/right thigh with deep `吴带当风` folds -> around right flank & trailing leg
    #    -> sweeping dramatically windward across the ENTIRE rear cloak skirt (`ref_02` Rear View!)
    #    -> terminating cleanly behind the left hip!
    # --------------------------------------------------------------------------
    n_u_k, n_v_k = 28, 56
    unified_cloak_grid = []
    for iu in range(n_u_k):
        u = iu / (n_u_k - 1)  # 0=cinched waist girdle, 1=sweeping wind-blown lower hem!
        gy = (y_waist - 0.010) * (1.0 - u) + (y0 + 0.055) * u

        # Angular sweep around the body (th = pi/2 is dead front +Z, th = 0 is viewer-right +X,
        # th = -pi/2 is dead back -Z, th = -pi is viewer-left -X!):
        # Starts cleanly right-of-lead-knee in front (`th_start` shifts gracefully right as it descends -> open-front diagonal!)
        th_start = math.pi * (0.58 - 0.16 * (u ** 1.05))      # +0.58*pi at waist -> +0.42*pi at front hem!
        # Sweeps CLOCKWISE around +X right flank -> -Z full back -> stops behind left hip (`-0.88*pi`)!
        th_end   = -math.pi * (0.86 + 0.04 * u)

        # Sweeping organic elliptical radius clearing trailing leg (`+X`) & billowing dramatically windward!
        rx_u = (rx_waist + 0.020) + 0.305 * (u ** 1.08)
        rz_u = (rz_waist + 0.022) + 0.165 * (u ** 1.12)

        row = []
        for iv in range(n_v_k):
            v = iv / (n_v_k - 1)  # 0=front open diagonal lapel edge, 0.35=right flank, 0.72=center back, 1.0=left-back hip edge
            th = th_start + v * (th_end - th_start)
            ca, sa = math.cos(th), math.sin(th)

            # Deep sculpted `吴带当风` cloth folds sweeping diagonally from waist toward wind-blown right-back hem!
            fold_p = v * math.pi * 11.5 - u * 2.8
            fold_r = (0.145 * (math.sin(fold_p) + 0.30 * math.sin(2.0 * fold_p - 0.5)) + 0.045 * math.cos(v * math.pi * 17.0 + u * 1.5)) * (u ** 0.74)

            # Balanced dramatic wind-blown billow on viewer-right flank & rear-right (`ca > 0`) keeping X_max <= +0.92!
            right_billow = 0.095 * (u ** 1.25) * max(0.0, ca) ** 1.25
            wind_x = 0.092 * (u ** 1.30) * (0.35 + 0.65 * (1.0 - abs(v - 0.45)))
            wind_z = -0.055 * (u ** 1.35) * max(0.0, -sa)

            # Natural sculpted scalloped lower hem rising gracefully at the open front edge (`v=0`) and wind-caught right edge!
            hem_lift = (
                0.046 * (u ** 2.2) * ((1.0 - v) ** 2.5)
                + 0.036 * (u ** 2.3) * math.exp(-((v - 0.34) / 0.16) ** 2)
                + 0.016 * (u ** 2.4) * math.sin(fold_p)
            )
            # Subtle thick rolled front-edge border curl (`v -> 0`)
            front_curl = 0.016 * math.exp(-(v / 0.06) ** 2) * (u ** 0.6)

            gx = xm + (rx_u * (1.0 + fold_r) + right_billow) * ca + wind_x
            gz = zm + (rz_u * (1.0 + fold_r) + front_curl) * sa + wind_z
            row.append(Vector((gx, gy + hem_lift, gz)))
        unified_cloak_grid.append(row)

    fig_tagged.append((_create_sweeping_cloak_panel("cloak_lower_unified", unified_cloak_grid, thickness=0.013), 0))

    # Overlapping Layered Front Diagonal Robe Fold Panel (`前襟叠褶`, adds authentic Ming multi-layer depth right in front!)
    n_u_ov, n_v_ov = 22, 14
    front_ov_grid = []
    for iu in range(n_u_ov):
        u = iu / (n_u_ov - 1)
        gy = (y_waist - 0.018) * (1.0 - u) + (y0 + 0.115) * u
        x0 = (xm - 0.030) + 0.125 * (u ** 1.08)
        x1 = (xm + 0.092) + 0.240 * (u ** 1.06)
        z0 = (zm + 0.132) + 0.025 * math.sin(u * math.pi * 0.85) - 0.025 * (u ** 1.4)
        row = []
        for iv in range(n_v_ov):
            v = iv / (n_v_ov - 1)
            gx = x0 + v * (x1 - x0)
            fp = v * math.pi * 3.5 - u * 2.2
            gz = z0 - 0.068 * (v ** 1.55) + 0.022 * math.sin(fp) * (u ** 0.78)
            hl = 0.042 * (u ** 2.2) * (v ** 1.6) + 0.012 * (u ** 2.2) * math.cos(fp)
            row.append(Vector((gx, gy + hl, gz)))
        front_ov_grid.append(row)
    fig_tagged.append((_create_sweeping_cloak_panel("cloak_front_overlap_layer", front_ov_grid, thickness=0.011), 0))

    # --------------------------------------------------------------------------
    # 4. Dynamic Taiji Arms, Soft Flowing Deep-Pleat Wide Sleeves (NO detached fish-fin!) & Open Palms
    # --------------------------------------------------------------------------
    # Raised Right Arm (viewer-LEFT): upright poised Cloud-Hand (`高位立掌`) with vertical-draped pleated sleeve!
    arm_R_pts = catmull_rom([
        Vector((xm - 0.160, y0 + 0.900, zm + 0.010)),
        Vector((xm - 0.270, y0 + 0.775, zm + 0.120)),
        Vector((xm - 0.300, y0 + 0.860, zm + 0.210)),
        Vector((xm - 0.300, y0 + 0.945, zm + 0.260)),
    ], samples_per_seg=8)
    slv_R = _create_ming_draped_sleeve(
        "sleeve_right_raised", arm_R_pts,
        top_rad_fn=lambda u: 0.056 - 0.008 * u,
        drop_fn=lambda u: 0.205 * (math.sin(u * math.pi * 0.86) ** 1.15) + 0.026 * u,
        width_ratio_fn=lambda u: 0.60 - 0.16 * u,
        radial_segs=34, cavity_depth=0.13, wind_vec_g=Vector((0.028, 0.0, -0.020))
    )
    fig_tagged.append((slv_R, 0))

    # Lowered Left Arm (viewer-RIGHT): cupping Dantian palm (`低位按掌`) + soft organic wind-sweeping wide sleeve!
    arm_L_pts = catmull_rom([
        Vector((xm + 0.160, y0 + 0.895, zm - 0.010)),
        Vector((xm + 0.315, y0 + 0.765, zm + 0.055)),  # Sweeping elbow out-right
        Vector((xm + 0.255, y0 + 0.715, zm + 0.180)),  # Forearm gliding inward across front
        Vector((xm + 0.150, y0 + 0.722, zm + 0.240)),  # Poised Dantian palm cuff
    ], samples_per_seg=8)
    slv_L = _create_ming_draped_sleeve(
        "sleeve_left_low", arm_L_pts,
        top_rad_fn=lambda u: 0.060 - 0.009 * u,
        drop_fn=lambda u: 0.225 * (math.sin(u * math.pi * 0.85) ** 1.12) + 0.028 * u,
        width_ratio_fn=lambda u: 0.64 - 0.16 * u,
        radial_segs=36, cavity_depth=0.12, wind_vec_g=Vector((0.185, 0.025, -0.065))  # Natural wind-billow RIGHTWARD without any fin!
    )
    fig_tagged.append((slv_L, 0))

    def _build_taiji_hand(prefix, cuff_end_g, cuff_dir_g, palm_fwd_g, palm_up_g, handedness=1.0):
        c_dir = cuff_dir_g.normalized()
        f = palm_fwd_g.normalized()
        u = (palm_up_g - f * palm_up_g.dot(f)).normalized()
        s = f.cross(u).normalized() * handedness

        inner_cuff_pts = [g2b(cuff_end_g - c_dir * 0.085), g2b(cuff_end_g - c_dir * 0.012)]
        fig_tagged.append((create_lofted_tube(f"{prefix}_inner_cuff", inner_cuff_pts, radius_fn=lambda t: 0.029 * (1.0 - 0.14 * t), radial_segs=12), 1))

        wrist_g = cuff_end_g + c_dir * 0.012
        forearm_pts = [g2b(cuff_end_g - c_dir * 0.040), g2b(wrist_g), g2b(wrist_g + f * 0.022)]
        fig_tagged.append((create_lofted_tube(f"{prefix}_wrist", forearm_pts, radius_fn=lambda t: 0.021 * (1.0 - 0.12 * t), radial_segs=12), 2))

        palm_c = wrist_g + f * 0.042
        sb = (g2b(palm_c + s) - g2b(palm_c)).normalized()
        fb = (g2b(palm_c + f) - g2b(palm_c)).normalized()
        ub = sb.cross(fb).normalized()
        fb = ub.cross(sb).normalized()
        rot_m = Matrix((sb, fb, ub)).transposed().to_euler()
        fig_tagged.append((create_ellipsoid(f"{prefix}_palm", (0.032, 0.038, 0.013), loc=g2b(palm_c), rot=rot_m, segs=16, rings=10), 2))

        for fi, (off_s, f_len, lift1, lift2, r0) in enumerate([
            (-0.020, 0.050, 0.012, 0.020, 0.0068),
            (-0.007, 0.056, 0.014, 0.024, 0.0070),
            ( 0.008, 0.051, 0.013, 0.022, 0.0066),
            ( 0.021, 0.041, 0.016, 0.027, 0.0058),
        ]):
            p0 = palm_c + s * off_s + f * 0.023
            p1 = p0 + f * (f_len * 0.45) + u * lift1
            p2 = p0 + f * (f_len * 0.80) + u * lift2
            p3 = p0 + f * f_len + u * (lift2 + 0.004)
            fig_tagged.append((create_lofted_tube(
                f"{prefix}_f{fi}", catmull_rom([g2b(p0), g2b(p1), g2b(p2), g2b(p3)], samples_per_seg=4),
                radius_fn=lambda t, _r=r0: _r * (1.0 - 0.44 * t), radial_segs=8
            ), 2))

        t0 = palm_c - s * 0.022 + f * 0.004
        t1 = t0 - s * 0.017 + f * 0.020 + u * 0.011
        t2 = t1 - s * 0.010 + f * 0.020 + u * 0.015
        fig_tagged.append((create_lofted_tube(
            f"{prefix}_thumb", catmull_rom([g2b(t0), g2b(t1), g2b(t2)], samples_per_seg=4),
            radius_fn=lambda t: 0.0082 * (1.0 - 0.36 * t), radial_segs=8
        ), 2))

    _build_taiji_hand(
        "hand_R_raised",
        cuff_end_g=Vector((xm - 0.300, y0 + 0.945, zm + 0.260)),
        cuff_dir_g=Vector((-0.05, 0.82, 0.56)),
        palm_fwd_g=Vector((0.05, 0.88, 0.46)),
        palm_up_g=Vector((0.68, -0.35, 0.64)),
        handedness=-1.0,
    )
    _build_taiji_hand(
        "hand_L_cup",
        cuff_end_g=Vector((xm + 0.150, y0 + 0.722, zm + 0.240)),
        cuff_dir_g=Vector((-0.82, 0.10, 0.56)),
        palm_fwd_g=Vector((-0.78, 0.08, 0.62)),
        palm_up_g=Vector((0.08, 0.98, 0.12)),
        handedness=1.0,
    )

    # --------------------------------------------------------------------------
    # 5. Dignified Ming Immortal Head, Swept Silver-White Hair, Beard & Gilded Lotus Crown!
    # --------------------------------------------------------------------------
    head_yaw = -6.0
    head_pitch = 2.5
    hc = Vector((xm + 0.005, y0 + 1.118, zm + 0.018))
    h_rot_g = Matrix.Rotation(math.radians(head_yaw), 3, 'Y') @ Matrix.Rotation(math.radians(head_pitch), 3, 'X')

    def _hf(local_g):
        return hc + (h_rot_g @ Vector(local_g))

    fig_tagged.append((create_lofted_tube(
        "master_neck",
        [g2b(xm + 0.005, y0 + 0.978, zm + 0.010), g2b(xm + 0.005, y0 + 1.068, zm + 0.016)],
        radius_fn=lambda u: 0.044 * (1.06 - 0.12 * u), radial_segs=18
    ), 2))
    fig_tagged.append((_create_sculpted_sage_head("master_head", hc, head_yaw_deg=head_yaw, head_pitch_deg=head_pitch), 2))

    def _ear_deform(p, raw):
        if raw.z < -0.18:
            p.z *= 1.32
        if raw.y < 0.1 and abs(raw.z) < 0.45:
            p.x *= 0.78
        return p

    for sx in (-1, 1):
        ear = create_ellipsoid(f"ear_{sx}", (0.012, 0.019, 0.036), loc=(0, 0, 0), segs=14, rings=10, deform_fn=_ear_deform)
        ear.location = g2b(_hf((sx * 0.068, -0.008, -0.006)))
        ear.rotation_euler = Euler((math.radians(-head_pitch), sx * -0.14, math.radians(head_yaw) + sx * 0.22), 'XYZ')
        bpy.ops.object.select_all(action='DESELECT')
        ear.select_set(True)
        bpy.context.view_layer.objects.active = ear
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        fig_tagged.append((ear, 2))

        brow_pts = catmull_rom([
            g2b(_hf((sx * 0.010, 0.032, 0.077))),
            g2b(_hf((sx * 0.026, 0.038, 0.074))),
            g2b(_hf((sx * 0.043, 0.034, 0.065))),
            g2b(_hf((sx * 0.055, 0.025, 0.054))),
        ], samples_per_seg=4)
        fig_tagged.append((create_lofted_tube(
            f"brow_{sx}", brow_pts,
            radius_fn=lambda u: 0.0033 * (0.55 + 0.55 * math.sin(u * math.pi)) * (1.0 - 0.55 * u),
            radial_segs=8
        ), 6))

    def _fluted_lock_prof(u, th):
        flute = 0.17 * math.sin(th * 6.0 + u * 2.0) + 0.08 * math.cos(th * 10.0)
        return (math.cos(th) * (1.30 + flute), math.sin(th) * (0.64 + flute * 0.5))

    fig_tagged.append((create_ellipsoid(
        "beard_chin_root", (0.046, 0.025, 0.036), loc=g2b(_hf((0.0, -0.074, 0.058))),
        rot=(math.radians(-head_pitch), 0.0, math.radians(head_yaw)), segs=16, rings=10
    ), 4))

    for bname, ox, oz, blen, rb, dx, zb in [
        ("beard_center",   0.000, 0.068, 0.235, 0.022,  0.032, 0.036),
        ("beard_mid_L",   -0.020, 0.063, 0.195, 0.017,  0.012, 0.030),
        ("beard_mid_R",    0.020, 0.063, 0.195, 0.016,  0.052, 0.030),
        ("beard_flank_L", -0.038, 0.050, 0.145, 0.012, -0.004, 0.022),
        ("beard_flank_R",  0.038, 0.050, 0.145, 0.012,  0.058, 0.022),
    ]:
        p0 = _hf((ox, -0.054, oz))
        p1 = p0 + Vector((dx * 0.20, -blen * 0.30, zb * 0.80))
        p2 = p0 + Vector((dx * 0.58 + 0.006 * math.sin(ox * 40.0), -blen * 0.68, zb * 1.05))
        p3 = p0 + Vector((dx, -blen, zb * 0.85))
        fig_tagged.append((create_lofted_tube(
            bname, catmull_rom([g2b(p0), g2b(p1), g2b(p2), g2b(p3)], samples_per_seg=6),
            radius_fn=lambda u, r=rb: r * ((1.0 - 0.88 * u) ** 0.82) * (0.78 + 0.28 * math.sin(min(1.0, u * 2.4) * math.pi * 0.5)) + 0.0018,
            radial_segs=12, profile_fn=_fluted_lock_prof
        ), 4))

    for sx in (-1, 1):
        m_pts = catmull_rom([
            g2b(_hf((sx * 0.005, -0.026, 0.081))),
            g2b(_hf((sx * 0.022, -0.031, 0.079))),
            g2b(_hf((sx * 0.042, -0.049, 0.067))),
            g2b(_hf((sx * 0.052, -0.088, 0.054)) + Vector((0.010, 0.0, 0.0))),
        ], samples_per_seg=5)
        fig_tagged.append((create_lofted_tube(
            f"stache_{sx}", m_pts,
            radius_fn=lambda u: 0.0062 * (0.72 + 0.36 * math.sin(u * math.pi)) * (1.0 - 0.66 * u) + 0.0015,
            radial_segs=10, profile_fn=_fluted_lock_prof
        ), 4))

    # Swept-back Silver-White Immortal Hair extending smoothly down the nape (`银发道髻`)!
    def _hair_cap_deform(p, raw):
        ang = math.atan2(raw.x, raw.z + 0.001)
        comb = 0.026 * math.sin(ang * 26.0) * max(0.0, raw.z + 0.5)
        p.x *= 1.0 + comb
        p.y *= 1.0 + comb
        # Smooth sculpted back-of-head hairline extending gracefully toward nape collar!
        if raw.y > 0.25 and raw.z < -0.15:
            p.z -= 0.028 * (raw.y - 0.25)
            p.y *= 0.94
        return p

    h_cap = create_ellipsoid("hair_cap", (0.074, 0.086, 0.086), loc=(0, 0, 0), segs=28, rings=18, deform_fn=_hair_cap_deform)
    h_cap.location = g2b(_hf((0.0, 0.020, -0.016)))
    h_cap.rotation_euler = Euler((math.radians(-head_pitch), 0.0, math.radians(head_yaw)), 'XYZ')
    bpy.ops.object.select_all(action='DESELECT')
    h_cap.select_set(True)
    bpy.context.view_layer.objects.active = h_cap
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    fig_tagged.append((h_cap, 3))

    fig_tagged.append((create_ellipsoid(
        "hair_bun", (0.036, 0.036, 0.044), loc=g2b(_hf((0.0, 0.118, -0.012))),
        segs=20, rings=12, deform_fn=lambda p, raw: Vector((p.x * (1.0 + 0.045 * math.sin(math.atan2(raw.y, raw.x) * 14.0)), p.y * (1.0 + 0.045 * math.sin(math.atan2(raw.y, raw.x) * 14.0)), p.z))
    ), 3))

    for sx in (-1, 1):
        sb_pts = [g2b(_hf((sx * 0.061, 0.020, 0.016))), g2b(_hf((sx * 0.062, -0.018, 0.012))), g2b(_hf((sx * 0.056, -0.048, 0.024)))]
        fig_tagged.append((create_lofted_tube(f"sideburn_{sx}", sb_pts, radius_fn=lambda u: 0.0085 * (1.0 - 0.45 * u), radial_segs=8), 3))

    crown_base_b = g2b(_hf((0.0, 0.098, -0.012)))
    gilt_parts.append(create_lathe("daoist_crown_band", [
        (0.040, 0.000), (0.045, 0.004), (0.044, 0.009), (0.041, 0.014), (0.043, 0.018), (0.039, 0.022),
    ], segments=28, loc=crown_base_b, cap_bottom=True, cap_top=True, smooth=True))

    for pk in range(8):
        pa = (2.0 * math.pi * pk) / 8.0 + math.radians(head_yaw)
        gilt_parts.append(_create_lotus_petal(f"crown_petal_out_{pk}", crown_base_b + Vector((0, 0, 0.008)), pa, 0.041, 0.048, 0.023, 0.008))
        gilt_parts.append(_create_lotus_petal(f"crown_petal_in_{pk}",  crown_base_b + Vector((0, 0, 0.012)), pa + math.pi / 8.0, 0.038, 0.038, 0.017, 0.005))

    gilt_parts.append(create_ellipsoid("crown_jewel", (0.0085, 0.0065, 0.0105), loc=g2b(_hf((0.0, 0.122, 0.031))), segs=10, rings=8))
    gilt_parts.append(create_lofted_tube("daoist_hairpin", [g2b(_hf((-0.094, 0.126, -0.012))), g2b(_hf((0.094, 0.126, -0.012)))], radius_fn=0.0046, radial_segs=10))
    for sx in (-1, 1):
        fin_pts = catmull_rom([
            g2b(_hf((sx * 0.090, 0.126, -0.012))),
            g2b(_hf((sx * 0.104, 0.136, -0.012))),
            g2b(_hf((sx * 0.110, 0.127, -0.004))),
            g2b(_hf((sx * 0.100, 0.118, -0.008))),
        ], samples_per_seg=4)
        gilt_parts.append(create_lofted_tube(f"pin_ruyi_{sx}", fin_pts, radius_fn=lambda u: 0.0066 * (1.0 - 0.35 * u), radial_segs=8))

    # --------------------------------------------------------------------------
    # 6. Coordinated Celadon Silk Waist Girdle, Gilded Medallion & Harmonious Sashes (`Master_Sashes`)
    # --------------------------------------------------------------------------
    def _build_contoured_girdle(bname, cx, cy_g, cz_g, rx_m, rz_m, yaw_deg=-8.0):
        bm = bmesh.new()
        uv_layer = bm.loops.layers.uv.new("UVMap")
        segs_maj, segs_min = 44, 14
        yaw = math.radians(yaw_deg)
        cyw, syw = math.cos(yaw), math.sin(yaw)
        rings = []
        for i in range(segs_maj):
            u = i / segs_maj
            a = u * 2.0 * math.pi
            ca, sa = math.cos(a), math.sin(a)
            nx_e, nz_e = ca / rx_m, sa / rz_m
            nl = math.hypot(nx_e, nz_e)
            nx_e, nz_e = nx_e / nl, nz_e / nl
            row = []
            for j in range(segs_min):
                th = (2.0 * math.pi * j) / segs_min
                rib = 1.0 + 0.12 * math.cos(th * 4.0)
                off_r = math.cos(th) * 0.017 * rib
                off_y = math.sin(th) * 0.032
                lx, lz = ca * rx_m + nx_e * off_r, sa * rz_m + nz_e * off_r
                row.append(bm.verts.new(g2b(cx + lx * cyw + lz * syw, cy_g + off_y - 0.008 * sa, cz_g - lx * syw + lz * cyw)))
            rings.append((u, row))
        for i in range(segs_maj):
            inext = (i + 1) % segs_maj
            u0, r0 = rings[i]
            u1, r1 = rings[inext]
            for j in range(segs_min):
                jn = (j + 1) % segs_min
                f = bm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))
                f.loops[0][uv_layer].uv = (u0, j / segs_min)
                f.loops[1][uv_layer].uv = (u1, j / segs_min)
                f.loops[2][uv_layer].uv = (u1, (j + 1) / segs_min)
                f.loops[3][uv_layer].uv = (u0, (j + 1) / segs_min)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        mesh = bpy.data.meshes.new(f"{bname}_Mesh")
        bm.to_mesh(mesh)
        bm.free()
        obj = bpy.data.objects.new(bname, mesh)
        bpy.context.scene.collection.objects.link(obj)
        set_smooth(obj, True)
        return obj

    sash_parts.append(_build_contoured_girdle("waist_girdle", xm, y_waist, zm + 0.004, rx_waist + 0.025, rz_waist + 0.025, yaw_deg=-8.0))

    knot_g = Vector((xm - 0.008, y_waist - 0.008, zm + rz_waist + 0.036))
    sash_parts.append(create_ellipsoid("waist_knot_c", (0.032, 0.020, 0.028), loc=g2b(knot_g), segs=14, rings=10))

    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.024, minor_radius=0.0062, major_segments=22, minor_segments=8,
        location=g2b(knot_g + Vector((0.0, -0.002, 0.016))),
        rotation=(math.radians(86), 0.0, math.radians(-6)),
    )
    clasp_ring = bpy.context.active_object
    set_smooth(clasp_ring, True)
    gilt_parts.append(clasp_ring)
    gilt_parts.append(create_ellipsoid("clasp_boss", (0.017, 0.008, 0.017), loc=g2b(knot_g + Vector((0.0, -0.002, 0.015))), segs=14, rings=8))

    # Supple silk sash tails draping harmoniously WITH the diagonal front cloak folds (ZERO stiff poking skewer!)
    sash1_pts = catmull_rom([
        g2b(knot_g + Vector(( 0.010, -0.020,  0.012))),
        g2b(Vector((xm + 0.095, y_waist - 0.165, zm + 0.175))),
        g2b(Vector((xm + 0.245, y_waist - 0.305, zm + 0.145))),
        g2b(Vector((xm + 0.415, y_waist - 0.365, zm + 0.088))),
        g2b(Vector((xm + 0.515, y_waist - 0.345, zm + 0.045))),
    ], samples_per_seg=8)
    sash2_pts = catmull_rom([
        g2b(knot_g + Vector((-0.010, -0.024,  0.014))),
        g2b(Vector((xm + 0.042, y_waist - 0.215, zm + 0.185))),
        g2b(Vector((xm + 0.145, y_waist - 0.385, zm + 0.165))),
        g2b(Vector((xm + 0.265, y_waist - 0.485, zm + 0.125))),
    ], samples_per_seg=8)
    sash_parts.append(_create_calligraphic_ribbon(
        "sash_tail_wind", sash1_pts,
        width_fn=lambda u: 0.044 * (0.64 + 0.52 * math.sin(u * math.pi * 0.88)),
        thick_fn=lambda u: 0.0095 * (1.0 - 0.30 * u),
        twist_fn=lambda u: 0.42 * math.sin(u * math.pi * 1.4),
        profile_mode="calligraphy",
    ))
    sash_parts.append(_create_calligraphic_ribbon(
        "sash_tail_drape", sash2_pts,
        width_fn=lambda u: 0.038 * (0.65 + 0.48 * math.sin(u * math.pi * 0.86)),
        thick_fn=lambda u: 0.0090 * (1.0 - 0.30 * u),
        twist_fn=lambda u: -0.35 * math.sin(u * math.pi * 1.2),
        profile_mode="calligraphy",
    ))

    # --------------------------------------------------------------------------
    # 7. SINGLE-STREAM INTIMATE 3D FIGURE-8 GOLDEN TAIJI QI RIBBON (`贴身缠丝鎏金气带`)
    #    Modeled strictly after `ref_02_taiji_master` (all 4 views!):
    #    ONE lush, broad, double-edged liquid-gold silk ribbon with graceful S-inflection
    #    across the chest & balanced right loop (`X_max ≈ +0.91` balancing left pine `X_min ≈ -0.94`!)
    # --------------------------------------------------------------------------
    qi_main_pts = catmull_rom([
        g2b(Vector((xm - 0.02, y0 + 0.99, zm - 0.22))),  # Emerges smoothly behind right shoulder
        g2b(Vector((xm - 0.24, y0 + 0.98, zm - 0.05))),  # Sweeps forward-left around shoulder
        g2b(Vector((xm - 0.42, y0 + 0.90, zm + 0.15))),  # Tight graceful loop around raised right wrist (`X ≈ -0.20`)
        g2b(Vector((xm - 0.32, y0 + 0.77, zm + 0.34))),  # Dips gracefully low below raised right palm!
        g2b(Vector((xm - 0.04, y0 + 0.86, zm + 0.39))),  # Lifts in fluid Taiji S-wave across moon-white chest!
        g2b(Vector((xm + 0.22, y0 + 0.84, zm + 0.35))),  # Gently cradles above lowered cupping left palm!
        g2b(Vector((xm + 0.50, y0 + 0.92, zm + 0.22))),  # Surges smoothly outward-right!
        g2b(Vector((xm + 0.68, y0 + 1.04, zm + 0.02))),  # Sculptural right-hand golden loop apex (`X_max ≈ +0.92`!)
        g2b(Vector((xm + 0.54, y0 + 1.12, zm - 0.18))),  # Arcs gracefully backward behind left shoulder!
        g2b(Vector((xm + 0.22, y0 + 1.03, zm - 0.26))),  # Sweeps smoothly across Master's upper back!
        g2b(Vector((xm - 0.10, y0 + 0.97, zm - 0.23))),  # Graceful calligraphic closing taper behind right shoulder!
    ], samples_per_seg=14)

    qi_parts.append(_create_calligraphic_ribbon(
        "qi_figure8_primary", qi_main_pts,
        width_fn=lambda u: 0.068 * (0.26 + 0.74 * (math.sin(u * math.pi) ** 0.48)) * (0.86 + 0.14 * math.cos(u * math.pi * 4.0)),
        thick_fn=lambda u: 0.018 * (0.34 + 0.66 * (math.sin(u * math.pi) ** 0.54)),
        twist_fn=lambda u: 0.45 + 1.10 * math.sin(u * math.pi * 2.0),
        profile_mode="gold_silk",
    ))

    master = _join_tagged_objects(fig_tagged, "Master_Figure", attr_name="MasterPartTag", smooth=True)
    sashes = join_objects(sash_parts, "Master_Sashes", smooth=True)
    qi_ribbons = join_objects(qi_parts, "Taiji_Qi_Ribbons", smooth=True)
    return master, sashes, qi_ribbons, gilt_parts


# ==============================================================================
# MAIN BUILD, 40-RAY BVH AO PAINTERLY COLOR BAKING, EXPORT & DIAGNOSTICS
# ==============================================================================

def _print_sculpture_diagnostics(all_objs):
    xs, ys, zs = [], [], []
    total_tris = 0
    print("\n================ SCULPTURE METRICS AUDIT (glTF Y-up) ================")
    for o in all_objs:
        me = o.data
        tris = sum(max(0, len(p.vertices) - 2) for p in me.polygons)
        total_tris += tris
        ox, oy, oz = [], [], []
        for v in me.vertices:
            pg = b2g(o.matrix_world @ v.co)
            ox.append(pg.x); oy.append(pg.y); oz.append(pg.z)
            xs.append(pg.x); ys.append(pg.y); zs.append(pg.z)
        print(
            f"  {o.name:18s} | {tris:6d} tris | "
            f"X:[{min(ox):+.3f},{max(ox):+.3f}] Y:[{min(oy):+.3f},{max(oy):+.3f}] Z:[{min(oz):+.3f},{max(oz):+.3f}]"
        )
    x_min, x_max = min(xs), max(xs)
    y_min, y_max = min(ys), max(ys)
    z_min, z_max = min(zs), max(zs)
    print("---------------------------------------------------------------------")
    print(f"  TOTAL TRIS: {total_tris:,}")
    print(f"  BBOX X: [{x_min:+.4f}, {x_max:+.4f}]  sum={x_min + x_max:+.4f}  (target abs < 0.08)")
    print(f"  BBOX Y: [{y_min:+.4f}, {y_max:+.4f}]  min_Y={y_min:+.4f}        (target 0.000)")
    print(f"  BBOX Z: [{z_min:+.4f}, {z_max:+.4f}]  sum={z_min + z_max:+.4f}  (target abs < 0.08)")
    print("=====================================================================\n")


def main():
    clear_scene()

    plinth, cliff, gilt_plinth = build_plinth_and_song_cliff()
    pine_trunk, pine_canopy = build_bonsai_cliff_pine()
    master, sashes, qi_ribbons, gilt_master = build_sculptural_taiji_master()

    gilt_accents = join_objects(gilt_plinth + gilt_master, "Gilt_Accents", smooth=True)
    all_objs = [plinth, cliff, pine_trunk, pine_canopy, master, sashes, qi_ribbons, gilt_accents]

    for o in [plinth, cliff, pine_canopy, master, sashes, qi_ribbons, gilt_accents]:
        _apply_triplanar_uvs(o, scale=0.82)
    smart_uv_if_missing(pine_trunk)

    _print_sculpture_diagnostics(all_objs)

    print("Computing 40-ray BVH AO & Song/Ming painterly vertex colors (v9 Pass 2 Reference Master)...")
    bvh = build_scene_bvh(all_objs)

    def _pop_tags(obj, attr_name):
        attr = obj.data.attributes.get(attr_name)
        vals = [0] * len(obj.data.vertices)
        if attr is not None:
            attr.data.foreach_get("value", vals)
            obj.data.attributes.remove(attr)
        return vals

    m_tags = _pop_tags(master, "MasterPartTag")
    c_tags = _pop_tags(cliff, "CliffTag")
    t_tags = _pop_tags(pine_trunk, "TrunkTag")

    C_ROSEWOOD   = np.array([0.072, 0.056, 0.048])
    C_CLIFF_DEEP = np.array([0.110, 0.125, 0.128])
    C_CLIFF_MID  = np.array([0.285, 0.305, 0.298])
    C_CLIFF_HI   = np.array([0.490, 0.505, 0.485])
    C_CLIFF_MOSS = np.array([0.220, 0.340, 0.190])
    C_CLOUD_DEEP = np.array([0.195, 0.295, 0.325])
    C_CLOUD_MID  = np.array([0.445, 0.565, 0.580])
    C_CLOUD_HI   = np.array([0.695, 0.780, 0.775])
    C_BARK_DEEP  = np.array([0.105, 0.068, 0.048])
    C_BARK_HI    = np.array([0.365, 0.258, 0.175])
    C_JIN_DEEP   = np.array([0.435, 0.395, 0.335])
    C_JIN_HI     = np.array([0.755, 0.710, 0.625])
    # Warm natural Song black-pine olive-emerald canopy (`苍翠古松`, calibrated directly to `ref_02`!)
    C_PINE_DEEP  = np.array([0.042, 0.105, 0.058])
    C_PINE_MID   = np.array([0.135, 0.255, 0.118])
    C_PINE_TIP   = np.array([0.285, 0.405, 0.185])
    C_ROBE_DEEP  = np.array([0.115, 0.215, 0.275])
    C_ROBE_MID   = np.array([0.275, 0.430, 0.485])
    C_ROBE_CEL   = np.array([0.485, 0.635, 0.675])
    C_IVORY_SHAD = np.array([0.610, 0.590, 0.540])
    C_IVORY_HI   = np.array([0.920, 0.900, 0.842])
    C_SKIN_JADE  = np.array([0.855, 0.728, 0.620])
    C_SKIN_SHAD  = np.array([0.565, 0.435, 0.355])
    C_HAIR_SHAD  = np.array([0.440, 0.455, 0.480])
    C_HAIR_SIL   = np.array([0.865, 0.870, 0.865])
    C_BEARD_SIL  = np.array([0.915, 0.912, 0.890])
    C_BOOT_DARK  = np.array([0.105, 0.112, 0.128])
    C_SASH_DEEP  = np.array([0.135, 0.245, 0.305])
    C_SASH_HI    = np.array([0.420, 0.575, 0.618])
    C_GILT       = np.array([0.955, 0.790, 0.405])

    def _bake_tagged_mesh(obj, tags_list, color_fn_tagged, ao_dist=0.38, n_rays=40):
        ao_arr, curv_arr = compute_vertex_ao_and_curvature(obj, scene_bvh=bvh, ao_dist=ao_dist, n_rays=n_rays)
        me = obj.data
        if "UVMap" not in me.uv_layers:
            me.uv_layers.new(name="UVMap")
        if "UVMap_AO" not in me.uv_layers:
            me.uv_layers.new(name="UVMap_AO")
        if "Color" in me.color_attributes:
            me.color_attributes.remove(me.color_attributes["Color"])
        me.color_attributes.new(name="Color", type='FLOAT_COLOR', domain='POINT')
        me.uv_layers.active = me.uv_layers["UVMap"]
        me.uv_layers.active_index = me.uv_layers.find("UVMap")
        me.uv_layers["UVMap"].active_render = True
        col_attr = me.color_attributes["Color"]
        me.color_attributes.active_color = col_attr
        me.color_attributes.render_color_index = me.color_attributes.find("Color")
        uv1_layer = me.uv_layers["UVMap_AO"].data

        for vi, v in enumerate(me.vertices):
            rgb = color_fn_tagged(tags_list[vi], v.co, v.normal, float(ao_arr[vi]), float(curv_arr[vi]))
            lin = srgb_to_linear_rgb(np.clip(rgb, 0.025, 0.98))
            col_attr.data[vi].color = (lin[0], lin[1], lin[2], 1.0)
        for poly in me.polygons:
            for li in poly.loop_indices:
                vi = me.loops[li].vertex_index
                uv1_layer[li].uv = (float(ao_arr[vi]), float(curv_arr[vi]))
        me.update()

    def _col_master(tid, p, n, ao, cv):
        a = max(0.24, ao)
        gy = float(p.z)
        if tid == 0:
            h_grad = max(0.0, min(1.0, (gy - 0.58) / 0.98))
            base = C_ROBE_MID * (1.0 - h_grad * 0.45) + C_ROBE_CEL * (h_grad * 0.45)
            return C_ROBE_DEEP * (1.0 - a) * 0.64 + base * (0.36 + 0.64 * a) + np.array([0.095, 0.115, 0.115]) * max(0.0, cv - 0.51)
        elif tid == 1:
            return C_IVORY_SHAD * (1.0 - a) * 0.58 + C_IVORY_HI * (0.42 + 0.58 * a) + np.array([0.055, 0.055, 0.048]) * max(0.0, cv - 0.51)
        elif tid == 2:
            return C_SKIN_SHAD * (1.0 - a) * 0.52 + C_SKIN_JADE * (0.48 + 0.52 * a) + np.array([0.04, 0.035, 0.03]) * max(0.0, cv - 0.54)
        elif tid == 3:
            return C_HAIR_SHAD * (1.0 - a) * 0.55 + C_HAIR_SIL * (0.45 + 0.55 * a) + np.array([0.06, 0.06, 0.065]) * max(0.0, cv - 0.51)
        elif tid == 4:
            return C_HAIR_SHAD * (1.0 - a) * 0.35 + C_BEARD_SIL * (0.65 + 0.35 * a) + np.array([0.04, 0.04, 0.04]) * max(0.0, cv - 0.52)
        elif tid == 6:
            return np.array([0.62, 0.63, 0.64]) * (0.68 + 0.32 * a)
        elif tid == 7:
            return np.array([0.82, 0.80, 0.74]) * (0.62 + 0.38 * a)
        else:
            return C_BOOT_DARK * (0.55 + 0.45 * a)

    _bake_tagged_mesh(master, m_tags, _col_master, ao_dist=0.36, n_rays=40)
    assign_material(master, make_vcol_pbr_material("MAT_VT_Master", roughness=0.44, sheen=0.72, sheen_roughness=0.42, coat=0.14))

    def _col_cliff_tagged(tid, p, n, ao, cv):
        if tid == 1:
            a = max(0.26, ao)
            up_w = max(0.0, min(1.0, n.z * 0.55 + 0.45))
            base = C_CLOUD_DEEP * (1.0 - up_w) + C_CLOUD_MID * up_w
            c = C_CLOUD_DEEP * (1.0 - a) * 0.56 + base * (0.44 + 0.56 * a)
            c += (C_CLOUD_HI - C_CLOUD_MID) * (max(0.0, n.z) * 0.52 + max(0.0, cv - 0.51) * 1.10)
            return c
        a = max(0.22, ao)
        up_fac = max(0.0, min(1.0, (n.z - 0.58) / 0.34))
        h_fac = max(0.0, min(1.0, (p.z - 0.16) / 0.42))
        rock = C_CLIFF_DEEP * (1.0 - a) * 0.60 + (C_CLIFF_MID * (1.0 - h_fac * 0.44) + C_CLIFF_HI * (h_fac * 0.44)) * (0.40 + 0.60 * a)
        rock += np.array([0.13, 0.135, 0.13]) * max(0.0, cv - 0.52)
        moss_w = up_fac * (0.18 + 0.28 * (1.0 - a))
        return rock * (1.0 - moss_w) + C_CLIFF_MOSS * moss_w

    _bake_tagged_mesh(cliff, c_tags, _col_cliff_tagged, ao_dist=0.38, n_rays=38)
    assign_material(cliff, make_vcol_pbr_material("MAT_VT_Cliff", roughness=0.72, metallic=0.06, bump_scale=46.0, bump_strength=0.10))

    def _col_trunk_tagged(tid, p, n, ao, cv):
        a = max(0.22, ao)
        if tid == 1:
            return C_JIN_DEEP * (1.0 - a) * 0.45 + C_JIN_HI * (0.55 + 0.45 * a) + np.array([0.08, 0.075, 0.065]) * max(0.0, cv - 0.52)
        return C_BARK_DEEP * (1.0 - a) * 0.60 + C_BARK_HI * (0.40 + 0.60 * a) + np.array([0.13, 0.095, 0.060]) * max(0.0, cv - 0.51)

    _bake_tagged_mesh(pine_trunk, t_tags, _col_trunk_tagged, ao_dist=0.36, n_rays=38)
    assign_material(pine_trunk, make_vcol_pbr_material("MAT_VT_Trunk", roughness=0.78, metallic=0.04, bump_scale=62.0, bump_strength=0.12))

    def _col_plinth(p, n, ao, cv, uv):
        a = max(0.34, ao)
        return tuple(np.clip(C_ROSEWOOD * (0.64 + 0.36 * a) + np.array([0.048, 0.036, 0.028]) * max(0.0, cv - 0.53), 0.035, 0.95))

    def _col_canopy(p, n, ao, cv, uv):
        a = max(0.22, ao)
        up_sun = max(0.0, min(1.0, n.z * 0.58 + 0.42))
        base = C_PINE_DEEP * (1.0 - up_sun * 0.74) + C_PINE_MID * (up_sun * 0.74)
        ridge_tip = C_PINE_TIP * ((max(0.0, n.z) ** 1.32) * a * 0.42 + max(0.0, cv - 0.53) * 0.32)
        return tuple(np.clip(base * (0.36 + 0.64 * a) + ridge_tip, 0.025, 0.78))

    def _col_sash(p, n, ao, cv, uv):
        a = max(0.30, ao)
        c = C_SASH_DEEP * (1.0 - a) * 0.56 + C_SASH_HI * (0.44 + 0.56 * a) + np.array([0.08, 0.095, 0.10]) * max(0.0, cv - 0.52)
        return tuple(np.clip(c, 0.06, 0.96))

    def _col_qi(p, n, ao, cv, uv):
        return tuple(np.clip(C_GILT * (0.78 + 0.22 * ao) + np.array([0.06, 0.05, 0.02]) * max(0.0, cv - 0.52), 0.38, 0.99))

    def _col_gilt(p, n, ao, cv, uv):
        return tuple(np.clip(C_GILT * (0.72 + 0.28 * ao) + np.array([0.06, 0.05, 0.02]) * max(0.0, cv - 0.52), 0.30, 0.99))

    specs = [
        (plinth,       _col_plinth, make_vcol_pbr_material("MAT_VT_Plinth", roughness=0.22, metallic=0.12, coat=0.86, coat_roughness=0.14)),
        (pine_canopy,  _col_canopy, make_vcol_pbr_material("MAT_VT_Canopy", roughness=0.58, sheen=0.48, bump_scale=76.0, bump_strength=0.05)),
        (sashes,       _col_sash,   make_vcol_pbr_material("MAT_VT_Sash",   roughness=0.40, sheen=0.76, coat=0.12)),
        (qi_ribbons,   _col_qi,     make_vcol_pbr_material("MAT_VT_Qi",     roughness=0.16, metallic=0.93, coat=0.38)),
        (gilt_accents, _col_gilt,   make_vcol_pbr_material("MAT_VT_Gilt",   roughness=0.16, metallic=0.95, coat=0.32)),
    ]

    for o, cfn, mat in specs:
        ao, curv = compute_vertex_ao_and_curvature(o, scene_bvh=bvh, ao_dist=0.38, n_rays=38)
        write_vcol_and_uv1(o, cfn, ao_arr=ao, curv_arr=curv)
        assign_material(o, mat)

    out_base = os.path.join(OUT_DIR, "vitrine_taiji_master")
    export_all_formats(all_objs, out_base, export_stl=False, save_blend=True)

    render_4angle_sheet(
        all_objs,
        os.path.join(RENDER_DIR, "preview_vitrine_taiji_master.png"),
        title="02 Vitrine Taiji Master · Pass 2 Reference Masterpiece v9",
        samples=48,
        angles=[
            ("Hero 3/4", -24, 14, 3.05),
            ("Front Stance", 2, 12, 3.00),
            ("Side Profile", -82, 12, 3.05),
            ("Rear 3/4", 174, 14, 3.08),
        ],
    )


if __name__ == "__main__":
    main()
