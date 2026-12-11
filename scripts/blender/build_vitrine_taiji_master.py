#!/usr/bin/env python3
"""
Vitrine Luxury Exhibit #02 (Epilogue Collector Edition ONLY):
云深见势 · 武当太极宗师 (Museum Fine-Art Collector Sculpture)

Dedicated museum-grade sculpture for `wudang-figurines.json` -> `/models/vitrine_taiji_master.glb`
(does NOT alter Act 1's mist-apparition `wudang_taiji_master.glb`!).

Art Direction (National Museum / Contemporary Chinese Fine-Art Sculpture):
- Grounded stepped circular obsidian-ebony exhibition plinth (`Plinth_Base`) with
  recessed brushed-brass bezel ring & inlaid floor Taiji emblem (`Gilt_Accents`) — NO awkward floating rock tip!
- Grounded, angular Song-dynasty stratified basalt cliff terrace (`Cliff_Rock`) with crisp
  axe-cut (`斧劈皴`) rock facets and mossy crevice ledges.
- Gnarled, angular bonsai-master Wudang cliff pine (`Pine_Trunk` + `Pine_Canopy`) with sharp
  organic twists, sub-branches, deadwood jin tip, and lush irregular layered needle pads (NO C-shaped macaroni tube!).
- Heroic Ming Daoist Taiji Master (`Master_Figure` + `Master_Sashes`) in authentic dynamic
  Wudang Cloud-Hands bow stance (`弓步云手`): deeply pleated sweeping broad sleeves, layered
  cross-collar, sculpted dignified face, flowing multi-strand immortal beard, openwork gilded
  lotus Daoist crown (`Gilt_Accents`), sculpted open palms, billowing silk sash ribbons, and
  sleek architectural brushed-gold Taiji Qi arcs (`Taiji_Qi_Ribbons`).
"""
import math
import os
import sys
import numpy as np
import bpy
import bmesh
from mathutils import Vector, Euler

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
    create_ribbon,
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


def _bevel_apply(obj, width=0.008, segments=2):
    bev = obj.modifiers.new("Bevel", 'BEVEL')
    bev.width = width
    bev.segments = segments
    bev.limit_method = 'ANGLE'
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=bev.name)


