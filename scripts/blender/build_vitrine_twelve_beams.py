#!/usr/bin/env python3
"""
Vitrine Luxury Exhibit #03 (Epilogue Collector Edition ONLY):
一柱十二梁 · 故宫大木作典藏榫卯模型 (Wuyunlou One Pillar Twelve Beams — Museum Collector Edition)

Dedicated museum-grade sculpture for `wudang-figurines.json` -> `/models/vitrine_twelve_beams.glb`
(does NOT alter Act 1's floating shrine `twelve_beams_baked.glb`!).

Preserves 100% of `v7-figurine-shop.js` interactive 30-piece radial explode animation:
  - Every `Beam_T{tier}_{k}` and `Beam_T{tier}_{k}_Wedge` carries glTF extras:
    `kind="beam"`, `tier=tier`, `dir=[sin(yaw), cos(yaw)]`, `y=yc`
  - `Dougong_Crown` & `Dougong_HardwoodAccent` carry glTF extras: `kind="crown"`

Art Direction (Palace Museum / Liang Sicheng Architectural Collectible):
- Grand stepped octagonal Ming Sumeru slate-and-ebony plinth (`Base_ExhibitionPedestal`)
  with gleaming brushed-brass octagonal trim & riveted bronze column collar (`Base_BrassInlay`).
- Deeply carved 16-petal upturned lotus bluestone column base (`覆盆莲花柱础`).
- Subtle entasis-tapered Nanmu main pillar (`Pillar_Core`) with dark recessed mortises (`Pillar_MortiseSlots`).
- 12 authentic Ming crescent-cambered `月梁` beams with hidden half-dovetail tenon tongues
  (revealed when exploded!), graceful S-curve `卷杀` ends, stepped `坐斗` bearing blocks
  (with `斗底/斗腰/斗耳`), carved curved `雀替` cloud knee braces, and rosewood locking wedges.
- Authentic multi-tiered Ming Five-Step Imperial Dougong (`五踩重昂斗拱`) with carved curved
  `华拱` bow-arms, tapered diagonal `斜昂` beaks, stepped `散斗`, and coffered lacquer crown frame!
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
    create_lathe,
    create_lofted_tube,
    create_beveled_box,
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


def _create_carved_dou(name, size_xy, height, loc_b):
    """Create an authentic Ming architectural stepped `斗` bearing block (`斗底` sloped base + `斗腰` + `斗耳` ears)."""
    parts = []
    # Lower sloped trapezoidal bowl (`斗欹`)
    bm = bmesh.new()
    hs_b = size_xy * 0.36
    hs_t = size_xy * 0.50
    z0, z1, z2 = -height * 0.50, -height * 0.05, height * 0.50
    v0 = [bm.verts.new(Vector((sx * hs_b, sy * hs_b, z0))) for sx, sy in [(-1, -1), (1, -1), (1, 1), (-1, 1)]]
    v1 = [bm.verts.new(Vector((sx * hs_t, sy * hs_t, z1))) for sx, sy in [(-1, -1), (1, -1), (1, 1), (-1, 1)]]
    v2 = [bm.verts.new(Vector((sx * hs_t, sy * hs_t, z2))) for sx, sy in [(-1, -1), (1, -1), (1, 1), (-1, 1)]]
    bm.faces.new(list(reversed(v0)))
    bm.faces.new(v2)
    for k in range(4):
        kn = (k + 1) % 4
        bm.faces.new((v0[k], v0[kn], v1[kn], v1[k]))
        bm.faces.new((v1[k], v1[kn], v2[kn], v2[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    m = bpy.data.meshes.new(f"{name}_m")
    bm.to_mesh(m)
    bm.free()
    o = bpy.data.objects.new(name, m)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc_b
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.transform_apply(location=True)
    _bevel_apply(o, width=min(size_xy, height) * 0.08, segments=1)
    set_smooth(o, False)
    return o


def build_grand_lotus_pedestal():
    """
    Grand Stepped Octagonal Ming Sumeru Base + Carved 16-Petal Lotus Drum (`Base_ExhibitionPedestal`)
    + Brushed-Brass Octagonal Inlay Rim & Riveted Column Collar (`Base_BrassInlay`)
    + Turned Rosewood Collar (`Base_HardwoodCollar`).
    """
    stone_parts = []
    brass_parts = []

    # 1. Grand stepped octagonal Sumeru stone & lotus drum (radius 0.66m -> museum presence!)
    prof = [
        (0.01,  0.000),
        (0.660, 0.000),
        (0.660, 0.055),  # Lower octagonal step
        (0.600, 0.075),
        (0.560, 0.095),  # Recessed Sumeru waist
        (0.595, 0.125),
        (0.595, 0.160),  # Upper octagonal deck
        (0.420, 0.168),  # Step in to lotus drum base
        (0.435, 0.195),  # Lower lotus bead
        (0.415, 0.255),  # Swelling 16-petal lotus dome (覆盆莲瓣)
        (0.320, 0.315),
        (0.240, 0.345),  # Upper flat column seating pad
        (0.01,  0.345),
    ]

    def _oct_and_lotus(r, z, ang, v):
        if z < 0.166:
            # Crisp octagonal Sumeru plinth base!
            sec = ((ang + math.pi / 8.0) % (math.pi / 4.0)) - math.pi / 8.0
            return r / max(0.92, math.cos(sec))
        elif 0.185 < z < 0.325:
            # Deeply carved 16 upturned Ming lotus petals with crisp central midribs!
            petal = 0.5 + 0.5 * math.cos(ang * 16.0)
            midrib = 0.5 + 0.5 * math.cos(ang * 32.0)
            return r * (1.0 + 0.065 * (petal ** 1.35) + 0.014 * (midrib ** 3.0))
        return r

    drum = create_lathe("ped_sumeru_lotus", prof, segments=64, loc=(0, 0, 0), radial_mod_fn=_oct_and_lotus)
    stone_parts.append(drum)

    # 2. Gleaming Brushed-Brass Octagonal Trim Bands on Sumeru Base + Riveted Column Bronze Collar (`铜箍`)!
    for z_ring, r_oct, rt in [(0.058, 0.652, 0.010), (0.162, 0.590, 0.012)]:
        pts = []
        for k in range(9):
            a = math.radians(22.5 + 45 * (k % 8))
            pts.append(Vector((math.cos(a) * r_oct, math.sin(a) * r_oct, z_ring)))
        brass_parts.append(create_lofted_tube(f"ped_brass_{z_ring:.2f}", pts, radius_fn=lambda u, r=rt: r, radial_segs=8))

    # Riveted bronze reinforcement collar band hugging the pillar foot (z = 0.36..0.44)
    bpy.ops.mesh.primitive_cylinder_add(vertices=36, radius=0.172, depth=0.068, location=(0, 0, 0.405))
    b_col = bpy.context.active_object
    b_col.name = "pillar_bronze_collar"
    _bevel_apply(b_col, width=0.008, segments=2)
    set_smooth(b_col, True)
    brass_parts.append(b_col)
    for rk in range(12):
        ra = (2.0 * math.pi * rk) / 12.0
        brass_parts.append(create_ellipsoid(f"collar_rivet_{rk}", (0.013, 0.013, 0.013), loc=(math.cos(ra) * 0.174, math.sin(ra) * 0.174, 0.405), segs=10, rings=8))

    # 3. Turned Rosewood Column Seating Collar (`櫍`, z = 0.335..0.380)
    c_prof = [(0.15, 0.335), (0.232, 0.340), (0.238, 0.358), (0.210, 0.376), (0.175, 0.382), (0.15, 0.382)]
    collar = create_lathe("Base_HardwoodCollar", c_prof, segments=40, loc=(0, 0, 0))

    ped = join_objects(stone_parts, "Base_ExhibitionPedestal", smooth=True)
    brass = join_objects(brass_parts, "Base_BrassInlay", smooth=True)
    return ped, collar, brass


def build_pillar_core():
    """Subtle entasis-tapered Ming Nanmu central pillar (`梭柱`, z = 0.34..2.62) with upper capital necking."""
    prof = [
        (0.01,  0.34),
        (0.162, 0.34),
        (0.158, 0.78),
        (0.153, 1.38),
        (0.147, 1.98),
        (0.142, 2.48),
        (0.154, 2.53),  # Carved capital collar bead (`柱头卷杀箍`)
        (0.154, 2.56),
        (0.146, 2.61),
        (0.01,  2.61),
    ]
    return create_lathe("Pillar_Core", prof, segments=40, loc=(0, 0, 0))


def build_mortise_slots():
    """Crisp dark recessed mortise pockets (`卯眼暗槽`) aligned accurately with all 3 beam tiers."""
    parts = []
    tier_specs = [
        (0.86, 0.0, 0.115, 0.22),
        (1.42, math.pi / 4.0, 0.105, 0.20),
        (2.04, 0.0, 0.095, 0.15),
    ]
    for ty, a0, w, h in tier_specs:
        for k in range(4):
            ang = a0 + k * math.pi / 2.0
            dx, dy = math.sin(ang), -math.cos(ang)
            slot = create_beveled_box(
                f"mort_{ty:.2f}_{k}", (w, 0.065, h),
                loc=(dx * 0.142, dy * 0.142, ty),
                rot=(0, 0, ang), bevel_w=0.005, bevel_segs=1, smooth=False
            )
            parts.append(slot)
    return join_objects(parts, "Pillar_MortiseSlots", smooth=False)


def build_master_ming_beam(name, length, width, height, y_center, yaw_gltf):
    """
    Palace-Museum Ming Crescent Beam (`卷杀月梁`) with:
    - Carved internal half-dovetail mortise tenon tongue (`半燕尾透榫`) revealed upon radial explode!
    - Subtle upward architectural crescent camber (`月梁起翘`) + crisp 45° chamfered arrises
    - Graceful S-curved Ming `卷杀` beam-end taper + sculpted cloud-scroll tip (`霸王拳`)
    - Carved S-curved Ming `雀替` knee bracket hugging the pillar exit
    - Authentic stepped `坐斗` bearing cap block (`斗欹 + 斗耳`) perched near outer beam tip!
    """
    parts = []
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    # Stations from hidden dovetail tenon inside pillar (u=0) -> cantilever scroll tip (u=1)
    stations = [0.00, 0.04, 0.11, 0.15, 0.28, 0.48, 0.68, 0.82, 0.91, 0.97, 1.00]
    hw = width * 0.5
    hh = height * 0.5
    ch = min(width, height) * 0.18
    base_prof = [
        (-hw + ch, -hh), (hw - ch, -hh),
        (hw, -hh + ch), (hw, hh - ch),
        (hw - ch, hh), (-hw + ch, hh),
        (-hw, hh - ch), (-hw, -hh + ch),
    ]

    rings = []
    for u in stations:
        y_loc = -u * length
        # Dovetail tenon flares slightly at u=0.00..0.04, narrows at neck u=0.11, full shaft u>=0.15!
        if u <= 0.04:
            w_mul = 0.74
            h_mul = 0.76
        elif u <= 0.12:
            w_mul = 0.58
            h_mul = 0.74
        else:
            w_mul = 1.0 - 0.14 * max(0.0, (u - 0.80) / 0.20)
            h_mul = 1.0
        # Subtle Ming crescent arch camber along main cantilever (`月梁起拱`)
        camber = height * 0.14 * math.sin(max(0.0, (u - 0.14) / 0.86) * math.pi)
        # Graceful underside Ming `卷杀` upward sweep near beam tip
        bot_lift = height * 0.50 * (max(0.0, (u - 0.66) / 0.34) ** 1.55)
        top_drop = height * 0.12 * max(0.0, (u - 0.88) / 0.12)

        ring = []
        for px, pz in base_prof:
            vx = px * w_mul
            vz = pz * h_mul + camber
            if pz < 0:
                vz = min(hh * 0.38 + camber, vz + bot_lift)
            else:
                vz = vz - top_drop
            ring.append(bm.verts.new(Vector((vx, y_loc, y_center + vz))))
        rings.append((u, ring))

    n_p = len(base_prof)
    for i in range(len(rings) - 1):
        u0, r0 = rings[i]
        u1, r1 = rings[i + 1]
        for j in range(n_p):
            jn = (j + 1) % n_p
            f = bm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))
            f.loops[0][uv_layer].uv = (u0 * 3.0, j / n_p)
            f.loops[1][uv_layer].uv = (u1 * 3.0, j / n_p)
            f.loops[2][uv_layer].uv = (u1 * 3.0, (j + 1) / n_p)
            f.loops[3][uv_layer].uv = (u0 * 3.0, (j + 1) / n_p)
    bm.faces.new(list(reversed(rings[0][1])))
    bm.faces.new(rings[-1][1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    m = bpy.data.meshes.new(f"{name}_core_m")
    bm.to_mesh(m)
    bm.free()
    core = bpy.data.objects.new(f"{name}_core", m)
    bpy.context.scene.collection.objects.link(core)
    parts.append(core)

    # 2. Sculpted Multi-Stepped Ming Cloud Queti Knee Bracket (`雕花雀替`) beneath beam root!
    for qi, (y_off, z_off, qlen, qh) in enumerate([
        (-0.22, -height * 0.56, length * 0.14, height * 0.52),
        (-0.33, -height * 0.42, length * 0.16, height * 0.32),
    ]):
        parts.append(create_beveled_box(
            f"{name}_queti_{qi}", (width * (0.68 - qi * 0.08), qlen, qh),
            loc=(0.0, y_off, y_center + z_off), rot=(-0.18, 0, 0), bevel_w=0.008, bevel_segs=2
        ))

    # 3. Authentic Carved Stepped Ming `坐斗` Purlin Bearing Block perched cleanly on beam cantilever!
    parts.append(_create_carved_dou(f"{name}_dou", width * 1.32, height * 0.48, Vector((0.0, -length * 0.82, y_center + height * 0.72))))

    obj = join_objects(parts, name, smooth=False)
    obj.rotation_euler = Euler((0.0, 0.0, yaw_gltf), 'XYZ')
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return obj


def build_rosewood_wedge(name, y_center, height, width, yaw_gltf):
    """Tapered rosewood locking mortise wedge & draw-pin (`紫檀销楔 + 木销钉`)."""
    w_box = create_beveled_box(
        f"{name}_body", (width * 0.76, 0.24, height * 0.30),
        loc=(0.0, -0.14, y_center + height * 0.48),
        rot=(0.08, 0, 0), bevel_w=0.006, bevel_segs=2, smooth=False
    )
    pin = create_beveled_box(
        f"{name}_pin", (width * 0.44, 0.058, height * 0.78),
        loc=(0.0, -0.22, y_center + height * 0.32),
        bevel_w=0.005, bevel_segs=2, smooth=False
    )
    obj = join_objects([w_box, pin], name, smooth=False)
    obj.rotation_euler = Euler((0.0, 0.0, yaw_gltf), 'XYZ')
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return obj


def build_imperial_five_step_dougong():
    """
    Palace-Museum Multi-Tiered Ming Imperial Five-Step Dougong (`五踩重昂斗拱冠`):
    - Carved trapezoidal `大坐斗` (NOT a plain box!)
    - 3 tiers of gracefully curved `华拱` bow-arms with stepped `卷杀` upturned tips
    - 16 miniature carved `散斗` & `交互斗` bearing blocks perched accurately on every arm tip
    - 4 diagonal sleek angled Ming `斜昂` cantilevered lever-beaks (`昂嘴`)
    - Coffered square ceiling cornice frame (`藻井撩檐枋框`) at the summit!
    """
    crown_parts = []
    accent_parts = []

    def _curved_gong_arm(name, span_len, width, height, zc, yaw):
        """Carved bow-shaped Ming `华拱` cantilever arm with curved underside `卷杀` at BOTH ends."""
        bm = bmesh.new()
        xs = [-0.50, -0.44, -0.34, -0.18, 0.0, 0.18, 0.34, 0.44, 0.50]
        hw = width * 0.5
        hh = height * 0.5
        ch = min(width, height) * 0.16
        prof = [(-hw + ch, -hh), (hw - ch, -hh), (hw, -hh + ch), (hw, hh - ch), (hw - ch, hh), (-hw + ch, hh), (-hw, hh - ch), (-hw, -hh + ch)]
        rings = []
        for s in xs:
            y_pos = s * span_len
            edge_t = max(0.0, (abs(s) - 0.28) / 0.22)
            lift = height * 0.48 * (edge_t ** 1.65)
            ring = []
            for px, pz in prof:
                vz = min(hh * 0.30, pz + lift) if pz < 0 else pz
                ring.append(bm.verts.new(Vector((px, y_pos, zc + vz))))
            rings.append(ring)
        np_p = len(prof)
        for i in range(len(rings) - 1):
            for j in range(np_p):
                jn = (j + 1) % np_p
                bm.faces.new((rings[i][j], rings[i + 1][j], rings[i + 1][jn], rings[i][jn]))
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        m = bpy.data.meshes.new(f"{name}_m")
        bm.to_mesh(m)
        bm.free()
        o = bpy.data.objects.new(name, m)
        bpy.context.scene.collection.objects.link(o)
        o.rotation_euler = Euler((0, 0, yaw), 'XYZ')
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.transform_apply(rotation=True)
        set_smooth(o, False)
        return o

    # Tier 0: Carved main bearing bowl `大坐斗` (z = 2.58)
    crown_parts.append(_create_carved_dou("dg_zuodou", 0.36, 0.115, Vector((0, 0, 2.60))))

    # Tier 1, 2, 3: Three stepping cruciform curved `华拱` bow-arms + carved `散斗` blocks!
    for lvl, (span, aw, ah, zc) in enumerate([
        (0.64, 0.095, 0.088, 2.70),
        (0.88, 0.088, 0.085, 2.81),
        (1.06, 0.082, 0.078, 2.92),
    ]):
        for yaw in (0.0, math.pi / 2.0):
            crown_parts.append(_curved_gong_arm(f"dg_gong_{lvl}_{yaw:.1f}", span, aw, ah, zc, yaw))
            for s in (-1, 1):
                dx = math.sin(yaw) * s * (span * 0.44)
                dy = math.cos(yaw) * s * (span * 0.44)
                dou = _create_carved_dou(f"dg_dou_{lvl}_{yaw:.1f}_{s}", 0.115, 0.056, Vector((dx, dy, zc + ah * 0.5 + 0.022)))
                if lvl >= 1:
                    accent_parts.append(dou)
                else:
                    crown_parts.append(dou)

    # Diagonal 45-degree sleek Ming angled `斜昂` beaks (cantilevered slightly downward like real roof levers!)
    for yaw in (math.pi / 4.0, 3.0 * math.pi / 4.0):
        ang = create_beveled_box(f"dg_ang_{yaw:.2f}", (0.068, 1.04, 0.062), loc=(0, 0, 2.86), rot=(0, 0, yaw), bevel_w=0.008, bevel_segs=2, smooth=False)
        accent_parts.append(ang)

    # Coffered square cornice frame (`藻井撩檐枋框`) crowning the Dougong!
    frame_s = 0.88
    for yaw in (0.0, math.pi / 2.0):
        for s in (-1, 1):
            dx = math.sin(yaw) * s * (frame_s * 0.46)
            dy = math.cos(yaw) * s * (frame_s * 0.46)
            accent_parts.append(create_beveled_box(f"dg_rail_{yaw:.1f}_{s}", (frame_s, 0.09, 0.056), loc=(dx, dy, 3.00), rot=(0, 0, yaw), bevel_w=0.007, bevel_segs=2, smooth=False))
    # Recessed inner coffer lid
    crown_parts.append(create_beveled_box("dg_coffer_panel", (0.74, 0.74, 0.036), loc=(0, 0, 3.01), bevel_w=0.005, bevel_segs=1, smooth=False))

    crown = join_objects(crown_parts, "Dougong_Crown", smooth=False)
    accent = join_objects(accent_parts, "Dougong_HardwoodAccent", smooth=False)
    return crown, accent


def main():
    clear_scene()

    ped, collar, brass = build_grand_lotus_pedestal()
    pillar = build_pillar_core()
    mortises = build_mortise_slots()

    beam_objs = []
    wedge_objs = []
    tier_defs = [
        (0, 0.86, 0.21, 0.145, 0.0,          [1.22, 1.06, 1.22, 1.06]),
        (1, 1.42, 0.19, 0.132, math.pi / 4., [1.16, 1.02, 1.16, 1.02]),
        (2, 2.04, 0.16, 0.118, 0.0,          [1.06, 0.92, 1.06, 0.92]),
    ]
    for tier, yc, bh, bw, a0, lens in tier_defs:
        for k in range(4):
            yaw = a0 + k * (math.pi / 2.0)
            b_name = f"Beam_T{tier}_{k}"
            w_name = f"Beam_T{tier}_{k}_Wedge"
            b_obj = build_master_ming_beam(b_name, lens[k], bw, bh, yc, yaw)
            w_obj = build_rosewood_wedge(w_name, yc, bh, bw, yaw)
            # Write exact glTF extras so v7-figurine-shop.js radial explode + dashed guides work 100%!
            dir_xz = [float(math.sin(yaw)), float(math.cos(yaw))]
            for target_o in (b_obj, w_obj):
                target_o["kind"] = "beam"
                target_o["tier"] = int(tier)
                target_o["dir"] = dir_xz
                target_o["y"] = float(yc)
            beam_objs.append(b_obj)
            wedge_objs.append(w_obj)

    dg_crown, dg_accent = build_imperial_five_step_dougong()
    dg_crown["kind"] = "crown"
    dg_accent["kind"] = "crown"

    all_objs = [ped, collar, brass, pillar, mortises] + beam_objs + wedge_objs + [dg_crown, dg_accent]
    for o in all_objs:
        smart_uv_if_missing(o)

    print("Computing BVH raytraced AO & luxury Nanmu wood grain for Vitrine Twelve Beams (31 nodes)...")
    bvh = build_scene_bvh(all_objs)

    def col_timber(pos, nrm, ao, curv, uv0):
        grain = 0.5 + 0.5 * math.sin((pos.x * 32.0 + pos.y * 32.0 + math.sin(pos.z * 11.0) * 1.4) + pos.z * 14.0)
        fine = 0.5 + 0.5 * math.cos(pos.x * 82.0 - pos.y * 72.0 + pos.z * 20.0)
        g_mod = 0.86 + 0.16 * grain + 0.06 * fine
        base = np.array([0.78, 0.52, 0.30]) * g_mod
        bevel_hi = max(0.0, curv - 0.51) * 0.32 * np.array([0.96, 0.78, 0.52])
        c = (base + bevel_hi) * (0.42 + 0.58 * ao)
        return tuple(np.clip(c, 0.08, 0.98))

    def col_hardwood(pos, nrm, ao, curv, uv0):
        grain = 0.90 + 0.14 * math.sin(pos.x * 46.0 + pos.y * 46.0 + pos.z * 28.0)
        base = np.array([0.46, 0.22, 0.13]) * grain
        c = base * (0.45 + 0.55 * ao) + max(0.0, curv - 0.51) * np.array([0.26, 0.16, 0.08])
        return tuple(np.clip(c, 0.06, 0.96))

    def col_stone(pos, nrm, ao, curv, uv0):
        # Dark ebony-slate Sumeru base (z < 0.17) transitioning cleanly to cool carved bluestone lotus drum!
        if pos.z < 0.168:
            base = np.array([0.14, 0.16, 0.19])
        else:
            base = np.array([0.46, 0.51, 0.56])
        ridge = max(0.0, curv - 0.49) * 0.28
        c = (base + ridge) * (0.40 + 0.60 * ao)
        return tuple(np.clip(c, 0.05, 0.95))

    def col_brass(pos, nrm, ao, curv, uv0):
        c = np.array([0.95, 0.78, 0.38]) * (0.68 + 0.32 * ao)
        return tuple(np.clip(c, 0.25, 0.99))

    def col_mortise(pos, nrm, ao, curv, uv0):
        return (0.07, 0.04, 0.025)

    def col_dougong(pos, nrm, ao, curv, uv0):
        base = np.array([0.66, 0.16, 0.13])
        gold_edge = max(0.0, curv - 0.51) * 0.50 * np.array([0.94, 0.76, 0.38])
        c = (base + gold_edge) * (0.42 + 0.58 * ao)
        return tuple(np.clip(c, 0.06, 0.96))

    mat_timber = make_vcol_pbr_material("MAT_Timber_Nanmu", roughness=0.38, metallic=0.04, coat=0.34, bump_scale=40.0, bump_strength=0.07)
    mat_hardwood = make_vcol_pbr_material("MAT_Hardwood_Wedge", roughness=0.34, metallic=0.06, coat=0.40, bump_scale=46.0, bump_strength=0.06)
    mat_stone = make_vcol_pbr_material("MAT_Stone_Pedestal", roughness=0.68, metallic=0.06, bump_scale=34.0, bump_strength=0.12)
    mat_brass = make_vcol_pbr_material("MAT_Brass_Inlay", roughness=0.20, metallic=0.94, coat=0.28)
    mat_mortise = make_vcol_pbr_material("MAT_Mortise_Pocket", roughness=0.94, metallic=0.0)
    mat_dougong = make_vcol_pbr_material("MAT_Dougong_Vermilion", roughness=0.26, metallic=0.06, coat=0.60, bump_scale=44.0, bump_strength=0.04)

    for o in all_objs:
        ao, curv = compute_vertex_ao_and_curvature(o, scene_bvh=bvh, ao_dist=0.42, n_rays=18)
        if o == ped:
            cfn, mat = col_stone, mat_stone
        elif o == brass:
            cfn, mat = col_brass, mat_brass
        elif o == mortises:
            cfn, mat = col_mortise, mat_mortise
        elif o in (collar, dg_accent) or o in wedge_objs:
            cfn, mat = col_hardwood, mat_hardwood
        elif o == dg_crown:
            cfn, mat = col_dougong, mat_dougong
        else:
            cfn, mat = col_timber, mat_timber
        write_vcol_and_uv1(o, cfn, ao_arr=ao, curv_arr=curv)
        assign_material(o, mat)

    out_base = os.path.join(OUT_DIR, "vitrine_twelve_beams")
    export_all_formats(all_objs, out_base, export_stl=False, save_blend=True)

    render_4angle_sheet(
        all_objs,
        os.path.join(RENDER_DIR, "preview_vitrine_twelve_beams.png"),
        title="03 Vitrine Twelve Beams · Palace Carpentry",
        samples=48,
        angles=[
            ("Hero 3/4", -36, 20, 3.25),
            ("Front Symmetry", 0, 14, 3.20),
            ("Diagonal 45", -45, 26, 3.25),
            ("Low Dougong Up", 142, 10, 3.25),
        ],
    )


if __name__ == "__main__":
    main()
