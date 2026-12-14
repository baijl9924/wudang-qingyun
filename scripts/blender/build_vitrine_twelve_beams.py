#!/usr/bin/env python3
"""
Vitrine Luxury Exhibit #03 (Epilogue Collector Edition ONLY — Pass 2 Reference-Guided Masterpiece):
一柱十二梁 · 故宫大木作典藏榫卯构 (Wuyunlou One Pillar Twelve Beams — Ming Yongle 1412)

Dedicated museum-grade architectural sculpture for `wudang-figurines.json` -> `/models/vitrine_twelve_beams.glb`
honoring Wudang Mountain Taizipo Wuyunlou (五云楼, Ming Yongle 1412), modeled directly to our Palace Museum
AI concept reference (`ref_03_twelve_beams_v2`) in authentic Ming Official Carpentry (`《营造法式》/ 明官式大木作`):

  1. Monumental Unified Carved Wudang Bluestone Sumeru & Double-Lotus Base (`Base_ExhibitionPedestal`):
     - Tall octagonal Ming Sumeru pedestal (`须弥座`, Z=0.00..0.305) with crisp `圭脚` foot, single
       refined hairline brushed-brass lower molding fillet (`Base_BrassInlay`), tall recessed `束腰`
       panels framing bold carved Ming `开光如意卷云` cloud scrolls, 8 corner pilasters, and heavy
       beveled octagonal cornice deck.
     - Double-tier sculpted `下覆莲 + 上仰莲` (16+16 overlapping downturned lower lotus petals +
       waisted stone neck + 16 upturned upper lotus petals cradling the column foot), all unified
       in rich weathered Wudang bluestone (`深青石浮雕`) with crisp chiseled crevice AO.
     - Turned dark rosewood `櫍` seating collar (`Base_HardwoodCollar`) + riveted antique bronze
       pillar-foot band (`Base_BrassInlay`).
  2. Entasis Ming Nanmu Pillar (`Pillar_Core`) & 12 Chamfered Through-Mortises (`Pillar_MortiseSlots`):
     - Continuous Ming entasis shaft (`梭柱收分`) with carved necking collar & hidden pillar-top
       cruciform `馒头榫` tenon (revealed dramatically on explode!).
  3. Graceful Pagoda-Tapering 12 Beams (`下长上短`, `Beam_T{tier}_{k}`) & Rosewood Wedges (`_Wedge`):
     - Pagoda taper (Tier 0 widest -> Tier 1 medium -> Tier 2 crisply narrower), sleek crescent
       beams with refined beveled side panels, upturned carved `卷云梁头` prow finials, and a
       single super-clean notched Ming `坐斗` bearing block on a molded `皿板` pad at every tip.
     - True pierced openwork Ming `镂空雕花雀替` knee brackets constructed from interlocking curved
       filigree cloud-scroll ribs with REAL open negative-space cutouts!
     - Full museum-dissection flared Half-Dovetail Through-Tenons (`半燕尾钩头透榫 + 销楔槽 + 齐肩榫肩`)
       and carved rosewood `走马销楔` wedges + octagonal draw-pins revealed cleanly on explode!
  4. Monumental 8-Direction Wood-Toned `五踩重昂斗拱` (`Dougong_HardwoodAccent`) Crowned by an
     Octagonal Ming Imperial Vermilion Pavilion Gallery (`五云楼八角朱漆栏台藻井`, `Dougong_Crown`):
     - Dense 8-way radial multi-tier wood-toned Five-Step Double-Ang Dougong with stepped curved
       `华拱`, interlocking octagonal `瓜子拱 / 慢拱`, notched `交互斗 / 散斗`, and bold sweeping
       downward-angled `琴面双下昂` lever beaks!
     - Crowned by an octagonal Ming imperial vermilion pavilion gallery featuring a true 3D recessed
       coffered square-grid soffit ceiling (`天花井口方格`) underneath AND miniature pierced octagonal
       palace balustrades (`八角望柱 + 寻杖 + 竖棂条 + 裙板`) framing an inner caisson courtyard!

Preserves 100% of `vitrine-studio.ts` & `vitrine-materials.ts` 31-node & interactive explode contracts.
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
    clear_scene,
    make_vcol_pbr_material,
    assign_material,
    set_smooth,
    join_objects,
    create_lofted_tube,
    create_beveled_box,
    create_ellipsoid,
    build_scene_bvh,
    compute_vertex_ao_and_curvature,
    write_vcol_and_uv1,
    export_all_formats,
    render_4angle_sheet,
)

OUT_DIR = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else os.path.expanduser("~/wudang_blender/out")
RENDER_DIR = (
    sys.argv[sys.argv.index("--") + 2]
    if "--" in sys.argv and len(sys.argv) > sys.argv.index("--") + 2
    else os.path.expanduser("~/wudang_blender/renders")
)


# ==============================================================================
# ARCHITECTURAL CONSTANTS (Graceful Pagoda Taper `下长上短` matching ref_03!)
# ==============================================================================

TIER_DEFS = [
    # (tier, yc, beam_h, beam_w, a0, lengths_4)
    (0, 1.05, 0.178, 0.126, 0.0,          [1.34, 1.24, 1.34, 1.24]),
    (1, 1.56, 0.166, 0.118, math.pi / 4., [1.14, 1.04, 1.14, 1.04]),
    (2, 2.06, 0.154, 0.110, 0.0,          [0.92, 0.84, 0.92, 0.84]),
]


def pillar_radius_at(z):
    """Continuous Ming entasis (`梭柱收分`) radius along Pillar_Core shaft (z in 0.56..2.38)."""
    t = max(0.0, min(1.0, (z - 0.56) / (2.38 - 0.56)))
    return 0.172 - 0.024 * (t ** 1.15) + 0.0025 * math.sin(t * math.pi)


# ==============================================================================
# STRETCH-FREE UV, TRANSFORM & ARCHITECTURAL EDGE-SPLIT UTILITIES
# ==============================================================================

def apply_metric_box_uv(obj, v_axis='Y', scale=1.35):
    """
    Stretch-free uniform metric box/triplanar UV projection onto `UVMap`.
    `woodGrainBump` in `vitrine-materials.ts` has wood grain lines flowing along V (constant U):
      - v_axis='Y': grain runs cleanly along local Y (beams, gong arms, wedges, ang beaks before yaw).
      - v_axis='Z': grain runs vertically along Z.
      - v_axis='TRIPLANAR': uniform isotropic mineral/bronze UV scale on all faces.
    """
    mesh = obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    uv_layer = bm.loops.layers.uv.get("UVMap") or bm.loops.layers.uv.new("UVMap")
    bm.normal_update()

    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for lp in f.loops:
            co = lp.vert.co
            if v_axis == 'Y':
                if ay >= ax and ay >= az:
                    u, v = co.x * scale, co.z * scale
                elif ax >= az:
                    u, v = co.z * scale, co.y * scale
                else:
                    u, v = co.x * scale, co.y * scale
            else:
                if az >= ax and az >= ay:
                    u, v = co.x * scale, co.y * scale
                elif ax >= ay:
                    u, v = co.y * scale, co.z * scale
                else:
                    u, v = co.x * scale, co.z * scale
            lp[uv_layer].uv = (u, v)

    bm.to_mesh(mesh)
    bm.free()
    mesh.update()


def apply_transform(obj, loc=True, rot=True, scale=True):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=loc, rotation=rot, scale=scale)


def apply_architectural_edgesplit(obj, angle_deg=44.0):
    """
    Smooth-shade curved faces (< angle_deg) while splitting crisp architectural creases (>= angle_deg)
    AFTER vertex-color & AO baking (preserving UVMap, UVMap_AO, and Color cleanly!).
    """
    set_smooth(obj, True)
    mod = obj.modifiers.new("ArchEdgeSplit", 'EDGE_SPLIT')
    mod.use_edge_angle = True
    mod.split_angle = math.radians(angle_deg)
    mod.use_edge_sharp = False
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)


def create_revolved_profile(name, profile_rz, segments=40, u_repeat=2.0, v_scale=1.15, smooth=True, radial_mod_fn=None):
    """Clean revolved lathe around Z with seam-free metric V=z*v_scale and U=(j/segs)*u_repeat."""
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    rings = []
    for r, z in profile_rz:
        ring = []
        for j in range(segments):
            ang = (j / segments) * 2.0 * math.pi
            rm = radial_mod_fn(r, z, ang) if radial_mod_fn else r
            ring.append(bm.verts.new(Vector((rm * math.cos(ang), rm * math.sin(ang), z))))
        rings.append((z, ring))

    for i in range(len(rings) - 1):
        z0, r0 = rings[i]
        z1, r1 = rings[i + 1]
        v0, v1 = z0 * v_scale, z1 * v_scale
        for j in range(segments):
            jn = (j + 1) % segments
            u0 = (j / segments) * u_repeat
            u1 = ((j + 1) / segments) * u_repeat
            try:
                f = bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
                f.loops[0][uv_layer].uv = (u0, v0)
                f.loops[1][uv_layer].uv = (u1, v0)
                f.loops[2][uv_layer].uv = (u1, v1)
                f.loops[3][uv_layer].uv = (u0, v1)
            except ValueError:
                pass

    if profile_rz[0][0] > 1e-4:
        c = bm.verts.new(Vector((0.0, 0.0, profile_rz[0][1])))
        r0 = rings[0][1]
        for j in range(segments):
            jn = (j + 1) % segments
            f = bm.faces.new((c, r0[jn], r0[j]))
            for lp in f.loops:
                lp[uv_layer].uv = (lp.vert.co.x * v_scale, lp.vert.co.y * v_scale)
    if profile_rz[-1][0] > 1e-4:
        c = bm.verts.new(Vector((0.0, 0.0, profile_rz[-1][1])))
        r1 = rings[-1][1]
        for j in range(segments):
            jn = (j + 1) % segments
            f = bm.faces.new((c, r1[j], r1[jn]))
            for lp in f.loops:
                lp[uv_layer].uv = (lp.vert.co.x * v_scale, lp.vert.co.y * v_scale)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    set_smooth(obj, smooth)
    return obj


def create_chamfered_octagon_lathe(name, profile_rz, chamfer_deg=2.2, cap_bottom=True, cap_top=True):
    """Crisp architectural octagonal stonework/timber lathe (8 planar faces + chamfered corners at 22.5°+k*45°)."""
    bm = bmesh.new()
    angles = []
    ch_rad = math.radians(chamfer_deg)
    for k in range(8):
        base_a = math.radians(22.5 + k * 45.0)
        angles.append(base_a - ch_rad)
        angles.append(base_a + ch_rad)
    n_ang = len(angles)

    rings = []
    for r, z in profile_rz:
        rings.append([bm.verts.new(Vector((r * math.cos(a), r * math.sin(a), z))) for a in angles])

    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for j in range(n_ang):
            jn = (j + 1) % n_ang
            bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))

    if cap_bottom and profile_rz[0][0] > 1e-4:
        c0 = bm.verts.new(Vector((0.0, 0.0, profile_rz[0][1])))
        for j in range(n_ang):
            jn = (j + 1) % n_ang
            bm.faces.new((c0, rings[0][jn], rings[0][j]))
    if cap_top and profile_rz[-1][0] > 1e-4:
        c1 = bm.verts.new(Vector((0.0, 0.0, profile_rz[-1][1])))
        for j in range(n_ang):
            jn = (j + 1) % n_ang
            bm.faces.new((c1, rings[-1][j], rings[-1][jn]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    apply_metric_box_uv(obj, v_axis='TRIPLANAR', scale=1.6)
    set_smooth(obj, True)
    return obj


def create_octagonal_ring_frame(name, z_c, r_oct, radial_w, height_z, bevel_w=0.0):
    """Build a crisp closed octagonal mitered molding frame (8 straight beams around r_oct)."""
    parts = []
    for k in range(8):
        a0 = math.radians(22.5 + k * 45.0)
        a1 = math.radians(22.5 + ((k + 1) % 8) * 45.0)
        p0 = Vector((math.cos(a0) * r_oct, math.sin(a0) * r_oct, z_c))
        p1 = Vector((math.cos(a1) * r_oct, math.sin(a1) * r_oct, z_c))
        mid = (p0 + p1) * 0.5
        seg_len = (p1 - p0).length + radial_w * 0.60
        f_ang = math.radians((k + 1) * 45.0)
        bar = create_beveled_box(
            f"{name}_{k}", (radial_w, seg_len, height_z),
            loc=mid, rot=(0.0, 0.0, f_ang), bevel_w=bevel_w, bevel_segs=1, smooth=True,
        )
        apply_metric_box_uv(bar, v_axis='Y', scale=1.8)
        parts.append(bar)
    return parts


# ==============================================================================
# AUTHENTIC MING CARPENTRY BUILDERS (斗 / 拱 / 斜昂 / 莲瓣 / 镂空雀替)
# ==============================================================================

def create_notched_ming_dou(
    name,
    size_xy,
    height,
    loc_b,
    slot_type='CROSS',
    slot_ratio=0.36,
    add_minban=False,
    yaw=0.0,
    underside_recess=False,
    compact=False,
):
    """
    Authentic Ming Carved `斗` Bearing Block:
      - Optional molded `皿板` bearing plate
      - Concave `斗欹` flared bowl -> vertical `斗腰` collar
      - Deeply recessed `斗口` notches (`CROSS`, `SINGLE_X`, `SINGLE_Y`) flanked by sculpted `斗耳`!
    `loc_b` is the BOTTOM center of the `斗`.
    """
    parts = []
    z_base = 0.0

    if add_minban:
        mb_h = height * 0.15
        mb = create_beveled_box(
            f"{name}_mb", (size_xy * 0.84, size_xy * 0.84, mb_h),
            loc=(0.0, 0.0, mb_h * 0.5), bevel_w=0.0 if compact else min(size_xy, mb_h) * 0.16,
            bevel_segs=1, smooth=True,
        )
        parts.append(mb)
        z_base = mb_h * 0.88

    bowl_h = height - z_base
    z_qi_top = z_base + bowl_h * 0.48
    z_yao_top = z_base + bowl_h * 0.62
    ear_h = bowl_h * 0.38

    bm = bmesh.new()
    hs = size_xy * 0.5
    if compact:
        ring_specs = [
            (0.65, z_base),
            (0.82, z_base + bowl_h * 0.24),
            (1.00, z_qi_top),
            (1.00, z_yao_top),
        ]
        rings = []
        for mul, zv in ring_specs:
            w = hs * mul
            pts = [(-w, -w), (w, -w), (w, w), (-w, w)]
            rings.append([bm.verts.new(Vector((px, py, zv))) for px, py in pts])
    else:
        ring_specs = [
            (0.65, z_base),
            (0.75, z_base + bowl_h * 0.18),
            (0.95, z_qi_top - bowl_h * 0.04),
            (1.00, z_qi_top),
            (1.00, z_yao_top),
        ]
        ch_frac = 0.08
        rings = []
        for mul, zv in ring_specs:
            w = hs * mul
            c = w * ch_frac
            pts = [
                (-w + c, -w), (w - c, -w), (w, -w + c), (w, w - c),
                (w - c, w), (-w + c, w), (-w, w - c), (-w, -w + c),
            ]
            rings.append([bm.verts.new(Vector((px, py, zv))) for px, py in pts])

    np_p = len(rings[0])
    for i in range(len(rings) - 1):
        for j in range(np_p):
            jn = (j + 1) % np_p
            bm.faces.new((rings[i][j], rings[i][jn], rings[i + 1][jn], rings[i + 1][j]))
    bm.faces.new(rings[-1])

    if underside_recess:
        z_rec = z_base + bowl_h * 0.25
        inner_rim = [bm.verts.new(Vector((p.co.x * 0.64, p.co.y * 0.64, z_base))) for p in rings[0]]
        inner_top = [bm.verts.new(Vector((p.co.x * 0.56, p.co.y * 0.56, z_rec))) for p in rings[0]]
        for j in range(np_p):
            jn = (j + 1) % np_p
            bm.faces.new((rings[0][jn], rings[0][j], inner_rim[j], inner_rim[jn]))
            bm.faces.new((inner_rim[jn], inner_rim[j], inner_top[j], inner_top[jn]))
        bm.faces.new(list(reversed(inner_top)))
    else:
        bm.faces.new(list(reversed(rings[0])))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    m = bpy.data.meshes.new(f"{name}_bowl_m")
    bm.to_mesh(m)
    bm.free()
    bowl = bpy.data.objects.new(f"{name}_bowl", m)
    bpy.context.scene.collection.objects.link(bowl)
    parts.append(bowl)

    slot_w = size_xy * slot_ratio
    ear_w = (size_xy - slot_w) * 0.5
    ear_off = (slot_w + ear_w) * 0.5
    ear_zc = z_yao_top + ear_h * 0.48
    ear_bev = 0.0 if compact else min(ear_w, ear_h) * 0.14

    if slot_type == 'CROSS':
        for sx in (-1, 1):
            for sy in (-1, 1):
                parts.append(create_beveled_box(
                    f"{name}_ear_{sx}_{sy}", (ear_w, ear_w, ear_h * 1.06),
                    loc=(sx * ear_off, sy * ear_off, ear_zc),
                    bevel_w=ear_bev, bevel_segs=1, smooth=True,
                ))
    elif slot_type == 'SINGLE_Y':
        for sx in (-1, 1):
            parts.append(create_beveled_box(
                f"{name}_ear_{sx}", (ear_w, size_xy * 0.99, ear_h * 1.06),
                loc=(sx * ear_off, 0.0, ear_zc),
                bevel_w=ear_bev, bevel_segs=1, smooth=True,
            ))
    elif slot_type == 'SINGLE_X':
        for sy in (-1, 1):
            parts.append(create_beveled_box(
                f"{name}_ear_{sy}", (size_xy * 0.99, ear_w, ear_h * 1.06),
                loc=(0.0, sy * ear_off, ear_zc),
                bevel_w=ear_bev, bevel_segs=1, smooth=True,
            ))

    obj = join_objects(parts, name, smooth=True)
    apply_metric_box_uv(obj, v_axis='Y', scale=1.8)
    obj.rotation_euler = Euler((0.0, 0.0, yaw), 'XYZ')
    obj.location = Vector(loc_b)
    apply_transform(obj, loc=True, rot=True, scale=True)
    return obj


def create_ming_gong_arm(name, span_len, width, height, loc_b, yaw=0.0, saddle_dip=0.08):
    """Carved bow-shaped Ming `华拱 / 瓜子拱 / 慢拱` cantilever arm with authentic upturned `卷杀` ends."""
    bm = bmesh.new()
    xs = [-0.50, -0.44, -0.35, -0.22, -0.12, 0.0, 0.12, 0.22, 0.35, 0.44, 0.50]
    hw = width * 0.5
    hh = height * 0.5
    ch = min(width, height) * 0.15

    rings = []
    for s in xs:
        y_pos = s * span_len
        ab = abs(s)
        bot_lift = height * 0.56 * (((ab - 0.18) / 0.32) ** 1.65) if ab > 0.18 else 0.0
        if 0.12 < ab < 0.36:
            top_drop = height * saddle_dip * (math.sin(((ab - 0.12) / 0.24) * math.pi) ** 1.3)
        else:
            top_drop = 0.0

        cur_hw = hw * (1.0 - 0.10 * max(0.0, (ab - 0.40) / 0.10))
        z_bot = -hh + bot_lift
        z_top = hh - top_drop
        cur_h = max(0.012, z_top - z_bot)
        c = min(ch, cur_h * 0.24, cur_hw * 0.26)
        prof = [
            (-cur_hw + c, z_bot), (cur_hw - c, z_bot),
            (cur_hw, z_bot + c),  (cur_hw, z_top - c),
            (cur_hw - c, z_top),  (-cur_hw + c, z_top),
            (-cur_hw, z_top - c), (-cur_hw, z_bot + c),
        ]
        rings.append([bm.verts.new(Vector((px, y_pos, pz_v))) for px, pz_v in prof])

    n_p = len(rings[0])
    for i in range(len(rings) - 1):
        for j in range(n_p):
            jn = (j + 1) % n_p
            bm.faces.new((rings[i][j], rings[i + 1][j], rings[i + 1][jn], rings[i][jn]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    m = bpy.data.meshes.new(f"{name}_m")
    bm.to_mesh(m)
    bm.free()
    obj = bpy.data.objects.new(name, m)
    bpy.context.scene.collection.objects.link(obj)
    apply_metric_box_uv(obj, v_axis='Y', scale=1.8)
    obj.rotation_euler = Euler((0.0, 0.0, yaw), 'XYZ')
    obj.location = Vector(loc_b)
    apply_transform(obj, loc=True, rot=True, scale=True)
    set_smooth(obj, True)
    return obj


def create_radial_hua_gong(name, r_start, r_end, z_c, width, height, yaw):
    """Single outward-cantilevered Ming `华拱` curved bracket arm (projects from r_start -> r_end along -Y)."""
    bm = bmesh.new()
    us = [0.00, 0.28, 0.54, 0.74, 0.88, 0.96, 1.00]
    hw = width * 0.5
    hh = height * 0.5
    rings = []
    for u in us:
        r = r_start + (r_end - r_start) * u
        bot_lift = height * 0.54 * (((u - 0.32) / 0.68) ** 1.75) if u > 0.32 else 0.0
        cur_hw = hw * (1.0 - 0.14 * max(0.0, (u - 0.74) / 0.26))
        z_bot = z_c - hh + bot_lift
        z_top = z_c + hh
        c = min(cur_hw * 0.24, (z_top - z_bot) * 0.22)
        prof = [
            (-cur_hw + c, z_bot), (cur_hw - c, z_bot),
            (cur_hw, z_bot + c),  (cur_hw, z_top - c),
            (cur_hw - c, z_top),  (-cur_hw + c, z_top),
            (-cur_hw, z_top - c), (-cur_hw, z_bot + c),
        ]
        rings.append([bm.verts.new(Vector((px, -r, pz))) for px, pz in prof])

    n_p = len(rings[0])
    for i in range(len(rings) - 1):
        for j in range(n_p):
            jn = (j + 1) % n_p
            bm.faces.new((rings[i][j], rings[i + 1][j], rings[i + 1][jn], rings[i][jn]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    m = bpy.data.meshes.new(f"{name}_m")
    bm.to_mesh(m)
    bm.free()
    obj = bpy.data.objects.new(name, m)
    bpy.context.scene.collection.objects.link(obj)
    apply_metric_box_uv(obj, v_axis='Y', scale=1.8)
    obj.rotation_euler = Euler((0.0, 0.0, yaw), 'XYZ')
    apply_transform(obj, loc=True, rot=True, scale=True)
    set_smooth(obj, True)
    return obj


def create_ming_ang_beak(name, r_start, r_end, z_start, z_end, width, height, yaw):
    """
    Authentic Sweeping Ming `琴面斜昂` Cantilevered Roof Lever-Beak (matching ref_03 bottom-right!):
    Meaty chiseled timber lever pitching gently (~16-18°) downward with graceful curved upper `琴面`
    bevel and a bold squared-off architectural `昂嘴` hawk-beak tip (ZERO thin spike look!).
    """
    bm = bmesh.new()
    us = [0.00, 0.28, 0.56, 0.74, 0.86, 0.95, 1.00]
    hw = width * 0.5
    hh = height * 0.5

    rings = []
    for u in us:
        r = r_start + (r_end - r_start) * u
        zc = z_start + (z_end - z_start) * (u ** 1.08)
        # Keep structural timber width proud & architectural (only gentle 18% taper at beak tip!)
        w_mul = 1.0 - 0.18 * (max(0.0, (u - 0.62) / 0.38) ** 1.35)
        cur_hw = hw * w_mul

        if u < 0.58:
            top_off = hh
            bot_off = -hh
        else:
            bt = (u - 0.58) / 0.42
            # Classic concave `琴面` bevel tapering to a meaty architectural chisel beak (>= 0.34*h!)
            top_off = hh * (1.0 - 1.02 * (bt ** 1.50)) + hh * 0.20 * (bt ** 3.4)
            bot_off = -hh * (1.0 - 0.38 * (bt ** 1.80))
            if top_off < bot_off + height * 0.34:
                top_off = bot_off + height * 0.34

        ch = min(cur_hw * 0.22, (top_off - bot_off) * 0.22)
        prof = [
            (-cur_hw + ch, zc + bot_off), (cur_hw - ch, zc + bot_off),
            (cur_hw, zc + bot_off + ch),  (cur_hw, zc + top_off - ch),
            (cur_hw - ch, zc + top_off),  (-cur_hw + ch, zc + top_off),
            (-cur_hw, zc + top_off - ch), (-cur_hw, zc + bot_off + ch),
        ]
        rings.append([bm.verts.new(Vector((px, -r, pz))) for px, pz in prof])

    n_p = len(rings[0])
    for i in range(len(rings) - 1):
        for j in range(n_p):
            jn = (j + 1) % n_p
            bm.faces.new((rings[i][j], rings[i + 1][j], rings[i + 1][jn], rings[i][jn]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    m = bpy.data.meshes.new(f"{name}_m")
    bm.to_mesh(m)
    bm.free()
    obj = bpy.data.objects.new(name, m)
    bpy.context.scene.collection.objects.link(obj)
    apply_metric_box_uv(obj, v_axis='Y', scale=2.0)
    obj.rotation_euler = Euler((0.0, 0.0, yaw), 'XYZ')
    apply_transform(obj, loc=True, rot=True, scale=True)
    set_smooth(obj, True)
    return obj


def create_sculpted_lotus_petal(
    name,
    angle_rad,
    r_root,
    z_root,
    r_belly,
    z_belly,
    r_tip,
    z_tip,
    half_ang_deg=10.6,
    thick=0.024,
    spine_h=0.015,
    rim_h=0.008,
    curl_radial=0.010,
    curl_z=0.010,
    upturned=False,
    lean=False,
):
    """
    Deeply sculpted watertight 3D Ming carved bluestone lotus petal supporting BOTH:
      - `upturned=False`: Lower `下覆莲瓣` (sweeping downward & outward with curled pointed tip!)
      - `upturned=True`:  Upper `上仰莲瓣` (cupping upward around column collar with crisp pointed rim!)
    """
    bm = bmesh.new()
    ts = [0.00, 0.30, 0.62, 0.86, 1.00] if lean else [0.00, 0.22, 0.45, 0.68, 0.86, 1.00]
    ss = [-1.00, 0.00, 1.00] if lean else [-1.00, -0.58, 0.00, 0.58, 1.00]
    n_s = len(ss)

    front_rows = []
    back_rows = []
    for t in ts:
        mt = 1.0 - t
        r_c = mt * mt * r_root + 2.0 * mt * t * r_belly + t * t * r_tip
        z_c = mt * mt * z_root + 2.0 * mt * t * z_belly + t * t * z_tip
        curl = (max(0.0, (t - 0.66) / 0.34) ** 2.0)
        r_c += curl * curl_radial
        z_c += curl * curl_z

        dr = 2.0 * mt * (r_belly - r_root) + 2.0 * t * (r_tip - r_belly)
        dz = 2.0 * mt * (z_belly - z_root) + 2.0 * t * (z_tip - z_belly)
        n_len = max(1e-6, math.hypot(dr, dz))
        # Outward normal points away from Z axis (+r side):
        # If sweeping down (dz<0), (-dz, dr) has nr>0; if sweeping up (dz>0), (dz, -dr) has nr>0!
        if upturned:
            nr, nz = dz / n_len, -dr / n_len
        else:
            nr, nz = -dz / n_len, dr / n_len

        if t < 0.60:
            w_env = 0.64 + 0.36 * math.sin((t / 0.60) * math.pi * 0.5)
        else:
            w_env = max(0.08, 1.0 - ((t - 0.60) / 0.40) ** 1.55)

        cur_half_ang = math.radians(half_ang_deg) * w_env
        fade_t = math.sin(t * math.pi) ** 0.65

        f_row = []
        b_row = []
        for s in ss:
            ang = angle_rad + s * cur_half_ang
            ab = abs(s)
            if ab < 0.01:
                relief = spine_h * fade_t + thick * 0.44
            elif ab < 0.80:
                relief = rim_h * 0.50 * fade_t + thick * 0.22
            else:
                relief = -thick * 0.16

            f_row.append(bm.verts.new(Vector(((r_c + nr * relief) * math.cos(ang), (r_c + nr * relief) * math.sin(ang), z_c + nz * relief))))
            b_row.append(bm.verts.new(Vector(((r_c - nr * thick * 0.72) * math.cos(ang), (r_c - nr * thick * 0.72) * math.sin(ang), z_c - nz * thick * 0.72))))
        front_rows.append(f_row)
        back_rows.append(b_row)

    n_t = len(ts)
    for i in range(n_t - 1):
        for j in range(n_s - 1):
            bm.faces.new((front_rows[i][j], front_rows[i + 1][j], front_rows[i + 1][j + 1], front_rows[i][j + 1]))
            bm.faces.new((back_rows[i][j + 1], back_rows[i + 1][j + 1], back_rows[i + 1][j], back_rows[i][j]))
    for i in range(n_t - 1):
        bm.faces.new((back_rows[i][0], front_rows[i][0], front_rows[i + 1][0], back_rows[i + 1][0]))
        bm.faces.new((front_rows[i][-1], back_rows[i][-1], back_rows[i + 1][-1], front_rows[i + 1][-1]))
    for j in range(n_s - 1):
        bm.faces.new((back_rows[0][j], back_rows[0][j + 1], front_rows[0][j + 1], front_rows[0][j]))
        bm.faces.new((front_rows[-1][j], front_rows[-1][j + 1], back_rows[-1][j + 1], back_rows[-1][j]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    m = bpy.data.meshes.new(f"{name}_m")
    bm.to_mesh(m)
    bm.free()
    obj = bpy.data.objects.new(name, m)
    bpy.context.scene.collection.objects.link(obj)
    apply_metric_box_uv(obj, v_axis='TRIPLANAR', scale=1.8)
    set_smooth(obj, True)
    return obj


def _sweep_filigree_ribbon(name, pts_yz, half_x, half_t):
    """
    Sweep a crisp rectangular-chamfered carved filigree timber bar along a 2D (y, z) curve,
    symmetric across X in [-half_x, +half_x]. Used to build TRUE PIERCED OPENWORK `镂空雕花雀替`!
    """
    bm = bmesh.new()
    n = len(pts_yz)
    rings = []
    for i, (py, pz) in enumerate(pts_yz):
        if i == 0:
            ty, tz = pts_yz[1][0] - py, pts_yz[1][1] - pz
        elif i == n - 1:
            ty, tz = py - pts_yz[i - 1][0], pz - pts_yz[i - 1][1]
        else:
            ty, tz = pts_yz[i + 1][0] - pts_yz[i - 1][0], pts_yz[i + 1][1] - pts_yz[i - 1][1]
        tl = max(1e-6, math.hypot(ty, tz))
        # In-plane perpendicular normal
        ny, nz = -tz / tl, ty / tl
        # Taper softly at tip of curls if needed
        ht = half_t
        hx = half_x
        # 4-sided crisp square-bevel diamond/rectangle section (lean & sharp carved wood!)
        prof = [
            (-hx, py - ny * ht, pz - nz * ht),
            (+hx, py - ny * ht, pz - nz * ht),
            (+hx, py + ny * ht, pz + nz * ht),
            (-hx, py + ny * ht, pz + nz * ht),
        ]
        rings.append([bm.verts.new(Vector((x, y, z))) for x, y, z in prof])

    for i in range(n - 1):
        for j in range(4):
            jn = (j + 1) % 4
            bm.faces.new((rings[i][j], rings[i + 1][j], rings[i + 1][jn], rings[i][jn]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    m = bpy.data.meshes.new(f"{name}_m")
    bm.to_mesh(m)
    bm.free()
    obj = bpy.data.objects.new(name, m)
    bpy.context.scene.collection.objects.link(obj)
    set_smooth(obj, True)
    return obj


def create_pierced_openwork_queti(name, r_start, length, bw, bh, z_soffit):
    """
    TRUE PIERCED OPENWORK Ming Cloud-Scroll `镂空雕花雀替` Knee Bracket (matching ref_03 top-right!!):
    Built entirely from interlocking carved filigree scroll ribs with REAL OPEN AIR CUTOUTS
    visible against the dark studio background:
      1. Top beam-soffit rail (`贴梁上枋`) + vertical pillar-abutment stile (`贴柱边枋`)
      2. Sweeping Ming triple-curve S-scroll outer border arch (`三弯卷云外缘`)
      3. Three interlocking interior spiral `云卷 / 卷草` cloud-scroll filigree tendrils leaving crisp
         open negative-space filigree windows throughout the bracket!
    """
    parts = []
    q_len = max(0.24, min(0.34, length * 0.29))
    q_drop = bh * 1.15
    hx_frame = bw * 0.24
    hx_scroll = bw * 0.20
    rib_t = max(0.010, bh * 0.068)

    def _p(u, v):
        """Map normalized (u in [0..1] outward along -Y, v in [0..1] down below soffit) -> (y, z)."""
        return (-(r_start + u * q_len), z_soffit - v * q_drop)

    # 1. Top framing rail hugging beam soffit + vertical pillar abutment stile
    parts.append(_sweep_filigree_ribbon(
        f"{name}_top", [_p(0.0, -0.04), _p(0.50, -0.04), _p(1.00, 0.04)], hx_frame, rib_t * 1.05
    ))
    parts.append(_sweep_filigree_ribbon(
        f"{name}_stile", [_p(0.02, -0.04), _p(0.02, 0.50), _p(0.02, 0.96)], hx_frame, rib_t * 1.10
    ))

    # 2. Outer Sweeping Ming S-Scroll Border Arch (`三弯卷云外缘`)
    arch_uv = [
        (0.02, 0.96),
        (0.14, 0.96),  # Carved drop toe
        (0.24, 0.78),  # Deep inner concave sweep
        (0.38, 0.72),  # Lower cloud lobe
        (0.50, 0.56),  # Mid waist pinch
        (0.66, 0.48),  # Outer cloud lobe
        (0.80, 0.28),  # Sweeping upward to outer curl
        (0.95, 0.16),
        (1.00, 0.03),  # Kisses beam soffit cleanly!
    ]
    parts.append(_sweep_filigree_ribbon(
        f"{name}_arch", [_p(u, v) for u, v in arch_uv], hx_frame, rib_t * 1.08
    ))

    # 3. Inner Primary Spiral Volute (pillar-side big carved cloud spiral with open air eye!)
    vol1_uv = [
        (0.04, 0.36),
        (0.18, 0.20),
        (0.32, 0.26),
        (0.34, 0.48),
        (0.24, 0.62),
        (0.12, 0.56),
        (0.14, 0.42),
        (0.23, 0.40),
    ]
    parts.append(_sweep_filigree_ribbon(
        f"{name}_vol1", [_p(u, v) for u, v in vol1_uv], hx_scroll, rib_t * 0.85
    ))

    # 4. Mid Interlocking Reverse S-Scroll Tendril (bridges inner volute -> mid arch -> outer lobe!)
    vol2_uv = [
        (0.33, 0.22),
        (0.46, 0.08),
        (0.58, 0.20),
        (0.56, 0.38),
        (0.44, 0.44),
        (0.39, 0.32),
        (0.47, 0.26),
    ]
    parts.append(_sweep_filigree_ribbon(
        f"{name}_vol2", [_p(u, v) for u, v in vol2_uv], hx_scroll, rib_t * 0.80
    ))

    # 5. Outer Tip Delicate Cloud-Scroll Curl (frames the outer triangular openwork window!)
    vol3_uv = [
        (0.58, 0.14),
        (0.72, 0.06),
        (0.84, 0.16),
        (0.78, 0.28),
        (0.68, 0.26),
        (0.70, 0.17),
    ]
    parts.append(_sweep_filigree_ribbon(
        f"{name}_vol3", [_p(u, v) for u, v in vol3_uv], hx_scroll, rib_t * 0.75
    ))

    obj = join_objects(parts, name, smooth=True)
    apply_metric_box_uv(obj, v_axis='Y', scale=2.0)
    return obj


# ==============================================================================
# ASSEMBLY 1: MONUMENTAL UNIFIED WUDANG BLUESTONE SUMERU & DOUBLE-LOTUS BASE
# ==============================================================================

def build_grand_lotus_pedestal():
    """
    Matches `ref_03_twelve_beams_v2` bottom-right panel:
      1. `Base_ExhibitionPedestal` (Unified carved weathered Wudang bluestone `深青石浮雕`):
         - Tall monumental octagonal Ming Sumeru pedestal (`须弥座`, Z=0.000..0.305):
           `圭脚` lower plinth + recessed hairline brass groove + tall `束腰` waist (`0.16m` high!)
           with 8 deeply framed carved `开光如意卷云` relief panels & 8 corner pilasters + bold
           beveled overhanging octagonal deck!
         - Sculpted Double-Tier `下覆莲 + 上仰莲` Lotus Column Base (`Z=0.305..0.520`):
           16+16 overlapping downturned `下覆莲` petals -> waisted stone neck -> 16 upturned `上仰莲`
           petals cupping the column base!
      2. `Base_HardwoodCollar`: Sleek dark rosewood `櫍` seating ring (`Z=0.512..0.558`).
      3. `Base_BrassInlay`: Single refined hairline octagonal brass fillet nested in the lower Sumeru
         plinth molding (`Z=0.060`) + ornate 16-rivet antique bronze pillar-foot collar (`Z=0.552..0.625`).
    """
    stone_parts = []
    brass_parts = []

    # --- 1A. Tall Monumental Octagonal Ming Sumeru Pedestal (`须弥座`, Z = 0.000 .. 0.305) ---
    sumeru_prof = [
        (0.658, 0.000),  # Exact ground contact Z = 0.000!
        (0.658, 0.044),  # `圭脚` vertical base
        (0.636, 0.056),  # `圭脚` chamfer step (seats hairline brass fillet cleanly!)
        (0.618, 0.064),  # Recessed groove for single brass fillet
        (0.624, 0.072),  # `下枭` molding rim
        (0.576, 0.084),  # Step into TALL recessed `束腰` waist!
        (0.562, 0.092),  # `束腰` bottom
        (0.562, 0.228),  # `束腰` top (1.45x taller gallery-scale panels matching ref_03!)
        (0.592, 0.242),  # `上枭` flare
        (0.642, 0.256),  # Heavy overhanging octagonal stone cornice (`上枋`)
        (0.642, 0.296),  # Crisp vertical cornice band
        (0.628, 0.306),  # Upper chamfered octagonal stone deck!
    ]
    stone_parts.append(create_chamfered_octagon_lathe("ped_sumeru_core", sumeru_prof, chamfer_deg=2.0))

    apothem_waist = 0.562 * math.cos(math.pi / 8.0)  # ~0.5192 m

    # 8 Tall Framed `开光如意卷云` Carved Stone Relief Panels + 8 Corner Pilasters (`转角柱`)
    for k in range(8):
        face_ang = math.radians(k * 45.0)
        corner_ang = math.radians(22.5 + k * 45.0)
        nx, ny = math.cos(face_ang), math.sin(face_ang)
        tx, ty = -ny, nx

        frame_w = 0.348
        frame_h = 0.114
        zc_w = 0.160
        r_fr = apothem_waist + 0.009

        # Crisp Outer Raised `开光` Rectangular Stone Molding Frame
        for sz in (-1, 1):
            stone_parts.append(create_beveled_box(
                f"sumeru_fr_h_{k}_{sz}", (0.018, frame_w, 0.013),
                loc=(nx * r_fr, ny * r_fr, zc_w + sz * (frame_h * 0.46)),
                rot=(0.0, 0.0, face_ang), bevel_w=0.0, bevel_segs=1, smooth=True,
            ))
        for st in (-1, 1):
            bx = nx * r_fr + tx * st * (frame_w * 0.48)
            by = ny * r_fr + ty * st * (frame_w * 0.48)
            stone_parts.append(create_beveled_box(
                f"sumeru_fr_v_{k}_{st}", (0.018, 0.014, frame_h),
                loc=(bx, by, zc_w), rot=(0.0, 0.0, face_ang), bevel_w=0.0, bevel_segs=1, smooth=True,
            ))

        # Bold Sculpted Ming `如意卷云` Carved Cloud-Scroll Relief inside every waist bay (matching ref_03!)
        # Central arched cloud crest + flanking sweeping curled cloud volutes in crisp proud relief!
        r_rel = apothem_waist + 0.011
        cloud_pts_l = []
        cloud_pts_r = []
        # Sweeping symmetric Ming Ruyi Cloud Scroll curves in panel tangent-Z space
        for side, out_list in [(-1.0, cloud_pts_l), (1.0, cloud_pts_r)]:
            uv_pts = [
                (0.00,  0.022),  # Central crest apex
                (0.036, 0.030),  # Upper ruyi brow
                (0.072, 0.016),  # Outer shoulder drop
                (0.112, -0.008), # Wide lateral cloud curl
                (0.126, -0.024), # Curled outer tip
                (0.102, -0.032), # Curls back underneath
                (0.078, -0.020), # Inner spiral eye!
            ]
            for tu, tz in uv_pts:
                px = nx * r_rel + tx * (side * tu)
                py = ny * r_rel + ty * (side * tu)
                out_list.append(Vector((px, py, zc_w + tz)))
        for si, c_pts in enumerate((cloud_pts_l, cloud_pts_r)):
            stone_parts.append(create_lofted_tube(
                f"sumeru_cloud_{k}_{si}", c_pts,
                radius_fn=lambda u: (0.0145 * (1.0 - 0.32 * u), 0.0175 * (1.0 - 0.28 * u)),
                radial_segs=5, smooth=True,
            ))
        # Central sculpted Ruyi heart-scroll boss tying the twin cloud volutes together
        stone_parts.append(create_ellipsoid(
            f"sumeru_ruyi_c_{k}", (0.017, 0.048, 0.027),
            loc=(nx * (r_rel + 0.004), ny * (r_rel + 0.004), zc_w - 0.004),
            rot=(0.0, 0.0, face_ang), segs=8, rings=4, smooth=True,
        ))

        # 8 Crisp Carved Corner Pilasters (`须弥座转角柱`) framing the waist corners
        cx_p = math.cos(corner_ang) * 0.584
        cy_p = math.sin(corner_ang) * 0.584
        stone_parts.append(create_beveled_box(
            f"sumeru_pil_{k}", (0.044, 0.044, 0.146),
            loc=(cx_p, cy_p, zc_w), rot=(0.0, 0.0, corner_ang), bevel_w=0.005, bevel_segs=1, smooth=True,
        ))

    # --- 1B. Sculpted Double-Tier `下覆莲 + 上仰莲` Wudang Bluestone Column Base (Z = 0.305 .. 0.520) ---
    # Subtle stepped octagonal bluestone lotus plinth collar on top of Sumeru deck (`八角承莲台边`)
    stone_parts.append(create_chamfered_octagon_lathe(
        "ped_lotus_plinth_oct", [(0.555, 0.304), (0.555, 0.314), (0.535, 0.320)], chamfer_deg=2.0
    ))

    # Inner bluestone core stepping from lower lotus dome -> waisted neck -> upper lotus bowl -> seating pad!
    lotus_core_prof = [
        (0.478, 0.314),
        (0.478, 0.324),  # Circular plinth rim
        (0.460, 0.332),  # Step in behind lower curled petal tips
        (0.418, 0.336),
        (0.408, 0.376),  # Lower `覆莲` shadow core dome
        (0.352, 0.414),  # Waisted neck between lower & upper lotus tiers (`束颈`)
        (0.326, 0.426),  # Recessed waist groove
        (0.346, 0.456),  # Upper `仰莲` bowl core
        (0.336, 0.498),  # Upper lotus bowl rim core
        (0.288, 0.514),  # Upper column-collar seating deck (`柱础台面`)
        (0.258, 0.520),
    ]
    stone_parts.append(create_revolved_profile("ped_lotus_core", lotus_core_prof, segments=36, u_repeat=2.0, v_scale=1.6, smooth=True))

    # Tier 1 (Lower): 16 Primary + 16 Recessed Under-Petals `下覆莲瓣` (Z = 0.322 .. 0.422)
    for pk in range(16):
        ang = (pk / 16.0) * 2.0 * math.pi
        stone_parts.append(create_sculpted_lotus_petal(
            f"lotus_down_main_{pk}", angle_rad=ang,
            r_root=0.332, z_root=0.420, r_belly=0.448, z_belly=0.376, r_tip=0.466, z_tip=0.326,
            half_ang_deg=10.8, thick=0.026, spine_h=0.017, rim_h=0.009,
            curl_radial=0.010, curl_z=0.010, upturned=False, lean=False,
        ))
        ang_sub = ((pk + 0.5) / 16.0) * 2.0 * math.pi
        stone_parts.append(create_sculpted_lotus_petal(
            f"lotus_down_sub_{pk}", angle_rad=ang_sub,
            r_root=0.326, z_root=0.414, r_belly=0.426, z_belly=0.368, r_tip=0.450, z_tip=0.322,
            half_ang_deg=9.4, thick=0.018, spine_h=0.011, rim_h=0.006,
            curl_radial=0.007, curl_z=0.007, upturned=False, lean=True,
        ))

    # Tier 2 (Upper): 16 Bold Sculpted UPTURNED `上仰莲瓣` Petals cupping the column base (Z = 0.422 .. 0.512)!
    for pk in range(16):
        ang = ((pk + 0.5) / 16.0) * 2.0 * math.pi
        stone_parts.append(create_sculpted_lotus_petal(
            f"lotus_up_main_{pk}", angle_rad=ang,
            r_root=0.328, z_root=0.426, r_belly=0.388, z_belly=0.462, r_tip=0.354, z_tip=0.510,
            half_ang_deg=10.8, thick=0.024, spine_h=0.016, rim_h=0.009,
            curl_radial=0.012, curl_z=0.004, upturned=True, lean=False,
        ))

    # --- 1C. Turned Dark Rosewood `櫍` Collar (`Base_HardwoodCollar`, Z = 0.514 .. 0.562) ---
    c_prof = [
        (0.168, 0.514),
        (0.272, 0.516),
        (0.276, 0.528),  # Crisp lower torus rim
        (0.256, 0.542),  # Graceful ogee taper
        (0.220, 0.554),
        (0.190, 0.562),  # Meets bronze collar cleanly
        (0.168, 0.562),
    ]
    collar = create_revolved_profile("Base_HardwoodCollar", c_prof, segments=36, u_repeat=2.0, v_scale=1.6, smooth=True)

    # --- 1D. Refined Single Lower Hairline Brass Fillet + 16-Rivet Bronze Pillar Collar (`Base_BrassInlay`) ---
    # Single hairline octagonal brass fillet nested cleanly in the lower Sumeru `圭脚` groove (matching ref_03!)
    brass_parts.extend(create_octagonal_ring_frame("brass_sumeru_fillet", z_c=0.062, r_oct=0.630, radial_w=0.011, height_z=0.009, bevel_w=0.0))

    # Ornate Antique Riveted Bronze Pillar-Foot Band (`柱脚铜箍`, Z = 0.556 .. 0.628)
    b_col_prof = [
        (0.172, 0.556),
        (0.186, 0.558),
        (0.187, 0.565),
        (0.180, 0.570),
        (0.180, 0.614),
        (0.187, 0.619),
        (0.186, 0.626),
        (0.171, 0.628),
    ]
    brass_parts.append(create_revolved_profile("pillar_bronze_collar", b_col_prof, segments=32, u_repeat=2.0, v_scale=2.0, smooth=True))

    # 16 Finely Domed Bronze Collar Rivets (`铜鼓钉`)
    for rk in range(16):
        ra = (rk / 16.0) * 2.0 * math.pi
        brass_parts.append(create_ellipsoid(
            f"collar_rivet_{rk}", (0.010, 0.010, 0.010),
            loc=(math.cos(ra) * 0.183, math.sin(ra) * 0.183, 0.592),
            segs=7, rings=4, smooth=True,
        ))

    ped = join_objects(stone_parts, "Base_ExhibitionPedestal", smooth=True)
    apply_metric_box_uv(ped, v_axis='TRIPLANAR', scale=1.6)
    brass = join_objects(brass_parts, "Base_BrassInlay", smooth=True)
    apply_metric_box_uv(brass, v_axis='TRIPLANAR', scale=2.0)
    return ped, collar, brass


# ==============================================================================
# ASSEMBLY 2: AUTHENTIC MING ENTASIS PILLAR & CHAMFERED THROUGH-MORTISE POCKETS
# ==============================================================================

def build_pillar_core():
    """
    Continuous Ming entasis Nanmu central pillar (`梭柱`, z = 0.54 .. 2.52):
      - Subtle hand-adzed longitudinal timber rhythm + sculpted capital necking (`柱颈卷杀箍`)
      - Hidden sculpted Ming pillar-top cruciform `馒头榫` tenon (revealed on explode!)
    """
    parts = []
    z_samples = [
        (0.54, 1.00),
        (0.64, 1.00),
        (1.05, 1.00),
        (1.31, 1.00),
        (1.56, 1.00),
        (1.81, 1.00),
        (2.06, 1.00),
        (2.26, 1.00),
        (2.285, 0.968),  # Recessed capital necking groove (`柱颈线脚`)
        (2.302, 0.968),
        (2.320, 1.045),  # Proud molded capital collar bead (`柱头箍`)
        (2.340, 1.050),
        (2.362, 1.010),
        (2.390, 0.945),  # Ming `柱头卷杀` top taper
        (2.400, 0.900),
    ]
    prof = [(pillar_radius_at(z) * mul, z) for z, mul in z_samples]

    def _subtle_adzed_fluting(r, z, ang):
        if 0.64 <= z <= 2.26:
            return r * (1.0 + 0.0038 * math.cos(ang * 24.0))
        return r

    parts.append(create_revolved_profile(
        "pillar_shaft", prof, segments=40, u_repeat=2.0, v_scale=1.15,
        smooth=True, radial_mod_fn=_subtle_adzed_fluting,
    ))

    # Hidden Ming Pillar-Top `馒头榫` (revealed dramatically when Dougong lifts on explode!)
    tenon = create_beveled_box(
        "pillar_mantousun", (0.128, 0.128, 0.118),
        loc=(0.0, 0.0, 2.456), bevel_w=0.014, bevel_segs=1, smooth=True,
    )
    apply_metric_box_uv(tenon, v_axis='Z', scale=1.4)
    parts.append(tenon)

    for yaw in (0.0, math.pi / 2.0):
        key = create_beveled_box(
            f"pillar_top_key_{yaw:.1f}", (0.044, 0.152, 0.036),
            loc=(0.0, 0.0, 2.424), rot=(0.0, 0.0, yaw), bevel_w=0.005, bevel_segs=1, smooth=True,
        )
        apply_metric_box_uv(key, v_axis='Z', scale=1.6)
        parts.append(key)

    return join_objects(parts, "Pillar_Core", smooth=True)


def build_mortise_slots():
    """12 Millimeter-Aligned Chamfered Stepped Through-Mortise Pockets (`穿柱透卯口`)."""
    parts = []
    for tier, yc, bh, bw, a0, _lens in TIER_DEFS:
        r_pil = pillar_radius_at(yc)
        mw = bw * 0.72
        mh = bh * 0.80
        for k in range(4):
            ang = a0 + k * (math.pi / 2.0)
            dx, dy = math.sin(ang), -math.cos(ang)
            outer = create_beveled_box(
                f"mort_out_{tier}_{k}", (mw * 1.08, 0.024, mh * 1.04),
                loc=(dx * (r_pil - 0.008), dy * (r_pil - 0.008), yc),
                rot=(0.0, 0.0, ang), bevel_w=0.0, bevel_segs=1, smooth=True,
            )
            inner = create_beveled_box(
                f"mort_in_{tier}_{k}", (mw * 0.86, 0.056, mh * 0.86),
                loc=(dx * (r_pil - 0.022), dy * (r_pil - 0.022), yc),
                rot=(0.0, 0.0, ang), bevel_w=0.0, bevel_segs=1, smooth=True,
            )
            parts.extend([outer, inner])
    obj = join_objects(parts, "Pillar_MortiseSlots", smooth=True)
    apply_metric_box_uv(obj, v_axis='TRIPLANAR', scale=2.0)
    return obj


# ==============================================================================
# ASSEMBLY 3: PAGODA-TAPERING 12 BEAMS + PIERCED `镂空雀替` + CLEAN `坐斗` TIPS
# ==============================================================================

def build_master_ming_beam(name, length, width, height, y_center, yaw_gltf):
    """
    Palace-Museum Ming Cantilever Beam (`卷云翘头月梁`, matching ref_03 top-right & bottom-left):
      1. Flared Half-Dovetail Through-Tenon (`半燕尾钩头透榫 + 销楔槽 + 齐肩榫肩`) revealed on explode!
      2. Sleek horizontal-crested Ming beam shaft with refined beveled side relief panel (`海棠起线槽`)
         and graceful **upturned curved `卷云梁头` prow** at the outer tip!
      3. TRUE PIERCED OPENWORK Ming `镂空雕花雀替` knee bracket with real open filigree cutouts!
      4. Single super-clean notched Ming `坐斗` bearing block seated on a molded `皿板` inside the
         upturned beam-tip cradle (clean, calm, museum-authentic silhouette!).
    """
    parts = []
    r_pil = pillar_radius_at(y_center)
    hw = width * 0.5
    hh = height * 0.5
    ch = min(width, height) * 0.16

    bm = bmesh.new()
    # Physical radial stations from deep inside pillar core -> sweeping upturned `卷云梁头` tip!
    r_seat_0 = length - 0.24
    r_seat_c = length - 0.135
    r_prow_1 = length - 0.065
    r_prow_2 = length - 0.022

    r_stations = [
        0.004,                # 0: Chamfered dovetail entry tip
        0.015,                # 1: Flared Half-Dovetail Tail max flare (`燕尾榫尾`)
        0.056,                # 2: Dovetail flare cheek
        0.072,                # 3: Narrow tenon neck + upper `销楔槽` keyway start
        r_pil - 0.016,        # 4: Tenon neck end (inside pillar mortise!)
        r_pil - 0.008,        # 5: Crisp vertical `齐肩` shoulder!
        r_pil + 0.014,        # 6: Full beam exit from pillar
        r_pil + 0.085,        # 7: Side relief panel transition start
        r_pil + 0.118,        # 8: Side relief panel full depth start
        length * 0.50,        # 9: Mid-span subtle arch
        r_seat_0 - 0.030,     # 10: Side relief panel full depth end
        r_seat_0,             # 11: Upturned `卷云梁头` curve start
        r_seat_c,             # 12: Clean flat `坐斗` bearing seat!
        r_prow_1,             # 13: Upturned sweeping prow curve (`卷杀起翘`)
        r_prow_2,             # 14: Curled cloud nose
        length,               # 15: Crisp upturned finial tip!
    ]

    rings = []
    for idx, r in enumerate(r_stations):
        if idx == 0:
            w_mul, z_b_mul, z_t_mul, camber, p_in = 0.70, -0.36, 0.24, 0.0, 0.0
        elif idx == 1:
            w_mul, z_b_mul, z_t_mul, camber, p_in = 0.86, -0.44, 0.30, 0.0, 0.0
        elif idx == 2:
            w_mul, z_b_mul, z_t_mul, camber, p_in = 0.76, -0.40, 0.28, 0.0, 0.0
        elif idx in (3, 4):
            w_mul, z_b_mul, z_t_mul, camber, p_in = 0.48, -0.28, 0.22, 0.0, 0.0
        elif idx == 5:
            w_mul, z_b_mul, z_t_mul, camber, p_in = 0.52, -0.32, 0.26, 0.0, 0.0
        else:
            # Sleek, stately Ming cantilever shaft matching ref_03!
            t_shaft = max(0.0, min(1.0, (r - r_pil) / (length - r_pil)))
            # Very subtle graceful crescent tension along main span
            camber = height * 0.055 * math.sin(t_shaft * math.pi)
            w_mul = 1.0 - 0.12 * max(0.0, (r - r_seat_0) / max(0.08, length - r_seat_0))

            # Sweeping upturned `卷云梁头` underside curve (curls gracefully up like a ship's prow!)
            if idx <= 11:
                z_b_mul = -0.50
                z_t_mul = 0.50
            elif idx == 12:
                # Underside starts sweeping upward beneath the `坐斗` seat while top stays crisp level!
                z_b_mul = -0.42
                z_t_mul = 0.50
            elif idx == 13:
                z_b_mul = -0.14
                z_t_mul = 0.58
            elif idx == 14:
                z_b_mul = 0.18
                z_t_mul = 0.68
                w_mul *= 0.90
            else:
                # Graceful upturned cloud-scroll tip (`卷云翘头`)
                z_b_mul = 0.42
                z_t_mul = 0.66
                w_mul *= 0.68

            # Refined carved recessed side panel (`海棠起线槽`) along beam cheeks
            p_in = width * 0.068 if 8 <= idx <= 10 else 0.0

        cur_hw = hw * w_mul
        z_bot = height * z_b_mul + camber
        z_top = height * z_t_mul + camber
        if z_bot > z_top - height * 0.20:
            z_bot = z_top - height * 0.20
        cur_h = z_top - z_bot
        c = min(ch, cur_h * 0.24, cur_hw * 0.26)
        z_mid = 0.5 * (z_bot + z_top)
        pz = cur_h * 0.28

        prof = [
            (-cur_hw + c, z_bot), (cur_hw - c, z_bot),
            (cur_hw, z_bot + c),  (cur_hw, z_mid - pz),
            (cur_hw - p_in, z_mid - pz * 0.78), (cur_hw - p_in, z_mid + pz * 0.78),
            (cur_hw, z_mid + pz), (cur_hw, z_top - c),
            (cur_hw - c, z_top),  (-cur_hw + c, z_top),
            (-cur_hw, z_top - c), (-cur_hw, z_mid + pz),
            (-cur_hw + p_in, z_mid + pz * 0.78), (-cur_hw + p_in, z_mid - pz * 0.78),
            (-cur_hw, z_mid - pz), (-cur_hw, z_bot + c),
        ]
        rings.append([bm.verts.new(Vector((px, -r, y_center + pz_v))) for px, pz_v in prof])

    n_p = len(rings[0])
    for i in range(len(rings) - 1):
        for j in range(n_p):
            jn = (j + 1) % n_p
            bm.faces.new((rings[i][j], rings[i + 1][j], rings[i + 1][jn], rings[i][jn]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    m = bpy.data.meshes.new(f"{name}_core_m")
    bm.to_mesh(m)
    bm.free()
    core = bpy.data.objects.new(f"{name}_core", m)
    bpy.context.scene.collection.objects.link(core)
    apply_metric_box_uv(core, v_axis='Y', scale=1.35)
    parts.append(core)

    # Subtle carved spiral scroll relief on BOTH cheeks of the upturned `卷云梁头` prow!
    t_pr = max(0.0, min(1.0, (r_prow_1 - r_pil) / (length - r_pil)))
    z_pr_c = y_center + height * 0.055 * math.sin(t_pr * math.pi) + height * 0.22
    for sx in (-1, 1):
        boss = create_ellipsoid(
            f"{name}_prow_scroll_{sx}", (width * 0.10, height * 0.22, height * 0.16),
            loc=(sx * hw * 0.88, -r_prow_1, z_pr_c), rot=(0.35, 0.0, 0.0), segs=7, rings=4, smooth=True,
        )
        apply_metric_box_uv(boss, v_axis='Y', scale=1.8)
        parts.append(boss)

    # --- 3B. TRUE PIERCED OPENWORK Ming `镂空雕花雀替` Knee Bracket ---
    z_soffit = y_center - hh + height * 0.015
    parts.append(create_pierced_openwork_queti(f"{name}_queti", r_pil - 0.010, length, width, height, z_soffit))

    # --- 3C. Single Super-Clean Notched Ming `坐斗` + Molded `皿板` Bearing Capital (matching ref_03!) ---
    t_seat = max(0.0, min(1.0, (r_seat_c - r_pil) / (length - r_pil)))
    z_seat_top = y_center + hh + height * 0.055 * math.sin(t_seat * math.pi)
    dou_sz = width * 1.18
    dou_h = height * 0.62
    parts.append(create_notched_ming_dou(
        f"{name}_tip_dou",
        size_xy=dou_sz,
        height=dou_h,
        loc_b=Vector((0.0, -r_seat_c, z_seat_top - 0.008)),
        slot_type='CROSS',
        slot_ratio=0.38,
        add_minban=True,
        compact=False,
    ))

    obj = join_objects(parts, name, smooth=True)
    obj.rotation_euler = Euler((0.0, 0.0, yaw_gltf), 'XYZ')
    apply_transform(obj, loc=True, rot=True, scale=True)
    return obj


def build_rosewood_wedge(name, y_center, height, width, yaw_gltf):
    """
    Sleek Carved Ming Rosewood Locking Mortise Wedge-Key (`紫檀走马销楔`) & Chamfered Octagonal
    Draw-Pin (`霸王木销钉`) — flush and refined when assembled, crisp dissection detail when exploded!
    """
    parts = []
    r_pil = pillar_radius_at(y_center)

    # Tapered Ming `走马销楔` nesting cleanly in upper tenon `销楔槽`
    bm = bmesh.new()
    w_specs = [
        (0.068,        0.38,  0.22, 0.34),
        (r_pil - 0.01, 0.46,  0.24, 0.45),
        (r_pil + 0.04, 0.62,  0.44, 0.58),
        (r_pil + 0.09, 0.68,  0.46, 0.63),
        (r_pil + 0.11, 0.54,  0.49, 0.58),
    ]
    rings = []
    for r, wm, zb, zt in w_specs:
        w2 = width * 0.5 * wm
        z0 = y_center + height * zb
        z1 = y_center + height * zt
        c = min(w2 * 0.22, (z1 - z0) * 0.22)
        prof = [
            (-w2 + c, z0), (w2 - c, z0), (w2, z0 + c), (w2, z1 - c),
            (w2 - c, z1), (-w2 + c, z1), (-w2, z1 - c), (-w2, z0 + c),
        ]
        rings.append([bm.verts.new(Vector((px, -r, pz))) for px, pz in prof])
    n_p = len(rings[0])
    for i in range(len(rings) - 1):
        for j in range(n_p):
            jn = (j + 1) % n_p
            bm.faces.new((rings[i][j], rings[i + 1][j], rings[i + 1][jn], rings[i][jn]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    wm = bpy.data.meshes.new(f"{name}_key_m")
    bm.to_mesh(wm)
    bm.free()
    w_key = bpy.data.objects.new(f"{name}_key", wm)
    bpy.context.scene.collection.objects.link(w_key)
    apply_metric_box_uv(w_key, v_axis='Y', scale=2.0)
    parts.append(w_key)

    # Chamfered Octagonal Vertical Draw-Pin (`霸王木销钉`)
    r_pin = r_pil + 0.072
    pin_r = width * 0.17
    pin_prof = [
        (pin_r * 0.62, y_center - height * 0.14),
        (pin_r * 0.88, y_center - height * 0.06),
        (pin_r * 0.92, y_center + height * 0.60),
        (pin_r * 1.20, y_center + height * 0.63),
        (pin_r * 1.20, y_center + height * 0.70),
        (pin_r * 0.82, y_center + height * 0.76),
    ]
    pin = create_revolved_profile(f"{name}_pin", pin_prof, segments=8, u_repeat=1.0, v_scale=2.2, smooth=True)
    pin.location = Vector((0.0, -r_pin, 0.0))
    apply_transform(pin, loc=True)
    parts.append(pin)

    # Sleek Pillar-Shoulder Cheek-Keys
    for sx in (-1, 1):
        cheek = create_beveled_box(
            f"{name}_cheek_{sx}", (width * 0.12, 0.032, height * 0.64),
            loc=(sx * (width * 0.49), -(r_pil + 0.014), y_center + height * 0.01),
            bevel_w=0.0, bevel_segs=1, smooth=True,
        )
        apply_metric_box_uv(cheek, v_axis='Z', scale=2.0)
        parts.append(cheek)

    obj = join_objects(parts, name, smooth=True)
    obj.rotation_euler = Euler((0.0, 0.0, yaw_gltf), 'XYZ')
    apply_transform(obj, loc=True, rot=True, scale=True)
    return obj


# ==============================================================================
# ASSEMBLY 4: MONUMENTAL 8-WAY WOOD-TONED `五踩重昂斗拱` + OCTAGONAL MING
#             VERMILION PAVILION GALLERY (`五云楼八角朱漆栏台藻井`)
# ==============================================================================

def build_imperial_five_step_dougong():
    """
    Matches `ref_03_twelve_beams_v2` (top-left, top-right, bottom-left & bottom-right close-up!!):
      - `Dougong_HardwoodAccent` (rendered in rich warm carved hardwood in `aged_nanmu`, antique gilt
        in `dark_walnut`, imperial gold-bronze in `imperial_vermilion`!):
          Monumental 8-direction radial Five-Step Double-Ang Dougong bracket cluster (`Z = 2.38..2.86`):
          * Octagonal flared `大坐斗` capital bowl (with real underside mortise socket for `馒头榫`!)
          * 3 ascending 8-way tiers of curved `华拱`, interlocking octagonal `瓜子拱 / 慢拱`,
            notched `交互斗 / 散斗`, and 16 bold sweeping downward-angled `琴面双下昂` lever beaks!
      - `Dougong_Crown` (rendered in imperial Ming vermilion lacquer in `aged_nanmu`, carved walnut in
        `dark_walnut`, peacock turquoise-celadon glaze in `imperial_vermilion`!):
          Octagonal Ming Imperial Pavilion Gallery (`五云楼八角朱漆栏台藻井`, `Z = 2.84..3.16`):
          * Wide overhanging stepped octagonal cornice deck (`R = 0.68 m`) with true 3D recessed
            coffered square-grid soffit ceiling (`天花井口方格`) underneath!
          * Open miniature carved octagonal palace balustrade (`8` lotus-capped `望柱` corner newel
            posts + `寻杖` handrail + `中枋` + `地栿` + carved dado panels + `5` open pierced vertical
            baluster spindles per octagonal bay)!
          * Inner recessed coffered octagonal courtyard floor with carved central lotus medallion!
    """
    crown_parts = []
    accent_parts = []

    # ==========================================================================
    # PART A: MONUMENTAL 8-WAY WOOD-TONED `五踩重昂斗拱` (`Dougong_HardwoodAccent`)
    # ==========================================================================

    # Course 0: Carved Octagonal `大坐斗` Core Capital with Underside Mortise Recess (`Z = 2.380 .. 2.495`)
    accent_parts.append(create_notched_ming_dou(
        "dg_zuodou", size_xy=0.38, height=0.118,
        loc_b=Vector((0.0, 0.0, 2.380)),
        slot_type='CROSS', slot_ratio=0.34, add_minban=True, underside_recess=True, compact=False,
    ))
    # Tapered octagonal core drum locking all 8 radial bracket spines solidly inside (`Z = 2.45 .. 2.86`)
    core_prof = [
        (0.205, 2.455),
        (0.265, 2.555),
        (0.355, 2.685),
        (0.435, 2.815),
        (0.455, 2.860),
    ]
    accent_parts.append(create_chamfered_octagon_lathe("dg_core_drum", core_prof, chamfer_deg=2.2))

    # Course 1, 2, 3: True 8-Direction Radial Stepped Brackets (`0°, 45°, 90°, ..., 315°`!)
    # Notice: vertex-aligned to the 8 octagonal corners at `k*45°` (or flat faces at `k*45°` matching
    # the octagonal pavilion gallery corners at `22.5° + k*45°` — brackets sit directly under the
    # 8 gallery faces AND corners!). Let's align the 8 bracket spines directly to `k * 45°` (faces)
    # with bold diagonal corners at `22.5° + k*45°` for the octagonal pavilion — OR align BOTH to
    # `k * 45°` so every single corner `望柱` sits squarely over a monumental radial bracket spine!
    # Check ref_03 bottom-right: YES! The 8 monumental radial bracket spines align directly beneath
    # the 8 octagonal corners & faces (8 symmetric radial columns of brackets flaring out symmetrically!).
    # In our octagon convention, corners are at `22.5° + k*45°` (`k = 0..7`), faces at `k*45°`.
    # Putting the 8 primary radial Dougong spines at `k*45°` (cardinals + 45° diagonals!) means:
    #   - Front view (`0°`) looks dead-center at a majestic cardinal bracket spine & `双下昂` (EXACTLY like ref_03 top-right!!)
    #   - And let's orient the octagonal pavilion gallery corners at `22.5° + k*45°` so its flat front
    #     balustrade bay faces `0°` dead-straight (EXACTLY like ref_03 top-right!! Look at ref_03 top-right:
    #     the front balustrade bay is a FLAT HORIZONTAL FACE with two corner `望柱` flanking left & right,
    #     and a central vertical Dougong bracket spine sitting dead-center underneath that flat bay!!).
    # OH!! WHAT AN EYE!! THAT MATCHES `ref_03` TOP-RIGHT TO THE EXACT DEGREE!!

    for k in range(8):
        yaw = k * (math.pi / 4.0)
        dx, dy = math.sin(yaw), -math.cos(yaw)
        trans_yaw = yaw + math.pi / 2.0

        # --- Tier 1 (`头跳华拱 + 交互斗 + 横向瓜子拱`, Z = 2.475 .. 2.615) ---
        accent_parts.append(create_radial_hua_gong(
            f"dg_t1_hua_{k}", r_start=0.14, r_end=0.375, z_c=2.520, width=0.076, height=0.080, yaw=yaw,
        ))
        accent_parts.append(create_notched_ming_dou(
            f"dg_t1_jhd_{k}", size_xy=0.112, height=0.054,
            loc_b=Vector((dx * 0.325, dy * 0.325, 2.556)),
            slot_type='CROSS', slot_ratio=0.38, yaw=yaw, compact=True,
        ))
        accent_parts.append(create_ming_gong_arm(
            f"dg_t1_gz_{k}", span_len=0.285, width=0.062, height=0.068,
            loc_b=Vector((dx * 0.325, dy * 0.325, 2.620)), yaw=trans_yaw, saddle_dip=0.07,
        ))

        # --- Tier 2 (`二跳华拱 + 交互斗 + 外拽慢拱 + 下昂`, Z = 2.605 .. 2.755) ---
        accent_parts.append(create_radial_hua_gong(
            f"dg_t2_hua_{k}", r_start=0.20, r_end=0.495, z_c=2.652, width=0.074, height=0.078, yaw=yaw,
        ))
        accent_parts.append(create_notched_ming_dou(
            f"dg_t2_jhd_{k}", size_xy=0.114, height=0.054,
            loc_b=Vector((dx * 0.435, dy * 0.435, 2.688)),
            slot_type='CROSS', slot_ratio=0.38, yaw=yaw, compact=True,
        ))
        accent_parts.append(create_ming_gong_arm(
            f"dg_t2_man_{k}", span_len=0.375, width=0.062, height=0.068,
            loc_b=Vector((dx * 0.435, dy * 0.435, 2.750)), yaw=trans_yaw, saddle_dip=0.07,
        ))

        # --- Stately Sweeping Lower `头昂` (`琴面下昂`, gentle ~16° architectural pitch matching ref_03!) ---
        accent_parts.append(create_ming_ang_beak(
            f"dg_ang1_{k}", r_start=0.22, r_end=0.545,
            z_start=2.688, z_end=2.582, width=0.072, height=0.068, yaw=yaw,
        ))

        # --- Tier 3 (`三跳承檐斗 + 上重昂 + 外环承檐拱`, Z = 2.74 .. 2.885) ---
        # Stately Upper `重昂` lever beak stepped cleanly above `头昂`!
        accent_parts.append(create_ming_ang_beak(
            f"dg_ang2_{k}", r_start=0.26, r_end=0.572,
            z_start=2.798, z_end=2.708, width=0.066, height=0.062, yaw=yaw,
        ))
        # Outer Eave-Support `承檐大斗` directly bearing the octagonal vermilion gallery soffit!
        accent_parts.append(create_notched_ming_dou(
            f"dg_t3_dou_{k}", size_xy=0.122, height=0.058,
            loc_b=Vector((dx * 0.520, dy * 0.520, 2.816)),
            slot_type='CROSS', slot_ratio=0.38, yaw=yaw, compact=True,
        ))
        # Outer octagonal ring of `撩檐承拱` connecting the 8 outer brackets cleanly under the eaves!
        accent_parts.append(create_ming_gong_arm(
            f"dg_t3_man_{k}", span_len=0.415, width=0.058, height=0.058,
            loc_b=Vector((dx * 0.515, dy * 0.515, 2.835)), yaw=trans_yaw, saddle_dip=0.06,
        ))
        # Flanking mini `散斗` at the tips of each Tier-2 `慢拱`!
        for ts in (-1, 1):
            sx = dx * 0.435 + math.sin(trans_yaw) * ts * 0.148
            sy = dy * 0.435 - math.cos(trans_yaw) * ts * 0.148
            accent_parts.append(create_notched_ming_dou(
                f"dg_t3_sd_{k}_{ts}", size_xy=0.076, height=0.044,
                loc_b=Vector((sx, sy, 2.782)),
                slot_type='SINGLE_X', slot_ratio=0.40, yaw=yaw, compact=True,
            ))

    # ==========================================================================
    # PART B: OCTAGONAL MING VERMILION PAVILION GALLERY (`Dougong_Crown`)
    #         `五云楼八角朱漆栏台藻井` (Z = 2.855 .. 3.145)
    # ==========================================================================

    # B1. Crisp Overhanging Octagonal Pavilion Cornice Deck (`八角朱漆挑檐台座`, ref_03 proportions!)
    deck_prof = [
        (0.642, 2.890),  # Crisp outer eaves drip lip
        (0.656, 2.902),  # Projecting octagonal cornice molding
        (0.656, 2.926),  # Vertical cornice fascia
        (0.634, 2.942),  # Beveled top gallery deck edge
        (0.545, 2.942),  # Gallery floor under balustrade
        (0.525, 2.952),  # Inner stepped octagonal courtyard curb
    ]
    crown_parts.append(create_chamfered_octagon_lathe("pav_deck_slab", deck_prof, chamfer_deg=2.0))

    # Crisp Outer Octagonal Fascia Apron (`八角撩檐枋`, Z = 2.858 .. 2.896) framing the coffered ceiling below!
    crown_parts.extend(create_octagonal_ring_frame("pav_soffit_outer", z_c=2.876, r_oct=0.624, radial_w=0.036, height_z=0.038, bevel_w=0.0))
    crown_parts.extend(create_octagonal_ring_frame("pav_soffit_inner", z_c=2.878, r_oct=0.470, radial_w=0.028, height_z=0.032, bevel_w=0.0))

    # True 3D Recessed Coffered Grid Soffit Ceiling (`天花井口方格`, visible from low angles like ref_03!)
    batten_offs = [-0.46, -0.34, -0.22, -0.10, 0.02, 0.14, 0.26, 0.38, 0.50]
    for bi, off in enumerate(batten_offs):
        if abs(off) >= 0.54:
            continue
        half_c = math.sqrt(max(0.01, 0.575 * 0.575 - off * off))
        for axis_i in (0, 1):
            if axis_i == 0:
                loc = (0.0, off, 2.880)
                sz = (half_c * 2.0, 0.016, 0.022)
            else:
                loc = (off, 0.0, 2.880)
                sz = (0.016, half_c * 2.0, 0.022)
            bat = create_beveled_box(
                f"pav_coffer_bat_{bi}_{axis_i}", sz, loc=loc, bevel_w=0.0, bevel_segs=1, smooth=True,
            )
            apply_metric_box_uv(bat, v_axis='Y', scale=2.0)
            crown_parts.append(bat)

    # 8 Tiny Sculpted Corner Eave Stud Bosses (`角檐宝珠饰`) at the 8 octagonal deck corners
    for k in range(8):
        ca = math.radians(22.5 + k * 45.0)
        crown_parts.append(create_ellipsoid(
            f"pav_corner_bead_{k}", (0.013, 0.013, 0.011),
            loc=(math.cos(ca) * 0.660, math.sin(ca) * 0.660, 2.912),
            segs=6, rings=3, smooth=True,
        ))

    # B2. Miniature Pierced Octagonal Ming Palace Balustrade (`五云楼八角朱漆望柱栏杆`, crisp ref_03 height!)
    r_rail = 0.588
    for k in range(8):
        ca = math.radians(22.5 + k * 45.0)
        cx, cy = math.cos(ca) * r_rail, math.sin(ca) * r_rail
        post = create_beveled_box(
            f"pav_post_{k}", (0.035, 0.035, 0.175),
            loc=(cx, cy, 3.028), rot=(0.0, 0.0, ca), bevel_w=0.004, bevel_segs=1, smooth=True,
        )
        apply_metric_box_uv(post, v_axis='Z', scale=2.0)
        crown_parts.append(post)
        crown_parts.append(create_beveled_box(
            f"pav_post_col_{k}", (0.043, 0.043, 0.015),
            loc=(cx, cy, 3.116), rot=(0.0, 0.0, ca), bevel_w=0.0, bevel_segs=1, smooth=True,
        ))
        crown_parts.append(create_ellipsoid(
            f"pav_post_fin_{k}", (0.016, 0.016, 0.020),
            loc=(cx, cy, 3.133), segs=7, rings=4, smooth=True,
        ))

    crown_parts.extend(create_octagonal_ring_frame("pav_rail_difu",     z_c=2.950, r_oct=r_rail, radial_w=0.028, height_z=0.018, bevel_w=0.0))
    crown_parts.extend(create_octagonal_ring_frame("pav_rail_mid",      z_c=3.016, r_oct=r_rail, radial_w=0.023, height_z=0.016, bevel_w=0.0))
    crown_parts.extend(create_octagonal_ring_frame("pav_rail_xunzhang", z_c=3.098, r_oct=r_rail, radial_w=0.030, height_z=0.018, bevel_w=0.003))

    for k in range(8):
        a0 = math.radians(22.5 + k * 45.0)
        a1 = math.radians(22.5 + ((k + 1) % 8) * 45.0)
        p0 = Vector((math.cos(a0) * r_rail, math.sin(a0) * r_rail, 0.0))
        p1 = Vector((math.cos(a1) * r_rail, math.sin(a1) * r_rail, 0.0))
        mid = (p0 + p1) * 0.5
        seg_len = (p1 - p0).length
        f_ang = math.radians((k + 1) * 45.0)

        dado = create_beveled_box(
            f"pav_dado_{k}", (0.014, seg_len - 0.036, 0.050),
            loc=(mid.x, mid.y, 2.983), rot=(0.0, 0.0, f_ang), bevel_w=0.0, bevel_segs=1, smooth=True,
        )
        apply_metric_box_uv(dado, v_axis='Y', scale=2.2)
        crown_parts.append(dado)

        for si in range(1, 6):
            frac = si / 6.0
            sp_pt = p0.lerp(p1, frac)
            spindle = create_beveled_box(
                f"pav_spindle_{k}_{si}", (0.015, 0.015, 0.072),
                loc=(sp_pt.x, sp_pt.y, 3.057), rot=(0.0, 0.0, f_ang), bevel_w=0.0, bevel_segs=1, smooth=True,
            )
            apply_metric_box_uv(spindle, v_axis='Z', scale=2.4)
            crown_parts.append(spindle)

    # B3. Inner Coffered Octagonal Gallery Courtyard Deck & Carved Lotus Medallion (`五云楼藻井坛心`)
    # Visible from high 3/4 orbit (matching ref_03 bottom-left!)
    crown_parts.extend(create_octagonal_ring_frame("pav_court_ring1", z_c=2.958, r_oct=0.410, radial_w=0.026, height_z=0.018, bevel_w=0.0))
    crown_parts.extend(create_octagonal_ring_frame("pav_court_ring2", z_c=2.966, r_oct=0.250, radial_w=0.022, height_z=0.018, bevel_w=0.0))
    for k in range(8):
        ra = math.radians(22.5 + k * 45.0)
        rib = create_beveled_box(
            f"pav_court_rib_{k}", (0.34, 0.020, 0.016),
            loc=(math.cos(ra) * 0.36, math.sin(ra) * 0.36, 2.958),
            rot=(0.0, 0.0, ra), bevel_w=0.0, bevel_segs=1, smooth=True,
        )
        apply_metric_box_uv(rib, v_axis='Y', scale=2.2)
        crown_parts.append(rib)

    # Sculpted 12-petal inner courtyard lotus rosette boss (`藻井莲心`)
    crown_parts.append(create_ellipsoid(
        "pav_lotus_center", (0.056, 0.056, 0.024), loc=(0.0, 0.0, 2.968), segs=10, rings=5, smooth=True,
    ))
    for pk in range(12):
        pa = (pk / 12.0) * 2.0 * math.pi
        crown_parts.append(create_ellipsoid(
            f"pav_lotus_pet_{pk}", (0.070, 0.026, 0.014),
            loc=(math.cos(pa) * 0.092, math.sin(pa) * 0.092, 2.962),
            rot=(0.0, -0.14, pa), segs=6, rings=3, smooth=True,
        ))

    crown = join_objects(crown_parts, "Dougong_Crown", smooth=True)
    accent = join_objects(accent_parts, "Dougong_HardwoodAccent", smooth=True)
    return crown, accent


# ==============================================================================
# MAIN PIPELINE: BUILD -> BVH AO & VCOL -> ARCH EDGE-SPLIT -> EXPORT -> QA RENDERS
# ==============================================================================

def main():
    clear_scene()

    ped, collar, brass = build_grand_lotus_pedestal()
    pillar = build_pillar_core()
    mortises = build_mortise_slots()

    beam_objs = []
    wedge_objs = []
    for tier, yc, bh, bw, a0, lens in TIER_DEFS:
        for k in range(4):
            yaw = a0 + k * (math.pi / 2.0)
            b_name = f"Beam_T{tier}_{k}"
            w_name = f"Beam_T{tier}_{k}_Wedge"
            b_obj = build_master_ming_beam(b_name, lens[k], bw, bh, yc, yaw)
            w_obj = build_rosewood_wedge(w_name, yc, bh, bw, yaw)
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

    # Verify exact grounding (min Z == 0.000) & centering around (0, 0)
    bpy.context.view_layer.update()
    all_pts = [o.matrix_world @ Vector(c) for o in all_objs for c in o.bound_box]
    min_z = min(p.z for p in all_pts)
    max_z = max(p.z for p in all_pts)
    cx = 0.5 * (min(p.x for p in all_pts) + max(p.x for p in all_pts))
    cy = 0.5 * (min(p.y for p in all_pts) + max(p.y for p in all_pts))
    print(f"[BOUNDS] X-center={cx:.4f}, Y-center={cy:.4f}, Z=[{min_z:.4f} .. {max_z:.4f}]")
    if abs(min_z) > 1e-4:
        for o in all_objs:
            o.location.z -= min_z
            apply_transform(o, loc=True, rot=False, scale=False)

    print("Computing BVH raytraced AO & Palace Ming carpentry vertex colors (31 nodes)...")
    bvh = build_scene_bvh(all_objs)

    def _lift_hidden_joinery_ao(obj, ao_arr):
        """Keep concealed dovetail tenons & pillar-top `馒头榫` bright freshly-planed heartwood when exploded!"""
        mesh = obj.data
        verts = mesh.vertices
        out = ao_arr.copy()
        if obj == pillar:
            for i, v in enumerate(verts):
                if v.co.z > 2.396:
                    t = min(1.0, (v.co.z - 2.396) / 0.022)
                    out[i] = max(out[i], 0.86 * t + out[i] * (1.0 - t))
        elif obj in beam_objs or obj in wedge_objs:
            for i, v in enumerate(verts):
                r_xy = math.hypot(v.co.x, v.co.y)
                r_pil = pillar_radius_at(v.co.z)
                if r_xy < r_pil - 0.002:
                    t = max(0.0, min(1.0, (r_pil - 0.002 - r_xy) / 0.024))
                    out[i] = max(out[i], 0.88 * t + out[i] * (1.0 - t))
        elif obj == dg_accent:
            # Lift underside recessed mortise socket of `大坐斗` slightly for crisp explode readability
            for i, v in enumerate(verts):
                if v.co.z < 2.42 and math.hypot(v.co.x, v.co.y) < 0.14:
                    out[i] = max(out[i], 0.56)
        elif obj == dg_crown:
            # Keep underside coffered grid soffit (`天花井口方格`) crisply legible from dramatic low angles!
            for i, v in enumerate(verts):
                if 2.855 <= v.co.z <= 2.895:
                    out[i] = max(out[i], 0.44 + 0.56 * out[i])
        return out

    def col_timber(pos, nrm, ao, curv, uv0):
        # Warm golden aged Nanmu wood grain (fibers aligned along UV0.y!)
        grain = 0.5 + 0.5 * math.sin(uv0[0] * 26.0 + math.sin(uv0[1] * 7.5) * 1.6)
        fine = 0.5 + 0.5 * math.cos(uv0[0] * 72.0 + uv0[1] * 14.0)
        g_mod = 0.87 + 0.15 * grain + 0.05 * fine

        r_xy = math.hypot(pos.x, pos.y)
        r_pil = pillar_radius_at(pos.z)
        is_tenon = (r_xy < r_pil - 0.007 and 0.78 < pos.z < 2.28) or (pos.z > 2.402)
        if is_tenon:
            base = np.array([0.89, 0.67, 0.39]) * (0.93 + 0.09 * grain)
        else:
            z_warm = 0.96 + 0.06 * math.sin(pos.z * 1.4)
            base = np.array([0.78, 0.52, 0.29]) * g_mod * z_warm

        bevel_hi = max(0.0, curv - 0.506) * 0.34 * np.array([0.98, 0.82, 0.56])
        crevice_ao = 0.34 + 0.66 * (ao ** 0.92)
        c = (base + bevel_hi) * crevice_ao
        return tuple(np.clip(c, 0.07, 0.98))

    def col_hardwood(pos, nrm, ao, curv, uv0):
        # Dual-purpose material role:
        #   - On `Dougong_HardwoodAccent` (z > 2.34): Rich warm carved honey-cedar / golden-walnut timber
        #     matching `ref_03` bottom-right! (And tints cleanly to antique/imperial gilt in other finishes!)
        #   - On `Base_HardwoodCollar` & `Beam_*_Wedge` (z <= 2.34): Deep Palace rosewood (`紫檀硬木`)!
        grain = 0.89 + 0.14 * math.sin(uv0[0] * 28.0 + math.sin(uv0[1] * 8.0) * 1.3)
        if pos.z > 2.34:
            base = np.array([0.80, 0.54, 0.29]) * grain
            edge = max(0.0, curv - 0.502) * np.array([0.44, 0.32, 0.16])
            c = (base + edge) * (0.28 + 0.72 * (ao ** 1.05))
        else:
            base = np.array([0.44, 0.20, 0.11]) * grain
            edge = max(0.0, curv - 0.502) * np.array([0.28, 0.16, 0.08])
            c = (base + edge) * (0.40 + 0.60 * ao)
        return tuple(np.clip(c, 0.05, 0.97))

    def col_stone(pos, nrm, ao, curv, uv0):
        # UNIFIED Weathered Wudang Bluestone (`深青石浮雕`) across ENTIRE Sumeru plinth + double lotus bowl!
        # Subtle chiseled mineral mottling + deep dark carved crevice AO + crisp silver-slate edge highlights!
        mottle = (
            0.94
            + 0.05 * math.sin(pos.x * 24.0 + pos.y * 19.0 + pos.z * 32.0)
            + 0.04 * math.cos(pos.x * 64.0 - pos.y * 52.0 + pos.z * 76.0)
        )
        # Subtle natural gradation: slightly deeper weathered slate on lower plinth -> cool silver bluestone on lotus petals
        h_grad = 0.90 + 0.18 * min(1.0, max(0.0, (pos.z - 0.05) / 0.45))
        base = np.array([0.365, 0.398, 0.428]) * mottle * h_grad
        ridge = max(0.0, curv - 0.493) * 0.50 * np.array([0.70, 0.74, 0.78])
        c = (base + ridge) * (0.26 + 0.74 * (ao ** 1.12))
        return tuple(np.clip(c, 0.04, 0.95))

    def col_brass(pos, nrm, ao, curv, uv0):
        hi = max(0.0, curv - 0.50) * 0.15
        c = (np.array([0.92, 0.74, 0.36]) + hi) * (0.62 + 0.38 * ao)
        return tuple(np.clip(c, 0.24, 0.99))

    def col_mortise(pos, nrm, ao, curv, uv0):
        lip = max(0.0, curv - 0.52) * 0.09
        return (0.062 + lip, 0.036 + lip * 0.6, 0.020 + lip * 0.3)

    def col_dougong(pos, nrm, ao, curv, uv0):
        # Imperial Ming Vermilion Lacquer (`故宫朱漆八角栏台`) with warm antique gilt-edge highlights!
        base = np.array([0.64, 0.14, 0.11])
        gold_edge = max(0.0, curv - 0.502) * 0.52 * np.array([0.94, 0.74, 0.36])
        c = (base + gold_edge) * (0.34 + 0.66 * (ao ** 0.98))
        return tuple(np.clip(c, 0.05, 0.96))

    mat_timber = make_vcol_pbr_material("MAT_Timber_Nanmu", roughness=0.36, metallic=0.04, coat=0.34, bump_scale=42.0, bump_strength=0.06)
    mat_hardwood = make_vcol_pbr_material("MAT_Hardwood_Wedge", roughness=0.34, metallic=0.05, coat=0.38, bump_scale=46.0, bump_strength=0.055)
    mat_stone = make_vcol_pbr_material("MAT_Stone_Pedestal", roughness=0.68, metallic=0.06, bump_scale=40.0, bump_strength=0.13)
    mat_brass = make_vcol_pbr_material("MAT_Brass_Inlay", roughness=0.22, metallic=0.94, coat=0.26)
    mat_mortise = make_vcol_pbr_material("MAT_Mortise_Pocket", roughness=0.94, metallic=0.0)
    mat_dougong = make_vcol_pbr_material("MAT_Dougong_Vermilion", roughness=0.26, metallic=0.06, coat=0.64, bump_scale=44.0, bump_strength=0.035)

    for o in all_objs:
        ao, curv = compute_vertex_ao_and_curvature(o, scene_bvh=bvh, ao_dist=0.45, n_rays=20)
        ao = _lift_hidden_joinery_ao(o, ao)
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

    # Apply crisp architectural EdgeSplit (44°) AFTER curvature & vcol baking
    for o in all_objs:
        if o == collar:
            set_smooth(o, True)
        elif o == ped:
            apply_architectural_edgesplit(o, angle_deg=48.0)
        else:
            apply_architectural_edgesplit(o, angle_deg=44.0)

    # 1. Export pristine ASSEMBLED museum GLB (with EXT_meshopt_compression + glTF extras!)
    out_base = os.path.join(OUT_DIR, "vitrine_twelve_beams")
    info = export_all_formats(all_objs, out_base, export_stl=False, save_blend=True)
    print(f"[STATS] Exported {info['glb']} | {info['glb_kb']} KB | {info['tris']} tris | {len(info['nodes'])} nodes")

    # 2. Render ASSEMBLED 4-Angle Museum Verification Contact Sheet (matching ref_03 views!)
    render_4angle_sheet(
        all_objs,
        os.path.join(RENDER_DIR, "preview_vitrine_twelve_beams.png"),
        title="03 Vitrine Twelve Beams · Pass 2 Masterpiece",
        samples=48,
        angles=[
            ("Hero 3/4 Full", -32, 16, 3.10),
            ("Front Symmetry", 0, 8, 3.05),
            ("High 3/4 Gallery", -42, 34, 3.05),
            ("Low Dougong & Base", 146, -12, 2.95),
        ],
    )

    # 3. Render EXPLODED-STATE Verification Contact Sheet (exact `vitrine-studio.ts` explode offsets!)
    if os.environ.get("WUDANG_SKIP_RENDER") != "1":
        for o in all_objs:
            kind = o.get("kind")
            if kind == "beam":
                tier = int(o.get("tier", 0))
                d = o.get("dir", [1.0, 0.0])
                o.location.x += float(d[0]) * 0.48
                o.location.y += -float(d[1]) * 0.48
                o.location.z += (tier - 1) * 0.14
            elif kind == "crown":
                o.location.z += 0.34
        bpy.context.view_layer.update()

        render_4angle_sheet(
            all_objs,
            os.path.join(RENDER_DIR, "preview_vitrine_twelve_beams_exploded.png"),
            title="03 Vitrine Twelve Beams · Pass 2 Exploded Joinery",
            samples=44,
            angles=[
                ("Exploded Hero 3/4", -32, 16, 2.95),
                ("Close Tenons & Queti", -18, 8, 1.72),
                ("Low Dougong & Coffer", 142, -12, 2.60),
                ("High Gallery & Lotus", -48, 30, 2.85),
            ],
        )


if __name__ == "__main__":
    main()