def _create_faceted_slab(name, center_g, radii_g, n_sides=9, seed=1.0, tilt=(0, 0, 0)):
    """Create a crisp Song-dynasty axe-cut (`斧劈皴`) angular basalt rock stratum."""
    bm = bmesh.new()
    cx, cy, cz = center_g
    rx, ry, rz = radii_g
    # 3 vertical rings (bottom, shoulder, flat stepped top plateau)
    rings = []
    ring_defs = [(-ry * 0.50, 1.06), (0.0, 1.00), (ry * 0.50, 0.86)]
    for ri, (dy, sc) in enumerate(ring_defs):
        ring = []
        for k in range(n_sides):
            a = (2.0 * math.pi * k) / n_sides + seed * 0.41
            # Sharp crystalline rock irregularity
            jit = 0.82 + 0.24 * math.sin(a * 3.0 + seed * 2.1 + ri * 0.5) + 0.12 * math.cos(a * 5.0 - seed)
            gx = cx + math.cos(a) * rx * sc * jit
            gz = cz + math.sin(a) * rz * sc * jit
            gy = cy + dy + (0.015 * math.sin(a * 2.0 + seed) if ri != 2 else 0.0)
            ring.append(bm.verts.new(g2b(gx, gy, gz)))
        rings.append(ring)

    bm.faces.new(rings[-1])
    bm.faces.new(list(reversed(rings[0])))
    for ri in range(len(rings) - 1):
        r0, r1 = rings[ri], rings[ri + 1]
        for k in range(n_sides):
            kn = (k + 1) % n_sides
            bm.faces.new((r0[k], r0[kn], r1[kn], r1[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.rotation_euler = Euler(tilt, 'XYZ')
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(rotation=True)
    _bevel_apply(obj, width=0.012, segments=1)
    set_smooth(obj, False)
    return obj


def build_plinth_and_song_cliff():
    """Grounded stepped obsidian gallery base + inlaid brass ring + Song axe-cut cliff terrace."""
    plinth_parts = []
    gilt_parts = []

    # Stepped circular gallery obsidian plinth (y = 0.0 .. 0.16)
    for idx, (r, h, y_c) in enumerate([(1.06, 0.08, 0.04), (0.98, 0.08, 0.12)]):
        bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=r, depth=h, location=g2b(0.0, y_c, 0.0))
        o = bpy.context.active_object
        o.name = f"gallery_base_{idx}"
        _bevel_apply(o, width=0.010, segments=2)
        set_smooth(o, True)
        plinth_parts.append(o)

    # Recessed brushed-brass outer bezel rings & subtle floor Taiji inlay arc
    for y_r, r_m, r_t in [(0.082, 1.00, 0.011), (0.162, 0.96, 0.012)]:
        bpy.ops.mesh.primitive_torus_add(major_radius=r_m, minor_radius=r_t, major_segments=64, minor_segments=10, location=g2b(0.0, y_r, 0.0))
        gilt_parts.append(bpy.context.active_object)

    # Grounded Song-dynasty stratified cliff massif rising naturally from the obsidian deck (y = 0.15 .. 0.62)
    cliff_parts = [
        _create_faceted_slab("cliff_tier_0", (0.00, 0.24, -0.02), (0.86, 0.18, 0.68), n_sides=10, seed=1.2),
        _create_faceted_slab("cliff_tier_1", (-0.12, 0.38, -0.04), (0.74, 0.22, 0.56), n_sides=9, seed=2.7),
        _create_faceted_slab("cliff_tier_2", (0.04, 0.52, 0.00), (0.58, 0.18, 0.46), n_sides=9, seed=4.1),
        # Left rock buttress anchoring the gnarled bonsai cliff pine!
        _create_faceted_slab("cliff_pine_crag", (-0.54, 0.44, -0.10), (0.34, 0.36, 0.34), n_sides=8, seed=6.3, tilt=(0.06, -0.12, 0.0)),
        # Right overhanging scholar-rock spur balancing the composition!
        _create_faceted_slab("cliff_right_spur", (0.52, 0.32, 0.12), (0.32, 0.20, 0.28), n_sides=7, seed=8.5, tilt=(-0.05, 0.10, 0.0)),
        # Flat carved stone stance ledge on top (y = 0.61) where Master stands firmly!
        _create_faceted_slab("cliff_stance_pad", (0.05, 0.60, 0.02), (0.44, 0.07, 0.36), n_sides=8, seed=9.4),
    ]

    plinth = join_objects(plinth_parts, "Plinth_Base", smooth=True)
    cliff = join_objects(cliff_parts, "Cliff_Rock", smooth=False)
    return plinth, cliff, gilt_parts


def build_bonsai_cliff_pine():
    """
    Dramatic gnarled Ming bonsai cliff pine (`Pine_Trunk` + `Pine_Canopy`):
    Angular elbowed bark trunk emerging from the left crag fissure, with secondary twisting
    branches, weathered jin snag, and multi-tiered sculptural Song cloud-pad needle clusters!
    """
    trunk_parts = []
    canopy_parts = []

    def _bark_prof(u, th):
        # Fissured gnarled pine bark cross-section (NOT smooth plastic tube!)
        ridge = 0.12 * math.sin(th * 6.0 + u * 18.0) + 0.07 * math.cos(th * 9.0 - u * 11.0)
        return (math.cos(th) * (1.0 + ridge), math.sin(th) * (0.92 + ridge))

    # Main gnarled trunk with crisp bonsai elbow bends (left crag -> dramatic lean -> sweeping canopy!)
    main_pts = catmull_rom([
        g2b(-0.56, 0.52, -0.12),   # Root anchored deep in left cliff fissure
        g2b(-0.74, 0.78, -0.16),   # Sharp outward knee over the abyss
        g2b(-0.84, 1.16, -0.18),   # Rising twisted waist
        g2b(-0.70, 1.56, -0.16),   # Dramatic inward bonsai elbow
        g2b(-0.34, 1.88, -0.14),   # Sweeping upper bough arching gracefully over master
        g2b(0.14, 1.98, -0.10),    # Crown arch extending right
        g2b(0.46, 1.94, -0.06),    # Tapered outer pine limb
    ], samples_per_seg=8)
    trunk_parts.append(create_lofted_tube(
        "pine_main_trunk", main_pts,
        radius_fn=lambda u: 0.115 * ((1.0 - 0.72 * u) ** 0.85) + 0.014,
        radial_segs=16, profile_fn=_bark_prof
    ))

    # Root flare talons gripping the left cliff crag
    for ri, (dx, dy, dz) in enumerate([(-0.14, -0.12, 0.14), (0.14, -0.14, 0.10), (-0.06, -0.12, -0.16)]):
        rpts = [g2b(-0.56, 0.56, -0.12), g2b(-0.56 + dx * 0.6, 0.48, -0.12 + dz * 0.6), g2b(-0.56 + dx, 0.40, -0.12 + dz)]
        trunk_parts.append(create_lofted_tube(f"pine_root_{ri}", rpts, radius_fn=lambda u: 0.055 * (1.0 - 0.68 * u) + 0.008, radial_segs=10))

    # Secondary sculptural branches + weathered deadwood jin spur!
    branch_defs = [
        # Lower left cantilevered bonsai limb
        ([g2b(-0.82, 1.08, -0.18), g2b(-1.04, 1.16, -0.08), g2b(-1.16, 1.20, 0.04)], 0.044),
        # Mid-left ascending sub-limb
        ([g2b(-0.74, 1.48, -0.16), g2b(-0.96, 1.60, -0.22), g2b(-1.08, 1.66, -0.16)], 0.038),
        # Upper crown crest branch
        ([g2b(-0.32, 1.88, -0.14), g2b(-0.22, 2.08, -0.16), g2b(-0.04, 2.16, -0.12)], 0.038),
        # Rear depth limb
        ([g2b(0.02, 1.96, -0.12), g2b(0.18, 2.06, -0.32), g2b(0.32, 2.08, -0.36)], 0.032),
        # Expressive miniature deadwood jin snag jutting from lower elbow!
        ([g2b(-0.76, 0.86, -0.16), g2b(-0.62, 0.94, 0.02), g2b(-0.54, 0.97, 0.10)], 0.026),
    ]
    for bi, (bpts, r0) in enumerate(branch_defs):
        trunk_parts.append(create_lofted_tube(
            f"pine_branch_{bi}", catmull_rom(bpts, samples_per_seg=5),
            radius_fn=lambda u, r=r0: r * (1.0 - 0.72 * u) + 0.006,
            radial_segs=10, profile_fn=_bark_prof
        ))

    # Sculptural Layered Song Cloud-Pad Needle Tufts (`云片松针`):
    # Built from organic overlapping domed botanical needle-fan pads (NOT flat uniform star disks!)
    def _add_pine_cloud_pad(prefix, center_g, scale_xz, scale_y, seed=0.0):
        cx, cy, cz = center_g
        # 5-7 clustered domed foliage pillows per cloud pad, with jagged botanical pine-needle facets!
        n_sub = 6
        for k in range(n_sub):
            a = seed + (2.0 * math.pi * k) / (n_sub - 1) if k > 0 else 0.0
            rad = 0.0 if k == 0 else scale_xz * (0.48 + 0.16 * math.sin(k * 2.3 + seed))
            px = cx + math.cos(a) * rad
            pz = cz + math.sin(a) * rad * 0.82
            py = cy + (scale_y * 0.35 if k == 0 else 0.02 * math.cos(k * 1.9 + seed))
            r_sub = scale_xz * (0.58 if k == 0 else (0.38 + 0.08 * math.sin(k * 3.1)))
            h_sub = scale_y * (0.95 if k == 0 else 0.72)

            def _needle_deform(p, raw, _s=seed + k * 1.7):
                # Flat sculptural underside (Song ink cloud pad!) + spiky needle-tuft upper dome!
                if raw.z < 0.0:
                    p.z *= 0.28
                ang = math.atan2(raw.y, raw.x)
                r_xy = math.hypot(raw.x, raw.y)
                tuft = 1.0 + 0.18 * math.sin(ang * 9.0 + _s) * (r_xy ** 0.7) + 0.10 * math.cos(ang * 15.0 - _s * 2.0) * r_xy
                p.x *= tuft
                p.y *= tuft
                return p

            canopy_parts.append(create_ellipsoid(
                f"{prefix}_{k}", (r_sub, r_sub * 0.86, h_sub),
                loc=g2b(px, py, pz), segs=18, rings=10, deform_fn=_needle_deform
            ))

    pad_specs = [
        ("pad_low_L",  (-1.14, 1.24, 0.04),  0.34, 0.085, 0.5),
        ("pad_mid_L",  (-1.02, 1.70, -0.15), 0.36, 0.090, 1.9),
        ("pad_top_L",  (-0.56, 1.96, -0.16), 0.42, 0.105, 3.1),
        ("pad_apex",   (-0.04, 2.20, -0.12), 0.46, 0.115, 4.4),
        ("pad_rear",   (0.30, 2.12, -0.34),  0.34, 0.085, 5.7),
        ("pad_right",  (0.50, 1.98, -0.05),  0.40, 0.095, 7.2),
    ]
    for name, cg, sxz, sy, sd in pad_specs:
        _add_pine_cloud_pad(name, cg, sxz, sy, sd)

    trunk = join_objects(trunk_parts, "Pine_Trunk", smooth=True)
    canopy = join_objects(canopy_parts, "Pine_Canopy", smooth=False)
    return trunk, canopy


def build_sculptural_taiji_master():
    """
    Museum Fine-Art Daoist Taiji Master (`Master_Figure` + `Master_Sashes` + `Taiji_Qi_Ribbons`)
    + gilded Daoist lotus crown, hairpin & belt jade ring (`gilt_parts`).

    Dynamic Wudang Cloud-Hands bow stance (`弓步云手`) anchored firmly on cliff ledge y = 0.635!
    Uses per-part vertex tags on `Master_Figure` so robe silk, white inner collar, dignified skin,
    silvery immortal beard, and dark hair stay razor-clean!
    """
    fig_tagged = []   # (obj, tag) where tag in {'robe', 'collar_trim', 'skin', 'hair', 'beard', 'boots'}
    sash_parts = []
    qi_parts = []
    gilt_parts = []

    y0 = 0.635  # Standing firmly on cliff_stance_pad top!

    # 1. Grounded Daoist Cloth Boots (`云履`) in dynamic wide Taiji bow-stance!
    fig_tagged.append((create_ellipsoid("boot_L", (0.072, 0.115, 0.046), loc=g2b(-0.15, y0 + 0.032, 0.10), rot=(0, 0, -0.25), segs=16, rings=10), "boots"))
    fig_tagged.append((create_ellipsoid("boot_R", (0.072, 0.115, 0.046), loc=g2b(0.18, y0 + 0.032, -0.06), rot=(0, 0, 0.42), segs=16, rings=10), "boots"))

    # 2. Sweeping Wind-Draped Lower Daoist Robe Skirt (`吴带当风` deep sculpted architectural cloth folds!)
    # Custom lofted skirt from waist (y0 + 0.56) flaring dramatically down to hem (y0 + 0.03) with wind shift toward -X!
    skirt_pts = catmull_rom([
        g2b(0.02, y0 + 0.03, 0.02),
        g2b(0.00, y0 + 0.22, 0.02),
        g2b(0.02, y0 + 0.42, 0.01),
        g2b(0.03, y0 + 0.58, 0.00),
    ], samples_per_seg=8)

    def _skirt_rad(u):
        # Broad dynamic stance flare at hem -> cinched sleek Daoist waist
        return 0.275 * (1.0 - 0.50 * u) + 0.025 * math.sin(u * math.pi)

    def _skirt_folds(u, th):
        # Deep museum-sculpture vertical cloth drapery pleats + wind trail billowing slightly back-left!
        pleat = 0.11 * math.sin(th * 7.0 + u * 2.2) * (1.0 - 0.65 * u) + 0.055 * math.cos(th * 11.0 - u * 1.5) * (1.0 - 0.5 * u)
        wind_x = -0.14 * (1.0 - u) * max(0.0, -math.cos(th))
        return (math.cos(th) * (1.08 + pleat) + wind_x, math.sin(th) * (0.86 + pleat))

    fig_tagged.append((create_lofted_tube("master_skirt", skirt_pts, radius_fn=_skirt_rad, radial_segs=36, profile_fn=_skirt_folds), "robe"))

    # 3. Sculpted Upper Daoist Torso (`道袍上身`) with gentle heroic martial lean & twist!
    torso_pts = catmull_rom([
        g2b(0.03, y0 + 0.55, 0.00),
        g2b(0.04, y0 + 0.72, 0.02),
        g2b(0.04, y0 + 0.88, 0.02),
        g2b(0.03, y0 + 0.98, 0.01),
    ], samples_per_seg=6)

    def _torso_prof(u, th):
        # Broad dignified shoulders near u=0.8, oval chest-to-back depth
        sh_w = 1.0 + 0.28 * math.sin(u * math.pi * 0.88)
        fold = 0.045 * math.sin(th * 6.0 + u * 3.0)
        return (math.cos(th) * (sh_w + fold), math.sin(th) * (0.76 + fold))

    fig_tagged.append((create_lofted_tube("master_torso", torso_pts, radius_fn=lambda u: 0.135 + 0.042 * math.sin(u * math.pi * 0.85) - 0.035 * (u ** 3), radial_segs=28, profile_fn=_torso_prof), "robe"))

    # Crisp Crossed Ming Daoist Collar Lapels (`交领右衽`) framing chest & neck!
    col_L = catmull_rom([g2b(-0.04, y0 + 0.96, -0.05), g2b(-0.075, y0 + 0.93, 0.06), g2b(-0.02, y0 + 0.82, 0.135), g2b(0.08, y0 + 0.68, 0.125)], samples_per_seg=6)
    col_R = catmull_rom([g2b(0.10, y0 + 0.96, -0.04), g2b(0.13, y0 + 0.92, 0.06), g2b(0.04, y0 + 0.82, 0.132), g2b(-0.02, y0 + 0.75, 0.130)], samples_per_seg=6)
    fig_tagged.append((create_lofted_tube("collar_L", col_L, radius_fn=lambda u: 0.022 * (1.0 - 0.25 * u), radial_segs=10), "collar_trim"))
    fig_tagged.append((create_lofted_tube("collar_R", col_R, radius_fn=lambda u: 0.020 * (1.0 - 0.25 * u), radial_segs=10), "collar_trim"))

    # 4. Sweeping Wide Daoist Sleeves (`广袖`) + Graceful Open Taiji Palms (`太极云手掌`)!
    # Right arm (screen right, +X): sweeping gracefully UP and OUTWARD leading high Taiji cloud-hand!
    arm_R = catmull_rom([
        g2b(0.15, y0 + 0.86, 0.02),
        g2b(0.32, y0 + 0.84, 0.09),
        g2b(0.46, y0 + 0.92, 0.16),
        g2b(0.54, y0 + 1.02, 0.20),
    ], samples_per_seg=7)

    def _wide_sleeve_prof(u, th):
        # Iconic wide hanging Ming Daoist sleeve drape hanging dramatically downward (-Z in local)!
        hang = 1.0 + 1.35 * max(0.0, -math.sin(th)) * math.sin(u * math.pi * 0.85)
        pleat = 0.08 * math.sin(th * 5.0 + u * 4.0)
        return (math.cos(th) * (0.95 + pleat), math.sin(th) * (0.85 * hang + pleat))

    fig_tagged.append((create_lofted_tube("sleeve_R", arm_R, radius_fn=lambda u: 0.088 + 0.032 * math.sin(u * math.pi * 0.8), radial_segs=22, profile_fn=_wide_sleeve_prof), "robe"))
    # White sleeve cuff lining on right sleeve
    fig_tagged.append((create_lofted_tube("cuff_R", [arm_R[-3], arm_R[-2], arm_R[-1]], radius_fn=lambda u: 0.096, radial_segs=18, profile_fn=_wide_sleeve_prof), "collar_trim"))

    # Left arm (screen left, -X): graceful forward Taiji ward-off (`掤手`) clearly in front of chest!
    arm_L = catmull_rom([
        g2b(-0.11, y0 + 0.86, 0.02),
        g2b(-0.27, y0 + 0.78, 0.11),
        g2b(-0.24, y0 + 0.73, 0.27),
        g2b(-0.11, y0 + 0.75, 0.35),
    ], samples_per_seg=7)
    fig_tagged.append((create_lofted_tube("sleeve_L", arm_L, radius_fn=lambda u: 0.086 + 0.026 * math.sin(u * math.pi * 0.8), radial_segs=22, profile_fn=_wide_sleeve_prof), "robe"))
    fig_tagged.append((create_lofted_tube("cuff_L", [arm_L[-3], arm_L[-2], arm_L[-1]], radius_fn=lambda u: 0.092, radial_segs=18, profile_fn=_wide_sleeve_prof), "collar_trim"))

    # Sculpted Expressive Open Taiji Hands (palm + thumb + 4 gently curved fingers — NOT sphere stubs!)
    def _build_taiji_hand(prefix, wrist_g, fwd_g, up_g):
        f = fwd_g.normalized()
        u = up_g.normalized()
        s = f.cross(u).normalized()
        u = s.cross(f).normalized()
        palm_c = wrist_g + f * 0.042
        fig_tagged.append((create_ellipsoid(f"{prefix}_palm", (0.038, 0.046, 0.018), loc=g2b(palm_c), segs=14, rings=10), "skin"))
        # 4 graceful curved Taiji fingers
        for fi, off_s in enumerate((-0.024, -0.008, 0.008, 0.024)):
            f_len = 0.056 if fi in (1, 2) else 0.046
            p0 = palm_c + s * off_s + f * 0.030
            p1 = p0 + f * (f_len * 0.55) + u * 0.014
            p2 = p0 + f * f_len + u * 0.022
            fig_tagged.append((create_lofted_tube(f"{prefix}_f{fi}", [g2b(p0), g2b(p1), g2b(p2)], radius_fn=lambda t: 0.0085 * (1.0 - 0.45 * t), radial_segs=8), "skin"))
        # Opposable thumb
        t0 = palm_c - s * 0.032 + f * 0.012
        t1 = t0 - s * 0.022 + f * 0.028 + u * 0.016
        fig_tagged.append((create_lofted_tube(f"{prefix}_thumb", [g2b(t0), g2b(t1)], radius_fn=lambda t: 0.0095 * (1.0 - 0.35 * t), radial_segs=8), "skin"))

    _build_taiji_hand("hand_R", Vector((0.55, y0 + 1.03, 0.21)), Vector((0.45, 0.85, 0.28)), Vector((-0.35, 0.45, 0.82)))
    _build_taiji_hand("hand_L", Vector((-0.10, y0 + 0.75, 0.36)), Vector((0.68, 0.25, 0.68)), Vector((0.0, 0.92, -0.38)))

    # 5. Dignified Sculpted Immortal Head, Beard & Openwork Gilded Lotus Daoist Crown!
    hc = Vector((0.03, y0 + 1.09, 0.03))
    fig_tagged.append((create_lofted_tube("master_neck", [g2b(0.03, y0 + 0.95, 0.01), g2b(0.03, y0 + 1.04, 0.02)], radius_fn=lambda u: 0.052, radial_segs=14), "skin"))
    # Sculpted noble head with cheekbones, brow & refined nose bridge
    fig_tagged.append((create_ellipsoid("master_head", (0.078, 0.088, 0.102), loc=g2b(hc), segs=24, rings=16), "skin"))
    fig_tagged.append((create_lofted_tube("master_nose", [g2b(hc + Vector((0, 0.022, 0.082))), g2b(hc + Vector((0, -0.008, 0.102))), g2b(hc + Vector((0, -0.020, 0.088)))], radius_fn=lambda u: 0.014 * (0.8 + 0.35 * math.sin(u * math.pi)), radial_segs=8), "skin"))
    for sx in (-1, 1):
        fig_tagged.append((create_lofted_tube(f"brow_{sx}", [g2b(hc + Vector((sx * 0.014, 0.034, 0.082))), g2b(hc + Vector((sx * 0.050, 0.036, 0.070)))], radius_fn=lambda u: 0.009, radial_segs=6), "beard"))
        fig_tagged.append((create_ellipsoid(f"ear_{sx}", (0.016, 0.022, 0.036), loc=g2b(hc + Vector((sx * 0.078, -0.005, -0.005))), segs=12, rings=8), "skin"))

    # Sweeping Silvery Immortal Beard (`飘逸三缕长髯`) & Wind-Swept Hair Locks!
    for bi, (ox, oz, drift_x, length) in enumerate([
        (0.0, 0.082, -0.055, 0.25),
        (-0.032, 0.074, -0.085, 0.21),
        (0.032, 0.074, -0.028, 0.20),
    ]):
        b_pts = catmull_rom([
            g2b(hc + Vector((ox, -0.048, oz))),
            g2b(hc + Vector((ox + drift_x * 0.35, -0.048 - length * 0.40, oz + 0.038))),
            g2b(hc + Vector((ox + drift_x * 0.80, -0.048 - length * 0.78, oz + 0.025))),
            g2b(hc + Vector((ox + drift_x, -0.048 - length, oz - 0.005))),
        ], samples_per_seg=6)
        fig_tagged.append((create_lofted_tube(f"beard_{bi}", b_pts, radius_fn=lambda u: 0.026 * (1.0 - 0.78 * u) + 0.004, radial_segs=10), "beard"))
    # Mustache sweeps
    for sx in (-1, 1):
        m_pts = [g2b(hc + Vector((0, -0.030, 0.090))), g2b(hc + Vector((sx * 0.042, -0.042, 0.084))), g2b(hc + Vector((sx * 0.068, -0.078, 0.064)))]
        fig_tagged.append((create_lofted_tube(f"stache_{sx}", m_pts, radius_fn=lambda u: 0.013 * (1.0 - 0.68 * u) + 0.003, radial_segs=8), "beard"))

    # Sculpted hair cap, topknot bun & wind-blown back hair mane
    fig_tagged.append((create_ellipsoid("hair_cap", (0.083, 0.092, 0.088), loc=g2b(hc + Vector((0, 0.024, -0.014))), segs=22, rings=14), "hair"))
    fig_tagged.append((create_ellipsoid("hair_bun", (0.042, 0.042, 0.046), loc=g2b(hc + Vector((0, 0.125, -0.012))), segs=18, rings=12), "hair"))
    for hi, ox in enumerate((-0.045, 0.0, 0.045)):
        h_pts = catmull_rom([
            g2b(hc + Vector((ox, 0.02, -0.075))),
            g2b(hc + Vector((ox - 0.04, -0.10, -0.115))),
            g2b(hc + Vector((ox - 0.11, -0.22, -0.135))),
        ], samples_per_seg=5)
        fig_tagged.append((create_lofted_tube(f"hair_lock_{hi}", h_pts, radius_fn=lambda u: 0.024 * (1.0 - 0.72 * u) + 0.004, radial_segs=8), "hair"))

    # Delicate Gilded Ming Lotus Daoist Crown (`莲花金冠`) + Transverse Jade/Gold Hairpin (`横簪`)!
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.046, depth=0.044, location=g2b(hc + Vector((0, 0.126, -0.012))))
    crown = bpy.context.active_object
    crown.name = "daoist_lotus_crown"
    _bevel_apply(crown, width=0.006, segments=2)
    gilt_parts.append(crown)
    # 6 sculpted lotus petals rising around crown rim
    for pk in range(6):
        pa = (2.0 * math.pi * pk) / 6.0
        gilt_parts.append(create_ellipsoid(
            f"crown_petal_{pk}", (0.018, 0.010, 0.032),
            loc=g2b(hc + Vector((math.cos(pa) * 0.046, 0.134, -0.012 + math.sin(pa) * 0.046))),
            rot=(0.0, 0.0, pa + math.pi / 2), segs=10, rings=8
        ))
    # Transverse Daoist hairpin (`道簪`) passing cleanly through topknot!
    pin_pts = [g2b(hc + Vector((-0.095, 0.132, -0.012))), g2b(hc + Vector((0.095, 0.132, -0.012)))]
    gilt_parts.append(create_lofted_tube("daoist_hairpin", pin_pts, radius_fn=lambda u: 0.0075, radial_segs=10))
    gilt_parts.append(create_ellipsoid("pin_finial_L", (0.015, 0.015, 0.015), loc=pin_pts[0], segs=12, rings=8))
    gilt_parts.append(create_ellipsoid("pin_finial_R", (0.015, 0.015, 0.015), loc=pin_pts[1], segs=12, rings=8))

    # 6. Broad Daoist Waist Belt + Gilded Jade Ring Clasp + Billowing Silk Sash Ribbons (`Master_Sashes`)!
    belt_pts = []
    for k in range(25):
        a = (2.0 * math.pi * k) / 24.0
        belt_pts.append(g2b(0.03 + math.cos(a) * 0.156, y0 + 0.565, 0.01 + math.sin(a) * 0.128))
    sash_parts.append(create_lofted_tube("waist_belt", belt_pts, radius_fn=lambda u: (0.022, 0.030), radial_segs=12))
    # Gilded belt jade-ring clasp (`玉环扣`)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.034, minor_radius=0.0085, major_segments=20, minor_segments=10, location=g2b(0.03, y0 + 0.54, 0.142), rotation=(math.radians(85), 0, 0))
    gilt_parts.append(bpy.context.active_object)

    # Two wide, billowing museum-sculpted silk sash ribbons (`create_ribbon` with real fabric width & thickness!)
    sash1_pts = catmull_rom([
        g2b(0.01, y0 + 0.54, 0.13),
        g2b(-0.18, y0 + 0.48, 0.12),
        g2b(-0.42, y0 + 0.52, -0.02),
        g2b(-0.62, y0 + 0.60, -0.14),
    ], samples_per_seg=8)
    sash2_pts = catmull_rom([
        g2b(0.05, y0 + 0.53, 0.12),
        g2b(-0.12, y0 + 0.42, 0.08),
        g2b(-0.34, y0 + 0.40, -0.08),
        g2b(-0.56, y0 + 0.45, -0.22),
    ], samples_per_seg=8)
    sash_parts.append(create_ribbon("sash_ribbon_1", sash1_pts, width_fn=lambda u: 0.052 * (0.75 + 0.45 * math.sin(u * math.pi)), thick=0.009))
    sash_parts.append(create_ribbon("sash_ribbon_2", sash2_pts, width_fn=lambda u: 0.044 * (0.75 + 0.40 * math.sin(u * math.pi)), thick=0.008))

    # 7. Sleek Sculptural Brushed-Gold Taiji Qi Calligraphy Arcs (`Taiji_Qi_Ribbons`)
    # Sweeping seamlessly from the lower leading palm -> around back/side -> up around the upper Cloud-Hand!
    qi1_pts = catmull_rom([
        g2b(-0.18, y0 + 0.72, 0.36),
        g2b(0.16, y0 + 0.64, 0.42),
        g2b(0.56, y0 + 0.78, 0.34),
        g2b(0.76, y0 + 1.04, 0.22),
        g2b(0.64, y0 + 1.32, 0.12),
        g2b(0.28, y0 + 1.44, 0.08),
    ], samples_per_seg=10)
    qi2_pts = catmull_rom([
        g2b(-0.08, y0 + 0.66, 0.32),
        g2b(0.24, y0 + 0.58, 0.36),
        g2b(0.62, y0 + 0.74, 0.26),
        g2b(0.80, y0 + 1.02, 0.16),
        g2b(0.68, y0 + 1.28, 0.06),
    ], samples_per_seg=10)
    qi_parts.append(create_ribbon("qi_arc_primary", qi1_pts, width_fn=lambda u: 0.042 * (math.sin(u * math.pi) ** 0.72) + 0.004, thick=0.010))
    qi_parts.append(create_ribbon("qi_arc_secondary", qi2_pts, width_fn=lambda u: 0.024 * (math.sin(u * math.pi) ** 0.75) + 0.003, thick=0.007))

    # Tag Master_Figure subparts before joining so robe/trim/skin/hair/beard stay razor-sharp!
    TAG_MAP = {"robe": 0, "collar_trim": 1, "skin": 2, "hair": 3, "beard": 4, "boots": 5}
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

    print("Computing BVH raytraced AO for Museum Luxury Vitrine Taiji Master...")
    bvh = build_scene_bvh(all_objs)

    # Read MasterPartTag before removing temp attr
    tag_attr = master.data.attributes.get("MasterPartTag")
    m_tags = [0] * len(master.data.vertices)
    if tag_attr is not None:
        tag_attr.data.foreach_get("value", m_tags)
        master.data.attributes.remove(tag_attr)

    # Song Ink-Wash + Ru Celadon + Brushed Gold Gallery Palette!
    C_EBONY      = np.array([0.08, 0.085, 0.105])
    C_CLIFF_DEEP = np.array([0.16, 0.21, 0.26])
    C_CLIFF_HI   = np.array([0.48, 0.56, 0.62])
    C_BARK_DEEP  = np.array([0.16, 0.11, 0.08])
    C_BARK_HI    = np.array([0.36, 0.26, 0.19])
    C_PINE_DEEP  = np.array([0.09, 0.22, 0.20])
    C_PINE_HI    = np.array([0.22, 0.44, 0.36])
    C_ROBE_CEL   = np.array([0.48, 0.62, 0.70])
    C_ROBE_DEEP  = np.array([0.20, 0.32, 0.42])
    C_COLLAR_W   = np.array([0.92, 0.92, 0.88])
    C_SKIN_JADE  = np.array([0.84, 0.75, 0.66])
    C_HAIR_INK   = np.array([0.14, 0.16, 0.20])
    C_BEARD_SIL  = np.array([0.88, 0.89, 0.87])
    C_SASH       = np.array([0.86, 0.88, 0.86])
    C_GILT       = np.array([0.95, 0.78, 0.40])

    # Bake Master_Figure with exact per-part tags (zero color bleed between skin, beard, robe, collar!)
    ao_m, curv_m = compute_vertex_ao_and_curvature(master, scene_bvh=bvh, ao_dist=0.42, n_rays=22)
    mesh_m = master.data
    if "UVMap" not in mesh_m.uv_layers: mesh_m.uv_layers.new(name="UVMap")
    if "UVMap_AO" not in mesh_m.uv_layers: mesh_m.uv_layers.new(name="UVMap_AO")
    if "Color" in mesh_m.color_attributes: mesh_m.color_attributes.remove(mesh_m.color_attributes["Color"])
    mesh_m.color_attributes.new(name="Color", type='BYTE_COLOR', domain='CORNER')
    mesh_m.uv_layers.active = mesh_m.uv_layers["UVMap"]
    mesh_m.uv_layers.active_index = mesh_m.uv_layers.find("UVMap")
    mesh_m.uv_layers["UVMap"].active_render = True
    col_m = mesh_m.color_attributes["Color"]
    mesh_m.color_attributes.active_color = col_m
    mesh_m.color_attributes.render_color_index = mesh_m.color_attributes.find("Color")
    uv1_m = mesh_m.uv_layers["UVMap_AO"].data

    vcols_m = []
    for vi, v in enumerate(mesh_m.vertices):
        tid = m_tags[vi]
        a = float(ao_m[vi])
        cv = float(curv_m[vi])
        if tid == 0:    # Celadon-slate Daoist robe silk
            c = (C_ROBE_DEEP * (1.0 - a) * 0.42 + C_ROBE_CEL * (0.58 + 0.42 * a)) + np.array([0.14, 0.16, 0.16]) * max(0.0, cv - 0.50)
        elif tid == 1:  # Crisp Moon-White collar & cuffs
            c = C_COLLAR_W * (0.75 + 0.25 * a)
        elif tid == 2:  # Sculpted warm alabaster-jade skin
            c = C_SKIN_JADE * (0.64 + 0.36 * a)
        elif tid == 3:  # Deep ink Daoist hair
            c = C_HAIR_INK * (0.65 + 0.35 * a)
        elif tid == 4:  # Silvery immortal beard
            c = C_BEARD_SIL * (0.74 + 0.26 * a)
        else:           # Dark ink cloud-boots
            c = C_HAIR_INK * (0.55 + 0.45 * a)
        vcols_m.append(tuple(float(x) / 12.92 if x <= 0.04045 else ((float(x) + 0.055) / 1.055) ** 2.4 for x in np.clip(c, 0.03, 0.98)))

    for poly in mesh_m.polygons:
        for li in poly.loop_indices:
            vi = mesh_m.loops[li].vertex_index
            r, g, b = vcols_m[vi]
            col_m.data[li].color = (r, g, b, 1.0)
            uv1_m[li].uv = (float(ao_m[vi]), float(curv_m[vi]))
    mesh_m.update()
    assign_material(master, make_vcol_pbr_material("MAT_VT_Master", roughness=0.48, sheen=0.65, sheen_roughness=0.45, coat=0.14))

    specs = [
        (plinth, lambda p, n, ao, cv, uv: tuple(np.clip(C_EBONY * (0.65 + 0.35 * ao) + np.array([0.04, 0.04, 0.05]) * max(0.0, cv - 0.52), 0.04, 0.95)),
         make_vcol_pbr_material("MAT_VT_Plinth", roughness=0.24, metallic=0.14, coat=0.80, coat_roughness=0.16)),
        (cliff, lambda p, n, ao, cv, uv: tuple(np.clip(C_CLIFF_DEEP * (1.0 - ao) * 0.45 + C_CLIFF_HI * (0.45 * ao + max(0.0, cv - 0.48) * 1.4), 0.06, 0.92)),
         make_vcol_pbr_material("MAT_VT_Cliff", roughness=0.72, metallic=0.06, bump_scale=38.0, bump_strength=0.08)),
        (pine_trunk, lambda p, n, ao, cv, uv: tuple(np.clip((C_BARK_DEEP * (1.0 - ao) * 0.4 + C_BARK_HI * (0.6 + 0.4 * ao)) + np.array([0.12, 0.09, 0.06]) * max(0.0, cv - 0.5), 0.05, 0.90)),
         make_vcol_pbr_material("MAT_VT_Trunk", roughness=0.78, metallic=0.04, bump_scale=52.0, bump_strength=0.10)),
        (pine_canopy, lambda p, n, ao, cv, uv: tuple(np.clip((C_PINE_DEEP * (1.0 - ao) * 0.45 + C_PINE_HI * (0.55 + 0.45 * ao)) + np.array([0.10, 0.16, 0.10]) * max(0.0, cv - 0.48), 0.05, 0.92)),
         make_vcol_pbr_material("MAT_VT_Canopy", roughness=0.64, sheen=0.45, bump_scale=65.0, bump_strength=0.08)),
        (sashes, lambda p, n, ao, cv, uv: tuple(np.clip(C_SASH * (0.68 + 0.32 * ao), 0.15, 0.98)),
         make_vcol_pbr_material("MAT_VT_Sash", roughness=0.42, sheen=0.75, coat=0.12)),
        (qi_ribbons, lambda p, n, ao, cv, uv: tuple(np.clip(C_GILT * (0.78 + 0.22 * ao), 0.35, 0.99)),
         make_vcol_pbr_material("MAT_VT_Qi", roughness=0.20, metallic=0.90, coat=0.35)),
        (gilt_accents, lambda p, n, ao, cv, uv: tuple(np.clip(C_GILT * (0.70 + 0.30 * ao), 0.25, 0.99)),
         make_vcol_pbr_material("MAT_VT_Gilt", roughness=0.18, metallic=0.94, coat=0.30)),
    ]

    for o, cfn, mat in specs:
        ao, curv = compute_vertex_ao_and_curvature(o, scene_bvh=bvh, ao_dist=0.45, n_rays=22)
        write_vcol_and_uv1(o, cfn, ao_arr=ao, curv_arr=curv)
        assign_material(o, mat)

    out_base = os.path.join(OUT_DIR, "vitrine_taiji_master")
    export_all_formats(all_objs, out_base, export_stl=False, save_blend=True)

    render_4angle_sheet(
        all_objs,
        os.path.join(RENDER_DIR, "preview_vitrine_taiji_master.png"),
        title="02 Vitrine Taiji Master · Fine-Art Sculpture",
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
