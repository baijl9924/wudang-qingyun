#!/usr/bin/env python3
"""
Vitrine Luxury Exhibit #02 (Epilogue Collector Edition ONLY):
云深见势 · 武当太极宗师 (Museum Fine-Art Collector Sculpture — v3 Remaster)

Dedicated museum-grade sculpture for `wudang-figurines.json` -> `/models/vitrine_taiji_master.glb`
(does NOT alter Act 1's mist-apparition `wudang_taiji_master.glb`!).

v3 Museum-Grade Upgrades:
- Authentic Ming/Daoist `交领右衽` (Right-over-Left `y`-shaped cross-collar): wearer's left lapel
  (+X, viewer-right) sweeps continuously down-left (`/`) over wearer's right lapel (-X, `\\`),
  hugging the outer chest with layered moon-white inner silk collar (`中衣白领`) — ZERO broken sticks!
- Truly hollow broad Ming Daoist sleeves (`真·中空广袖`) with rolled cuff rims, recessed inner
  sleeve cavities, and sculpted narrow inner cuffs — ZERO plugged solid disc end-caps!
- Dignified Ming bronze-inspired sculpted immortal face (`垂帘含光` serene half-closed eyelids,
  cheekbones, integrated nose bridge, tranquil lips, auspicious long earlobes, tapered brows),
  multi-strand fluted immortal beard (`五缕飘髯`), and true Ming openwork gilded lotus crown
  (`鎏金仰莲道冠`) with Ruyi-finial hairpin (`如意横簪`).
- Zero-clip billowing silk waist sashes routed cleanly outside the pleated skirt & calligraphic
  diamond-section brushed-gold Taiji Qi arcs sweeping completely clear of hands, sleeves, and pine!
- Smooth-shaded multi-tiered Song botanical pine-needle cloud pads (`云片松针`, zero flat-shaded
  peppermint-cookie facets!) atop a dragon-scale gnarled bonsai trunk with gripping root talons.
- Sculpted Song `斧劈皴` stratified cliff crag on a sleek single-tier concave-waist gallery plinth
  (`Plinth_Base`), symmetrically balanced around X=0, Z=0 so it sits dead-center on the vitrine
  turntable's concentric brass Taiji ring!
- 100% `FLOAT_COLOR` + `POINT` vertex colors (eliminating Blender 3.4.1 `BYTE_COLOR/CORNER` banding)
  with 40-ray BVH AO & Song ink-wash Ru-celadon painterly shading.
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


def _bevel_apply(obj, width=0.008, segments=2):
    bev = obj.modifiers.new("Bevel", 'BEVEL')
    bev.width = width
    bev.segments = segments
    bev.limit_method = 'ANGLE'
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=bev.name)


def _enable_auto_smooth(obj, deg=40.0):
    set_smooth(obj, True)
    mesh = obj.data
    if hasattr(mesh, "use_auto_smooth"):
        mesh.use_auto_smooth = True
        mesh.auto_smooth_angle = math.radians(deg)
    mesh.update()


def _create_calligraphic_ribbon(
    name,
    pts_b,
    width_fn,
    thick_fn,
    up_hint=Vector((0, 0, 1)),
    twist_fn=None,
):
    """
    Create a sleek, watertight, museum-sculpted calligraphic ribbon with a lenticular /
    beveled diamond 8-point cross-section (crisp catching spine + tapered sculptural edges),
    tapered cleanly to pointed calligraphy tips at both ends (zero boxy Solidify slabs!).
    """
    pts = [Vector(p) for p in pts_b]
    n = len(pts)

    # Compute smooth parallel-transport frames
    tangents = []
    for i in range(n):
        if i == 0:
            t = pts[1] - pts[0]
        elif i == n - 1:
            t = pts[-1] - pts[-2]
        else:
            t = pts[i + 1] - pts[i - 1]
        t = t.normalized() if t.length > 1e-8 else Vector((0, 0, 1))
        tangents.append(t)

    ref = up_hint if abs(tangents[0].dot(up_hint)) < 0.90 else Vector((1, 0, 0))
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

    # 8-vertex lenticular/beveled-diamond profile (u_w in [-1, 1], u_t in [-1, 1])
    prof = [
        (-1.00,  0.00),
        (-0.55,  0.62),
        ( 0.00,  1.00),
        ( 0.55,  0.62),
        ( 1.00,  0.00),
        ( 0.55, -0.62),
        ( 0.00, -1.00),
        (-0.55, -0.62),
    ]
    n_p = len(prof)

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    rings = []

    for i in range(n):
        u = i / max(1, n - 1)
        w = max(0.0025, float(width_fn(u) if callable(width_fn) else width_fn))
        th = max(0.0018, float(thick_fn(u) if callable(thick_fn) else thick_fn))
        tw = float(twist_fn(u)) if callable(twist_fn) else 0.0
        ni = normals[i] * math.cos(tw) + binormals[i] * math.sin(tw)
        bi = -normals[i] * math.sin(tw) + binormals[i] * math.cos(tw)
        ring = []
        for pw, pt in prof:
            pos = pts[i] + ni * (pw * w * 0.5) + bi * (pt * th * 0.5)
            ring.append(bm.verts.new(pos))
        rings.append((u, ring))

    for i in range(n - 1):
        u0, r0 = rings[i]
        u1, r1 = rings[i + 1]
        for j in range(n_p):
            jn = (j + 1) % n_p
            v0 = j / n_p
            v1 = (j + 1) / n_p
            f = bm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))
            f.loops[0][uv_layer].uv = (u0, v0)
            f.loops[1][uv_layer].uv = (u1, v0)
            f.loops[2][uv_layer].uv = (u1, v1)
            f.loops[3][uv_layer].uv = (u0, v1)

    # Tapered pointed start & end caps
    c0 = bm.verts.new(pts[0] - tangents[0] * 0.012)
    r0 = rings[0][1]
    for j in range(n_p):
        jn = (j + 1) % n_p
        f = bm.faces.new((c0, r0[jn], r0[j]))
        for lp in f.loops:
            lp[uv_layer].uv = (0.0, 0.5)

    c1 = bm.verts.new(pts[-1] + tangents[-1] * 0.014)
    r1 = rings[-1][1]
    for j in range(n_p):
        jn = (j + 1) % n_p
        f = bm.faces.new((c1, r1[j], r1[jn]))
        for lp in f.loops:
            lp[uv_layer].uv = (1.0, 0.5)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    set_smooth(obj, True)
    return obj


def _create_song_crag(
    name,
    center_g,
    radii_g,
    n_sides=24,
    n_tiers=7,
    seed=1.0,
    shear_xz=(0.0, 0.0),
    flat_top_ratio=0.68,
    overhang=0.08,
):
    """
    Create a monumental Song-dynasty axe-cut (`斧劈皴`) stratified mountain crag:
    steep directional geological cleavage planes, stepped rocky terrace ledges,
    organic flared base, and natural weathered crown — ZERO flat origami pancakes!
    """
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    cx, cy, cz = center_g
    rx, ry, rz = radii_g
    sh_x, sh_z = shear_xz

    rings = []
    for ti in range(n_tiers):
        v = ti / max(1, n_tiers - 1)  # 0=bottom, 1=top
        # Stratified rock profile: broad grounded base -> carved cliff ledges -> crown plateau
        if v < 0.22:
            sc_r = 1.10 - 0.14 * (v / 0.22)
        elif v < 0.78:
            t_mid = (v - 0.22) / 0.56
            # Subtle angular stratified step + optional slight Song overhang
            step_wave = 0.055 * math.sin(t_mid * math.pi * 2.5 + seed)
            sc_r = 0.96 + overhang * math.sin(t_mid * math.pi) - 0.10 * t_mid + step_wave
        else:
            t_top = (v - 0.78) / 0.22
            sc_r = (0.86 + overhang * 0.25) * (1.0 - (1.0 - flat_top_ratio) * (t_top ** 1.25))

        ring = []
        for k in range(n_sides):
            u = k / n_sides
            a = u * 2.0 * math.pi + seed * 0.37
            # Axe-cut (`斧劈皴`) sharp geological ridge facets via rectified harmonic sum
            c3 = math.cos(a * 3.0 + seed * 1.9 + v * 0.45)
            s5 = math.sin(a * 5.0 - seed * 1.3 - v * 0.30)
            c7 = math.cos(a * 7.0 + seed * 2.7)
            ridge = 0.16 * abs(c3) - 0.07 + 0.095 * s5 + 0.045 * abs(c7)
            r_mult = sc_r * (0.94 + ridge)

            gx = cx + sh_x * (v - 0.5) * ry + math.cos(a) * rx * r_mult
            gz = cz + sh_z * (v - 0.5) * ry + math.sin(a) * rz * r_mult
            # Natural micro-unevenness on side strata; level crown on top tier
            if ti == 0:
                gy = cy - ry * 0.50
            elif ti == n_tiers - 1:
                gy = cy + ry * 0.50 + 0.008 * math.sin(a * 3.0 + seed)
            else:
                gy = cy + ry * (v - 0.50) + ry * 0.032 * math.sin(a * 4.0 + seed * 1.4 + v * 3.0)
            ring.append(bm.verts.new(g2b(gx, gy, gz)))
        rings.append((v, ring))

    # Side quads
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

    # Top crown cap with subtle sculptural stone relief center
    top_r = rings[-1][1]
    top_cx = sum(v.co.x for v in top_r) / len(top_r)
    top_cy = sum(v.co.y for v in top_r) / len(top_r)
    top_cz = sum(v.co.z for v in top_r) / len(top_r) + 0.006
    c_top = bm.verts.new(Vector((top_cx, top_cy, top_cz)))
    for k in range(n_sides):
        kn = (k + 1) % n_sides
        f = bm.faces.new((c_top, top_r[k], top_r[kn]))
        for lp in f.loops:
            lp[uv_layer].uv = (0.5, 1.0)

    # Bottom cap
    bot_r = rings[0][1]
    bot_cx = sum(v.co.x for v in bot_r) / len(bot_r)
    bot_cy = sum(v.co.y for v in bot_r) / len(bot_r)
    bot_cz = sum(v.co.z for v in bot_r) / len(bot_r)
    c_bot = bm.verts.new(Vector((bot_cx, bot_cy, bot_cz)))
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
    _enable_auto_smooth(obj, deg=28.0)
    return obj


def build_plinth_and_song_cliff():
    """
    Sleek single-tier concave-waist obsidian collector plinth (`Plinth_Base`, R=0.92, y=0..0.112)
    designed to nest concentrically inside vitrine-studio's R=1.12 turntable compass ring,
    topped by a cohesive Song-dynasty `斧劈皴` stratified basalt cliff massif (`Cliff_Rock`).
    """
    gilt_parts = []

    # Sleek single-tier Song concave-waist (`束腰`) obsidian gallery plinth (y = 0.000 .. 0.112)
    plinth_profile = [
        (0.920, 0.000),
        (0.924, 0.012),
        (0.912, 0.024),
        (0.884, 0.042),   # Subtle Song concave waist (`束腰`)
        (0.882, 0.064),
        (0.902, 0.088),
        (0.906, 0.104),
        (0.892, 0.112),   # Crisp chamfered gallery deck top
    ]
    plinth = create_lathe("Plinth_Base", plinth_profile, segments=72, cap_bottom=True, cap_top=True, smooth=True)
    _enable_auto_smooth(plinth, deg=38.0)

    # Refined recessed hairline brushed-brass bezel ring on top deck + subtle lower foot trim
    for y_r, r_m, r_t in [(0.1125, 0.870, 0.0082), (0.015, 0.920, 0.0062)]:
        bpy.ops.mesh.primitive_torus_add(
            major_radius=r_m,
            minor_radius=r_t,
            major_segments=72,
            minor_segments=12,
            location=g2b(0.0, y_r, 0.0),
        )
        t_obj = bpy.context.active_object
        set_smooth(t_obj, True)
        gilt_parts.append(t_obj)

    # Cohesive Song-dynasty stratified cliff massif rising organically from plinth deck (y = 0.105 .. 0.565)
    cliff_parts = [
        # Broad grounded bedrock plinth foundation
        _create_song_crag("cliff_bedrock",    (0.00, 0.22, -0.04), (0.74, 0.23, 0.58), n_sides=28, n_tiers=6, seed=1.1, shear_xz=(0.04, -0.04), flat_top_ratio=0.78),
        # Main rising cliff massif under Master
        _create_song_crag("cliff_core",       (0.02, 0.36, -0.02), (0.58, 0.34, 0.44), n_sides=26, n_tiers=7, seed=2.4, shear_xz=(0.06, 0.02), flat_top_ratio=0.76, overhang=0.06),
        # Dramatic left pine-anchoring cliff crag (supports bonsai roots cleanly at x=-0.46, y=0.45)
        _create_song_crag("cliff_pine_crag",  (-0.46, 0.31, -0.10), (0.31, 0.37, 0.31), n_sides=22, n_tiers=7, seed=4.2, shear_xz=(-0.18, -0.08), flat_top_ratio=0.66, overhang=0.10),
        # Lower left cantilevered scholar-rock outcrop
        _create_song_crag("cliff_left_spur",  (-0.62, 0.20, 0.08), (0.20, 0.19, 0.20), n_sides=18, n_tiers=5, seed=5.8, shear_xz=(-0.14, 0.06), flat_top_ratio=0.60),
        # Right overhanging scholar-rock spur balancing visual weight
        _create_song_crag("cliff_right_spur", (0.48, 0.24, 0.07),  (0.28, 0.26, 0.25), n_sides=22, n_tiers=6, seed=7.3, shear_xz=(0.20, 0.06), flat_top_ratio=0.65, overhang=0.09),
        # Rear stratified mountain backing rock for 360-degree sculptural silhouette
        _create_song_crag("cliff_rear_ridge", (-0.10, 0.29, -0.32), (0.44, 0.32, 0.24), n_sides=22, n_tiers=6, seed=8.9, shear_xz=(-0.05, -0.14), flat_top_ratio=0.68),
        # Natural level carved stance altar stone (top at y = 0.562) where Master's boots stand firmly
        _create_song_crag("cliff_stance_pad", (0.02, 0.525, 0.02), (0.36, 0.075, 0.29), n_sides=24, n_tiers=5, seed=9.7, shear_xz=(0.0, 0.0), flat_top_ratio=0.86, overhang=0.02),
    ]

    cliff = join_objects(cliff_parts, "Cliff_Rock", smooth=True)
    _enable_auto_smooth(cliff, deg=28.0)
    return plinth, cliff, gilt_parts


def build_bonsai_cliff_pine():
    """
    Dramatic Song-painting gnarled Wudang cliff pine (`Pine_Trunk` + `Pine_Canopy`):
    - Dragon-scale fissured gnarled trunk with sinuous root talons gripping the left crag,
      angular bonsai elbow bends arching cleanly OVER the Master's crown (y=1.98..2.12 vs crown 1.84),
      secondary & tertiary branches entering every needle cloud pad, and a weathered jin snag.
    - Smooth-shaded lush multi-tiered botanical Song cloud-pad needle clusters (`云片松针`)
      — ZERO flat-shaded low-poly peppermint cookies!
    """
    trunk_parts = []
    canopy_parts = []

    def _bark_prof(u, th):
        # Dragon-scale gnarled pine bark ridges with gentle helical twist
        twist = u * 14.0
        ridge = (
            0.13 * math.sin(th * 6.0 + twist)
            + 0.08 * math.cos(th * 10.0 - twist * 0.7)
            + 0.045 * abs(math.sin(th * 4.0 + u * 8.0))
        )
        return (math.cos(th) * (1.0 + ridge), math.sin(th) * (0.92 + ridge))

    # Main gnarled bonsai trunk: crisp Song-painting (`马远苍松`) angular elbow bends -> graceful high arch
    main_pts = catmull_rom([
        g2b(-0.46, 0.44, -0.12),   # Deep root anchor in left crag fissure
        g2b(-0.70, 0.72, -0.17),   # Sharp outward rocky knee
        g2b(-0.78, 1.06, -0.19),   # Twisted angular waist
        g2b(-0.62, 1.38, -0.18),   # Crisp bonsai inward kink
        g2b(-0.70, 1.66, -0.17),   # Second upward elbow turn
        g2b(-0.34, 1.94, -0.16),   # Sweeping upper bough arching well above Master's crown
        g2b( 0.12, 2.08, -0.14),   # High crown arch
        g2b( 0.46, 2.06, -0.10),   # Right extending limb well above golden Qi arc!
        g2b( 0.62, 2.10, -0.07),   # Tapered tip tucked cleanly UP inside right pine pad!
    ], samples_per_seg=8)
    trunk_parts.append(create_lofted_tube(
        "pine_main_trunk", main_pts,
        radius_fn=lambda u: 0.114 * ((1.0 - 0.88 * u) ** 0.82) + 0.010,
        radial_segs=18, profile_fn=_bark_prof
    ))

    # 5 sinuous gripping root talons hugging the left rock crag contour down into the rock
    root_specs = [
        [(-0.46, 0.49, -0.12), (-0.58, 0.42, -0.02), (-0.64, 0.30, 0.04)],
        [(-0.46, 0.49, -0.12), (-0.34, 0.42, -0.02), (-0.28, 0.31, 0.03)],
        [(-0.46, 0.49, -0.12), (-0.54, 0.40, -0.22), (-0.56, 0.28, -0.26)],
        [(-0.46, 0.49, -0.12), (-0.36, 0.41, -0.23), (-0.32, 0.30, -0.28)],
        [(-0.46, 0.48, -0.12), (-0.61, 0.37, -0.14), (-0.66, 0.25, -0.15)],
    ]
    for ri, rctrl in enumerate(root_specs):
        rpts = catmull_rom([g2b(p) for p in rctrl], samples_per_seg=5)
        trunk_parts.append(create_lofted_tube(
            f"pine_root_{ri}", rpts,
            radius_fn=lambda u: 0.052 * (1.0 - 0.68 * u) + 0.010,
            radial_segs=12, profile_fn=_bark_prof
        ))

    # Secondary & tertiary branches directly supporting EVERY cloud pad + weathered jin deadwood spur
    branch_defs = [
        # Lower-left cantilevered bonsai limb -> pad_low_L
        ([(-0.74, 1.06, -0.18), (-0.86, 1.15, -0.08), (-0.86, 1.22, 0.02)], 0.044),
        # Lower-left twig fork
        ([(-0.82, 1.13, -0.11), (-0.72, 1.19, 0.05)], 0.022),
        # Mid-left ascending bonsai limb -> pad_mid_L
        ([(-0.68, 1.48, -0.17), (-0.82, 1.58, -0.19), (-0.80, 1.65, -0.16)], 0.038),
        # Upper-left crown limb -> pad_top_L
        ([(-0.48, 1.78, -0.16), (-0.46, 1.88, -0.16), (-0.44, 1.94, -0.15)], 0.034),
        # High apex crest branch -> pad_apex
        ([(-0.10, 2.00, -0.15), (-0.04, 2.11, -0.15), (0.02, 2.18, -0.14)], 0.038),
        # Rear depth limb -> pad_rear
        ([(0.12, 2.05, -0.14), (0.20, 2.09, -0.26), (0.26, 2.11, -0.34)], 0.030),
        # Right secondary upward fork -> pad_right
        ([(0.38, 2.04, -0.12), (0.50, 2.06, -0.06), (0.60, 2.06, -0.07)], 0.028),
        # Expressive weathered deadwood jin snag (`舍利枝`) jutting from lower elbow
        ([(-0.68, 0.84, -0.17), (-0.56, 0.90, -0.04), (-0.48, 0.95, 0.04)], 0.025),
    ]
    for bi, (bctrl, r0) in enumerate(branch_defs):
        bpts = catmull_rom([g2b(p) for p in bctrl], samples_per_seg=6)
        trunk_parts.append(create_lofted_tube(
            f"pine_branch_{bi}", bpts,
            radius_fn=lambda u, r=r0: r * (1.0 - 0.72 * u) + 0.006,
            radial_segs=12, profile_fn=_bark_prof
        ))

    # Smooth-shaded Lush Layered Botanical Song Cloud-Pad Needle Clusters (`云片针簇`)
    # Built from dense overlapping organic domed cushions + serrated peripheral needle fans!
    def _add_pine_cloud_pad(prefix, center_g, scale_xz, scale_y, seed=0.0):
        cx, cy, cz = center_g

        def _make_tuft(tname, px, py, pz, rx, ry, rz, s_val, spikiness=0.14):
            def _needle_deform(p, raw, _s=s_val, _sp=spikiness):
                # Flat sculptural Song ink-wash cloud underside, billowy needle-rosette dome top
                if raw.z < 0.0:
                    p.z *= 0.24
                else:
                    # Gentle upward pine-needle cluster tufts
                    r_xy = math.hypot(raw.x, raw.y)
                    ang = math.atan2(raw.y, raw.x)
                    dome_tuft = 1.0 + 0.10 * math.sin(ang * 7.0 + _s) * r_xy + 0.06 * math.cos(ang * 13.0 - _s * 1.4) * (r_xy ** 1.2)
                    p.z *= dome_tuft
                ang = math.atan2(raw.y, raw.x)
                r_xy = math.hypot(raw.x, raw.y)
                # Feathery botanical needle-fan silhouette around rim (smoothly sculpted, NOT blocky!)
                fan = 1.0 + _sp * math.sin(ang * 11.0 + _s) * (r_xy ** 0.8) + (_sp * 0.55) * math.cos(ang * 17.0 - _s * 1.9) * r_xy
                p.x *= fan
                p.y *= fan
                return p

            return create_ellipsoid(
                tname, (rx, ry, rz), loc=g2b(px, py, pz),
                segs=16, rings=10, deform_fn=_needle_deform, smooth=True
            )

        # Tier 1: Lower broad shadow-cushion ring (7 overlapping lobes)
        for k in range(7):
            a = seed + (2.0 * math.pi * k) / 7.0
            rad = scale_xz * (0.50 + 0.14 * math.sin(k * 2.1 + seed))
            px = cx + math.cos(a) * rad
            pz = cz + math.sin(a) * rad * 0.84
            py = cy + 0.012 * math.cos(k * 1.7 + seed)
            r_s = scale_xz * (0.40 + 0.07 * math.sin(k * 3.3))
            canopy_parts.append(_make_tuft(f"{prefix}_lo_{k}", px, py, pz, r_s, r_s * 0.86, scale_y * 0.68, seed + k * 1.3, spikiness=0.16))

        # Tier 2: Mid lush foliage dome cushions (4 overlapping asymmetric pillows)
        for k in range(4):
            a = seed + 0.55 + (2.0 * math.pi * k) / 4.0
            rad = scale_xz * 0.26
            px = cx + math.cos(a) * rad
            pz = cz + math.sin(a) * rad * 0.82
            py = cy + scale_y * 0.28 + 0.010 * math.sin(k * 2.4 + seed)
            r_s = scale_xz * 0.44
            canopy_parts.append(_make_tuft(f"{prefix}_mid_{k}", px, py, pz, r_s, r_s * 0.88, scale_y * 0.82, seed + 5.1 + k * 1.9, spikiness=0.13))

        # Tier 3: Sunlit apex rosette crown
        canopy_parts.append(_make_tuft(
            f"{prefix}_top", cx, cy + scale_y * 0.50, cz,
            scale_xz * 0.36, scale_xz * 0.32, scale_y * 0.72, seed + 11.3, spikiness=0.11
        ))

    # Symmetrically balanced Song composition: left pads reach X=-1.045, right Qi reaches X=+1.045 -> dead-center!
    pad_specs = [
        ("pad_low_L",  (-0.80, 1.24,  0.02), 0.25, 0.072, 0.6),
        ("pad_mid_L",  (-0.76, 1.66, -0.16), 0.27, 0.076, 1.8),
        ("pad_top_L",  (-0.42, 1.96, -0.15), 0.31, 0.084, 3.1),
        ("pad_apex",   ( 0.02, 2.20, -0.14), 0.36, 0.096, 4.4),
        ("pad_rear",   ( 0.26, 2.13, -0.34), 0.27, 0.074, 5.7),
        ("pad_right",  ( 0.58, 2.08, -0.07), 0.31, 0.082, 7.1),
    ]
    for name, cg, sxz, sy, sd in pad_specs:
        _add_pine_cloud_pad(name, cg, sxz, sy, sd)

    trunk = join_objects(trunk_parts, "Pine_Trunk", smooth=True)
    canopy = join_objects(canopy_parts, "Pine_Canopy", smooth=True)
    return trunk, canopy


def _create_hollow_sleeve(name, pts_g, rad_fn, drape_fn, radial_segs=28, cuff_thick=0.011, cavity_depth=0.14):
    """
    Create a genuinely HOLLOW wide Ming Daoist sleeve (`真·中空广袖`):
    - Explicit gravity-aligned vertical draping frame (drape always hangs straight down -Y_gltf!)
    - Outer sleeve lofts shoulder -> cuff rim -> smoothly rolls around cuff edge -> lofts back
      INSIDE the sleeve cavity so the wrist/hand emerges naturally from real shadowed depth!
    - Also returns a crisp moon-white inner cuff silk border ring (`cuff_trim`).
    """
    pts_b = [g2b(p) for p in pts_g]
    n = len(pts_b)
    world_up = Vector((0, 0, 1))  # +Z in Blender == +Y in glTF!

    # Build gravity-aligned frames along the sleeve path
    tangents, rights, ups = [], [], []
    for i in range(n):
        if i == 0:
            t = pts_b[1] - pts_b[0]
        elif i == n - 1:
            t = pts_b[-1] - pts_b[-2]
        else:
            t = pts_b[i + 1] - pts_b[i - 1]
        t = t.normalized() if t.length > 1e-8 else Vector((1, 0, 0))
        # Ensure `right` is horizontal (perpendicular to world_up) and `up` points strictly skyward!
        r = t.cross(world_up)
        if r.length < 1e-5:
            r = Vector((0, -1, 0))
        else:
            r.normalize()
        u_v = r.cross(t).normalized()
        if u_v.z < 0:
            u_v = -u_v
            r = -r
        tangents.append(t)
        rights.append(r)
        ups.append(u_v)

    def _eval_ring(p_c, r_v, u_v, radius, u_along, scale_mult=1.0, pleat_mult=1.0):
        verts_pos = []
        for j in range(radial_segs):
            th = (2.0 * math.pi * j) / radial_segs
            ca = math.cos(th)
            sa = math.sin(th)
            # Negative `sa` is downward (-u_v): apply hanging Daoist sleeve drape!
            drape = drape_fn(u_along, sa)
            pleat = pleat_mult * (0.065 * math.sin(th * 6.0 + u_along * 3.2) + 0.03 * math.cos(th * 9.0 - u_along * 2.0))
            px = radius * scale_mult * ca * (0.94 + pleat)
            py = radius * scale_mult * sa * (0.86 * drape + pleat)
            # Shift hanging lower sleeve weight slightly downward so upper forearm sits near top of sleeve
            y_drop = -radius * scale_mult * 0.24 * (drape - 1.0)
            verts_pos.append(p_c + r_v * px + u_v * (py + y_drop))
        return verts_pos

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    rings = []

    # 1. Outer sleeve body (shoulder u=0 .. cuff rim u=1)
    for i in range(n):
        u = i / max(1, n - 1)
        rad = float(rad_fn(u))
        ring_pts = _eval_ring(pts_b[i], rights[i], ups[i], rad, u, scale_mult=1.0, pleat_mult=1.0)
        rings.append((u * 0.78, [bm.verts.new(p) for p in ring_pts]))

    # 2. Smoothly rolled cuff lip curving inward into the hollow cavity!
    t_end = tangents[-1]
    r_end = rights[-1]
    u_end = ups[-1]
    p_end = pts_b[-1]
    rad_end = float(rad_fn(1.0))

    lip_steps = [
        ( 0.004, 1.00 - cuff_thick * 0.35 / rad_end, 0.80),
        ( 0.005, 1.00 - cuff_thick * 0.85 / rad_end, 0.83),
        (-0.002, 1.00 - cuff_thick * 1.15 / rad_end, 0.86),
        (-cavity_depth * 0.45, 0.72, 0.92),
        (-cavity_depth,        0.46, 0.99),
    ]
    trim_rings_pts = []
    for li, (d_ax, sc_m, uv_u) in enumerate(lip_steps):
        p_c = p_end + t_end * d_ax
        # Inner cavity flattens pleats softly as it recedes inward
        pm = max(0.25, 1.0 - li * 0.20)
        ring_pts = _eval_ring(p_c, r_end, u_end, rad_end, 1.0, scale_mult=sc_m, pleat_mult=pm)
        rings.append((uv_u, [bm.verts.new(p) for p in ring_pts]))
        if li <= 2:
            trim_rings_pts.append(ring_pts)

    # Connect all sleeve rings into a single continuous manifold shell
    for i in range(len(rings) - 1):
        u0, r0 = rings[i]
        u1, r1 = rings[i + 1]
        for j in range(radial_segs):
            jn = (j + 1) % radial_segs
            v0, v1 = j / radial_segs, (j + 1) / radial_segs
            f = bm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))
            f.loops[0][uv_layer].uv = (u0, v0)
            f.loops[1][uv_layer].uv = (u1, v0)
            f.loops[2][uv_layer].uv = (u1, v1)
            f.loops[3][uv_layer].uv = (u0, v1)

    # Close shoulder start (buried inside torso) and deep recessed inner cavity back wall
    c_sh = bm.verts.new(pts_b[0] - tangents[0] * 0.01)
    r_sh = rings[0][1]
    for j in range(radial_segs):
        jn = (j + 1) % radial_segs
        f = bm.faces.new((c_sh, r_sh[jn], r_sh[j]))
        for lp in f.loops:
            lp[uv_layer].uv = (0.0, 0.5)

    c_in = bm.verts.new(p_end - t_end * (cavity_depth + 0.01))
    r_in = rings[-1][1]
    for j in range(radial_segs):
        jn = (j + 1) % radial_segs
        f = bm.faces.new((c_in, r_in[j], r_in[jn]))
        for lp in f.loops:
            lp[uv_layer].uv = (1.0, 0.5)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    sleeve_obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(sleeve_obj)
    set_smooth(sleeve_obj, True)

    # Separate moon-white inner cuff silk piping band cleanly hugging the cuff lip (proud +2.5mm!)
    bm_t = bmesh.new()
    uv_t = bm_t.loops.layers.uv.new("UVMap")
    t_steps = [
        (-0.026, 1.028, 0.0),
        (-0.004, 1.032, 0.30),
        ( 0.008, 1.005, 0.52),
        ( 0.008, 0.875, 0.72),
        (-0.022, 0.850, 1.0),
    ]
    t_rings = []
    for d_ax, sc_m, uv_u in t_steps:
        p_c = p_end + t_end * d_ax
        r_pts = _eval_ring(p_c, r_end, u_end, rad_end, 1.0, scale_mult=sc_m, pleat_mult=0.92)
        t_rings.append((uv_u, [bm_t.verts.new(p) for p in r_pts]))
    for i in range(len(t_rings)):
        i_next = (i + 1) % len(t_rings)
        u0, r0 = t_rings[i]
        u1, r1 = t_rings[i_next]
        for j in range(radial_segs):
            jn = (j + 1) % radial_segs
            v0, v1 = j / radial_segs, (j + 1) / radial_segs
            f = bm_t.faces.new((r0[j], r1[j], r1[jn], r0[jn]))
            f.loops[0][uv_t].uv = (u0, v0)
            f.loops[1][uv_t].uv = (u1, v0)
            f.loops[2][uv_t].uv = (u1, v1)
            f.loops[3][uv_t].uv = (u0, v1)
    bmesh.ops.recalc_face_normals(bm_t, faces=bm_t.faces)
    mesh_t = bpy.data.meshes.new(f"{name}_cuff_Mesh")
    bm_t.to_mesh(mesh_t)
    bm_t.free()
    cuff_obj = bpy.data.objects.new(f"{name}_cuff", mesh_t)
    bpy.context.scene.collection.objects.link(cuff_obj)
    set_smooth(cuff_obj, True)

    return sleeve_obj, cuff_obj


def _create_sculpted_head(name, hc_g):
    """
    Create a museum-grade sculpted Ming Daoist sage head (`垂帘含光` serene contemplative expression):
    - Anatomical cranium, cheekbones, refined jawline & chin
    - Recessed eye sockets with sculpted half-closed upper & lower eyelids (`含光内敛`)
    - Integrated noble nose bridge, nose tip & gentle alar wings (NO stuck-on worm nose!)
    - Subtle philtrum & serene meditative closed lips (`唇含道意`)
    Note: In Blender local coordinates before placement, face looks toward `-Y` (glTF `+Z`), `+Z` is up (glTF `+Y`), `±X` is symmetric!
    """
    rx, ry, rz = 0.074, 0.084, 0.098

    def _face_sculpt(p, raw):
        # raw is unit sphere in Blender space:
        # raw.y < 0 is FRONT face (glTF +Z); raw.z > 0 is UP (glTF +Y); raw.x is left/right
        nx, ny, nz = raw.x, raw.y, raw.z
        front = max(0.0, -ny)  # 1 at dead front of face

        # 1. Refined oval jaw & tapering chin (lower front narrows gently like Song/Ming immortal portrait)
        if nz < -0.15:
            t_chin = min(1.0, (-nz - 0.15) / 0.85)
            p.x *= 1.0 - 0.30 * (t_chin ** 1.35)
            # Subtle noble chin protrusion in front
            p.y -= 0.009 * (front ** 2) * math.exp(-((nz + 0.72) / 0.22) ** 2) * math.exp(-(nx / 0.34) ** 2)

        # 2. Gentle brow ridge & serene forehead fullness
        brow_band = math.exp(-((nz - 0.28) / 0.12) ** 2) * math.exp(-(nx / 0.62) ** 2) * (front ** 1.5)
        p.y -= 0.0055 * brow_band

        # 3. Sculpted cheekbones (`颧骨`) softly flanking face
        cheek = math.exp(-((nz + 0.06) / 0.18) ** 2) * math.exp(-((abs(nx) - 0.48) / 0.22) ** 2) * (front ** 1.2)
        p.x += math.copysign(0.0055 * cheek, nx)
        p.y -= 0.0045 * cheek

        # 4. Recessed orbital eye sockets (`眼窝`) + sculpted serene half-closed eyelids (`垂帘含光`)
        if front > 0.35:
            ax = abs(nx)
            # Eye center around |nx| = 0.34, nz = 0.12
            dx_e = (ax - 0.34) / 0.19
            dz_e = (nz - 0.11) / 0.12
            socket = math.exp(-(dx_e * dx_e + dz_e * dz_e))
            p.y += 0.0085 * socket * front  # push inward (+Y in Blender)

            # Upper eyelid gentle convex crescent dome (meditative downward-cast lid!)
            dz_ul = (nz - 0.135) / 0.055
            dx_ul = (ax - 0.34) / 0.145
            upper_lid = math.exp(-(dx_ul * dx_ul + dz_ul * dz_ul))
            p.y -= 0.0062 * upper_lid * front

            # Fine closed/half-closed eyelid crease slit (`闭目微阖线`)
            dz_slit = (nz - 0.088 + 0.012 * ((ax - 0.34) / 0.14) ** 2) / 0.022
            dx_slit = (ax - 0.34) / 0.135
            slit = math.exp(-(dx_slit * dx_slit + dz_slit * dz_slit))
            p.y += 0.0038 * slit * front

            # Subtle lower eyelid cushion
            dz_ll = (nz - 0.052) / 0.042
            lower_lid = math.exp(-(dx_ul * dx_ul + dz_ll * dz_ll))
            p.y -= 0.0032 * lower_lid * front

        # 5. Integrated Noble Nose Bridge, Rounded Tip & Soft Alar Wings (`鼻梁/鼻头`)
        if front > 0.45:
            # Bridge from nz = 0.20 down to tip nz = -0.14
            if -0.24 < nz < 0.26:
                t_n = (0.20 - nz) / 0.34  # 0 at glabella, 1 at nose tip
                t_clamped = max(0.0, min(1.0, t_n))
                bridge_env = math.exp(-((nz - 0.02) / 0.20) ** 2) * math.exp(-(nx / (0.10 + 0.04 * t_clamped)) ** 2)
                tip_env = math.exp(-((nz + 0.14) / 0.072) ** 2) * math.exp(-(nx / 0.125) ** 2)
                nose_proj = 0.0135 * bridge_env * (0.38 + 0.62 * t_clamped) + 0.0155 * tip_env
                p.y -= nose_proj * (front ** 2)
                # Subtle nasal wings (`鼻翼`)
                alar = math.exp(-((nz + 0.15) / 0.052) ** 2) * math.exp(-((abs(nx) - 0.135) / 0.060) ** 2)
                p.y -= 0.0052 * alar * (front ** 2)
                p.x += math.copysign(0.0030 * alar, nx)

        # 6. Philtrum & Serene Closed Daoist Mouth (`唇线`)
        if front > 0.50:
            # Subtle philtrum indentation
            phil = math.exp(-((nz + 0.27) / 0.055) ** 2) * math.exp(-(nx / 0.055) ** 2)
            p.y += 0.0022 * phil * front
            # Upper lip bow
            ulip = math.exp(-((nz + 0.35) / 0.040) ** 2) * math.exp(-(nx / 0.21) ** 2)
            p.y -= 0.0052 * ulip * (front ** 2)
            # Gentle mouth line groove (very faint calm smile at corners)
            smile_z = -0.395 + 0.014 * min(1.0, (abs(nx) / 0.20) ** 2)
            ml = math.exp(-((nz - smile_z) / 0.018) ** 2) * math.exp(-(nx / 0.20) ** 2)
            p.y += 0.0038 * ml * (front ** 2)
            # Lower lip cushion
            llip = math.exp(-((nz + 0.44) / 0.042) ** 2) * math.exp(-(nx / 0.18) ** 2)
            p.y -= 0.0046 * llip * (front ** 2)

        return p

    return create_ellipsoid(
        name, (rx, ry, rz), loc=g2b(hc_g),
        segs=44, rings=30, deform_fn=_face_sculpt, smooth=True
    )


def _create_lotus_petal(name, center_b, angle_z, radius_out=0.046, height=0.048, width=0.025):
    """
    Create a single graceful Ming sculpted upward-cupped pointed lotus crown petal (`仰莲瓣`)
    with central ridge and curling delicate tip — replaces primitive stubby gold eggs!
    """
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    n_u = 8   # bottom to pointed tip
    n_v = 7   # across petal width
    grid = []
    ca, sa = math.cos(angle_z), math.sin(angle_z)
    r_dir = Vector((ca, sa, 0.0))      # outward radial
    t_dir = Vector((-sa, ca, 0.0))     # tangential width
    z_dir = Vector((0.0, 0.0, 1.0))

    for i in range(n_u):
        u = i / (n_u - 1)  # 0 at base, 1 at pointed tip
        # Graceful almond lotus-petal silhouette tapering sharply to tip
        w_u = width * (math.sin(u * math.pi) ** 0.72) * (1.0 - 0.18 * u)
        # Cupped radial curve: hugs crown base, flares gently at waist, curls slightly inward at tip
        rad_curve = radius_out + 0.006 * math.sin(u * math.pi) - 0.009 * (u ** 2.2)
        z_u = u * height
        row = []
        for j in range(n_v):
            v = (j / (n_v - 1)) * 2.0 - 1.0  # [-1, 1]
            # Cupped cross-section with central keel ridge
            cup = -0.0035 * (v * v) + 0.0022 * (1.0 - abs(v)) * math.sin(u * math.pi)
            pos = center_b + r_dir * (rad_curve + cup) + t_dir * (v * w_u * 0.5) + z_dir * z_u
            row.append(bm.verts.new(pos))
        grid.append((u, row))

    for i in range(n_u - 1):
        u0, r0 = grid[i]
        u1, r1 = grid[i + 1]
        for j in range(n_v - 1):
            v0, v1 = j / (n_v - 1), (j + 1) / (n_v - 1)
            f = bm.faces.new((r0[j], r0[j + 1], r1[j + 1], r1[j]))
            f.loops[0][uv_layer].uv = (u0, v0)
            f.loops[1][uv_layer].uv = (u0, v1)
            f.loops[2][uv_layer].uv = (u1, v1)
            f.loops[3][uv_layer].uv = (u1, v0)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    sol = obj.modifiers.new("Solidify", 'SOLIDIFY')
    sol.thickness = 0.0045
    sol.offset = 0.0
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=sol.name)
    set_smooth(obj, True)
    return obj


def build_sculptural_taiji_master():
    """
    Museum Fine-Art Daoist Taiji Master (`Master_Figure` + `Master_Sashes` + `Taiji_Qi_Ribbons`)
    + Ming openwork gilded lotus crown, Ruyi hairpin & jade-ring belt clasp (`gilt_parts`).
    """
    fig_tagged = []   # (obj, tag) in {'robe', 'collar_trim', 'skin', 'hair', 'beard', 'boots', 'cavity'}
    sash_parts = []
    qi_parts = []
    gilt_parts = []

    y0 = 0.560  # Standing firmly on cliff_stance_pad top (y = 0.562 -> 2mm grounded seat!)

    # 1. Grounded Ming Daoist Cloud-Boots (`云履`) in dynamic Taiji bow-stance (`弓步`)
    def _boot_deform(p, raw):
        if raw.z < -0.25:
            p.z = -0.028  # Flat grounded cloth sole (`千层底`)
        if raw.y < -0.45:
            p.z += 0.012 * ((-raw.y - 0.45) / 0.55) ** 1.4  # Subtle Ming upturned cloud toe
        return p

    fig_tagged.append((create_ellipsoid("boot_L", (0.056, 0.105, 0.042), loc=g2b(-0.13, y0 + 0.028, 0.095), rot=(0, 0, -0.24), segs=20, rings=12, deform_fn=_boot_deform), "boots"))
    fig_tagged.append((create_ellipsoid("boot_R", (0.056, 0.105, 0.042), loc=g2b(0.16, y0 + 0.028, -0.055), rot=(0, 0, 0.40), segs=20, rings=12, deform_fn=_boot_deform), "boots"))

    # 2. Sweeping Wind-Draped Lower Daoist Robe Skirt (`吴带当风` — smooth vertical drapery, ZERO dark horizontal bands!)
    y_waist = y0 + 0.545
    rx_waist, rz_waist = 0.132, 0.102

    skirt_ctrl = [
        (0.01, y0 + 0.018, 0.020),
        (0.00, y0 + 0.180, 0.018),
        (0.015, y0 + 0.365, 0.010),
        (0.025, y_waist,   0.005),
    ]
    skirt_pts_b = catmull_rom([g2b(p) for p in skirt_ctrl], samples_per_seg=10)

    def _skirt_rad(u):
        # Graceful smooth bell flare from hem (u=0) up to cinched Daoist waist (u=1)
        # At u=1.0 -> exact (rx_waist, rz_waist) so waist belt hugs cleanly!
        flare = (1.0 - u) ** 1.15
        rx = rx_waist + 0.150 * flare
        rz = rz_waist + 0.118 * flare
        return (rx, rz)

    def _skirt_folds(u, th):
        # Deep architectural drapery folds near hem tapering smoothly to zero right at the cinched belt!
        env = ((1.0 - u) ** 1.25) * math.sin(min(1.0, (1.0 - u) * 1.15) * math.pi * 0.5)
        pleat = 0.105 * math.sin(th * 7.0 + u * 1.4) * env + 0.048 * math.cos(th * 11.0 - u * 1.0) * env
        # Gentle mountain-breeze trail sweeping hem toward -X (viewer-left)
        wind_x = -0.15 * ((1.0 - u) ** 1.35) * max(0.0, -math.cos(th))
        return (math.cos(th) * (1.0 + pleat) + wind_x, math.sin(th) * (1.0 + pleat))

    # Build skirt explicitly in world-horizontal rings so th=0 is ALWAYS +X and th=pi/2 is ALWAYS +Z_gltf!
    def _build_vertical_loft(vname, pts_b, rad_fn, prof_fn, radial_segs=48, cap_bot=True, cap_top=True):
        bm = bmesh.new()
        uv_layer = bm.loops.layers.uv.new("UVMap")
        rings = []
        n_p = len(pts_b)
        for i in range(n_p):
            u = i / max(1, n_p - 1)
            rx, rz = rad_fn(u)
            cx, cy_b, cz_b = pts_b[i].x, pts_b[i].y, pts_b[i].z
            ring = []
            for j in range(radial_segs):
                th = (2.0 * math.pi * j) / radial_segs
                px_m, pz_m = prof_fn(u, th)
                # Note: Blender Y = -glTF Z!
                gx = cx + rx * px_m
                gz_g = (-cy_b) + rz * pz_m
                ring.append(bm.verts.new(Vector((gx, -gz_g, cz_b))))
            rings.append((u, ring))
        for i in range(n_p - 1):
            u0, r0 = rings[i]
            u1, r1 = rings[i + 1]
            for j in range(radial_segs):
                jn = (j + 1) % radial_segs
                v0, v1 = j / radial_segs, (j + 1) / radial_segs
                f = bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
                f.loops[0][uv_layer].uv = (v0, u0)
                f.loops[1][uv_layer].uv = (v1, u0)
                f.loops[2][uv_layer].uv = (v1, u1)
                f.loops[3][uv_layer].uv = (v0, u1)
        if cap_bot:
            cb = bm.verts.new(pts_b[0] + Vector((0, 0, 0.012)))
            r0 = rings[0][1]
            for j in range(radial_segs):
                jn = (j + 1) % radial_segs
                f = bm.faces.new((cb, r0[jn], r0[j]))
                for lp in f.loops:
                    lp[uv_layer].uv = (0.5, 0.0)
        if cap_top:
            ct = bm.verts.new(pts_b[-1])
            r1 = rings[-1][1]
            for j in range(radial_segs):
                jn = (j + 1) % radial_segs
                f = bm.faces.new((ct, r1[j], r1[jn]))
                for lp in f.loops:
                    lp[uv_layer].uv = (0.5, 1.0)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        mesh = bpy.data.meshes.new(f"{vname}_Mesh")
        bm.to_mesh(mesh)
        bm.free()
        obj = bpy.data.objects.new(vname, mesh)
        bpy.context.scene.collection.objects.link(obj)
        set_smooth(obj, True)
        return obj

    fig_tagged.append((_build_vertical_loft("master_skirt", skirt_pts_b, _skirt_rad, _skirt_folds, radial_segs=48), "robe"))

    # 3. Sculpted Upper Daoist Torso (`道袍上身`) — deterministic parametric surface so collar hugs cleanly!
    torso_y_min = y_waist - 0.02
    torso_y_max = y0 + 0.965

    def _torso_center_and_radii(u):
        # u=0 at waist, u=1 at collar base
        gy = torso_y_min + u * (torso_y_max - torso_y_min)
        gx = 0.025 + 0.012 * math.sin(u * math.pi)
        gz = 0.005 + 0.016 * math.sin(u * math.pi * 0.85)
        # Broad dignified shoulders peaking around u=0.72, tapering cleanly to neck at u=1.0
        sh_curve = math.sin(u * math.pi * 0.90) ** 0.85
        neck_taper = (max(0.0, (u - 0.78) / 0.22)) ** 1.6
        rx = rx_waist * 0.96 + 0.062 * sh_curve - 0.072 * neck_taper
        rz = rz_waist * 0.96 + 0.024 * sh_curve - 0.044 * neck_taper
        return gx, gy, gz, rx, rz

    def _torso_fold(u, th):
        # Subtle tailored chest & back folds (kept clean in front so cross-collar seats flush!)
        front_calm = 1.0 - 0.65 * max(0.0, math.sin(th))
        f = 0.032 * front_calm * math.sin(th * 6.0 + u * 2.5) * math.sin(u * math.pi)
        return (math.cos(th) * (1.0 + f), math.sin(th) * (1.0 + f))

    n_torso = 24
    torso_pts_b = []
    torso_rads = []
    for i in range(n_torso):
        u = i / (n_torso - 1)
        gx, gy, gz, rx, rz = _torso_center_and_radii(u)
        torso_pts_b.append(g2b(gx, gy, gz))
        torso_rads.append((rx, rz))

    fig_tagged.append((_build_vertical_loft(
        "master_torso", torso_pts_b,
        lambda u: torso_rads[min(n_torso - 1, int(round(u * (n_torso - 1))))],
        _torso_fold, radial_segs=40
    ), "robe"))

    def _torso_surface_g(u, th, extra_out=0.012):
        """Exact glTF point seated proudly on the torso surface by `extra_out` meters."""
        gx, gy, gz, rx, rz = _torso_center_and_radii(u)
        px_m, pz_m = _torso_fold(u, th)
        nx = math.cos(th)
        nz = math.sin(th)
        return Vector((
            gx + rx * px_m + nx * extra_out,
            gy,
            gz + rz * pz_m + nz * extra_out,
        ))

    # 3b. AUTHENTIC Ming Daoist Cross-Collar (`交领右衽` — unmistakable `y`-shaped lapel!)
    # Coordinate reminder (front view):
    #   +X = viewer-RIGHT = wearer's LEFT shoulder
    #   -X = viewer-LEFT  = wearer's RIGHT shoulder
    #   th = pi/2 (+Z) is dead front of chest; th = -pi/2 (-Z) is back of neck!
    #   th = 0 is +X (wearer's LEFT); th = pi is -X (wearer's RIGHT)!
    # Authentic `右衽` (`y` shape from front):
    #   - Wearer's LEFT lapel (starts +X / viewer-right) sweeps DOWN-LEFT (`/`) OVER the chest to -X waist!
    #   - Wearer's RIGHT lapel (starts -X / viewer-left) sweeps DOWN-RIGHT (`\`) UNDERNEATH to center crossing!
    def _build_collar_band(cname, spec_u_th_off, width_fn, thick=0.011):
        pts_g = [_torso_surface_g(u, th, off) for (u, th, off) in spec_u_th_off]
        pts_b = catmull_rom([g2b(p) for p in pts_g], samples_per_seg=6)
        # Orient ribbon broad face tangent to chest surface (normal = radial outward!)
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
            # Outward chest normal from torso spine axis at this Z height
            p_g = b2g(p_b)
            u_t = max(0.0, min(1.0, (p_g.y - torso_y_min) / (torso_y_max - torso_y_min)))
            gx_c, gy_c, gz_c, _, _ = _torso_center_and_radii(u_t)
            out_b = (p_b - g2b(gx_c, p_g.y, gz_c))
            out_b.z *= 0.25  # keep mostly horizontal outward from torso
            out_b = (out_b - t * out_b.dot(t))
            out_b = out_b.normalized() if out_b.length > 1e-6 else Vector((0, -1, 0))
            side_b = t.cross(out_b).normalized()
            w = float(width_fn(u_l) if callable(width_fn) else width_fn)
            ring = []
            for pw, pt in prof:
                pos = p_b + side_b * (pw * w * 0.5) + out_b * (pt * thick * 0.5)
                ring.append(bm.verts.new(pos))
            rings.append((u_l, ring))
        for i in range(n - 1):
            u0, r0 = rings[i]
            u1, r1 = rings[i + 1]
            for j in range(n_p):
                jn = (j + 1) % n_p
                v0, v1 = j / n_p, (j + 1) / n_p
                f = bm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))
                f.loops[0][uv_layer].uv = (u0, v0)
                f.loops[1][uv_layer].uv = (u1, v0)
                f.loops[2][uv_layer].uv = (u1, v1)
                f.loops[3][uv_layer].uv = (u0, v1)
        # Cap ends cleanly
        for end_idx, sign in ((0, -1.0), (-1, 1.0)):
            r_e = rings[end_idx][1]
            c_e = bm.verts.new(pts_b[end_idx])
            for j in range(n_p):
                jn = (j + 1) % n_p
                tri = (c_e, r_e[jn], r_e[j]) if sign < 0 else (c_e, r_e[j], r_e[jn])
                f = bm.faces.new(tri)
                for lp in f.loops:
                    lp[uv_layer].uv = (0.0 if sign < 0 else 1.0, 0.5)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        mesh = bpy.data.meshes.new(f"{cname}_Mesh")
        bm.to_mesh(mesh)
        bm.free()
        obj = bpy.data.objects.new(cname, mesh)
        bpy.context.scene.collection.objects.link(obj)
        set_smooth(obj, True)
        return obj

    # (A) Crisp Moon-White Inner Under-Robe Collar (`中衣白领`) — `\` short inner side (viewer-left -X)
    # Kept neatly closer to the neck & slightly recessed behind the outer lapel so a razor-clean white
    # silk border peeks out smoothly inside the `y`-shaped celadon lapel with zero notch/z-kiss!
    inner_right_spec = [
        (0.98, -math.pi * 0.50, 0.007),  # Back of neck
        (0.96,  math.pi * 1.12, 0.008),  # Left-back neck (viewer-left)
        (0.93,  math.pi * 0.80, 0.009),  # Inner viewer-left collarbone
        (0.77,  math.pi * 0.62, 0.009),  # Sweeping down-right (`\`) inside outer lapel
        (0.61,  math.pi * 0.48, 0.007),  # Tucks cleanly behind outer lapel at sternum
    ]
    fig_tagged.append((_build_collar_band("collar_inner_under", inner_right_spec, lambda u: 0.018 * (0.95 - 0.15 * u), thick=0.009), "collar_trim"))

    # (B) Crisp Moon-White Inner Under-Robe Collar (`中衣白领`) — `/` long inner edge (viewer-right +X -> center)
    inner_left_spec = [
        (0.98, -math.pi * 0.50, 0.008),  # Back of neck
        (0.96, -math.pi * 0.12, 0.009),  # Right-back neck (viewer-right)
        (0.93,  math.pi * 0.20, 0.010),  # Inner viewer-right collarbone
        (0.77,  math.pi * 0.39, 0.011),  # Sweeping down-left (`/`) cleanly along inner lapel edge
        (0.57,  math.pi * 0.56, 0.011),  # Crossing cleanly over under-collar
        (0.36,  math.pi * 0.70, 0.009),  # Tucks smoothly beneath outer celadon lapel
    ]
    fig_tagged.append((_build_collar_band("collar_inner_over", inner_left_spec, lambda u: 0.020 * (1.0 - 0.15 * u), thick=0.010), "collar_trim"))

    # (C) Outer Sculpted Celadon-Bordered Lapel Trim (`青黛外襟领缘`) framing outside of white inner collar!
    outer_under_spec = [
        (0.92,  math.pi * 0.96, 0.012),
        (0.83,  math.pi * 0.78, 0.014),
        (0.70,  math.pi * 0.63, 0.013),
        (0.56,  math.pi * 0.51, 0.010),
    ]
    outer_over_spec = [
        (0.92,  math.pi * 0.04, 0.014),  # Viewer-right neck (+X) — cleanly outside white inner collar!
        (0.81,  math.pi * 0.24, 0.018),  # Proud outer lapel edge (`/`)
        (0.63,  math.pi * 0.44, 0.020),  # Clearly overlapping front of sternum!
        (0.42,  math.pi * 0.64, 0.019),  # Sweeping down-left toward wearer's right rib (-X)
        (0.20,  math.pi * 0.79, 0.016),
        (0.04,  math.pi * 0.88, 0.012),  # Tucks cleanly under waist belt!
    ]
    fig_tagged.append((_build_collar_band("lapel_outer_under", outer_under_spec, lambda u: 0.032, thick=0.013), "robe"))
    fig_tagged.append((_build_collar_band("lapel_outer_over",  outer_over_spec,  lambda u: 0.036 * (1.0 - 0.08 * u), thick=0.015), "robe"))

    # 4. TRULY HOLLOW Wide Ming Daoist Sleeves (`真·中空广袖`) + Inner Forearms + Sculpted Taiji Palms!
    def _sleeve_drape(u, sa):
        # Natural gravity hang on lower hemisphere (sa < 0), peaking near cuff!
        hang_env = math.sin(min(1.0, u * 0.92 + 0.08) * math.pi * 0.72)
        return 1.0 + 1.42 * max(0.0, -sa) * hang_env

    # Wearer's LEFT arm (viewer-RIGHT, +X): High Cloud-Hand (`高位云手`) sweeping gracefully up & outward
    arm_R_pts = catmull_rom([
        Vector((0.145, y0 + 0.84, 0.015)),
        Vector((0.290, y0 + 0.81, 0.075)),
        Vector((0.415, y0 + 0.88, 0.145)),
        Vector((0.495, y0 + 0.985, 0.185)),
    ], samples_per_seg=8)
    slv_R, cuff_R = _create_hollow_sleeve(
        "sleeve_R", arm_R_pts,
        rad_fn=lambda u: 0.072 + 0.036 * (u ** 0.85),
        drape_fn=_sleeve_drape, radial_segs=28, cuff_thick=0.011, cavity_depth=0.14
    )
    fig_tagged.append((slv_R, "robe"))
    fig_tagged.append((cuff_R, "collar_trim"))

    # Wearer's RIGHT arm (viewer-LEFT, -X): Graceful Forward Ward-Off (`掤手`) poised in front of chest
    arm_L_pts = catmull_rom([
        Vector((-0.115, y0 + 0.84, 0.015)),
        Vector((-0.255, y0 + 0.75, 0.105)),
        Vector((-0.235, y0 + 0.70, 0.245)),
        Vector((-0.125, y0 + 0.73, 0.315)),
    ], samples_per_seg=8)
    slv_L, cuff_L = _create_hollow_sleeve(
        "sleeve_L", arm_L_pts,
        rad_fn=lambda u: 0.070 + 0.032 * (u ** 0.85),
        drape_fn=_sleeve_drape, radial_segs=28, cuff_thick=0.010, cavity_depth=0.13
    )
    fig_tagged.append((slv_L, "robe"))
    fig_tagged.append((cuff_L, "collar_trim"))

    # Expressive Sculpted Taiji Open Hands (`太极坐腕舒指`) emerging from deep inside the hollow sleeves!
    def _build_taiji_hand(prefix, cuff_end_g, cuff_dir_g, palm_fwd_g, palm_up_g, handedness=1.0):
        c_dir = cuff_dir_g.normalized()
        f = palm_fwd_g.normalized()
        u = (palm_up_g - f * palm_up_g.dot(f)).normalized()
        s = f.cross(u).normalized() * handedness  # thumb side is -s, pinky side is +s

        # Narrow inner white under-sleeve cuff (`小袖`) & sculpted wrist emerging from hollow sleeve cavity!
        inner_cuff_pts = [g2b(cuff_end_g - c_dir * 0.095), g2b(cuff_end_g - c_dir * 0.025)]
        fig_tagged.append((create_lofted_tube(f"{prefix}_inner_cuff", inner_cuff_pts, radius_fn=lambda t: 0.032 * (1.0 - 0.12 * t), radial_segs=14), "collar_trim"))

        wrist_g = cuff_end_g + c_dir * 0.010
        forearm_pts = [g2b(cuff_end_g - c_dir * 0.045), g2b(wrist_g), g2b(wrist_g + f * 0.020)]
        fig_tagged.append((create_lofted_tube(f"{prefix}_wrist", forearm_pts, radius_fn=lambda t: 0.024 * (1.0 - 0.12 * t), radial_segs=14), "skin"))

        # Oriented sculpted palm (`掌`)
        palm_c = wrist_g + f * 0.046
        # Build explicit orientation matrix from (s, f, u) in Blender coordinates
        sb = (g2b(palm_c + s) - g2b(palm_c)).normalized()
        fb = (g2b(palm_c + f) - g2b(palm_c)).normalized()
        ub = sb.cross(fb).normalized()
        fb = ub.cross(sb).normalized()
        rot_m = Matrix((sb, fb, ub)).transposed().to_euler()
        fig_tagged.append((create_ellipsoid(
            f"{prefix}_palm", (0.034, 0.042, 0.014),
            loc=g2b(palm_c), rot=rot_m, segs=18, rings=12
        ), "skin"))

        # 4 graceful articulated curved Taiji fingers (`食/中/无名/小指`)
        finger_specs = [
            (-0.022, 0.052, 0.012, 0.020, 0.0076),  # Index
            (-0.007, 0.058, 0.014, 0.024, 0.0078),  # Middle (tallest)
            ( 0.008, 0.053, 0.013, 0.022, 0.0074),  # Ring
            ( 0.023, 0.042, 0.015, 0.026, 0.0066),  # Pinky (gracefully poised)
        ]
        for fi, (off_s, f_len, lift1, lift2, r0) in enumerate(finger_specs):
            p0 = palm_c + s * off_s + f * 0.026
            p1 = p0 + f * (f_len * 0.45) + u * lift1
            p2 = p0 + f * (f_len * 0.80) + u * lift2
            p3 = p0 + f * f_len + u * (lift2 + 0.005)
            f_pts = catmull_rom([g2b(p0), g2b(p1), g2b(p2), g2b(p3)], samples_per_seg=4)
            fig_tagged.append((create_lofted_tube(
                f"{prefix}_f{fi}", f_pts,
                radius_fn=lambda t, _r=r0: _r * (1.0 - 0.42 * t), radial_segs=10
            ), "skin"))

        # Opposable sculpted thumb (`拇指`)
        t0 = palm_c - s * 0.024 + f * 0.004
        t1 = t0 - s * 0.018 + f * 0.022 + u * 0.010
        t2 = t1 - s * 0.012 + f * 0.022 + u * 0.014
        t_pts = catmull_rom([g2b(t0), g2b(t1), g2b(t2)], samples_per_seg=4)
        fig_tagged.append((create_lofted_tube(f"{prefix}_thumb", t_pts, radius_fn=lambda t: 0.0092 * (1.0 - 0.36 * t), radial_segs=10), "skin"))

    _build_taiji_hand(
        "hand_R",
        cuff_end_g=Vector((0.495, y0 + 0.985, 0.185)),
        cuff_dir_g=Vector((0.60, 0.72, 0.34)),
        palm_fwd_g=Vector((0.36, 0.88, 0.30)),
        palm_up_g=Vector((-0.38, 0.36, 0.85)),
        handedness=1.0,
    )
    _build_taiji_hand(
        "hand_L",
        cuff_end_g=Vector((-0.125, y0 + 0.73, 0.315)),
        cuff_dir_g=Vector((0.78, 0.22, 0.58)),
        palm_fwd_g=Vector((0.72, 0.24, 0.65)),
        palm_up_g=Vector((-0.10, 0.94, -0.32)),
        handedness=-1.0,
    )

    # 5. Dignified Sculpted Immortal Head, Serene Face, Multi-Strand Beard & Openwork Ming Lotus Crown!
    hc = Vector((0.025, y0 + 1.075, 0.025))
    fig_tagged.append((create_lofted_tube(
        "master_neck",
        [g2b(0.025, y0 + 0.935, 0.015), g2b(0.025, y0 + 1.025, 0.022)],
        radius_fn=lambda u: 0.046 * (1.06 - 0.12 * u), radial_segs=18
    ), "skin"))

    # Custom anatomically sculpted sage head (with recessed sockets, half-closed eyelids, integrated nose & calm lips!)
    fig_tagged.append((_create_sculpted_head("master_head", hc), "skin"))

    # Sculpted auspicious immortal ears (`长耳垂`) & gracefully arched tapered eyebrows (`仙眉`)
    def _ear_deform(p, raw):
        if raw.z < -0.2:
            p.z *= 1.25  # Elongated auspicious Daoist earlobe
        return p

    for sx in (-1, 1):
        fig_tagged.append((create_ellipsoid(
            f"ear_{sx}", (0.013, 0.020, 0.036),
            loc=g2b(hc + Vector((sx * 0.072, -0.008, -0.006))),
            rot=(0.0, sx * -0.15, sx * 0.22), segs=14, rings=10, deform_fn=_ear_deform
        ), "skin"))
        # Tapered silver sage eyebrows seated cleanly ABOVE the upper eyelids (`眉宇舒展`)
        brow_pts = catmull_rom([
            g2b(hc + Vector((sx * 0.011, 0.035, 0.079))),
            g2b(hc + Vector((sx * 0.028, 0.041, 0.075))),
            g2b(hc + Vector((sx * 0.046, 0.037, 0.066))),
            g2b(hc + Vector((sx * 0.058, 0.029, 0.055))),
        ], samples_per_seg=4)
        fig_tagged.append((create_lofted_tube(
            f"brow_{sx}", brow_pts,
            radius_fn=lambda u: 0.0042 * (0.60 + 0.55 * math.sin(u * math.pi)) * (1.0 - 0.55 * u),
            radial_segs=8
        ), "brow"))

    # Unified Museum-Sculpted Flowing Immortal Beard (`明代铜像连体丝缕仙髯` — ZERO detached squid tentacles!)
    def _build_sculpted_beard(bname, hc_v):
        bm = bmesh.new()
        uv_layer = bm.loops.layers.uv.new("UVMap")
        n_u = 22  # chin root down to wispy curved tip
        n_v = 24  # wrap-around sculpted fluted cross-section
        rings = []
        length = 0.225
        for i in range(n_u):
            u = i / (n_u - 1)
            # Graceful wind-swept S-curve drifting gently left (-X) and clearing outer collar cleanly
            cx = hc_v.x - 0.046 * (u ** 1.35) + 0.008 * math.sin(u * math.pi * 1.4)
            cy = hc_v.y - 0.056 - length * u
            cz = hc_v.z + 0.068 + 0.034 * math.sin(u * math.pi * 0.85) + 0.014 * u
            # Broad sculpted beard mantle near jaw tapering smoothly to a refined Daoist point!
            w_x = (0.046 * (1.0 - 0.86 * (u ** 1.25)) + 0.004) * (0.85 + 0.25 * math.sin(min(1.0, u * 2.2) * math.pi * 0.5))
            t_z = 0.020 * (1.0 - 0.78 * (u ** 1.1)) + 0.003
            ring = []
            for j in range(n_v):
                th = (2.0 * math.pi * j) / n_v
                ca, sa = math.cos(th), math.sin(th)
                # Carved Ming bronze-sculpture flowing hair-strand flutes along front face!
                front_w = max(0.0, sa)
                flute = (0.22 * math.sin(ca * 16.0 + u * 2.0) + 0.11 * math.cos(ca * 26.0 - u * 1.4)) * front_w * (0.35 + 0.65 * math.sin(u * math.pi))
                # Gentle arched U-wrap hugging the chin at top, flattening into a sweeping sculpted drape below
                z_bow = -0.012 * (ca * ca) * (1.0 - 0.65 * u)
                px = cx + ca * w_x
                pz = cz + sa * t_z * (1.0 + flute) + z_bow
                py = cy - 0.012 * (1.0 - abs(ca)) * (u ** 1.5)  # central tip extends gracefully longest
                ring.append(bm.verts.new(g2b(px, py, pz)))
            rings.append((u, ring))
        for i in range(n_u - 1):
            u0, r0 = rings[i]
            u1, r1 = rings[i + 1]
            for j in range(n_v):
                jn = (j + 1) % n_v
                v0, v1 = j / n_v, (j + 1) / n_v
                f = bm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))
                f.loops[0][uv_layer].uv = (v0, u0)
                f.loops[1][uv_layer].uv = (v0, u1)
                f.loops[2][uv_layer].uv = (v1, u1)
                f.loops[3][uv_layer].uv = (v1, u0)
        # Clean closed root (tucked inside lower jaw) and sharp wispy beard point!
        c_top = bm.verts.new(g2b(hc_v.x, hc_v.y - 0.044, hc_v.z + 0.056))
        for j in range(n_v):
            jn = (j + 1) % n_v
            f = bm.faces.new((c_top, rings[0][1][jn], rings[0][1][j]))
            for lp in f.loops:
                lp[uv_layer].uv = (0.5, 0.0)
        c_tip = bm.verts.new(g2b(hc_v.x - 0.050, hc_v.y - 0.056 - length - 0.016, hc_v.z + 0.088))
        for j in range(n_v):
            jn = (j + 1) % n_v
            f = bm.faces.new((c_tip, rings[-1][1][j], rings[-1][1][jn]))
            for lp in f.loops:
                lp[uv_layer].uv = (0.5, 1.0)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        mesh = bpy.data.meshes.new(f"{bname}_Mesh")
        bm.to_mesh(mesh)
        bm.free()
        obj = bpy.data.objects.new(bname, mesh)
        bpy.context.scene.collection.objects.link(obj)
        set_smooth(obj, True)
        return obj

    def _beard_prof(u, th):
        flute = 0.09 * math.sin(th * 5.0)
        return (math.cos(th) * (1.15 + flute), math.sin(th) * (0.72 + flute))

    fig_tagged.append((_build_sculpted_beard("beard_main", hc), "beard"))
    # Two delicate flowing breeze-swept side wisps nestled smoothly along the main beard flanks
    for bi, (ox, drift_x, blen) in enumerate([(-0.036, -0.078, 0.165), (0.034, -0.022, 0.150)]):
        w_pts = catmull_rom([
            g2b(hc + Vector((ox, -0.056, 0.056))),
            g2b(hc + Vector((ox + drift_x * 0.35, -0.056 - blen * 0.42, 0.072))),
            g2b(hc + Vector((ox + drift_x,        -0.056 - blen,        0.074))),
        ], samples_per_seg=5)
        fig_tagged.append((create_lofted_tube(
            f"beard_wisp_{bi}", w_pts,
            radius_fn=lambda u: 0.0085 * ((1.0 - 0.85 * u) ** 0.85) + 0.0018,
            radial_segs=10, profile_fn=_beard_prof
        ), "beard"))

    # Refined Sweeping Daoist Mustache (`八字长须`) parting smoothly beneath nose to reveal calm lower lip!
    for sx in (-1, 1):
        m_pts = catmull_rom([
            g2b(hc + Vector((sx * 0.006, -0.028, 0.083))),
            g2b(hc + Vector((sx * 0.022, -0.032, 0.082))),
            g2b(hc + Vector((sx * 0.040, -0.048, 0.072))),
            g2b(hc + Vector((sx * 0.052, -0.084, 0.058))),
        ], samples_per_seg=5)
        fig_tagged.append((create_lofted_tube(
            f"stache_{sx}", m_pts,
            radius_fn=lambda u: 0.0068 * (0.75 + 0.35 * math.sin(u * math.pi)) * (1.0 - 0.62 * u) + 0.0016,
            radial_segs=10, profile_fn=_beard_prof
        ), "beard"))

    # Sculpted Hairline Cap, Sideburns (`鬓角`), Topknot Bun (`道髻`) & 5 Wind-Swept Back Hair Locks
    fig_tagged.append((create_ellipsoid("hair_cap", (0.078, 0.088, 0.084), loc=g2b(hc + Vector((0, 0.025, -0.016))), segs=26, rings=16), "hair"))
    fig_tagged.append((create_ellipsoid("hair_bun", (0.038, 0.038, 0.044), loc=g2b(hc + Vector((0, 0.120, -0.014))), segs=20, rings=14), "hair"))
    for sx in (-1, 1):
        sb_pts = [g2b(hc + Vector((sx * 0.064, 0.022, 0.016))), g2b(hc + Vector((sx * 0.065, -0.016, 0.012))), g2b(hc + Vector((sx * 0.058, -0.046, 0.024)))]
        fig_tagged.append((create_lofted_tube(f"sideburn_{sx}", sb_pts, radius_fn=lambda u: 0.010 * (1.0 - 0.45 * u), radial_segs=8), "hair"))
    for hi, (ox, oz_off, hlen) in enumerate([(-0.048, -0.068, 0.24), (-0.024, -0.074, 0.27), (0.0, -0.076, 0.29), (0.024, -0.074, 0.26), (0.048, -0.068, 0.23)]):
        h_pts = catmull_rom([
            g2b(hc + Vector((ox, 0.020, oz_off))),
            g2b(hc + Vector((ox - 0.035, -hlen * 0.42, oz_off - 0.042))),
            g2b(hc + Vector((ox - 0.095, -hlen,        oz_off - 0.068))),
        ], samples_per_seg=6)
        fig_tagged.append((create_lofted_tube(
            f"hair_lock_{hi}", h_pts,
            radius_fn=lambda u: 0.018 * (1.0 - 0.74 * u) + 0.003,
            radial_segs=10, profile_fn=_beard_prof
        ), "hair"))

    # Authentic Ming Openwork Gilded Lotus Daoist Crown (`明代鎏金仰莲束发冠`) + Ruyi Hairpin (`如意横簪`)
    crown_base_b = g2b(hc + Vector((0, 0.100, -0.014)))
    # Sculpted curved crown base collar band (NOT a tin can!)
    crown_prof = [
        (0.043, 0.000),
        (0.047, 0.005),
        (0.044, 0.012),
        (0.041, 0.018),
    ]
    gilt_parts.append(create_lathe("daoist_crown_band", crown_prof, segments=28, loc=crown_base_b, cap_bottom=True, cap_top=True, smooth=True))
    # 8 sculpted upward-cupped pointed Ming lotus petals cradling the hair bun
    for pk in range(8):
        pa = (2.0 * math.pi * pk) / 8.0
        gilt_parts.append(_create_lotus_petal(
            f"crown_petal_{pk}", crown_base_b + Vector((0, 0, 0.008)),
            angle_z=pa, radius_out=0.043, height=0.046, width=0.024
        ))
    # Front crown lotus pearl jewel (`冠前宝珠`)
    gilt_parts.append(create_ellipsoid("crown_jewel", (0.009, 0.007, 0.011), loc=g2b(hc + Vector((0, 0.125, 0.034))), segs=12, rings=8))

    # Transverse Daoist Hairpin (`横簪`) with delicate sculpted Ruyi cloud finials (`如意簪头`)
    pin_y = hc.y + 0.128
    pin_z = hc.z - 0.014
    pin_pts = [g2b(hc.x - 0.092, pin_y, pin_z), g2b(hc.x + 0.092, pin_y, pin_z)]
    gilt_parts.append(create_lofted_tube("daoist_hairpin", pin_pts, radius_fn=lambda u: 0.0055, radial_segs=12))
    for sx in (-1, 1):
        fin_pts = catmull_rom([
            g2b(hc.x + sx * 0.088, pin_y,         pin_z),
            g2b(hc.x + sx * 0.102, pin_y + 0.010, pin_z),
            g2b(hc.x + sx * 0.108, pin_y + 0.002, pin_z + 0.008),
            g2b(hc.x + sx * 0.098, pin_y - 0.007, pin_z + 0.004),
        ], samples_per_seg=5)
        gilt_parts.append(create_lofted_tube(f"pin_ruyi_{sx}", fin_pts, radius_fn=lambda u: 0.0075 * (1.0 - 0.35 * u), radial_segs=10))

    # 6. Seamless Closed Daoist Waist Belt + Gilded Jade-Ring Clasp + ZERO-CLIP Billowing Silk Sash Ribbons (`Master_Sashes`)!
    # True periodic elliptical torus belt wrapping smoothly around the cinched waist (ZERO hip seam!)
    def _build_seamless_belt(bname, cx, cy_g, cz_g, rx_m, rz_m, r_w=0.017, r_h=0.025, segs_maj=44, segs_min=14):
        bm = bmesh.new()
        uv_layer = bm.loops.layers.uv.new("UVMap")
        rings = []
        for i in range(segs_maj):
            u = i / segs_maj
            a = u * 2.0 * math.pi
            ca, sa = math.cos(a), math.sin(a)
            # Outward horizontal unit normal to ellipse
            nx_e, nz_e = ca / rx_m, sa / rz_m
            nl = math.hypot(nx_e, nz_e)
            nx_e, nz_e = nx_e / nl, nz_e / nl
            ring = []
            for j in range(segs_min):
                th = (2.0 * math.pi * j) / segs_min
                off_r = math.cos(th) * r_w
                off_y = math.sin(th) * r_h
                gx = cx + ca * rx_m + nx_e * off_r
                gz = cz_g + sa * rz_m + nz_e * off_r
                gy = cy_g + off_y
                ring.append(bm.verts.new(g2b(gx, gy, gz)))
            rings.append((u, ring))
        for i in range(segs_maj):
            inext = (i + 1) % segs_maj
            u0, r0 = rings[i]
            u1, r1 = rings[inext]
            for j in range(segs_min):
                jn = (j + 1) % segs_min
                v0, v1 = j / segs_min, (j + 1) / segs_min
                f = bm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))
                f.loops[0][uv_layer].uv = (u0, v0)
                f.loops[1][uv_layer].uv = (u1, v0)
                f.loops[2][uv_layer].uv = (u1, v1)
                f.loops[3][uv_layer].uv = (u0, v1)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        mesh = bpy.data.meshes.new(f"{bname}_Mesh")
        bm.to_mesh(mesh)
        bm.free()
        obj = bpy.data.objects.new(bname, mesh)
        bpy.context.scene.collection.objects.link(obj)
        set_smooth(obj, True)
        return obj

    sash_parts.append(_build_seamless_belt("waist_belt", 0.025, y_waist + 0.004, 0.005, rx_waist + 0.015, rz_waist + 0.015))
    # Front waist silk knot (`腰结`) + gilded jade-ring clasp (`玉环扣`)
    sash_parts.append(create_ellipsoid("waist_knot", (0.036, 0.022, 0.028), loc=g2b(0.015, y_waist - 0.004, rz_waist + 0.026), segs=16, rings=10))
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.028, minor_radius=0.0068, major_segments=24, minor_segments=10,
        location=g2b(0.015, y_waist - 0.010, rz_waist + 0.034),
        rotation=(math.radians(84), 0, 0),
    )
    clasp_obj = bpy.context.active_object
    set_smooth(clasp_obj, True)
    gilt_parts.append(clasp_obj)

    # Two graceful wave-fluttering silk sash ribbons routed STRICTLY OUTSIDE both lower skirt AND pine trunk!
    # Pine trunk climbs around x=-0.68..-0.78, z=-0.17..-0.19 -> keep sash tails gracefully forward (z >= -0.02) or x >= -0.56!
    sash1_pts = catmull_rom([
        g2b(-0.02, y_waist - 0.015, rz_waist + 0.032),
        g2b(-0.19, y_waist - 0.042, 0.150),
        g2b(-0.36, y_waist - 0.010, 0.080),
        g2b(-0.50, y_waist + 0.048, 0.015),
        g2b(-0.60, y_waist + 0.105, -0.020),
    ], samples_per_seg=9)
    sash2_pts = catmull_rom([
        g2b( 0.03, y_waist - 0.022, rz_waist + 0.034),
        g2b(-0.14, y_waist - 0.095, 0.175),
        g2b(-0.33, y_waist - 0.132, 0.105),
        g2b(-0.48, y_waist - 0.100, 0.025),
        g2b(-0.58, y_waist - 0.055, -0.015),
    ], samples_per_seg=9)
    sash_parts.append(_create_calligraphic_ribbon(
        "sash_ribbon_1", sash1_pts,
        width_fn=lambda u: 0.048 * (0.65 + 0.55 * math.sin(u * math.pi * 0.88)),
        thick_fn=lambda u: 0.0085 * (1.0 - 0.35 * u),
        twist_fn=lambda u: 0.35 * math.sin(u * math.pi * 1.4),
    ))
    sash_parts.append(_create_calligraphic_ribbon(
        "sash_ribbon_2", sash2_pts,
        width_fn=lambda u: 0.040 * (0.65 + 0.50 * math.sin(u * math.pi * 0.88)),
        thick_fn=lambda u: 0.0075 * (1.0 - 0.35 * u),
        twist_fn=lambda u: -0.28 * math.sin(u * math.pi * 1.3),
    ))

    # 7. Sleek Sculptural Brushed-Gold Taiji Qi Calligraphy Arcs (`Taiji_Qi_Ribbons`)
    # Engineered with VERIFIED clearance from hands, cuffs, robe, AND pine canopy (peak Y <= 1.85 vs pad_right >= 2.00!)
    # Extends to X_max = +1.04 to balance the left cliff pine (X_min = -1.07) -> dead-center turntable balance!
    qi1_pts = catmull_rom([
        g2b(-0.26, y0 + 0.62, 0.44),   # Cleanly in front & below ward-off palm (hand_L at -0.12, y0+0.73, 0.32)
        g2b( 0.12, y0 + 0.55, 0.49),   # Sweeping low forward Yin-arc in front of stance
        g2b( 0.58, y0 + 0.69, 0.38),   # Rising gracefully outside right skirt & sleeve
        g2b( 0.94, y0 + 0.96, 0.24),   # Broad calligraphic Yang sweep balancing left pine
        g2b( 0.84, y0 + 1.21, 0.11),   # Curving smoothly above/outside high cloud-hand
        g2b( 0.46, y0 + 1.28, 0.06),   # Tapered brushwork tip (y = 1.84, >16cm below pad_right!)
    ], samples_per_seg=12)
    qi2_pts = catmull_rom([
        g2b(-0.14, y0 + 0.54, 0.40),
        g2b( 0.24, y0 + 0.49, 0.44),
        g2b( 0.68, y0 + 0.64, 0.32),
        g2b( 1.04, y0 + 0.92, 0.17),   # Outer echo arc balancing X_max = +1.055!
        g2b( 0.90, y0 + 1.15, 0.06),
    ], samples_per_seg=12)
    qi_parts.append(_create_calligraphic_ribbon(
        "qi_arc_primary", qi1_pts,
        width_fn=lambda u: 0.044 * (math.sin(u * math.pi) ** 0.68) + 0.005,
        thick_fn=lambda u: 0.012 * (math.sin(u * math.pi) ** 0.72) + 0.003,
        twist_fn=lambda u: 0.55 * math.sin(u * math.pi * 1.5),
    ))
    qi_parts.append(_create_calligraphic_ribbon(
        "qi_arc_secondary", qi2_pts,
        width_fn=lambda u: 0.025 * (math.sin(u * math.pi) ** 0.70) + 0.004,
        thick_fn=lambda u: 0.0085 * (math.sin(u * math.pi) ** 0.72) + 0.0025,
        twist_fn=lambda u: -0.45 * math.sin(u * math.pi * 1.4),
    ))

    # Tag Master_Figure subparts cleanly before joining so robe/trim/skin/hair/beard/brow stay razor-sharp!
    TAG_MAP = {"robe": 0, "collar_trim": 1, "skin": 2, "hair": 3, "beard": 4, "boots": 5, "brow": 6}
    for obj, tag in fig_tagged:
        attr = obj.data.attributes.new(name="MasterPartTag", type='INT', domain='POINT')
        attr.data.foreach_set("value", [TAG_MAP[tag]] * len(obj.data.vertices))

    fig_objs = [o for o, _ in fig_tagged]
    bpy.ops.object.select_all(action='DESELECT')
    for o in fig_objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = fig_objs[0]
    bpy.ops.object.join()
    master = bpy.context.active_object
    master.name = "Master_Figure"
    master.data.name = "Master_Figure_Mesh"
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    set_smooth(master, True)

    sashes = join_objects(sash_parts, "Master_Sashes", smooth=True)
    qi_ribbons = join_objects(qi_parts, "Taiji_Qi_Ribbons", smooth=True)
    return master, sashes, qi_ribbons, gilt_parts


def main():
    clear_scene()

    plinth, cliff, gilt_plinth = build_plinth_and_song_cliff()
    pine_trunk, pine_canopy = build_bonsai_cliff_pine()
    master, sashes, qi_ribbons, gilt_master = build_sculptural_taiji_master()

    gilt_accents = join_objects(gilt_plinth + gilt_master, "Gilt_Accents", smooth=True)

    all_objs = [plinth, cliff, pine_trunk, pine_canopy, master, sashes, qi_ribbons, gilt_accents]
    for o in all_objs:
        smart_uv_if_missing(o)

    print("Computing 40-ray BVH AO for Museum Luxury Vitrine Taiji Master v3...")
    bvh = build_scene_bvh(all_objs)

    # Read MasterPartTag before removing temp attr
    tag_attr = master.data.attributes.get("MasterPartTag")
    m_tags = [0] * len(master.data.vertices)
    if tag_attr is not None:
        tag_attr.data.foreach_get("value", m_tags)
        master.data.attributes.remove(tag_attr)

    # Song Ink-Wash + Ru Celadon + Brushed Gold Gallery Palette (refined tonal harmony, zero chalky stripes!)
    C_EBONY      = np.array([0.075, 0.082, 0.102])
    C_CLIFF_DEEP = np.array([0.125, 0.165, 0.205])
    C_CLIFF_MID  = np.array([0.275, 0.340, 0.390])
    C_CLIFF_HI   = np.array([0.460, 0.530, 0.575])
    C_CLIFF_MOSS = np.array([0.175, 0.295, 0.250])
    C_BARK_DEEP  = np.array([0.145, 0.095, 0.068])
    C_BARK_HI    = np.array([0.340, 0.240, 0.172])
    C_PINE_DEEP  = np.array([0.058, 0.150, 0.135])
    C_PINE_MID   = np.array([0.120, 0.295, 0.232])
    C_PINE_TIP   = np.array([0.225, 0.430, 0.315])
    C_ROBE_DEEP  = np.array([0.175, 0.275, 0.365])
    C_ROBE_MID   = np.array([0.340, 0.490, 0.585])
    C_ROBE_CEL   = np.array([0.520, 0.665, 0.740])
    C_COLLAR_W   = np.array([0.935, 0.928, 0.888])
    C_SKIN_JADE  = np.array([0.855, 0.745, 0.648])
    C_SKIN_SHAD  = np.array([0.620, 0.495, 0.415])
    C_HAIR_INK   = np.array([0.115, 0.132, 0.168])
    C_BEARD_SIL  = np.array([0.895, 0.900, 0.882])
    C_SASH       = np.array([0.885, 0.895, 0.870])
    C_GILT       = np.array([0.955, 0.790, 0.410])

    # Bake Master_Figure with FLOAT_COLOR + POINT domain (100% immune to Blender 3.4.1 CORNER bug!)
    ao_m, curv_m = compute_vertex_ao_and_curvature(master, scene_bvh=bvh, ao_dist=0.36, n_rays=40)
    mesh_m = master.data
    if "UVMap" not in mesh_m.uv_layers:
        mesh_m.uv_layers.new(name="UVMap")
    if "UVMap_AO" not in mesh_m.uv_layers:
        mesh_m.uv_layers.new(name="UVMap_AO")
    if "Color" in mesh_m.color_attributes:
        mesh_m.color_attributes.remove(mesh_m.color_attributes["Color"])
    mesh_m.color_attributes.new(name="Color", type='FLOAT_COLOR', domain='POINT')
    mesh_m.uv_layers.active = mesh_m.uv_layers["UVMap"]
    mesh_m.uv_layers.active_index = mesh_m.uv_layers.find("UVMap")
    mesh_m.uv_layers["UVMap"].active_render = True
    col_m = mesh_m.color_attributes["Color"]
    mesh_m.color_attributes.active_color = col_m
    mesh_m.color_attributes.render_color_index = mesh_m.color_attributes.find("Color")
    uv1_m = mesh_m.uv_layers["UVMap_AO"].data

    for vi, v in enumerate(mesh_m.vertices):
        tid = m_tags[vi]
        a = max(0.32, float(ao_m[vi]))  # Smooth artistic AO clamp (zero harsh charcoal banding!)
        cv = float(curv_m[vi])
        gy = float(v.co.z)  # Blender Z == glTF Y
        if tid == 0:    # Painterly Song ink-wash celadon Daoist robe (deeper indigo hem -> luminous celadon shoulders)
            h_grad = max(0.0, min(1.0, (gy - 0.58) / 0.95))
            base = C_ROBE_MID * (1.0 - h_grad * 0.55) + C_ROBE_CEL * (h_grad * 0.55)
            c = C_ROBE_DEEP * (1.0 - a) * 0.52 + base * (0.48 + 0.52 * a) + np.array([0.08, 0.10, 0.11]) * max(0.0, cv - 0.52)
        elif tid == 1:  # Crisp Moon-White inner collar & sleeve cuff silk
            c = C_COLLAR_W * (0.76 + 0.24 * a)
        elif tid == 2:  # Sculpted warm alabaster-jade skin with refined crevice shading for eyelids/nose/lips
            c = C_SKIN_SHAD * (1.0 - a) * 0.45 + C_SKIN_JADE * (0.55 + 0.45 * a)
        elif tid == 3:  # Deep ink Daoist hair
            c = C_HAIR_INK * (0.62 + 0.38 * a) + np.array([0.05, 0.06, 0.08]) * max(0.0, cv - 0.52)
        elif tid == 4:  # Silvery immortal beard
            c = C_BEARD_SIL * (0.72 + 0.28 * a)
        elif tid == 6:  # Soft silver-ink Daoist sage eyebrows (subtle contrast above eyelids)
            c = np.array([0.48, 0.49, 0.50]) * (0.68 + 0.32 * a)
        else:           # Dark ink cloud-boots
            c = C_HAIR_INK * (0.56 + 0.44 * a)
        lin = srgb_to_linear_rgb(np.clip(c, 0.03, 0.98))
        col_m.data[vi].color = (lin[0], lin[1], lin[2], 1.0)

    for poly in mesh_m.polygons:
        for li in poly.loop_indices:
            vi = mesh_m.loops[li].vertex_index
            uv1_m[li].uv = (float(ao_m[vi]), float(curv_m[vi]))
    mesh_m.update()
    assign_material(master, make_vcol_pbr_material("MAT_VT_Master", roughness=0.46, sheen=0.68, sheen_roughness=0.44, coat=0.12))

    # Painterly color functions for remaining 7 sculpture nodes
    def _col_plinth(p, n, ao, cv, uv):
        a = max(0.35, ao)
        return tuple(np.clip(C_EBONY * (0.68 + 0.32 * a) + np.array([0.035, 0.038, 0.045]) * max(0.0, cv - 0.54), 0.04, 0.95))

    def _col_cliff(p, n, ao, cv, uv):
        a = max(0.26, ao)
        up_fac = max(0.0, min(1.0, (n.z - 0.55) / 0.40))
        h_fac = max(0.0, min(1.0, (p.z - 0.12) / 0.45))
        rock = C_CLIFF_DEEP * (1.0 - a) * 0.55 + (C_CLIFF_MID * (1.0 - h_fac * 0.45) + C_CLIFF_HI * (h_fac * 0.45)) * (0.45 + 0.55 * a)
        # Subtle mineral edge catchlight on axe-cut ridges + delicate mossy patina on upward ledges
        rock = rock + np.array([0.09, 0.11, 0.12]) * max(0.0, cv - 0.54)
        rock = rock * (1.0 - up_fac * 0.24) + C_CLIFF_MOSS * (up_fac * 0.24)
        return tuple(np.clip(rock, 0.06, 0.90))

    def _col_trunk(p, n, ao, cv, uv):
        a = max(0.28, ao)
        c = C_BARK_DEEP * (1.0 - a) * 0.48 + C_BARK_HI * (0.52 + 0.48 * a) + np.array([0.10, 0.075, 0.05]) * max(0.0, cv - 0.52)
        return tuple(np.clip(c, 0.05, 0.88))

    def _col_canopy(p, n, ao, cv, uv):
        # Smooth organic Song mineral-pine shading: deep shadowed underside -> sunlit emerald-jade crown (ZERO white grid lines!)
        a = max(0.28, ao)
        up_sun = max(0.0, min(1.0, n.z * 0.55 + 0.45))
        base = C_PINE_DEEP * (1.0 - up_sun * 0.72) + C_PINE_MID * (up_sun * 0.72)
        tip = C_PINE_TIP * (max(0.0, n.z) ** 1.4) * a * 0.42
        c = base * (0.42 + 0.58 * a) + tip
        return tuple(np.clip(c, 0.04, 0.86))

    def _col_sash(p, n, ao, cv, uv):
        a = max(0.40, ao)
        return tuple(np.clip(C_SASH * (0.70 + 0.30 * a), 0.18, 0.98))

    def _col_qi(p, n, ao, cv, uv):
        return tuple(np.clip(C_GILT * (0.82 + 0.18 * ao), 0.40, 0.99))

    def _col_gilt(p, n, ao, cv, uv):
        return tuple(np.clip(C_GILT * (0.74 + 0.26 * ao), 0.30, 0.99))

    specs = [
        (plinth,      _col_plinth, make_vcol_pbr_material("MAT_VT_Plinth", roughness=0.22, metallic=0.15, coat=0.82, coat_roughness=0.14)),
        (cliff,       _col_cliff,  make_vcol_pbr_material("MAT_VT_Cliff",  roughness=0.72, metallic=0.06, bump_scale=42.0, bump_strength=0.08)),
        (pine_trunk,  _col_trunk,  make_vcol_pbr_material("MAT_VT_Trunk",  roughness=0.78, metallic=0.04, bump_scale=56.0, bump_strength=0.10)),
        (pine_canopy, _col_canopy, make_vcol_pbr_material("MAT_VT_Canopy", roughness=0.64, sheen=0.45, bump_scale=72.0, bump_strength=0.06)),
        (sashes,      _col_sash,   make_vcol_pbr_material("MAT_VT_Sash",   roughness=0.40, sheen=0.78, coat=0.10)),
        (qi_ribbons,  _col_qi,     make_vcol_pbr_material("MAT_VT_Qi",     roughness=0.18, metallic=0.92, coat=0.35)),
        (gilt_accents, _col_gilt,  make_vcol_pbr_material("MAT_VT_Gilt",   roughness=0.16, metallic=0.95, coat=0.30)),
    ]

    for o, cfn, mat in specs:
        ao, curv = compute_vertex_ao_and_curvature(o, scene_bvh=bvh, ao_dist=0.38, n_rays=36)
        write_vcol_and_uv1(o, cfn, ao_arr=ao, curv_arr=curv)
        assign_material(o, mat)

    out_base = os.path.join(OUT_DIR, "vitrine_taiji_master")
    export_all_formats(all_objs, out_base, export_stl=False, save_blend=True)

    render_4angle_sheet(
        all_objs,
        os.path.join(RENDER_DIR, "preview_vitrine_taiji_master.png"),
        title="02 Vitrine Taiji Master · Fine-Art Sculpture v3",
        samples=48,
        angles=[
            ("Hero 3/4", -28, 16, 4.35),
            ("Front Stance", 6, 14, 4.25),
            ("Side Profile", -78, 15, 4.35),
            ("Rear Pine & Drape", 152, 22, 4.45),
        ],
    )


if __name__ == "__main__":
    main()
