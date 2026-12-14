#!/usr/bin/env python3
"""
Bespoke Vitrine Exhibit #04 Flight Stand (Pass 2 — AI-Reference-Guided Museum Remaster):
南岩悬崖流云古松青铜托架 (Wudang Dark-Quartzite Nanyan Crag, Finely Layered Gnarled Bonsai Pine,
Double-Curled Ming Sculptural Cast-Bronze Auspicious Cloud Wave & Recessed Circular Gold Taiji Seal)

Guided by concept reference `ref_04_feishu_vitrine_easel`:
- 4 Clean Named Meshes at exact 1:1 vitrine-studio.ts turntable scale (seated dead-flat on Y = 0.000):
    1. Stand_Cliff_Rock  : Craggy, sharply faceted dark Wudang `斧劈皴` quartzite cliff massif + tucked dark obsidian base edge
    2. Stand_Pine_Accent : Finely layered gnarled Nanyan bonsai cliff pine (`南岩峭壁苍松`) with 5 feathery needle-fan tiers
    3. Stand_Cloud_Stem  : Lush double-curled Ming cast-bronze auspicious cloud wave (`双层卷云鎏金铜托`) with sweeping pointed cloud-tail wisps & concave Ruyi belly cradle at (0.0, 0.568, 0.0)
    4. Stand_Brass_Crest : Razor-clean recessed circular antique-gold Taiji rock seal (`岩壁嵌金太极印`) inlaid into the front rock face + restrained hairline antique-bronze base accent ring
- Footprint strictly R <= 0.62, dead-flat Y_min = 0.00000, pine-to-wing vertical clearance >= 250 mm.
- Clean triplanar/parametric UVMap (UV0), UVMap_AO (UV1), FLOAT_COLOR POINT Color, BVH raytraced AO,
  native Blender 5.3 EXT_meshopt_compression (<= 650 KB, ~18k-32k tris).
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
    bishop_frames,
    create_lofted_tube,
    create_lathe,
    create_ellipsoid,
    build_scene_bvh,
    compute_vertex_ao_and_curvature,
    write_vcol_and_uv1,
    srgb_to_linear_rgb,
    export_all_formats,
    render_4angle_sheet,
)

OUT_DIR = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else os.path.expanduser("~/wudang_blender/out")
RENDER_DIR = sys.argv[sys.argv.index("--") + 2] if "--" in sys.argv and len(sys.argv) > sys.argv.index("--") + 2 else os.path.expanduser("~/wudang_blender/renders")


def _smoothstep(e0, e1, x):
    if e0 == e1:
        return 0.0
    if e0 > e1:
        t = max(0.0, min(1.0, (e0 - x) / (e0 - e1)))
    else:
        t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3.0 - 2.0 * t)


def _enable_auto_smooth(obj, deg=30.0):
    """Blender 5.3-safe sharp-angle shading via EdgeSplit (replaces removed mesh.use_auto_smooth)."""
    set_smooth(obj, True)
    es = obj.modifiers.new("EdgeSplit", 'EDGE_SPLIT')
    es.use_edge_angle = True
    es.split_angle = math.radians(deg)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=es.name)
    obj.data.update()


def _assign_triplanar_uv0(obj, scale=2.4):
    """Assign clean box/triplanar UVMap (UV0) on every face loop so PBR micro-maps never stretch."""
    mesh = obj.data
    if "UVMap" not in mesh.uv_layers:
        mesh.uv_layers.new(name="UVMap")
    uv_layer = mesh.uv_layers["UVMap"].data
    verts = mesh.vertices
    for poly in mesh.polygons:
        n = poly.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for li in poly.loop_indices:
            p = verts[mesh.loops[li].vertex_index].co
            if az >= ax and az >= ay:
                u, v = p.x * scale + 0.5, p.y * scale + 0.5
            elif ax >= ay and ax >= az:
                u, v = p.y * scale + 0.5, p.z * scale + 0.5
            else:
                u, v = p.x * scale + 0.5, p.z * scale + 0.5
            uv_layer[li].uv = (u, v)
    mesh.update()


def _create_nanyan_crag(
    name,
    center_g,
    radii_g,
    n_sides=14,
    n_tiers=6,
    seed=1.0,
    shear_xz=(0.0, 0.0),
    flat_top_ratio=0.58,
    overhang=0.10,
    y_floor=0.000,
    front_chisel_z=None,
):
    """
    Sharply fractured Song `斧劈皴` dark Wudang quartzite cliff crag:
    steep angular geological cleavage planes, stepped fracture ledges, crisp chiseled ridges,
    and optional planar front cliff-face chisel for flush Taiji seal inlay!
    """
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    cx, cy, cz = center_g
    rx, ry, rz = radii_g
    sh_x, sh_z = shear_xz

    rings = []
    for ti in range(n_tiers):
        v = ti / max(1, n_tiers - 1)
        if v < 0.18:
            sc_r = 1.06 - 0.08 * (v / 0.18)
        elif v < 0.78:
            t_mid = (v - 0.18) / 0.60
            # Crisp stratified quarry rock ledges (`斧劈皴`)
            step_wave = 0.085 * math.sin(t_mid * math.pi * 3.0 + seed)
            sc_r = 0.98 + overhang * math.sin(t_mid * math.pi) - 0.14 * t_mid + step_wave
        else:
            t_top = (v - 0.78) / 0.22
            sc_r = (0.84 + overhang * 0.22) * (1.0 - (1.0 - flat_top_ratio) * (t_top ** 1.15))

        ring = []
        for k in range(n_sides):
            u = k / n_sides
            a = u * 2.0 * math.pi + seed * 0.43
            # Bold angular geological fracture planes (strong faceted cleavage!)
            c3 = math.cos(a * 3.0 + seed * 2.1 + v * 0.55)
            s4 = math.sin(a * 4.0 - seed * 1.6 - v * 0.35)
            c6 = math.cos(a * 6.0 + seed * 2.9)
            ridge = 0.22 * abs(c3) - 0.10 + 0.12 * s4 + 0.065 * abs(c6)
            r_mult = sc_r * (0.91 + ridge)

            gx = cx + sh_x * (v - 0.5) * ry + math.cos(a) * rx * r_mult
            gz = cz + sh_z * (v - 0.5) * ry + math.sin(a) * rz * r_mult
            if ti == 0:
                gy = max(y_floor, cy - ry * 0.50)
            elif ti == n_tiers - 1:
                gy = cy + ry * 0.50 + 0.008 * math.sin(a * 3.0 + seed)
            else:
                gy = max(y_floor, cy + ry * (v - 0.50) + ry * 0.048 * math.sin(a * 4.0 + seed * 1.7 + v * 3.5))

            # Optional crisp planar chisel bevel on the forward-facing rock slab for flush Taiji seal!
            if front_chisel_z is not None and abs(gx) < 0.135:
                # Plane tilted 22 deg backward from vertical: z <= front_chisel_z - (gy - 0.085) * tan(22 deg)
                z_lim = front_chisel_z - (gy - 0.085) * math.tan(math.radians(22.0))
                if gz > z_lim:
                    gz = z_lim
            ring.append(bm.verts.new(g2b(gx, gy, gz)))
        rings.append((v, ring))

    for ti in range(n_tiers - 1):
        v0, r0 = rings[ti]
        v1, r1 = rings[ti + 1]
        for k in range(n_sides):
            kn = (k + 1) % n_sides
            u0, u1 = k / n_sides, (k + 1) / n_sides
            f = bm.faces.new((r0[k], r0[kn], r1[kn], r1[k]))
            f.loops[0][uv_layer].uv = (u0, v0)
            f.loops[1][uv_layer].uv = (u1, v0)
            f.loops[2][uv_layer].uv = (u1, v1)
            f.loops[3][uv_layer].uv = (u0, v1)

    top_r = rings[-1][1]
    c_top = bm.verts.new(Vector((
        sum(v.co.x for v in top_r) / len(top_r),
        sum(v.co.y for v in top_r) / len(top_r),
        sum(v.co.z for v in top_r) / len(top_r) + 0.006,
    )))
    for k in range(n_sides):
        kn = (k + 1) % n_sides
        f = bm.faces.new((c_top, top_r[k], top_r[kn]))
        for lp in f.loops:
            lp[uv_layer].uv = (0.5, 1.0)

    bot_r = rings[0][1]
    c_bot = bm.verts.new(Vector((
        sum(v.co.x for v in bot_r) / len(bot_r),
        sum(v.co.y for v in bot_r) / len(bot_r),
        sum(v.co.z for v in bot_r) / len(bot_r),
    )))
    for k in range(n_sides):
        kn = (k + 1) % n_sides
        f = bm.faces.new((c_bot, bot_r[kn], bot_r[k]))
        for lp in f.loops:
            lp[uv_layer].uv = (0.5, 0.0)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def build_stand_cliff_rock():
    """
    Mesh 1: `Stand_Cliff_Rock`
    Craggy, sharply chiseled dark Wudang `斧劈皴` quartzite cliff massif seated organically
    on a sleek tucked-under dark obsidian hairline base (Y = 0.000, NO wide saucer disc!),
    echoing `ref_04` top-left & top-right!
    """
    parts = []

    # 1. Ultra-sleek tucked-under dark obsidian foundation pad (R = 0.352, Y = 0.000..0.012)
    #    Completely embraced by the overhanging jagged dark quartzite cliff ledges -> zero saucer margin!
    base_profile = [
        (0.352, 0.000),
        (0.354, 0.006),
        (0.344, 0.012),
        (0.330, 0.014),
    ]
    base_pad = create_lathe(
        "stand_obsidian_foot",
        base_profile,
        segments=48,
        loc=g2b(0.0, 0.0, -0.05),
        cap_bottom=True,
        cap_top=True,
        smooth=True,
    )
    parts.append(base_pad)

    # 2. Eight Interlocking Sharply-Faceted Dark Wudang `斧劈皴` Quartzite Cliff Slabs!
    crags = [
        # Grounded jagged basal bedrock filling & hugging past the tucked obsidian foot (dead-flat bottom Y=0!)
        _create_nanyan_crag("crag_base_main",  ( 0.00, 0.060, -0.05), (0.375, 0.120, 0.305), n_sides=14, n_tiers=6, seed=1.3, shear_xz=(0.04, -0.05), flat_top_ratio=0.76, overhang=0.06, y_floor=0.000),
        # Central-rear dramatic cliff saddle cradling the Double-Curled Ming Bronze Cloud Wave (top Y ≈ 0.215)
        _create_nanyan_crag("crag_cloud_seat", ( 0.00, 0.112, -0.06), (0.245, 0.212, 0.210), n_sides=14, n_tiers=6, seed=2.8, shear_xz=(0.03, -0.06), flat_top_ratio=0.68, overhang=0.10, y_floor=0.000),
        # Sharp front-center cleaved cliff slab with planar 22-deg rock face at Z=+0.245 for recessed circular gold Taiji seal!
        _create_nanyan_crag("crag_seal_face",  ( 0.00, 0.082,  0.145), (0.185, 0.164, 0.135), n_sides=14, n_tiers=6, seed=3.9, shear_xz=(0.0, -0.08), flat_top_ratio=0.62, overhang=0.05, y_floor=0.000, front_chisel_z=0.242),
        # Left pine-anchoring fractured cliff crag (supports gnarled bonsai roots cleanly at (-0.23, 0.175, -0.17)!)
        _create_nanyan_crag("crag_pine_ledge", (-0.23, 0.105, -0.17), (0.168, 0.188, 0.156), n_sides=12, n_tiers=6, seed=5.2, shear_xz=(-0.16, -0.08), flat_top_ratio=0.58, overhang=0.12, y_floor=0.000),
        # Front-left angular dark rock outcrop flanking the Taiji rock seal
        _create_nanyan_crag("crag_front_L",    (-0.24, 0.058,  0.07), (0.145, 0.116, 0.135), n_sides=12, n_tiers=5, seed=6.7, shear_xz=(-0.12, 0.06), flat_top_ratio=0.54, overhang=0.09, y_floor=0.000),
        # Right sweeping angular cliff ridge balancing the left bonsai crag (`ref_04` dramatic right stone slope!)
        _create_nanyan_crag("crag_right_ridge",( 0.24, 0.088, -0.03), (0.178, 0.156, 0.162), n_sides=12, n_tiers=6, seed=8.1, shear_xz=(0.18, 0.04), flat_top_ratio=0.54, overhang=0.11, y_floor=0.000),
        # Front-right low fractured quartzite talus spur
        _create_nanyan_crag("crag_front_R",    ( 0.21, 0.046,  0.14), (0.125, 0.092, 0.112), n_sides=10, n_tiers=5, seed=9.4, shear_xz=(0.14, 0.08), flat_top_ratio=0.52, overhang=0.07, y_floor=0.000),
        # Rear stratified dark mountain backing ridge for dramatic 360-deg silhouette
        _create_nanyan_crag("crag_rear_spire", (-0.04, 0.116, -0.24), (0.235, 0.205, 0.135), n_sides=12, n_tiers=6, seed=11.0, shear_xz=(-0.05, -0.14), flat_top_ratio=0.52, overhang=0.11, y_floor=0.000),
    ]
    parts.extend(crags)

    rock = join_objects(parts, "Stand_Cliff_Rock", smooth=False)
    # Clamp strictly to glTF Y >= 0.000 (= Blender Z >= 0.000) so rock sits dead-flat on turntable!
    for v in rock.data.vertices:
        if v.co.z < 0.0:
            v.co.z = 0.0
    rock.data.update()
    # Crisp 22-deg edge split so EVERY Song `斧劈皴` quartzite cleavage facet catches raking light sharply!
    _enable_auto_smooth(rock, deg=22.0)
    _assign_triplanar_uv0(rock, scale=2.6)
    return rock


def build_stand_pine_accent():
    """
    Mesh 2: `Stand_Pine_Accent`
    Finely layered gnarled Nanyan cliff bonsai pine (`南岩峭壁苍松`) rooted into the dark
    rear-left cliff crag (`X in [-0.15..-0.51], Y in [0.10..0.43], Z in [-0.11..-0.35]`):
    - 5 sinuous gripping root talons hugging the dark quartzite ledges
    - Sculptural S-twisted trunk + 5 multi-forked bonsai boughs + weathered jin deadwood spur
    - 5 fine, thinner, feathery horizontal botanical pine-needle fan tiers (echoing `ref_04`!),
      keeping >= 310 mm vertical clearance below Feishu's wing & tail!
    """
    tagged = []

    def _bark_prof(u, th):
        twist = u * 12.0
        ridge = (
            0.14 * math.sin(th * 6.0 + twist)
            + 0.08 * math.cos(th * 10.0 - twist * 0.7)
            + 0.045 * abs(math.sin(th * 4.0 + u * 8.0))
        )
        return (math.cos(th) * (1.0 + ridge), math.sin(th) * (0.90 + ridge))

    # 1. Sinuous gnarled Song bonsai trunk emerging from rear-left dark cliff fissure
    main_pts = catmull_rom([
        g2b(-0.225, 0.168, -0.175),   # Deep root anchor in crag_pine_ledge
        g2b(-0.295, 0.215, -0.205),   # Crisp outward bonsai elbow
        g2b(-0.365, 0.272, -0.238),   # Cantilevered gnarled twist
        g2b(-0.372, 0.335, -0.245),   # Rising sinuous trunk kink
        g2b(-0.335, 0.382, -0.218),   # Graceful crowning arch
        g2b(-0.292, 0.402, -0.195),   # Fine tip tucked cleanly into apex needle fan
    ], samples_per_seg=6)
    tagged.append((
        create_lofted_tube(
            "stand_pine_trunk", main_pts,
            radius_fn=lambda u: 0.028 * ((1.0 - 0.80 * u) ** 0.82) + 0.0045,
            radial_segs=12, profile_fn=_bark_prof
        ),
        0,
    ))

    # 5 gripping exposed root talons clamping tightly over the fractured dark rock ledges!
    root_specs = [
        [(-0.225, 0.184, -0.175), (-0.278, 0.164, -0.130), (-0.312, 0.118, -0.095)],
        [(-0.225, 0.184, -0.175), (-0.172, 0.162, -0.145), (-0.145, 0.120, -0.125)],
        [(-0.225, 0.184, -0.175), (-0.262, 0.158, -0.232), (-0.285, 0.114, -0.264)],
        [(-0.225, 0.180, -0.175), (-0.182, 0.152, -0.228), (-0.160, 0.114, -0.252)],
        [(-0.225, 0.182, -0.175), (-0.305, 0.152, -0.192), (-0.338, 0.110, -0.198)],
    ]
    for ri, rctrl in enumerate(root_specs):
        rpts = catmull_rom([g2b(p) for p in rctrl], samples_per_seg=4)
        tagged.append((
            create_lofted_tube(
                f"stand_pine_root_{ri}", rpts,
                radius_fn=lambda u: 0.0135 * (1.0 - 0.68 * u) + 0.0030,
                radial_segs=8, profile_fn=_bark_prof
            ),
            0,
        ))

    # 4 delicate twisting secondary bonsai boughs feeding all 5 needle-fan layers + weathered jin snag!
    branch_defs = [
        # Lower-outer cantilevered bough -> fan_low_outer
        ([(-0.330, 0.244, -0.222), (-0.405, 0.264, -0.198), (-0.455, 0.270, -0.172)], 0.013, 0),
        # Lower-front graceful horizontal bonsai bough -> fan_low_front
        ([(-0.302, 0.222, -0.208), (-0.352, 0.236, -0.148), (-0.382, 0.244, -0.106)], 0.011, 0),
        # Mid-outer sweeping bough -> fan_mid_outer
        ([(-0.370, 0.312, -0.244), (-0.432, 0.334, -0.252), (-0.466, 0.342, -0.250)], 0.011, 0),
        # Upper-rear depth bough -> fan_rear_hi
        ([(-0.362, 0.348, -0.242), (-0.388, 0.372, -0.288), (-0.402, 0.380, -0.312)], 0.010, 0),
        # Expressive miniature weathered deadwood jin snag (`舍利枝`)
        ([(-0.292, 0.226, -0.208), (-0.252, 0.256, -0.168), (-0.232, 0.272, -0.144)], 0.008, 1),
    ]
    for bi, (bctrl, r0, tag_id) in enumerate(branch_defs):
        bpts = catmull_rom([g2b(p) for p in bctrl], samples_per_seg=4)
        tagged.append((
            create_lofted_tube(
                f"stand_pine_br_{bi}", bpts,
                radius_fn=lambda u, r=r0: r * (1.0 - 0.74 * u) + 0.0022,
                radial_segs=8, profile_fn=_bark_prof
            ),
            tag_id,
        ))

    # 2. Five Finely Layered Feathery Horizontal Bonsai Pine-Needle Fan Clusters (`精细松针云层`)
    #    Thinner, wider, crisper serrated needle fans instead of bulky pillows!
    def _add_feathery_pine_fan(prefix, center_g, scale_xz, scale_y, seed=0.0):
        cx, cy, cz = center_g

        def _make_rosette(tname, px, py, pz, rx, ry, rz, s_val, spikiness=0.22):
            def _needle_deform(p, raw, _s=s_val, _sp=spikiness):
                ang = math.atan2(raw.y, raw.x)
                r_xy = math.hypot(raw.x, raw.y)
                if raw.z < 0.0:
                    # Crisp flat bonsai cloud-pad underside
                    p.z *= 0.22
                else:
                    # Fine upward-bristling botanical pine needle-tuft micro-texture
                    tufts = (
                        1.0
                        + 0.14 * math.sin(ang * 9.0 + _s) * r_xy
                        + 0.09 * math.cos(ang * 15.0 - _s * 1.4) * (r_xy ** 1.1)
                    )
                    p.z *= tufts
                # Feathery serrated needle-fan silhouette around rim
                fan = (
                    1.0
                    + _sp * math.sin(ang * 13.0 + _s) * (r_xy ** 0.75)
                    + (_sp * 0.52) * math.cos(ang * 19.0 - _s * 1.8) * r_xy
                )
                p.x *= fan
                p.y *= fan
                return p
            return create_ellipsoid(
                tname, (rx, ry, rz), loc=g2b(px, py, pz),
                segs=12, rings=6, deform_fn=_needle_deform, smooth=True
            )

        # Tier 1: Outer ring of 6 fine feathery overlapping needle fans
        for k in range(6):
            a = seed + (2.0 * math.pi * k) / 6.0
            rad = scale_xz * (0.50 + 0.12 * math.sin(k * 2.3 + seed))
            px = cx + math.cos(a) * rad
            pz = cz + math.sin(a) * rad * 0.86
            py = cy + 0.0025 * math.cos(k * 1.7 + seed)
            r_s = scale_xz * (0.38 + 0.06 * math.sin(k * 3.1))
            tagged.append((_make_rosette(f"{prefix}_lo_{k}", px, py, pz, r_s, r_s * 0.88, scale_y * 0.62, seed + k * 1.4, 0.24), 2))

        # Tier 2: Mid delicate layered botanical needle shelves (3 asymmetric rosettes)
        for k in range(3):
            a = seed + 0.65 + (2.0 * math.pi * k) / 3.0
            rad = scale_xz * 0.24
            px = cx + math.cos(a) * rad
            pz = cz + math.sin(a) * rad * 0.84
            py = cy + scale_y * 0.34
            r_s = scale_xz * 0.42
            tagged.append((_make_rosette(f"{prefix}_mid_{k}", px, py, pz, r_s, r_s * 0.88, scale_y * 0.74, seed + 4.9 + k * 1.9, 0.20), 2))

        # Tier 3: Sunlit fine crown tuft
        tagged.append((_make_rosette(f"{prefix}_top", cx, cy + scale_y * 0.58, cz, scale_xz * 0.33, scale_xz * 0.30, scale_y * 0.68, seed + 9.2, 0.18), 2))

    # 5 stepped bonsai cloud-fan shelves echoing ref_04's delicate silhouette (strictly Y <= 0.435, R <= 0.59!)
    fan_specs = [
        ("fan_low_front", (-0.388, 0.248, -0.104), 0.072, 0.017, 0.5),
        ("fan_low_outer", (-0.462, 0.274, -0.172), 0.084, 0.019, 1.9),
        ("fan_mid_outer", (-0.468, 0.346, -0.252), 0.086, 0.020, 3.4),
        ("fan_rear_hi",   (-0.404, 0.384, -0.312), 0.082, 0.019, 4.9),
        ("fan_apex",      (-0.295, 0.408, -0.195), 0.098, 0.023, 6.4),
    ]
    for pname, cg, sxz, sy, sd in fan_specs:
        _add_feathery_pine_fan(pname, cg, sxz, sy, sd)

    for o, tid in tagged:
        attr = o.data.attributes.new(name="PinePartTag", type='INT', domain='POINT')
        attr.data.foreach_set("value", [tid] * len(o.data.vertices))

    pine = join_objects([o for o, _ in tagged], "Stand_Pine_Accent", smooth=True)
    tag_attr = pine.data.attributes.get("PinePartTag")
    pine_tags = [0] * len(pine.data.vertices)
    if tag_attr is not None:
        tag_attr.data.foreach_get("value", pine_tags)
        pine.data.attributes.remove(tag_attr)
    _assign_triplanar_uv0(pine, scale=4.6)
    return pine, pine_tags


def _create_ruyi_cradle_cup(name, seat_center_g=(0.0, 0.568, 0.0), r_outer=0.082, rim_lift=0.009, segs=32):
    """
    Sculpted Ming Cast-Bronze Ruyi Auspicious-Cloud Cradle Cup (`如意流云托盏`):
    Shallow concave 4-lobe Ruyi cloud nest seated at EXACT (0.0, 0.568, 0.0), hugging
    Feishu's belly bottom (Y ≈ 0.570) with ~1.5-2mm hairline contact & ZERO chest impalement!
    """
    cx, cy, cz = seat_center_g
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    prof_pts = [
        (0.000,  0.0000),  # 0: Inner dish center seat (EXACT Y = 0.568!)
        (0.240,  0.0007),
        (0.520,  0.0028),
        (0.760,  0.0062),
        (0.920,  0.0090),  # 4: Inner lip crest
        (1.000,  0.0078),  # 5: Rolled gilded Ruyi outer rim bead
        (0.950,  0.0010),
        (0.780, -0.0080),
        (0.520, -0.0165),
        (0.300, -0.0235),
        (0.200, -0.0300),
    ]

    ring_verts = []
    v_top_c = bm.verts.new(g2b(cx, cy, cz))
    for pi in range(1, len(prof_pts)):
        rn, dy = prof_pts[pi]
        rv = []
        for si in range(segs):
            ang = (si / segs) * 2.0 * math.pi
            ruyi_lobe = 1.0 + 0.085 * math.cos(ang * 4.0) + 0.035 * math.cos(ang * 8.0)
            lobe_w = _smoothstep(0.35, 0.90, rn)
            r_x = r_outer * rn * (1.0 + (ruyi_lobe - 1.0) * lobe_w) * 0.96
            r_z = r_outer * rn * (1.0 + (ruyi_lobe - 1.0) * lobe_w) * 1.10
            rim_wave = 0.0020 * math.cos(ang * 4.0) * _smoothstep(0.65, 1.0, rn) * (1.0 if dy > -0.005 else 0.35)
            flute = 0.0025 * math.cos(ang * 12.0) * (1.0 if (5 <= pi <= 8) else 0.0)
            gx = cx + math.cos(ang) * (r_x + flute)
            gz = cz + math.sin(ang) * (r_z + flute)
            gy = cy + dy * (rim_lift / 0.009) + rim_wave
            rv.append(bm.verts.new(g2b(gx, gy, gz)))
        ring_verts.append(rv)

    for si in range(segs):
        sj = (si + 1) % segs
        f = bm.faces.new((v_top_c, ring_verts[0][si], ring_verts[0][sj]))
        for lp in f.loops:
            lp[uv_layer].uv = (0.5, 0.5)

    for pi in range(len(ring_verts) - 1):
        r0, r1 = ring_verts[pi], ring_verts[pi + 1]
        v0, v1 = pi / len(ring_verts), (pi + 1) / len(ring_verts)
        for si in range(segs):
            sj = (si + 1) % segs
            u0, u1 = si / segs, (si + 1) / segs
            f = bm.faces.new((r0[si], r1[si], r1[sj], r0[sj]))
            f.loops[0][uv_layer].uv = (u0, v0)
            f.loops[1][uv_layer].uv = (u0, v1)
            f.loops[2][uv_layer].uv = (u1, v1)
            f.loops[3][uv_layer].uv = (u1, v0)

    v_bot_c = bm.verts.new(g2b(cx, cy - 0.032, cz))
    last_r = ring_verts[-1]
    for si in range(segs):
        sj = (si + 1) % segs
        f = bm.faces.new((v_bot_c, last_r[sj], last_r[si]))
        for lp in f.loops:
            lp[uv_layer].uv = (0.5, 1.0)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    set_smooth(obj, True)
    return obj


def _create_spiral_cloud_boss(name, center_g, plane_u_g, plane_v_g, r_outer=0.052, tube_r=0.019, turns=1.45, segs=22):
    """
    Sculpt a bold rolled Ming cast-bronze Ruyi cloud spiral volute (`浮雕卷云涡`)
    with deep recessed groove between spiral turns — exact lost-wax cast bronze relief look from ref_04!
    """
    c_b = g2b(center_g)
    u_b = (g2b(plane_u_g) - g2b(0, 0, 0)).normalized()
    v_b = (g2b(plane_v_g) - g2b(0, 0, 0)).normalized()
    n_b = u_b.cross(v_b).normalized()

    pts = []
    for k in range(segs):
        t = k / max(1, segs - 1)
        ang = t * turns * 2.0 * math.pi
        rad = r_outer * (1.0 - 0.78 * t)
        # Subtle outward sculptural relief dome toward spiral eye
        lift = 0.010 * math.sin(t * math.pi)
        pts.append(c_b + u_b * (math.cos(ang) * rad) + v_b * (math.sin(ang) * rad) + n_b * lift)

    def _volute_prof(u, th):
        # Rolled relief ridge profile (plump cast-bronze bevel catching warm highlights!)
        ca, sa = math.cos(th), math.sin(th)
        ridge = 1.0 + 0.14 * math.cos(th * 3.0)
        return (ca * 1.12 * ridge, sa * 0.92 * ridge)

    return create_lofted_tube(
        name,
        pts,
        radius_fn=lambda u: tube_r * (1.0 - 0.52 * u) + 0.004,
        radial_segs=12,
        profile_fn=_volute_prof,
    )


def build_stand_cloud_stem():
    """
    Mesh 3: `Stand_Cloud_Stem` (Pass-2 HERO REMASTER matching `ref_04`!)
    Lush Double-Curled Ming Cast-Bronze Auspicious Cloud Wave (`双层卷云鎏金铜托`):
    - Replaces thin wire-like single rod with a substantial, interwoven multi-layered sculptural
      Ming bronze cloud stack rising organically off the dark cliff rock (Y = 0.19 .. 0.568)!
    - Features bold rolled base/mid/upper Ruyi spiral volute coils, deep shadow-catching double
      ribbon channels, TWO dramatic sweeping tapered cloud-tail wisps (`流云长尾`), and a
      bespoke concave 4-lobe Ruyi belly cradle cup at EXACT (0.0, 0.568, 0.0)!
    """
    parts = []

    def _ming_ribbon_prof(u, th):
        # Signature Ming sculpted bronze cloud cross-section: proud double-beveled rolled rims + concave flute!
        ca, sa = math.cos(th), math.sin(th)
        flute = 1.0 + 0.18 * math.cos(th * 2.0) + 0.10 * math.cos(th * 4.0)
        return (ca * 0.88 * flute, sa * 1.32 * flute)

    # 1. PRIMARY LUSH DOUBLE-CURLED S-WAVE CAST-BRONZE CLOUD PILLAR (rich 360-deg volume in BOTH X and Z!)
    primary_ctrl = [
        Vector((-0.095, 0.205, -0.075)),   # Grounded left base cloud foot anchored solidly into dark crag
        Vector(( 0.005, 0.218, -0.022)),   # Forward sweeping base wave over cliff saddle
        Vector(( 0.108, 0.248, -0.068)),   # Tier-1 right rolled cloud turn
        Vector(( 0.048, 0.302, -0.122)),   # Deep rear-sweeping sculptural Tier-1 wave (lush in side profile!)
        Vector((-0.102, 0.345, -0.078)),   # Tier-2 bold left cloud wave turn
        Vector((-0.025, 0.402, -0.015)),   # Forward proud cloud arch
        Vector(( 0.088, 0.438, -0.065)),   # Tier-2 upper-right Ruyi cloud swirl
        Vector(( 0.028, 0.492, -0.046)),   # Graceful inward spiral neck
        Vector((-0.018, 0.522, -0.018)),   # Final crowning coil tucked below cradle
        Vector(( 0.000, 0.541,  0.000)),   # Terminates cleanly inside cradle neck calyx (zero dish poke!)
    ]
    primary_pts = catmull_rom([g2b(p) for p in primary_ctrl], samples_per_seg=6)
    parts.append(create_lofted_tube(
        "cloud_wave_primary",
        primary_pts,
        radius_fn=lambda u: 0.034 * (1.0 - 0.42 * u) + 0.008 * math.sin(u * math.pi * 3.0),
        radial_segs=14,
        profile_fn=_ming_ribbon_prof,
        twist_fn=lambda u: 0.45 * math.sin(u * math.pi * 2.0),
    ))

    # 2. COUNTER-LAYERED SECONDARY INTERLOCKING BRONZE CLOUD RIBBON (`双层交叠云带`)
    secondary_ctrl = [
        Vector(( 0.095, 0.202, -0.085)),   # Grounded right base cloud anchor
        Vector(( 0.010, 0.238, -0.132)),   # Rear-sweeping base cloud fold (sculptural depth from side view!)
        Vector((-0.092, 0.278, -0.098)),   # Lower-left interlocking coil
        Vector(( 0.015, 0.335,  0.004)),   # Forward proud cloud belly wave (catches hero front key light!)
        Vector(( 0.105, 0.378, -0.045)),   # Mid-right lush second layer
        Vector(( 0.008, 0.435, -0.118)),   # Rear interlocking arch
        Vector((-0.072, 0.472, -0.056)),   # Upper-left crowning cloud bolster
        Vector((-0.010, 0.518, -0.020)),   # Merges cleanly into cradle calyx
        Vector(( 0.000, 0.540,  0.000)),   # Cleanly seated below cradle bowl floor!
    ]
    secondary_pts = catmull_rom([g2b(p) for p in secondary_ctrl], samples_per_seg=6)
    parts.append(create_lofted_tube(
        "cloud_wave_secondary",
        secondary_pts,
        radius_fn=lambda u: 0.028 * (1.0 - 0.40 * u) + 0.005 * math.sin(u * math.pi * 2.5),
        radial_segs=12,
        profile_fn=_ming_ribbon_prof,
        twist_fn=lambda u: -0.40 * math.sin(u * math.pi * 2.0),
    ))

    # 3. FIVE BOLD CARVED MING RUYI SPIRAL VOLUTE BOSSES (`浮雕如意卷云涡`)
    #    Nestled at the outer turning crests of the double cloud wave — iconic ref_04 silhouette!
    volute_specs = [
        # (name, center_g, u_dir, v_dir, r_outer, tube_r, turns)
        ("volute_base_L", (-0.098, 0.232, -0.068), ( 0.92,  0.22,  0.32), (-0.24, 0.96, 0.14), 0.044, 0.018, 1.35),
        ("volute_base_R", ( 0.108, 0.252, -0.058), (-0.90,  0.24,  0.36), ( 0.26, 0.96, 0.12), 0.046, 0.019, 1.35),
        ("volute_mid_L",  (-0.098, 0.352, -0.064), ( 0.94,  0.20,  0.26), (-0.22, 0.97, 0.10), 0.050, 0.020, 1.42),
        ("volute_mid_R",  ( 0.102, 0.398, -0.048), (-0.94,  0.18,  0.28), ( 0.20, 0.98, 0.08), 0.048, 0.019, 1.42),
        ("volute_hi_L",   (-0.068, 0.478, -0.046), ( 0.92,  0.24,  0.30), (-0.24, 0.96, 0.12), 0.040, 0.016, 1.30),
    ]
    for vname, cg, ud, vd, ro, tr, tn in volute_specs:
        parts.append(_create_spiral_cloud_boss(vname, cg, ud, vd, r_outer=ro, tube_r=tr, turns=tn, segs=18))

    # 4. TWO ICONIC SWEEPING POINTED CLOUD-TAIL WISPS (`流云长尾`, straight out of ref_04 top-left & top-right!)
    #    Whip gracefully horizontally & upward into crisp tapered calligraphic tips!
    # Wisp A: Dramatic primary right-sweeping pointed cloud tail (+X/+Z, balancing left cliff pine!)
    wisp_r_ctrl = [
        Vector((0.068, 0.356, -0.052)),
        Vector((0.145, 0.348, -0.036)),
        Vector((0.215, 0.366, -0.018)),
        Vector((0.268, 0.398, -0.008)),   # Crisp upturned calligraphic cloud-tail whip tip!
    ]
    wisp_r_pts = catmull_rom([g2b(p) for p in wisp_r_ctrl], samples_per_seg=6)
    parts.append(create_lofted_tube(
        "cloud_tail_wisp_R",
        wisp_r_pts,
        radius_fn=lambda u: (0.022 * ((1.0 - u) ** 0.85) + 0.0025, 0.030 * ((1.0 - u) ** 0.80) + 0.0030),
        radial_segs=12,
        profile_fn=_ming_ribbon_prof,
    ))

    # Wisp B: Counter-sweeping lower-rear-right & upper-left delicate floating vapor wisps
    wisp_l_ctrl = [
        Vector((-0.072, 0.338, -0.072)),
        Vector((-0.142, 0.356, -0.052)),
        Vector((-0.198, 0.388, -0.026)),
        Vector((-0.232, 0.412, -0.008)),   # Cleanly forward of the bonsai pine (pine is at Z <= -0.10)!
    ]
    wisp_l_pts = catmull_rom([g2b(p) for p in wisp_l_ctrl], samples_per_seg=5)
    parts.append(create_lofted_tube(
        "cloud_tail_wisp_L",
        wisp_l_pts,
        radius_fn=lambda u: (0.017 * ((1.0 - u) ** 0.88) + 0.0022, 0.024 * ((1.0 - u) ** 0.82) + 0.0026),
        radial_segs=10,
        profile_fn=_ming_ribbon_prof,
    ))

    # Wisp C: Sleek upper-rear trailing mist curl echoing Feishu's forward glide momentum
    wisp_b_ctrl = [
        Vector((0.022, 0.458, -0.068)),
        Vector((0.062, 0.472, -0.132)),
        Vector((0.088, 0.496, -0.186)),
        Vector((0.082, 0.518, -0.220)),
    ]
    wisp_b_pts = catmull_rom([g2b(p) for p in wisp_b_ctrl], samples_per_seg=5)
    parts.append(create_lofted_tube(
        "cloud_tail_wisp_rear",
        wisp_b_pts,
        radius_fn=lambda u: (0.015 * ((1.0 - u) ** 0.88) + 0.0020, 0.020 * ((1.0 - u) ** 0.84) + 0.0024),
        radial_segs=10,
        profile_fn=_ming_ribbon_prof,
    ))

    # 5. BESPOKE CONCAVE MING RUYI BELLY CRADLE CUP AT EXACT (0.0, 0.568, 0.0)!
    parts.append(_create_ruyi_cradle_cup(
        "ruyi_cradle_cup", seat_center_g=(0.0, 0.568, 0.0), r_outer=0.082, rim_lift=0.009, segs=32
    ))

    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.079, minor_radius=0.0052, major_segments=32, minor_segments=8,
        location=g2b(0.0, 0.573, 0.0)
    )
    rim_bead = bpy.context.active_object
    rim_bead.name = "ruyi_cradle_bead"
    rim_bead.scale = (0.96, 1.10, 1.0)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    set_smooth(rim_bead, True)
    parts.append(rim_bead)

    stem = join_objects(parts, "Stand_Cloud_Stem", smooth=True)
    _enable_auto_smooth(stem, deg=44.0)
    _assign_triplanar_uv0(stem, scale=3.4)
    return stem


def _create_flat_taiji_half(name, R, sign, z_bot, z_top, ny=26, nx=6):
    """Build a crisp 3D circular Taiji Yin/Yang fish half in local XY plane (+Z outward)."""
    bm = bmesh.new()
    grid_t, grid_b = [], []
    for iy in range(ny + 1):
        y = R * math.cos(math.pi * iy / ny)
        x_out = math.sqrt(max(0.0, R * R - y * y))
        if y >= 0.0:
            x_in = math.sqrt(max(0.0, (0.5 * R) ** 2 - (y - 0.5 * R) ** 2))
        else:
            x_in = -math.sqrt(max(0.0, (0.5 * R) ** 2 - (y + 0.5 * R) ** 2))

        if iy == 0 or iy == ny:
            vt = bm.verts.new(Vector((0.0, sign * y, z_top)))
            vb = bm.verts.new(Vector((0.0, sign * y, z_bot)))
            grid_t.append([vt] * (nx + 1))
            grid_b.append([vb] * (nx + 1))
        else:
            rt, rb = [], []
            for ix in range(nx + 1):
                x = x_in + (ix / nx) * (x_out - x_in)
                rt.append(bm.verts.new(Vector((sign * x, sign * y, z_top))))
                rb.append(bm.verts.new(Vector((sign * x, sign * y, z_bot))))
            grid_t.append(rt)
            grid_b.append(rb)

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


def _create_flat_disc(name, r_outer, z0, z1, segs=40, r_inner=None):
    """Build a crisp circular disc or ring in local XY plane (+Z outward)."""
    bm = bmesh.new()
    if r_inner is None:
        c0 = bm.verts.new(Vector((0, 0, z0)))
        c1 = bm.verts.new(Vector((0, 0, z1)))
        vo0 = [bm.verts.new(Vector((r_outer * math.cos(2 * math.pi * k / segs), r_outer * math.sin(2 * math.pi * k / segs), z0))) for k in range(segs)]
        vo1 = [bm.verts.new(Vector((r_outer * math.cos(2 * math.pi * k / segs), r_outer * math.sin(2 * math.pi * k / segs), z1))) for k in range(segs)]
        for k in range(segs):
            kn = (k + 1) % segs
            bm.faces.new((c1, vo1[k], vo1[kn]))
            bm.faces.new((c0, vo0[kn], vo0[k]))
            bm.faces.new((vo1[k], vo0[k], vo0[kn], vo1[kn]))
    else:
        vo0 = [bm.verts.new(Vector((r_outer * math.cos(2 * math.pi * k / segs), r_outer * math.sin(2 * math.pi * k / segs), z0))) for k in range(segs)]
        vo1 = [bm.verts.new(Vector((r_outer * math.cos(2 * math.pi * k / segs), r_outer * math.sin(2 * math.pi * k / segs), z1))) for k in range(segs)]
        vi0 = [bm.verts.new(Vector((r_inner * math.cos(2 * math.pi * k / segs), r_inner * math.sin(2 * math.pi * k / segs), z0))) for k in range(segs)]
        vi1 = [bm.verts.new(Vector((r_inner * math.cos(2 * math.pi * k / segs), r_inner * math.sin(2 * math.pi * k / segs), z1))) for k in range(segs)]
        for k in range(segs):
            kn = (k + 1) % segs
            bm.faces.new((vi1[k], vo1[k], vo1[kn], vi1[kn]))
            bm.faces.new((vo0[k], vi0[k], vi0[kn], vo0[kn]))
            bm.faces.new((vo1[k], vo0[k], vo0[kn], vo1[kn]))
            bm.faces.new((vi0[k], vi1[k], vi1[kn], vi0[kn]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    set_smooth(obj, False)
    return obj


def build_stand_brass_crest():
    """
    Mesh 4: `Stand_Brass_Crest` (Pass-2 Ref-04 Precision Upgrade!)
    - Razor-clean recessed circular antique-gold Taiji rock seal (`岩壁嵌金太极印`) inlaid
      flush into the steeply chiseled front dark-quartzite cliff face at (0.0, 0.085, 0.244),
      tilted 22° upward just like `ref_04` top-left — ZERO bulky octagonal coin ears!
    - Crisp two-tone 3D Taiji relief (gleaming antique-gold Yang fish & outer rim vs recessed
      dark-charcoal bronze Yin fish & cavity) via per-vertex tags!
    - Subtle restrained hairline antique-bronze base accent ring tucked cleanly at Y = 0.0035!
    Returns: (crest_obj, crest_tags) where tag 0 = dark recessed bronze, 1 = antique gold inlay!
    """
    tagged = []

    # 1. Razor-clean recessed circular antique-gold Taiji rock seal (R = 0.056) in local XY plane (+Z outward)
    R_seal = 0.056
    R_tj = R_seal * 0.84
    seal_tagged = [
        # Recessed dark-bronze circular backing bed embedded cleanly into the chiseled cliff slab
        (_create_flat_disc("seal_backing", R_seal * 1.03, z0=-0.022, z1=0.0012, segs=40), 0),
        # Crisp proud antique-gold circular outer bezel rim flush with the cliff face
        (_create_flat_disc("seal_gold_rim", R_seal * 1.02, z0=0.0005, z1=0.0052, segs=40, r_inner=R_seal * 0.86), 1),
        # Razor-sharp 3D Taiji Yang fish (antique gold, proud +4.6mm!)
        (_create_flat_taiji_half("seal_tj_yang", R_tj, +1, z_bot=0.0008, z_top=0.0048, ny=26, nx=6), 1),
        # Recessed dark-bronze Yin fish (+1.6mm -> high contrast dark stone-bronze shadow!)
        (_create_flat_taiji_half("seal_tj_yin",  R_tj, -1, z_bot=0.0008, z_top=0.0018, ny=26, nx=6), 0),
        # Opposing Taiji dots: gleaming gold pearl inside dark Yin, recessed dark dot inside gold Yang!
        (_create_flat_disc("seal_dot_gold", R_tj * 0.19, z0=0.0012, z1=0.0052, segs=18), 1),
        (_create_flat_disc("seal_dot_dark", R_tj * 0.19, z0=0.0038, z1=0.0054, segs=18), 0),
    ]
    # Position the two opposing Taiji dots at (0, -R_tj/2) and (0, +R_tj/2)
    # Note: sign=+1 Yang fish contains (0, +R/2)? Wait: in _create_flat_taiji_half:
    # For y >= 0, x_in = +sqrt((R/2)^2 - (y-R/2)^2), so sign=+1 occupies x in [x_in..x_out] for y>0 (small tail),
    # and for y < 0, x_in = -sqrt((R/2)^2 - (y+R/2)^2), so sign=+1 contains the bulbous head at (0, -R/2)!
    # Therefore: Yang (gold, +1) head is at (0, -R_tj*0.5) -> gets DARK dot!
    #            Yin  (dark, -1) head is at (0, +R_tj*0.5) -> gets GOLD dot!
    seal_tagged[4][0].location = Vector((0.0,  0.5 * R_tj, 0.0))  # Gold dot inside Yin head!
    seal_tagged[5][0].location = Vector((0.0, -0.5 * R_tj, 0.0))  # Dark dot inside Yang head!

    # Orient local +Z -> facing forward (+Z glTF = -Y Blender) tilted 22° upward (exact match to front_chisel_z=0.242!)
    # rotation_euler = (math.radians(68), 0, 0) maps local +Z to Blender (0, -sin68, cos68) = glTF (0, +0.375, +0.927)!
    seal_rot = Euler((math.radians(68.0), 0.0, 0.0), 'XYZ')
    seal_loc = g2b(0.0, 0.085, 0.2435)
    for o, tid in seal_tagged:
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.transform_apply(location=True, rotation=False, scale=False)
        o.rotation_euler = seal_rot
        o.location = seal_loc
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        tagged.append((o, tid))

    # 2. Restrained ultra-sleek hairline antique-bronze base accent ring tucked neatly around obsidian foot!
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.354, minor_radius=0.0032, major_segments=64, minor_segments=8,
        location=g2b(0.0, 0.0036, -0.05)
    )
    hairline_ring = bpy.context.active_object
    hairline_ring.name = "brass_hairline_foot"
    set_smooth(hairline_ring, True)
    tagged.append((hairline_ring, 2))

    for o, tid in tagged:
        attr = o.data.attributes.new(name="CrestPartTag", type='INT', domain='POINT')
        attr.data.foreach_set("value", [tid] * len(o.data.vertices))

    crest = join_objects([o for o, _ in tagged], "Stand_Brass_Crest", smooth=False)
    tag_attr = crest.data.attributes.get("CrestPartTag")
    crest_tags = [1] * len(crest.data.vertices)
    if tag_attr is not None:
        tag_attr.data.foreach_get("value", crest_tags)
        crest.data.attributes.remove(tag_attr)

    # Guarantee ZERO vertices dip below glTF Y = 0.000!
    for v in crest.data.vertices:
        if v.co.z < 0.0005:
            v.co.z = 0.0005
    crest.data.update()
    _assign_triplanar_uv0(crest, scale=5.5)
    return crest, crest_tags


def verify_and_render_combined(stand_objs, feishu_glb_path, out_png):
    """
    Import the newly exported `wudang_feishu.glb`, mount it with EXACT `vitrine-studio.ts`
    transforms (scaleTarget=2.48, elevY=0.568, zOffset=-0.44), verify exact belly-to-cradle
    contact and wing/pine clearances, and render a 4-angle Cycles+OIDN studio sheet!
    """
    if not os.path.exists(feishu_glb_path):
        print(f"[WARN] Combined render skipped: {feishu_glb_path} not found!")
        return

    before_objs = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=feishu_glb_path)
    new_objs = [o for o in bpy.data.objects if o not in before_objs]
    feishu_meshes = [o for o in new_objs if o.type == 'MESH']
    if not feishu_meshes:
        print("[WARN] No meshes imported from wudang_feishu.glb!")
        return

    bpy.context.view_layer.update()
    all_g = []
    for o in feishu_meshes:
        mw = o.matrix_world
        for v in o.data.vertices:
            all_g.append(b2g(mw @ v.co))
    mn_g = Vector((min(p.x for p in all_g), min(p.y for p in all_g), min(p.z for p in all_g)))
    mx_g = Vector((max(p.x for p in all_g), max(p.y for p in all_g), max(p.z for p in all_g)))
    sz_g = mx_g - mn_g
    ctr_g = (mn_g + mx_g) * 0.5

    # Exact `wudang-figurines.json` + `vitrine-studio.ts` mounting math!
    scale_target = 2.48
    elev_y = 0.568
    z_offset = -0.44
    max_dim = max(sz_g.x, sz_g.y, sz_g.z, 0.001)
    s = scale_target / max_dim
    tx_g = -ctr_g.x * s
    ty_g = -mn_g.y * s + elev_y
    tz_g = -ctr_g.z * s + z_offset

    mount_empty = bpy.data.objects.new("_VitrineFeishuMount", None)
    bpy.context.scene.collection.objects.link(mount_empty)
    mount_empty.location = g2b(tx_g, ty_g, tz_g)
    mount_empty.scale = (s, s, s)
    top_roots = [o for o in new_objs if o.parent is None]
    for r in top_roots:
        r.parent = mount_empty
    bpy.context.view_layer.update()

    belly_ys = []
    wing_min_y = 1e9
    tail_min_y = 1e9
    feishu_all_min_y = 1e9
    for o in feishu_meshes:
        mw = o.matrix_world
        for v in o.data.vertices:
            gp = b2g(mw @ v.co)
            feishu_all_min_y = min(feishu_all_min_y, gp.y)
            if abs(gp.x) < 0.075 and abs(gp.z) < 0.085:
                belly_ys.append(gp.y)
            if "Wing" in o.name:
                wing_min_y = min(wing_min_y, gp.y)
            if "Tail" in o.name:
                tail_min_y = min(tail_min_y, gp.y)

    stand_r_max = 0.0
    stand_y_min = 1e9
    pine_y_max = -1e9
    cradle_center_ys = []
    for o in stand_objs:
        mw = o.matrix_world
        for v in o.data.vertices:
            gp = b2g(mw @ v.co)
            stand_r_max = max(stand_r_max, math.hypot(gp.x, gp.z))
            stand_y_min = min(stand_y_min, gp.y)
            if o.name == "Stand_Pine_Accent":
                pine_y_max = max(pine_y_max, gp.y)
            if o.name == "Stand_Cloud_Stem" and math.hypot(gp.x, gp.z) < 0.03 and gp.y > 0.555:
                cradle_center_ys.append(gp.y)

    belly_seat_y = min(belly_ys) if belly_ys else feishu_all_min_y
    cradle_seat_y = max(cradle_center_ys) if cradle_center_ys else 0.568
    print("=== COMBINED VITRINE MOUNTING DIAGNOSTICS (PASS 2) ===")
    print(f"  Feishu raw size: {[round(x, 4) for x in sz_g]}, raw center: {[round(x, 4) for x in ctr_g]}, vitrine s={s:.4f}")
    print(f"  Feishu mounted min_y={feishu_all_min_y:.4f}, belly over (0,0) min_y={belly_seat_y:.4f}")
    print(f"  Stand cradle cup seat Y={cradle_seat_y:.4f} -> contact gap={(belly_seat_y - cradle_seat_y)*1000:.2f} mm")
    print(f"  Stand R_max={stand_r_max:.4f} (limit <= 0.62), Y_min={stand_y_min:.5f}")
    print(f"  Pine max_y={pine_y_max:.4f} vs Wing min_y={wing_min_y:.4f} -> vertical clearance={(wing_min_y - pine_y_max)*1000:.1f} mm")
    print(f"  Tail min_y={tail_min_y:.4f}")

    combined_objs = list(stand_objs) + feishu_meshes
    render_4angle_sheet(
        combined_objs,
        out_png,
        title="04 Feishu Mounted on Bespoke Nanyan Cloud-Pine Stand (Pass 2)",
        samples=48,
        angles=[
            ("Vitrine Hero 3/4", -26, 16, 2.30),
            ("Side Profile Contact", -88, 10, 2.38),
            ("Front-Left Ref04 Angle", 30, 14, 2.32),
            ("Rear-Top Bagua & Cloud", 150, 30, 2.40),
        ],
    )


def main():
    clear_scene()

    rock = build_stand_cliff_rock()
    pine, pine_tags = build_stand_pine_accent()
    stem = build_stand_cloud_stem()
    crest, crest_tags = build_stand_brass_crest()

    stand_objs = [rock, pine, stem, crest]

    print("Computing BVH raytraced AO for Pass-2 Bespoke Nanyan Feishu Flight Stand...")
    bvh = build_scene_bvh(stand_objs)

    # 1. Dark Wudang `斧劈皴` Quartzite Cliff Rock Palette (deep charcoal-slate + crisp mineral cleavage highlights!)
    C_ROCK_INK    = np.array([0.070, 0.080, 0.095])
    C_ROCK_SLATE  = np.array([0.165, 0.180, 0.205])
    C_ROCK_QUARTZ = np.array([0.440, 0.450, 0.455])
    C_ROCK_MOSS   = np.array([0.125, 0.235, 0.145])
    C_OBSIDIAN    = np.array([0.055, 0.062, 0.075])

    def col_rock(pos, nrm, ao, curv, uv0):
        gp = b2g(pos)
        gn = Vector((nrm.x, nrm.z, -nrm.y)).normalized()
        is_foot = _smoothstep(0.016, 0.010, gp.y) * _smoothstep(0.31, 0.34, math.hypot(gp.x, gp.z + 0.05))
        strata = 0.5 + 0.5 * math.sin(gp.y * 52.0 + gp.x * 13.0 + gp.z * 11.0)
        # Crisp mineral ridge highlight along sharp chiseled quartzite facets (matching ref_04!)
        ridge = _smoothstep(0.50, 0.68, curv)
        moss_zone = _smoothstep(0.62, 0.90, gn.y) * _smoothstep(0.08, 0.16, gp.y) * (0.35 + 0.65 * _smoothstep(0.02, -0.22, gp.x))
        base = C_ROCK_INK * (1.0 - ao) * 0.68 + C_ROCK_SLATE * (0.48 + 0.52 * strata) + C_ROCK_QUARTZ * (ridge * 0.72)
        base = base * (1.0 - moss_zone * 0.50) + C_ROCK_MOSS * (moss_zone * 0.50)
        c = base * (1.0 - is_foot) + C_OBSIDIAN * is_foot
        c *= (0.38 + 0.62 * ao)
        return tuple(np.clip(c, 0.03, 0.90))

    # 2. Finely Layered Gnarled Cliff Bonsai Pine Palette
    C_BARK_DEEP  = np.array([0.15, 0.10, 0.07])
    C_BARK_WARM  = np.array([0.35, 0.24, 0.16])
    C_JIN_WOOD   = np.array([0.56, 0.51, 0.44])
    C_PINE_DEEP  = np.array([0.07, 0.18, 0.11])
    C_PINE_MID   = np.array([0.15, 0.34, 0.18])
    C_PINE_SUN   = np.array([0.28, 0.49, 0.24])

    def bake_pine_colors():
        ao, curv = compute_vertex_ao_and_curvature(pine, scene_bvh=bvh, ao_dist=0.22, n_rays=24)
        mesh = pine.data
        if "UVMap" not in mesh.uv_layers:
            mesh.uv_layers.new(name="UVMap")
        if "UVMap_AO" not in mesh.uv_layers:
            mesh.uv_layers.new(name="UVMap_AO")
        if "Color" in mesh.color_attributes:
            mesh.color_attributes.remove(mesh.color_attributes["Color"])
        mesh.color_attributes.new(name="Color", type='FLOAT_COLOR', domain='POINT')
        mesh.uv_layers.active = mesh.uv_layers["UVMap"]
        mesh.uv_layers.active_index = mesh.uv_layers.find("UVMap")
        mesh.uv_layers["UVMap"].active_render = True
        col_attr = mesh.color_attributes["Color"]
        mesh.color_attributes.active_color = col_attr
        mesh.color_attributes.render_color_index = mesh.color_attributes.find("Color")
        uv1_data = mesh.uv_layers["UVMap_AO"].data

        for vi, v in enumerate(mesh.vertices):
            tid = pine_tags[vi]
            a = float(ao[vi])
            cv = float(curv[vi])
            gn = Vector((v.normal.x, v.normal.z, -v.normal.y)).normalized()
            if tid == 0:
                r_hi = _smoothstep(0.48, 0.70, cv)
                c = (C_BARK_DEEP * (1.0 - r_hi) + C_BARK_WARM * r_hi) * (0.46 + 0.54 * a)
            elif tid == 1:
                c = C_JIN_WOOD * (0.56 + 0.44 * a)
            else:
                top_sun = _smoothstep(-0.12, 0.72, gn.y)
                tip_hi = _smoothstep(0.51, 0.74, cv) * top_sun
                c = C_PINE_DEEP * (1.0 - top_sun) + C_PINE_MID * top_sun + (C_PINE_SUN - C_PINE_MID) * (tip_hi * 0.88)
                c *= (0.44 + 0.56 * a)
            lin = srgb_to_linear_rgb(np.clip(c, 0.03, 0.94))
            col_attr.data[vi].color = (lin[0], lin[1], lin[2], 1.0)

        for poly in mesh.polygons:
            for li in poly.loop_indices:
                vi = mesh.loops[li].vertex_index
                uv1_data[li].uv = (float(ao[vi]), float(curv[vi]))
        mesh.update()

    # 3. Antique Ming Patinated Cast-Bronze Cloud Wave Palette (`ref_04` rich umber-bronze + burnished gold crests!)
    C_BRONZE_DEEP = np.array([0.24, 0.16, 0.07])
    C_BRONZE_MID  = np.array([0.66, 0.49, 0.21])
    C_BRONZE_GILT = np.array([0.95, 0.78, 0.39])

    def col_stem(pos, nrm, ao, curv, uv0):
        gp = b2g(pos)
        ridge = _smoothstep(0.48, 0.69, curv)
        elev_gilt = _smoothstep(0.22, 0.56, gp.y) * 0.20
        c = C_BRONZE_DEEP * (1.0 - ao) * 0.52 + C_BRONZE_MID * (0.58 + 0.42 * ao)
        c = c * (1.0 - (ridge * 0.62 + elev_gilt)) + C_BRONZE_GILT * (ridge * 0.62 + elev_gilt)
        c *= (0.50 + 0.50 * ao)
        return tuple(np.clip(c, 0.06, 0.99))

    # 4. Recessed Circular Antique-Gold Taiji Rock Seal + Restrained Hairline Base Ring Palette
    C_SEAL_DARK = np.array([0.11, 0.11, 0.12])
    C_SEAL_GOLD = np.array([0.94, 0.77, 0.36])
    C_FOOT_RING = np.array([0.52, 0.40, 0.20])

    def bake_crest_colors():
        ao, curv = compute_vertex_ao_and_curvature(crest, scene_bvh=bvh, ao_dist=0.18, n_rays=24)
        mesh = crest.data
        if "UVMap" not in mesh.uv_layers:
            mesh.uv_layers.new(name="UVMap")
        if "UVMap_AO" not in mesh.uv_layers:
            mesh.uv_layers.new(name="UVMap_AO")
        if "Color" in mesh.color_attributes:
            mesh.color_attributes.remove(mesh.color_attributes["Color"])
        mesh.color_attributes.new(name="Color", type='FLOAT_COLOR', domain='POINT')
        mesh.uv_layers.active = mesh.uv_layers["UVMap"]
        mesh.uv_layers.active_index = mesh.uv_layers.find("UVMap")
        mesh.uv_layers["UVMap"].active_render = True
        col_attr = mesh.color_attributes["Color"]
        mesh.color_attributes.active_color = col_attr
        mesh.color_attributes.render_color_index = mesh.color_attributes.find("Color")
        uv1_data = mesh.uv_layers["UVMap_AO"].data

        for vi, v in enumerate(mesh.vertices):
            tid = crest_tags[vi]
            a = float(ao[vi])
            cv = float(curv[vi])
            if tid == 0:    # Deep recessed charcoal-bronze Yin fish & socket cavity
                c = C_SEAL_DARK * (0.72 + 0.28 * a)
            elif tid == 1:  # Luminous inlaid antique gold Yang fish, rim & gold pearl!
                c = C_SEAL_GOLD * (0.78 + 0.22 * a + max(0.0, cv - 0.50) * 0.20)
            else:           # Restrained antique-bronze hairline foot accent
                c = C_FOOT_RING * (0.68 + 0.32 * a)
            lin = srgb_to_linear_rgb(np.clip(c, 0.04, 0.99))
            col_attr.data[vi].color = (lin[0], lin[1], lin[2], 1.0)

        for poly in mesh.polygons:
            for li in poly.loop_indices:
                vi = mesh.loops[li].vertex_index
                uv1_data[li].uv = (float(ao[vi]), float(curv[vi]))
        mesh.update()

    bake_pine_colors()
    assign_material(pine, make_vcol_pbr_material("MAT_Stand_Pine", roughness=0.68, sheen=0.42, sheen_roughness=0.58, bump_scale=55.0, bump_strength=0.05))

    bake_crest_colors()
    assign_material(crest, make_vcol_pbr_material("MAT_Stand_BrassCrest", metallic=0.92, roughness=0.20, coat=0.28, coat_roughness=0.14, bump_scale=90.0, bump_strength=0.02))

    specs = [
        (rock, col_rock, make_vcol_pbr_material("MAT_Stand_CliffRock", roughness=0.76, metallic=0.06, bump_scale=48.0, bump_strength=0.09)),
        (stem, col_stem, make_vcol_pbr_material("MAT_Stand_CloudBronze", metallic=0.91, roughness=0.25, coat=0.24, coat_roughness=0.18, bump_scale=75.0, bump_strength=0.03)),
    ]
    for o, cfn, mat in specs:
        ao, curv = compute_vertex_ao_and_curvature(o, scene_bvh=bvh, ao_dist=0.26, n_rays=28)
        write_vcol_and_uv1(o, cfn, ao_arr=ao, curv_arr=curv)
        assign_material(o, mat)

    out_base = os.path.join(OUT_DIR, "vitrine_feishu_stand")
    export_all_formats(stand_objs, out_base, export_stl=True, save_blend=True)

    feishu_glb = os.path.join(OUT_DIR, "wudang_feishu.glb")
    verify_and_render_combined(
        stand_objs,
        feishu_glb,
        os.path.join(RENDER_DIR, "preview_feishu_on_stand.png"),
    )


if __name__ == "__main__":
    main()
