#!/usr/bin/env python3
"""
Vitrine Luxury Exhibit #01 (Epilogue Collector Edition ONLY):
天柱玄武 · 水火既济镇山塑 (Ming Imperial Yongle Bronze Xuanwu — v4 Museum Remaster)

Dedicated museum-grade sculpture for `wudang-figurines.json` -> `/models/vitrine_xuanwu.glb`
(does NOT alter Act 4's sky cloud-apparition `wudang_xuanwu.glb`!).

v4 Museum-Grade Upgrades:
- Centered, low-profile concave-waisted Ming octagonal ebony gallery pad (`Plinth_Base`)
  strictly scaled & centered to sit dead-center inside `vitrine-studio.js`'s circular brass
  turntable (`R_corner <= 1.02 < 1.12`) with ZERO overhang and ZERO bulky multi-tier cake!
- Front inlaid brushed-brass museum plaque with sculpted 3D relief `"玄武"` seal lettering
  & twin Ruyi cloud brackets (replacing the blank flat rectangle).
- Tightly composed Ming `海水江崖 + 如意祥云` cast-bronze wave-and-cloud throne (`Cloud_Throne`)
  seated cleanly atop the ebony pad, supporting all four armored tortoise legs cleanly ABOVE
  the plinth (`0` paw/claw-to-plinth clipping!).
- Continuous Voronoi-tessellated imperial tortoise carapace (`Tortoise_Carapace`):
  13 tightly interlocking stepped hexagonal armor scutes (5 vertebral + 8 costal) with deep
  verdigris V-grooves & concentric growth rings + 24 upturned marginal skirt tiles (`二十四节气`)
  + sculpted ventral plastron — ZERO bald under-shell gaps and ZERO degenerate pole faces!
- Seamless lost-wax cast bronze dragon-tortoise head, armored neck & muscular clawed legs
  (`Tortoise_Body_Head`) fused via Voxel Remesh + Smooth (ZERO unblended ellipsoid seams!),
  featuring flame-scroll brow ridges, recessed orbital sockets, Ruyi snout with concave nostrils,
  sweeping cheek mane locks, articulated open roaring jaw, branching gilded stag antlers &
  16 curved gilded talons gripping the bronze wave-cloud bed.
- Taut, poised double-S coiled horned Ming serpent (`Serpent_Coil`) with sculpted hexagonal
  dorsal scales, transverse ventral belly plates, seamless Voxel-Remeshed angular horned head,
  gilded dorsal spine ridge + flame fins, and BVH surface-clearance solver ensuring the serpent
  hugs the carapace organically with ZERO shell/Dipper penetration and clean Big Dipper framing!
- Clean triplanar UVs on every mesh for crisp Three.js bronze/celadon micro-bump rendering,
  40-ray BVH AO + curvature patina vertex colors (`FLOAT_COLOR` + `POINT`).
"""
import math
import os
import sys
import numpy as np
import bpy
import bmesh
from mathutils import Vector, Euler, Matrix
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
    resample_polyline,
    create_lofted_tube,
    create_ellipsoid,
    create_ruyi_cloud_scroll,
    build_scene_bvh,
    compute_vertex_ao_and_curvature,
    write_vcol_and_uv1,
    export_all_formats,
    render_4angle_sheet,
)

OUT_DIR = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else os.path.expanduser("~/wudang_blender/out")
RENDER_DIR = sys.argv[sys.argv.index("--") + 2] if "--" in sys.argv and len(sys.argv) > sys.argv.index("--") + 2 else os.path.expanduser("~/wudang_blender/renders")

# Shared spatial constants in glTF Y-up coordinates (gx=right, gy=up, gz=front)
PLINTH_CENTER_Z = 0.11   # Matches full-model rawCenter.z so Plinth_Base lands dead-center on turntable!
PLINTH_TOP_Y = 0.125     # Sleek single-tier concave-waisted ebony pad height
SHELL_CX = 0.0
SHELL_CY = 0.320
SHELL_CZ = 0.00
SHELL_RX = 0.65
SHELL_RZ = 0.80
SHELL_RY = 0.42


# ==============================================================================
# UTILITY HELPERS (Clean Bevel, Voxel-Remesh Cast Fusion, Triplanar UV, Cleanup)
# ==============================================================================

def _bevel_apply(obj, width=0.008, segments=2):
    bev = obj.modifiers.new("Bevel", 'BEVEL')
    bev.width = width
    bev.segments = segments
    bev.limit_method = 'ANGLE'
    bev.angle_limit = math.radians(30)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=bev.name)


def _voxel_fuse(parts, name, voxel_size=0.009, smooth_iters=6, smooth_factor=0.5, decimate_ratio=0.55):
    """
    Fuse overlapping sculptural sub-parts into ONE seamless lost-wax cast bronze mesh
    using Blender Voxel Remesh -> Smooth -> Decimate -> Clean Normals.
    Eliminates all primitive ellipsoid seams!
    """
    obj = join_objects(parts, name, smooth=True)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj

    rem = obj.modifiers.new("VoxelFuse", 'REMESH')
    rem.mode = 'VOXEL'
    rem.voxel_size = voxel_size
    rem.use_smooth_shade = True
    bpy.ops.object.modifier_apply(modifier=rem.name)

    if smooth_iters > 0:
        sm = obj.modifiers.new("CastSmooth", 'SMOOTH')
        sm.factor = smooth_factor
        sm.iterations = smooth_iters
        bpy.ops.object.modifier_apply(modifier=sm.name)

    if decimate_ratio < 0.99:
        dec = obj.modifiers.new("CastDecimate", 'DECIMATE')
        dec.decimate_type = 'COLLAPSE'
        dec.ratio = decimate_ratio
        bpy.ops.object.modifier_apply(modifier=dec.name)

    _clean_mesh_topology(obj, merge_dist=0.0005)
    set_smooth(obj, True)
    return obj


def _clean_mesh_topology(obj, merge_dist=0.0003):
    """Remove degenerate zero-area faces, tiny edges, and guarantee outward normals."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    if merge_dist > 0:
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=merge_dist)
    bmesh.ops.dissolve_degenerate(bm, dist=1e-5, edges=bm.edges)
    # Remove any remaining zero-area faces explicitly
    bad_faces = [f for f in bm.faces if f.calc_area() < 1e-9]
    if bad_faces:
        bmesh.ops.delete(bm, geom=bad_faces, context='FACES')
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


def _apply_triplanar_uv(obj, scale=1.8):
    """Fast, stretch-free cubic/triplanar UV projection so Three.js PBR bump maps look crisp everywhere."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.normal_update()
    uv_layer = bm.loops.layers.uv.get("UVMap") or bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for lp in f.loops:
            p = lp.vert.co
            if az >= ax and az >= ay:
                u, v = p.x * scale, p.y * scale
            elif ax >= ay:
                u, v = p.y * scale, p.z * scale
            else:
                u, v = p.x * scale, p.z * scale
            lp[uv_layer].uv = (u, v)
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


def _make_box(name, size_g, loc_g, rot_b=(0, 0, 0), bevel_w=0.002, bevel_segs=1, smooth=False):
    """Create a beveled box specified in glTF Y-up size=(sx, sy, sz) & location=(gx, gy, gz)."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    # In Blender Z-up: glTF (sx, sy, sz) -> Blender (sx, sz, sy)
    obj.scale = (size_g[0], size_g[2], size_g[1])
    obj.location = g2b(loc_g)
    obj.rotation_euler = Euler(rot_b, 'XYZ')
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if bevel_w > 0:
        _bevel_apply(obj, width=bevel_w, segments=bevel_segs)
    set_smooth(obj, smooth)
    return obj


# ==============================================================================
# 1. SLEEK CONCAVE-WAISTED MING EBONY PAD + 3D "玄武" INSCRIPTION + WAVE CLOUDS
# ==============================================================================

def _build_plaque_and_inscription(plinth_front_z, waist_mid_y):
    """
    Build a high-contrast museum nameplate on the front waist facet:
    - Recessed dark ebony-bronze backing plate (`plinth_part` -> Plinth_Base)
    - Gleaming 24K brass chamfered perimeter frame + crisp 3D raised `"玄武"` seal relief
      & twin Ruyi diamonds (`gilt_parts` -> Gilt_Accents) so `"玄 武"` pops with razor-sharp
      gold-on-ebony contrast from every angle!
    """
    plinth_back_parts = []
    gilt_parts = []
    # Dark recessed tablet seated flush in front of the waist facet (zero coplanar clash)
    plate_z = plinth_front_z + 0.0085
    plinth_back_parts.append(_make_box("plaque_ebony_back", (0.34, 0.056, 0.014), (0.0, waist_mid_y, plate_z), bevel_w=0.0025, bevel_segs=2))

    # Raised fine 24K gold perimeter molding frame proud of dark tablet
    fz = plate_z + 0.0095
    fw, fh, ft = 0.322, 0.048, 0.0055
    gilt_parts.append(_make_box("plaque_fr_top", (fw + ft, ft, 0.0055), (0.0, waist_mid_y + fh * 0.5, fz), bevel_w=0.001))
    gilt_parts.append(_make_box("plaque_fr_bot", (fw + ft, ft, 0.0055), (0.0, waist_mid_y - fh * 0.5, fz), bevel_w=0.001))
    gilt_parts.append(_make_box("plaque_fr_l", (ft, fh + ft, 0.0055), (-fw * 0.5, waist_mid_y, fz), bevel_w=0.001))
    gilt_parts.append(_make_box("plaque_fr_r", (ft, fh + ft, 0.0055), (+fw * 0.5, waist_mid_y, fz), bevel_w=0.001))

    # Flanking embossed golden Ruyi diamonds left/right
    for sx in (-1, 1):
        gilt_parts.append(_make_box(f"plaque_orn_{sx}", (0.016, 0.016, 0.0055), (sx * 0.128, waist_mid_y, fz), rot_b=(0, math.radians(45), 0), bevel_w=0.001))

    # Sculpted 3D raised golden relief strokes for 「玄 武」 (left = 玄 at x=-0.048, right = 武 at x=+0.048)
    def _add_glyph(prefix, cx, cy, gw, gh, strokes):
        for si, (x0, y0, x1, y1, th) in enumerate(strokes):
            p0 = Vector((cx + x0 * gw * 0.5, cy + y0 * gh * 0.5))
            p1 = Vector((cx + x1 * gw * 0.5, cy + y1 * gh * 0.5))
            mid = (p0 + p1) * 0.5
            dv = p1 - p0
            length = max(dv.length, 0.004)
            ang = math.atan2(dv.y, dv.x)
            gilt_parts.append(_make_box(
                f"{prefix}_{si}",
                (length + th * gw * 0.28, th * gh, 0.0058),
                (mid.x, mid.y, fz + 0.0005),
                rot_b=(0.0, -ang, 0.0),
                bevel_w=0.0008,
                bevel_segs=1,
            ))

    xuan_strokes = [
        (0.0, 0.96, 0.0, 0.68, 0.17),
        (-0.88, 0.58, 0.88, 0.58, 0.15),
        (0.06, 0.56, -0.58, 0.06, 0.15),
        (-0.58, 0.06, 0.28, 0.06, 0.14),
        (0.46, 0.28, -0.56, -0.78, 0.15),
        (-0.56, -0.78, 0.64, -0.62, 0.15),
        (0.42, -0.24, 0.78, -0.84, 0.16),
    ]
    wu_strokes = [
        (-0.78, 0.76, 0.06, 0.76, 0.15),
        (-0.88, 0.34, 0.84, 0.34, 0.15),
        (-0.34, 0.30, -0.34, -0.64, 0.15),
        (-0.34, -0.14, 0.04, -0.14, 0.14),
        (-0.68, 0.04, -0.68, -0.70, 0.14),
        (-0.84, -0.72, 0.14, -0.56, 0.15),
        (0.24, 0.92, 0.78, -0.82, 0.16),
        (0.64, 0.82, 0.84, 0.60, 0.15),
    ]
    _add_glyph("ch_xuan", -0.048, waist_mid_y, 0.068, 0.032, xuan_strokes)
    _add_glyph("ch_wu",   +0.048, waist_mid_y, 0.068, 0.032, wu_strokes)
    return plinth_back_parts, gilt_parts


def build_museum_plinth_and_clouds():
    """
    Sleek single-tier concave-waisted Ming octagonal ebony cushion pad (`Plinth_Base`)
    sized strictly to sit dead-center inside the vitrine circular turntable (`R <= 1.02 < 1.12`),
    paired with a compact sculpted Ming `海水江崖 + 如意祥云` cast-bronze cloud-wave throne (`Cloud_Throne`).
    """
    brass_parts = []

    # Continuous profiled octagonal Sumeru gallery pad (ZERO internal coplanar overlaps!)
    # Profile: (rx, rz, gy) centered at z = PLINTH_CENTER_Z
    rx_base, rz_base = 0.90, 0.99
    profile = [
        (rx_base * 0.985, rz_base * 0.985, 0.000),   # Beveled bottom contact rim
        (rx_base * 1.000, rz_base * 1.000, 0.008),   # Lower foot outer edge
        (rx_base * 1.000, rz_base * 1.000, 0.030),   # Foot vertical shoulder
        (rx_base * 0.955, rz_base * 0.955, 0.040),   # Chamfer into concave waist
        (rx_base * 0.925, rz_base * 0.925, 0.052),   # Recessed Sumeru waist lower
        (rx_base * 0.925, rz_base * 0.925, 0.084),   # Recessed Sumeru waist upper
        (rx_base * 0.960, rz_base * 0.960, 0.094),   # Flare up to top deck
        (rx_base * 0.985, rz_base * 0.985, 0.116),   # Top deck outer wall
        (rx_base * 0.965, rz_base * 0.965, PLINTH_TOP_Y),  # Crisp top chamfer edge
    ]
    bm = bmesh.new()
    rings = []
    for rx, rz, gy in profile:
        ring = []
        for k in range(8):
            a = math.radians(22.5 + 45.0 * k)
            gx = math.cos(a) * rx
            gz = PLINTH_CENTER_Z + math.sin(a) * rz
            ring.append(bm.verts.new(g2b(gx, gy, gz)))
        rings.append(ring)

    # Side quads
    for ri in range(len(rings) - 1):
        r0, r1 = rings[ri], rings[ri + 1]
        for k in range(8):
            kn = (k + 1) % 8
            bm.faces.new((r0[k], r0[kn], r1[kn], r1[k]))
    # Bottom & top caps (clean triangle fan to center -> no n-gon issues)
    c_bot = bm.verts.new(g2b(0.0, 0.000, PLINTH_CENTER_Z))
    c_top = bm.verts.new(g2b(0.0, PLINTH_TOP_Y, PLINTH_CENTER_Z))
    for k in range(8):
        kn = (k + 1) % 8
        bm.faces.new((c_bot, rings[0][kn], rings[0][k]))
        bm.faces.new((c_top, rings[-1][k], rings[-1][kn]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    m_pl = bpy.data.meshes.new("Plinth_Base_Mesh")
    bm.to_mesh(m_pl)
    bm.free()
    plinth = bpy.data.objects.new("Plinth_Base", m_pl)
    bpy.context.scene.collection.objects.link(plinth)
    set_smooth(plinth, False)

    # Brushed-brass hairline inlay bands sitting cleanly proud just outside waist & top chamfer (ZERO overlap!)
    for y_ring, r_scale, r_tube in [
        (0.038, 1.006, 0.0062),
        (PLINTH_TOP_Y + 0.0085, 0.962, 0.0078),
    ]:
        pts = []
        for k in range(9):
            a = math.radians(22.5 + 45.0 * (k % 8))
            pts.append(g2b(math.cos(a) * rx_base * r_scale, y_ring, PLINTH_CENTER_Z + math.sin(a) * rz_base * r_scale))
        brass_parts.append(create_lofted_tube(f"plinth_brass_{y_ring:.3f}", pts, radius_fn=lambda u, r=r_tube: r, radial_segs=10))

    # Front facet Z coordinate of the recessed Sumeru waist: cos(22.5°) * rz_waist
    front_waist_z = PLINTH_CENTER_Z + math.cos(math.radians(22.5)) * (rz_base * 0.925)
    plaque_back, plaque_gilt = _build_plaque_and_inscription(front_waist_z, 0.068)
    plinth = join_objects([plinth] + plaque_back, "Plinth_Base", smooth=False)
    brass_parts.extend(plaque_gilt)

    # Sculpted Ming Cast-Bronze `海水江崖 + 如意祥云` Cloud-Wave Throne (strictly inside Plinth_Base!)
    # Base flat bottom sits cleanly flush at y = PLINTH_TOP_Y + 0.0008 (0.8 mm airtight seat, ZERO overlap!)
    cloud_parts = []

    # 1. Central carved wave-cloud plateau cradling tortoise plastron & ALL 4 paws solidly!
    def _wave_base_deform(p, raw):
        ang = math.atan2(raw.y, raw.x)
        r_xy = math.hypot(raw.x, raw.y)
        wave = 0.017 * math.sin(ang * 12.0 + r_xy * 6.0) * (r_xy ** 1.2)
        crest = 0.020 * math.exp(-((r_xy - 0.78) / 0.18) ** 2) * (0.5 + 0.5 * math.cos(ang * 8.0))
        if raw.z < 0.0:
            p.z = max(-0.088, p.z * 0.90)
        else:
            p.z += wave + crest
        return p

    cloud_parts.append(create_ellipsoid(
        "cloud_wave_core",
        (0.81, 0.90, 0.105),
        loc=g2b(0.0, PLINTH_TOP_Y + 0.068, PLINTH_CENTER_Z - 0.03),
        segs=44, rings=18, deform_fn=_wave_base_deform,
    ))

    # 2. 8 Tightly-Composed Stepped Ming Ruyi Cloud Scrolls cradling the perimeter + all 4 paw pads!
    cloud_specs = [
        (0.00, 0.205, +0.74,  0.00, 0.34),
        (-0.53, 0.208, +0.59, -0.68, 0.34),
        (+0.53, 0.208, +0.59, +0.68, 0.34),
        (-0.74, 0.202, +0.06, -1.52, 0.33),
        (+0.74, 0.202, +0.06, +1.52, 0.33),
        (-0.56, 0.208, -0.52, -2.30, 0.34),
        (+0.56, 0.208, -0.52, +2.30, 0.34),
        (0.00, 0.212, -0.76,  3.14, 0.35),
    ]
    for i, (cx, cy, cz, yaw, sc) in enumerate(cloud_specs):
        c_obj = create_ruyi_cloud_scroll(
            f"cloud_scroll_{i}",
            scale=sc,
            height=0.082,
            loc=g2b(cx, cy, cz + PLINTH_CENTER_Z * 0.25),
            rot=(0.0, 0.0, yaw),
        )
        cloud_parts.append(c_obj)

    # 3. Sculpted curling sea-wave foam tips (`海水卷浪`) tucked around front/flanks for water-spirit motif
    for wi in range(12):
        ang = (2.0 * math.pi * wi) / 12.0 + 0.14
        wx = math.cos(ang) * 0.72
        wz = PLINTH_CENTER_Z - 0.04 + math.sin(ang) * 0.81
        tx, tz = -math.sin(ang), math.cos(ang)
        w_pts = catmull_rom([
            g2b(wx - tx * 0.09, 0.155, wz - tz * 0.09),
            g2b(wx,             0.230, wz),
            g2b(wx + tx * 0.07, 0.256, wz + tz * 0.07),
            g2b(wx + tx * 0.02, 0.228, wz + tz * 0.02),
        ], samples_per_seg=5)
        cloud_parts.append(create_lofted_tube(
            f"wave_curl_{wi}", w_pts,
            radius_fn=lambda u: 0.030 * (1.0 - 0.58 * u) + 0.007,
            radial_segs=10,
        ))

    # Fuse wave-clouds into a crisp continuous bronze casting (clean decimate -> ~11k tris!)
    clouds = _voxel_fuse(cloud_parts, "Cloud_Throne", voxel_size=0.013, smooth_iters=4, smooth_factor=0.45, decimate_ratio=0.16)
    # Seat underside strictly flush at y = PLINTH_TOP_Y + 0.0008 (zero gap AND zero overlap!)
    # First lower gently if smooth lifted the underside, then clamp cleanly at min_bz!
    min_bz = PLINTH_TOP_Y + 0.0008
    cur_min_z = min(v.co.z for v in clouds.data.vertices)
    if cur_min_z > min_bz + 0.0005:
        dz_seat = cur_min_z - min_bz
        for v in clouds.data.vertices:
            if v.co.z < PLINTH_TOP_Y + 0.070:
                w = max(0.0, min(1.0, (PLINTH_TOP_Y + 0.070 - v.co.z) / 0.060))
                v.co.z -= dz_seat * w
    for v in clouds.data.vertices:
        if v.co.z < min_bz:
            v.co.z = min_bz
        # Soft octagonal-elliptical radial clamp strictly inside plinth brass border
        gx = v.co.x
        gz = -v.co.y - PLINTH_CENTER_Z
        r_ell = math.hypot(gx / 0.83, gz / 0.91)
        if r_ell > 1.0:
            v.co.x /= r_ell
            v.co.y = -(PLINTH_CENTER_Z + gz / r_ell)
    clouds.data.update()
    _clean_mesh_topology(clouds, merge_dist=0.0004)
    set_smooth(clouds, True)

    return plinth, clouds, brass_parts


# ==============================================================================
# 2. CONTINUOUS VORONOI 13-SCUTE + 24-MARGINAL IMPERIAL TORTOISE CARAPACE
# ==============================================================================

# Seed centers in normalized shell dome (nx, nz) plane:
# 5 Central Vertebral Scutes (五脊甲) + 8 Lateral Costal Scutes (八肋甲) = 13 dorsal armor scutes!
_SCUTE_SEEDS = [
    # 5 central vertebral scutes along spine (front +nz to rear -nz)
    (0.00, +0.62, 0.98),
    (0.00, +0.31, 1.04),
    (0.00,  0.00, 1.08),
    (0.00, -0.31, 1.04),
    (0.00, -0.61, 0.96),
    # 4 left + 4 right lateral costal scutes interlocking seamlessly
    (-0.48, +0.46, 0.96), (+0.48, +0.46, 0.96),
    (-0.54, +0.15, 1.02), (+0.54, +0.15, 1.02),
    (-0.54, -0.16, 1.02), (+0.54, -0.16, 1.02),
    (-0.46, -0.47, 0.94), (+0.46, -0.47, 0.94),
]


def _eval_carapace_point_glTF(u, v):
    """
    Evaluate exact sculpted Ming bronze carapace surface in glTF Y-up coordinates.
    u in [0, 1) around perimeter; v in [0, 1] from crown apex (0) -> marginal skirt (0.85..0.95) -> plastron lip (1.0).
    Returns (Vector(gx, gy, gz), scute_groove_factor, marginal_factor).
    """
    ang = u * 2.0 * math.pi
    if v <= 0.82:
        t = v / 0.82
        r_rad = math.sin(t * math.pi * 0.5)
        y_dome = math.cos(t * math.pi * 0.5) ** 0.78
    elif v <= 0.94:
        # Gracefully flared upturned Ming armored skirt (`翘边缘甲`)
        t = (v - 0.82) / 0.12
        r_rad = 1.0 + 0.125 * math.sin(t * math.pi * 0.65)
        y_dome = -0.055 * t + 0.024 * math.sin(t * math.pi)
    else:
        # Tuck cleanly inward underneath into ventral plastron belly rim
        t = (v - 0.94) / 0.06
        r_rad = 1.112 * (1.0 - 0.18 * t)
        y_dome = -0.055 - 0.135 * t

    nx = r_rad * math.cos(ang)
    nz = r_rad * math.sin(ang)

    # Exact Voronoi distance to nearest two scute seeds -> crisp interlocking hexagonal seams!
    dists = []
    for sx, sz, w in _SCUTE_SEEDS:
        dx = (nx - sx) * 1.12
        dz = (nz - sz) * 1.00
        dists.append(math.hypot(dx, dz) / w)
    dists.sort()
    d1, d2 = dists[0], dists[1]
    edge_gap = d2 - d1  # 0 at exact seam between neighboring armor plates!

    # Smooth mask: dorsal 13-scute zone (r_rad <= 0.86) vs marginal 24-tile skirt (r_rad > 0.82)
    scute_mask = max(0.0, min(1.0, (0.88 - r_rad) / 0.09))
    # Extra-crisp deep V-groove + 3 stepped concentric growth rings on each scute!
    bevel = min(1.0, edge_gap / 0.052)
    bevel = bevel * bevel * (3.0 - 2.0 * bevel)
    step1 = max(0.0, min(1.0, (edge_gap - 0.050) / 0.028))
    step2 = max(0.0, min(1.0, (edge_gap - 0.118) / 0.028))
    step3 = max(0.0, min(1.0, (edge_gap - 0.186) / 0.028))
    growth_terraces = (step1 * 0.024 + step2 * 0.020 + step3 * 0.015) * bevel

    # Prominent Ming imperial dorsal keel ridge along X=0
    keel = math.exp(-((nx / 0.080) ** 2)) * 0.044 * max(0.0, 1.0 - (nz / 0.84) ** 2)

    # 24 tightly interlocking marginal skirt plates (`二十四缘甲`, representing 24 solar terms!)
    rim_mask = max(0.0, min(1.0, (r_rad - 0.80) / 0.08)) * max(0.0, min(1.0, (0.955 - v) / 0.035))
    # Sharp radial grooves between all 24 marginal plates
    m_wave = abs(math.sin(ang * 12.0))  # 24 peaks around 2*pi!
    m_tile = min(1.0, m_wave / 0.16)
    m_tile = m_tile * m_tile * (3.0 - 2.0 * m_tile)
    # Subtle lip bead at very outer skirt edge
    lip_bead = math.exp(-((v - 0.90) / 0.028) ** 2) * 0.022
    rim_relief = rim_mask * (0.044 * m_tile - 0.018 + lip_bead)

    # Subtle carved front/rear arch cutouts so neck & tail emerge cleanly under raised collar eaves
    front_arch = math.exp(-((nx / 0.34) ** 2)) * max(0.0, (nz - 0.72) / 0.40) * 0.095 * rim_mask
    rear_arch = math.exp(-((nx / 0.24) ** 2)) * max(0.0, (-nz - 0.78) / 0.35) * 0.055 * rim_mask

    total_relief = scute_mask * (0.068 * bevel + growth_terraces + keel - 0.028) + rim_relief
    gx = SHELL_CX + nx * SHELL_RX * (1.0 + total_relief * 0.12)
    gz = SHELL_CZ + nz * SHELL_RZ * (1.0 + total_relief * 0.10)
    gy = SHELL_CY + (y_dome + total_relief) * SHELL_RY + front_arch + rear_arch

    groove_val = scute_mask * (1.0 - bevel) + rim_mask * (1.0 - m_tile) * 0.8
    return Vector((gx, gy, gz)), groove_val, rim_mask


def _shell_crown_surface_pt(gx, gz):
    """Evaluate dorsal crown point + approximate outward normal for placing gilt inlays cleanly on carapace."""
    nx = (gx - SHELL_CX) / SHELL_RX
    nz = (gz - SHELL_CZ) / SHELL_RZ
    r_rad = min(0.99, math.hypot(nx, nz))
    ang = math.atan2(nz, nx)
    u = (ang / (2.0 * math.pi)) % 1.0
    v = (math.asin(r_rad) / (math.pi * 0.5)) * 0.82
    p0, _, _ = _eval_carapace_point_glTF(u, v)
    eps = 0.012
    # Approximate outward normal via finite difference
    px, _, _ = _eval_carapace_point_glTF((math.atan2(nz, nx + eps / SHELL_RX) / (2.0 * math.pi)) % 1.0,
                                         (math.asin(min(0.99, math.hypot(nx + eps / SHELL_RX, nz))) / (math.pi * 0.5)) * 0.82)
    pz, _, _ = _eval_carapace_point_glTF((math.atan2(nz + eps / SHELL_RZ, nx) / (2.0 * math.pi)) % 1.0,
                                         (math.asin(min(0.99, math.hypot(nx, nz + eps / SHELL_RZ))) / (math.pi * 0.5)) * 0.82)
    nrm = (pz - p0).cross(px - p0)
    if nrm.length < 1e-7:
        nrm = Vector((0, 1, 0))
    else:
        nrm.normalize()
        if nrm.y < 0:
            nrm = -nrm
    return p0, nrm


def build_imperial_carapace():
    """
    Continuous, watertight, zero-degenerate-face Ming bronze 13-scute + 24-marginal carapace
    (`Tortoise_Carapace`) + crisp gilded spine keel, marginal rim fillet & Big Dipper inlays (`gilt_parts`).
    """
    gilt_parts = []

    segs = 112
    rings = 56
    bm = bmesh.new()

    # Single apex pole vertex (clean triangle fan -> ZERO zero-area quads!)
    apex_g, _, _ = _eval_carapace_point_glTF(0.0, 0.002)
    apex_v = bm.verts.new(g2b(apex_g))

    grid = []
    for iv in range(1, rings + 1):
        v = iv / rings
        row = []
        for iu in range(segs):
            u = iu / segs
            pg, _, _ = _eval_carapace_point_glTF(u, v)
            row.append(bm.verts.new(g2b(pg)))
        grid.append(row)

    # Top apex triangle fan
    r_top = grid[0]
    for iu in range(segs):
        iun = (iu + 1) % segs
        bm.faces.new((apex_v, r_top[iu], r_top[iun]))

    # Body & flared marginal skirt quads
    for iv in range(len(grid) - 1):
        r0, r1 = grid[iv], grid[iv + 1]
        for iu in range(segs):
            iun = (iu + 1) % segs
            bm.faces.new((r0[iu], r1[iu], r1[iun], r0[iun]))

    # Sculpted watertight underside plastron cap (`腹甲`, sits inside cloud bed at y = 0.24)
    c_bot = bm.verts.new(g2b(SHELL_CX, 0.240, SHELL_CZ))
    r_bot = grid[-1]
    for iu in range(segs):
        iun = (iu + 1) % segs
        bm.faces.new((c_bot, r_bot[iun], r_bot[iu]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    m_shell = bpy.data.meshes.new("Tortoise_Carapace_Mesh")
    bm.to_mesh(m_shell)
    bm.free()
    carapace = bpy.data.objects.new("Tortoise_Carapace", m_shell)
    bpy.context.scene.collection.objects.link(carapace)
    _clean_mesh_topology(carapace, merge_dist=0.0002)
    set_smooth(carapace, True)

    # 1. Forged gilded dorsal keel accents at front & rear vertebral crests ONLY
    #    (leaves central crown 100% open & uncluttered for the 北斗七星 Big Dipper inlay!)
    for seg_name, z_start, z_end, n_s in [
        ("gilt_spine_front", +0.65, +0.52, 7),
        ("gilt_spine_rear",  -0.28, -0.64, 11),
    ]:
        s_pts = []
        for k in range(n_s):
            gz = SHELL_CZ + z_start + (z_end - z_start) * (k / (n_s - 1))
            gp, gn = _shell_crown_surface_pt(0.0, gz)
            s_pts.append(g2b(gp + gn * 0.008))
        gilt_parts.append(create_lofted_tube(
            seg_name, s_pts,
            radius_fn=lambda u: 0.012 * (0.45 + 0.65 * math.sin(u * math.pi)),
            radial_segs=8,
        ))

    # 2. Gilded marginal perimeter fillet wire hugging tightly onto the upturned 24-tile skirt outer rim
    rim_pts = []
    for k in range(73):
        u = (k % 72) / 72.0
        pg, _, _ = _eval_carapace_point_glTF(u, 0.895)
        rad_dir = Vector((pg.x - SHELL_CX, 0.0, pg.z - SHELL_CZ)).normalized()
        rim_pts.append(g2b(pg + rad_dir * 0.003 + Vector((0, 0.003, 0))))
    gilt_parts.append(create_lofted_tube("gilt_shell_rim", rim_pts, radius_fn=lambda u: 0.0085, radial_segs=8))

    # 3. 北斗七星 (Big Dipper) inlaid relief on the open forward-center crown (unobstructed by serpent!)
    # Positioned thoughtfully inside central-front & upper-left scutes z ∈ [-0.14, +0.52]
    dipper_xz = [
        (-0.07, +0.47),   # 天枢 Dubhe
        (+0.09, +0.43),   # 天璇 Merak
        (+0.11, +0.27),   # 天玑 Phecda
        (-0.05, +0.23),   # 天权 Megrez
        (-0.10, +0.08),   # 玉衡 Alioth
        (-0.04, -0.08),   # 开阳 Mizar
        (+0.08, -0.22),   # 瑶光 Alkaid
    ]
    dipper_3d = []
    for si, (dx, dz) in enumerate(dipper_xz):
        gp, gn = _shell_crown_surface_pt(dx, dz)
        p_surf = gp + gn * 0.013
        p3 = g2b(p_surf)
        dipper_3d.append(p3)
        # Octagonal faceted Ming star-medallion boss (crisp bronze inlay, not bare egg!)
        boss = create_ellipsoid(f"dipper_star_{si}", (0.023, 0.023, 0.012), loc=p3, segs=8, rings=6, smooth=False)
        # Orient flat medallion normal to shell surface
        q_rot = Vector((0, 0, 1)).rotation_difference(g2b(gn).normalized())
        boss.rotation_euler = q_rot.to_euler()
        bpy.ops.object.select_all(action='DESELECT')
        boss.select_set(True)
        bpy.context.view_layer.objects.active = boss
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        gilt_parts.append(boss)
    # Connect bowl + handle with crisp inlaid hairline rod
    gilt_parts.append(create_lofted_tube("dipper_link", dipper_3d, radius_fn=lambda u: 0.0055, radial_segs=6))
    # Close the Big Dipper bowl (Megrez -> Dubhe) with an ultra-fine hairline accent
    gilt_parts.append(create_lofted_tube("dipper_bowl_close", [dipper_3d[3], dipper_3d[0]], radius_fn=lambda u: 0.0042, radial_segs=6))

    return carapace, gilt_parts


# ==============================================================================
# 3. SEAMLESS VOXEL-FUSED MING DRAGON-TORTOISE HEAD, NECK, ARMORED LEGS & TAIL
# ==============================================================================

def build_dragon_tortoise_body():
    """
    Regal Ming Imperial Yongle Bronze Dragon-Tortoise (`Tortoise_Body_Head`):
    - Organic Voxel-Remeshed cranium, furrowed flame brow arches, recessed eye sockets,
      sculpted snout bridge, Ruyi nose crest with concave nostrils, curled lips, and muscular neck!
    - Articulated open lower jaw with chin beard, sculpted tongue, sweeping cheek mane flames,
      gilded eyeballs, 4 curved fangs, dragon whiskers & branching imperial stag antlers!
    - 4 seamlessly Voxel-Fused muscular armored legs & paws resting FIRMLY ON Cloud_Throne
      (strictly y >= 0.21 -> ZERO intersection with Plinth_Base!), with 16 curved gilded talons!
    - Curled flame-tuft dragon-tortoise tail balancing the front head silhouette.
    """
    final_parts = []
    gilt_parts = []

    # --- A. Seamless Fused Dragon-Tortoise Neck + Cranium + Upper Snout + Brows ---
    head_fuse_parts = []

    # Proud, upright Ming S-curved neck (compact Z reach <= +1.28 so full sculpture balances around Z=0!)
    neck_pts = catmull_rom([
        g2b(0.0, 0.37, 0.56),
        g2b(0.0, 0.48, 0.78),
        g2b(0.0, 0.69, 0.92),
        g2b(0.0, 0.88, 0.97),
        g2b(0.0, 0.95, 1.03),
    ], samples_per_seg=9)

    def _neck_prof(u, th):
        rx = 1.0 + 0.07 * math.cos(th * 6.0)
        ry = 1.12 + 0.12 * max(0.0, math.sin(th))
        return (math.cos(th) * rx, math.sin(th) * ry)

    head_fuse_parts.append(create_lofted_tube(
        "tort_neck", neck_pts,
        radius_fn=lambda u: 0.175 * (1.0 - 0.30 * u),
        radial_segs=22, profile_fn=_neck_prof,
    ))

    # Sculpted Ming Imperial Dragon-Tortoise Head centered at hc
    hc = Vector((0.0, 0.96, 1.08))

    # Cranium with broad vaulted temple & flattened crown
    def _cranium_df(p, raw):
        if raw.y < 0.0 and raw.z > 0.0:  # front upper brow widens cleanly
            p.x *= 1.0 + 0.16 * (-raw.y)
        if raw.z > 0.55:
            p.z -= 0.018 * (raw.z - 0.55)
        return p
    head_fuse_parts.append(create_ellipsoid("dh_cranium", (0.150, 0.165, 0.132), loc=g2b(hc), segs=24, rings=16, deform_fn=_cranium_df))

    # Continuous tapered lofted snout bridge (flows seamlessly from forehead to upturned Ruyi nose!)
    snout_pts = catmull_rom([
        g2b(hc + Vector((0.0, +0.025, +0.02))),
        g2b(hc + Vector((0.0, +0.005, +0.10))),
        g2b(hc + Vector((0.0, -0.002, +0.18))),
        g2b(hc + Vector((0.0, +0.018, +0.245))),
    ], samples_per_seg=7)

    def _snout_prof(u, th):
        x = math.cos(th) * (1.02 + 0.14 * math.sin(u * math.pi))
        y = math.sin(th)
        if y < 0:
            y *= 0.48  # flat palate roof
        else:
            y *= 1.0 + 0.12 * math.cos(th * 2.0)  # sculpted nasal bridge ridge
        return (x, y)

    head_fuse_parts.append(create_lofted_tube(
        "dh_snout_loft", snout_pts,
        radius_fn=lambda u: (0.115 * (1.0 - 0.12 * u), 0.082 * (1.0 - 0.10 * u)),
        radial_segs=18, profile_fn=_snout_prof,
    ))

    # Sculpted Ruyi nose crest & flared nostrils (integrated into the fused casting!)
    head_fuse_parts.append(create_ellipsoid("dh_nose_ruyi", (0.095, 0.062, 0.055), loc=g2b(hc + Vector((0.0, +0.036, +0.238))), rot=(-0.32, 0, 0), segs=18, rings=12))
    for sx in (-1, 1):
        # Flared nostril scroll wings
        head_fuse_parts.append(create_ellipsoid(f"dh_nostril_{sx}", (0.044, 0.046, 0.036), loc=g2b(hc + Vector((sx * 0.068, +0.016, +0.210))), segs=14, rings=10))
        # Curled upper lip folds (`龙吻翻唇`) sweeping back into muscular cheekbones
        lip_pts = catmull_rom([
            g2b(hc + Vector((sx * 0.088, -0.014, +0.225))),
            g2b(hc + Vector((sx * 0.122, -0.022, +0.135))),
            g2b(hc + Vector((sx * 0.136, -0.018, +0.035))),
            g2b(hc + Vector((sx * 0.142, +0.015, -0.040))),
        ], samples_per_seg=6)
        head_fuse_parts.append(create_lofted_tube(f"dh_ulip_{sx}", lip_pts, radius_fn=lambda u: 0.032 * (0.95 - 0.25 * u), radial_segs=10))
        # Heavy furrowed flame-scroll brow arches framing deep orbital sockets
        brow_pts = catmull_rom([
            g2b(hc + Vector((sx * 0.036, +0.072, +0.138))),
            g2b(hc + Vector((sx * 0.105, +0.104, +0.095))),
            g2b(hc + Vector((sx * 0.148, +0.098, +0.015))),
            g2b(hc + Vector((sx * 0.155, +0.074, -0.065))),
        ], samples_per_seg=7)
        head_fuse_parts.append(create_lofted_tube(f"dh_brow_{sx}", brow_pts, radius_fn=lambda u: 0.033 * (0.68 + 0.52 * math.sin(u * math.pi)), radial_segs=12))
        # Sculpted cheekbone & lower orbital rim cradling the eyeball cleanly
        head_fuse_parts.append(create_ellipsoid(f"dh_cheek_{sx}", (0.068, 0.082, 0.056), loc=g2b(hc + Vector((sx * 0.118, +0.008, +0.045))), segs=16, rings=10))
        # Dorsal neck mane crest
        if sx == 1:
            ncrest_pts = catmull_rom([
                g2b(hc + Vector((0.0, +0.115, -0.05))),
                g2b(hc + Vector((0.0, +0.050, -0.14))),
                g2b(0.0, 0.78, 0.84),
                g2b(0.0, 0.58, 0.72),
            ], samples_per_seg=6)
            head_fuse_parts.append(create_lofted_tube("dh_neck_crest", ncrest_pts, radius_fn=lambda u: 0.042 * (1.0 - 0.35 * u), radial_segs=10))

    # Fuse head + snout + brows + cheeks + neck into ONE seamless lost-wax cast bronze mesh!
    head_neck_fused = _voxel_fuse(head_fuse_parts, "tort_head_neck_fused", voxel_size=0.0095, smooth_iters=5, smooth_factor=0.5, decimate_ratio=0.26)
    final_parts.append(head_neck_fused)

    # Crisp Articulated Details on Head (layered cleanly over fused cast bronze!)
    # 1. Sculpted ventral neck armor pleats (7 overlapping throat plates)
    for k in range(7):
        t = 0.16 + k * 0.105
        idx = min(len(neck_pts) - 2, int(t * (len(neck_pts) - 1)))
        p = neck_pts[idx]
        r = 0.175 * (1.0 - 0.30 * t) * 1.03
        ring_pts = []
        for j in range(17):
            ang = math.radians(-135 + 270 * (j / 16.0))
            ring_pts.append(p + Vector((math.sin(ang) * r, -math.cos(ang) * r * 0.78, -math.cos(ang) * r * 0.38)))
        final_parts.append(create_lofted_tube(f"neck_plate_{k}", ring_pts, radius_fn=lambda u: 0.015 * (0.7 + 0.35 * math.sin(u * math.pi)), radial_segs=8))

    # 2. Articulated open lower jaw + chin beard scroll + curled tongue
    jaw_pts = catmull_rom([
        g2b(hc + Vector((0.0, -0.045, +0.01))),
        g2b(hc + Vector((0.0, -0.095, +0.10))),
        g2b(hc + Vector((0.0, -0.102, +0.19))),
        g2b(hc + Vector((0.0, -0.072, +0.232))),
    ], samples_per_seg=6)
    final_parts.append(create_lofted_tube("dh_jaw_loft", jaw_pts, radius_fn=lambda u: (0.095 * (1.0 - 0.30 * u), 0.036 * (1.0 - 0.15 * u)), radial_segs=14))

    tongue_pts = catmull_rom([
        g2b(hc + Vector((0.0, -0.042, +0.06))),
        g2b(hc + Vector((0.0, -0.068, +0.14))),
        g2b(hc + Vector((0.0, -0.046, +0.20))),
    ], samples_per_seg=5)
    final_parts.append(create_lofted_tube("dh_tongue", tongue_pts, radius_fn=lambda u: (0.044 * (1.0 - 0.45 * u), 0.018), radial_segs=10))

    chin_pts = catmull_rom([
        g2b(hc + Vector((0.0, -0.108, +0.19))),
        g2b(hc + Vector((0.0, -0.155, +0.14))),
        g2b(hc + Vector((0.0, -0.178, +0.06))),
    ], samples_per_seg=5)
    final_parts.append(create_lofted_tube("dh_chin_beard", chin_pts, radius_fn=lambda u: 0.028 * (1.0 - 0.78 * u) + 0.005, radial_segs=8))

    # 3. Layered Flame-Scroll Cheek Mane Locks + Eyelid Collars + Gilded Horns/Eyes/Fangs/Whiskers
    for sx in (-1, 1):
        # 4 sculpted sweeping cheek mane flame curls
        for mi in range(4):
            m_pts = catmull_rom([
                g2b(hc + Vector((sx * 0.132, -0.035 + mi * 0.038, +0.03 - mi * 0.035))),
                g2b(hc + Vector((sx * (0.195 + mi * 0.008), -0.045 + mi * 0.048, -0.06 - mi * 0.045))),
                g2b(hc + Vector((sx * (0.172 + mi * 0.005), -0.015 + mi * 0.052, -0.16 - mi * 0.050))),
            ], samples_per_seg=5)
            final_parts.append(create_lofted_tube(f"dh_mane_{sx}_{mi}", m_pts, radius_fn=lambda u: 0.025 * (1.0 - 0.78 * u) + 0.004, radial_segs=8))

        # Sculpted upper & lower almond bronze eyelid hoods framing eyeball cleanly (ZERO eyeball slicing!)
        eye_c = hc + Vector((sx * 0.114, +0.048, +0.092))
        upper_lid = catmull_rom([
            g2b(eye_c + Vector((sx * -0.006, +0.002, +0.036))),
            g2b(eye_c + Vector((sx * +0.008, +0.028, +0.004))),
            g2b(eye_c + Vector((sx * -0.004, +0.004, -0.034))),
        ], samples_per_seg=5)
        lower_lid = catmull_rom([
            g2b(eye_c + Vector((sx * -0.006, -0.002, +0.035))),
            g2b(eye_c + Vector((sx * +0.006, -0.026, +0.004))),
            g2b(eye_c + Vector((sx * -0.004, -0.004, -0.033))),
        ], samples_per_seg=5)
        final_parts.append(create_lofted_tube(f"dh_ulid_{sx}", upper_lid, radius_fn=lambda u: 0.0095 * (0.65 + 0.45 * math.sin(u * math.pi)), radial_segs=8))
        final_parts.append(create_lofted_tube(f"dh_llid_{sx}", lower_lid, radius_fn=lambda u: 0.0080 * (0.65 + 0.40 * math.sin(u * math.pi)), radial_segs=8))

        # Gilded gleaming eyeball nestled cleanly INSIDE the sculpted bronze eyelids
        gilt_parts.append(create_ellipsoid(f"dh_eye_{sx}", (0.026, 0.026, 0.026), loc=g2b(eye_c + Vector((sx * 0.004, 0.0, 0.002))), segs=14, rings=10))

        # Branching imperial gilded stag antlers sweeping proudly back (clear of serpent!)
        horn_pts = catmull_rom([
            g2b(hc + Vector((sx * 0.068, +0.104, -0.015))),
            g2b(hc + Vector((sx * 0.132, +0.205, -0.125))),
            g2b(hc + Vector((sx * 0.172, +0.285, -0.235))),
            g2b(hc + Vector((sx * 0.155, +0.340, -0.295))),
        ], samples_per_seg=6)
        gilt_parts.append(create_lofted_tube(f"dh_horn_{sx}", horn_pts, radius_fn=lambda u: 0.025 * (1.0 - 0.76 * u) + 0.004, radial_segs=10))
        tine_pts = catmull_rom([
            horn_pts[len(horn_pts) // 2],
            g2b(hc + Vector((sx * 0.185, +0.250, -0.105))),
            g2b(hc + Vector((sx * 0.202, +0.292, -0.075))),
        ], samples_per_seg=4)
        gilt_parts.append(create_lofted_tube(f"dh_tine_{sx}", tine_pts, radius_fn=lambda u: 0.014 * (1.0 - 0.76 * u) + 0.003, radial_segs=8))

        # Flowing Ming dragon whiskers curling gracefully back (Z kept <= +1.28!)
        whisk_pts = catmull_rom([
            g2b(hc + Vector((sx * 0.095, -0.008, +0.205))),
            g2b(hc + Vector((sx * 0.215, -0.042, +0.175))),
            g2b(hc + Vector((sx * 0.265, -0.015, +0.065))),
            g2b(hc + Vector((sx * 0.225, +0.045, -0.055))),
        ], samples_per_seg=6)
        gilt_parts.append(create_lofted_tube(f"dh_whisk_{sx}", whisk_pts, radius_fn=lambda u: 0.0105 * (1.0 - 0.68 * u) + 0.002, radial_segs=8))

        # Upper & lower sharp curved fangs
        gilt_parts.append(create_lofted_tube(
            f"dh_ufang_{sx}",
            [g2b(hc + Vector((sx * 0.068, -0.022, +0.205))), g2b(hc + Vector((sx * 0.066, -0.078, +0.200)))],
            radius_fn=lambda u: 0.0125 * (1.0 - 0.80 * u) + 0.0015, radial_segs=8,
        ))
        gilt_parts.append(create_lofted_tube(
            f"dh_lfang_{sx}",
            [g2b(hc + Vector((sx * 0.056, -0.088, +0.188))), g2b(hc + Vector((sx * 0.054, -0.044, +0.186)))],
            radius_fn=lambda u: 0.010 * (1.0 - 0.80 * u) + 0.0015, radial_segs=8,
        ))

    # --- B. Four Seamlessly Fused Muscular Armored Legs & Paws Firmly Atop Cloud_Throne ---
    # Every paw & talon rests solidly on bronze wave-clouds (y >= 0.215 >> PLINTH_TOP_Y 0.125 -> ZERO plinth clip & ZERO overhang!)
    leg_specs = [
        # (sx, sz, shoulder_g, elbow_g, paw_g)
        (-1, +1, Vector((-0.47, 0.355, +0.46)), Vector((-0.63, 0.305, +0.55)), Vector((-0.53, 0.252, +0.62))),
        (+1, +1, Vector((+0.47, 0.355, +0.46)), Vector((+0.63, 0.305, +0.55)), Vector((+0.53, 0.252, +0.62))),
        (-1, -1, Vector((-0.46, 0.345, -0.42)), Vector((-0.62, 0.295, -0.47)), Vector((-0.53, 0.250, -0.54))),
        (+1, -1, Vector((+0.46, 0.345, -0.42)), Vector((+0.62, 0.295, -0.47)), Vector((+0.53, 0.250, -0.54))),
    ]
    for li, (sx, sz, p0, p1, p2) in enumerate(leg_specs):
        leg_sub = []
        lpts = catmull_rom([g2b(p0), g2b(p1), g2b(p2)], samples_per_seg=7)
        leg_sub.append(create_lofted_tube(
            f"leg_{li}", lpts,
            radius_fn=lambda u: 0.124 * (1.0 - 0.18 * u) + 0.020 * math.sin(u * math.pi),
            radial_segs=16,
            profile_fn=lambda u, th: (math.cos(th) * (1.0 + 0.08 * math.cos(th * 5.0)), math.sin(th) * 0.90),
        ))
        # Integrated armored knee/shin shield bands fused directly into cast bronze leg (no glued pebbles!)
        for si in range(3):
            u_s = 0.28 + si * 0.22
            s_pos = lpts[min(len(lpts) - 1, int(u_s * (len(lpts) - 1)))]
            g_pos = b2g(s_pos)
            out_dir = Vector((sx * 0.72, 0.28, sz * 0.64)).normalized()
            leg_sub.append(create_ellipsoid(
                f"leg_scale_{li}_{si}",
                (0.056, 0.048, 0.028),
                loc=g2b(g_pos + out_dir * 0.086),
                segs=12, rings=8,
            ))
        # Splayed muscular paw base
        leg_sub.append(create_ellipsoid(f"paw_base_{li}", (0.124, 0.134, 0.054), loc=g2b(p2 + Vector((0, 0.008, sz * 0.022))), segs=16, rings=10))
        # 4 fleshy-armored sculpted toe digits radiating cleanly atop cloud cushion
        toe_angles = (-0.46, -0.15, +0.15, +0.46)
        base_heading = (0.0 if sz > 0 else math.pi) + sx * (0.42 if sz > 0 else -0.42)
        for ci, ang_off in enumerate(toe_angles):
            a_t = base_heading + ang_off
            dv = Vector((math.sin(a_t), 0.0, math.cos(a_t)))
            t_pts = [
                g2b(p2 + dv * 0.055 + Vector((0, 0.014, 0))),
                g2b(p2 + dv * 0.118 + Vector((0, 0.007, 0))),
            ]
            leg_sub.append(create_lofted_tube(f"toe_{li}_{ci}", t_pts, radius_fn=lambda u: 0.035 * (1.0 - 0.28 * u), radial_segs=10))
            # Sharp curved gilded talon gripping cleanly into cloud wave (strictly inside cloud footprint!)
            c_pts = catmull_rom([
                g2b(p2 + dv * 0.108 + Vector((0, 0.016, 0))),
                g2b(p2 + dv * 0.162 + Vector((0, 0.005, 0))),
                g2b(p2 + dv * 0.188 + Vector((0, -0.024, 0))),
            ], samples_per_seg=4)
            gilt_parts.append(create_lofted_tube(f"claw_{li}_{ci}", c_pts, radius_fn=lambda u: 0.019 * (1.0 - 0.80 * u) + 0.003, radial_segs=8))

        # Fuse shoulder + forearm + shin-armor + paw + 4 toes seamlessly (lean decimation -> ~3.6k tris/leg!)
        leg_fused = _voxel_fuse(leg_sub, f"leg_fused_{li}", voxel_size=0.011, smooth_iters=4, smooth_factor=0.5, decimate_ratio=0.18)
        final_parts.append(leg_fused)

    # --- C. Sculpted Upturned Flame-Scroll Dragon-Tortoise Tail (balances front head mass!) ---
    tail_pts = catmull_rom([
        g2b(0.0, 0.34, -0.74),
        g2b(0.0, 0.33, -0.94),
        g2b(0.0, 0.45, -1.06),
        g2b(0.0, 0.59, -1.02),
        g2b(0.0, 0.64, -0.94),
    ], samples_per_seg=7)
    final_parts.append(create_lofted_tube(
        "tort_tail", tail_pts,
        radius_fn=lambda u: 0.082 * (1.0 - 0.74 * u) + 0.014,
        radial_segs=14,
        profile_fn=lambda u, th: (math.cos(th) * (1.0 + 0.12 * math.cos(th * 6.0)), math.sin(th) * 0.92),
    ))
    # Sculpted tail flame tuft curls (`尾焰`)
    for sx in (-1, 1):
        tf_pts = catmull_rom([
            g2b(0.0, 0.55, -1.04),
            g2b(sx * 0.065, 0.62, -1.08),
            g2b(sx * 0.045, 0.68, -1.01),
        ], samples_per_seg=4)
        final_parts.append(create_lofted_tube(f"tail_flame_{sx}", tf_pts, radius_fn=lambda u: 0.026 * (1.0 - 0.78 * u) + 0.004, radial_segs=8))

    body_obj = join_objects(final_parts, "Tortoise_Body_Head", smooth=True)
    _clean_mesh_topology(body_obj, merge_dist=0.0003)
    return body_obj, gilt_parts


# ==============================================================================
# 4. BVH-CONFORMAL COILED HORNED MING SERPENT (ZERO CARAPACE / HEAD CLIPPING!)
# ==============================================================================

def _build_bvh_from_objs(objs):
    bm = bmesh.new()
    for o in objs:
        bm.from_mesh(o.data)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bvh = BVHTree.FromBMesh(bm)
    bm.free()
    return bvh


def build_imperial_coiled_serpent(carapace_obj, body_obj, clouds_obj, gilt_existing_objs):
    """
    Sleek, tautly coiled Ming imperial horned serpent (`Serpent_Coil`) with:
    - Dynamic double-S cobra/dragon arch locking eyes with the dragon-tortoise head,
    - Automated BVH surface-clearance solver so the ventral belly hugs the bronze
      carapace scutes closely (2–5 mm) with ZERO triangle penetration into Tortoise_Carapace,
      Tortoise_Body_Head, or the Big Dipper constellation!
    - Sculpted overlapping diamond dorsal scales + transverse belly plates,
    - Seamless Voxel-Remeshed horned Ming serpent head + articulated jaw + forked tongue!
    """
    parts = []
    gilt_parts = []

    # Build BVHs for exact collision-free hugging clearance!
    shell_bvh = _build_bvh_from_objs([carapace_obj])
    obstacle_bvh = _build_bvh_from_objs([carapace_obj, body_obj, clouds_obj])

    # Heroic Ming Xuanwu coil path (in glTF Y-up):
    # - Tail curls gracefully over rear-left cloud wave -> wraps snugly around left flank ->
    #   sweeps cleanly BEHIND the Big Dipper over rear-crown (z ≈ -0.35..-0.58) ->
    #   loops down along right costal armor -> sweeps forward along right-front costal slope ->
    #   rises in a taut, noble double-S arch (arching back slightly before lunging forward-down
    #   in commanding gaze toward the dragon-tortoise head at (0, 0.96, 1.08)!)
    ctrl_g = [
        Vector((-0.34, 0.275, -0.76)),  # Tapered curling tail tip resting snugly ON rear-left cloud wave!
        Vector((-0.66, 0.375, -0.44)),  # Wrapping tightly along left-rear skirt/costal edge
        Vector((-0.66, 0.560, +0.06)),  # Climbing snugly up left flank (clear of Big Dipper!)
        Vector((-0.42, 0.765, -0.20)),  # Arching closely over left-rear costal crest
        Vector((+0.02, 0.805, -0.44)),  # Crossing tightly over rear dorsal spine BEHIND Big Dipper!
        Vector((+0.50, 0.680, -0.26)),  # Sweeping down smoothly over right-rear costal plates
        Vector((+0.62, 0.530, +0.20)),  # Looping snugly around right-front costal slope
        Vector((+0.36, 0.765, +0.30)),  # Gathering muscular coil launch on right-front shoulder
        Vector((+0.26, 1.040, +0.00)),  # Noble rearward S-bend (classic poised cobra/dragon arch!)
        Vector((+0.30, 1.285, +0.20)),  # Crown of elevated S-arch (generous air clearance from tortoise antlers!)
        Vector((+0.20, 1.255, +0.44)),  # Head base pitched regally down toward dragon-tortoise head!
    ]
    raw_spine_b = catmull_rom([g2b(p) for p in ctrl_g], samples_per_seg=14)
    spine_b = resample_polyline(raw_spine_b, 144)

    def _serp_rad(u):
        # Slender whip tail -> taut athletic mid-body (r=0.078) -> refined arched neck (r=0.056)
        tail_taper = min(1.0, (u / 0.16) ** 0.75)
        neck_taper = 1.0 - 0.28 * max(0.0, (u - 0.74) / 0.26)
        return (0.018 + 0.060 * tail_taper) * neck_taper

    # --- Automated Iterative BVH Surface-Hugging Clearance Solver ---
    # Keep belly tightly seated on carapace/clouds (~2–5 mm) while guaranteeing ZERO triangle overlap!
    # Note: flattened ventral belly profile extends ~0.88 * r vertically & ~1.04 * r laterally!
    n_pts = len(spine_b)
    for _pass in range(6):
        for i in range(n_pts):
            u = i / (n_pts - 1)
            min_clear = _serp_rad(u) * 1.08 + 0.0045
            loc, nrm, _fidx, dist = obstacle_bvh.find_nearest(spine_b[i], min_clear * 2.2)
            if loc is not None and dist < min_clear:
                push_dir = spine_b[i] - loc
                if push_dir.length < 1e-6:
                    push_dir = nrm if nrm.length > 1e-6 else Vector((0, 0, 1))
                else:
                    push_dir.normalize()
                    if push_dir.dot(nrm) < 0:
                        push_dir = nrm
                spine_b[i] = loc + push_dir * (min_clear + 0.001)
        if _pass < 4:
            smoothed = [spine_b[0].copy()]
            for i in range(1, n_pts - 1):
                smoothed.append(spine_b[i] * 0.62 + (spine_b[i - 1] + spine_b[i + 1]) * 0.19)
            smoothed.append(spine_b[-1].copy())
            spine_b = smoothed

    # Final strict zero-penetration clamp (~3-4 mm crisp resting hug, ZERO triangle overlap!)
    for i in range(n_pts):
        u = i / (n_pts - 1)
        min_clear = _serp_rad(u) * 1.09 + 0.005
        loc, nrm, _fidx, dist = obstacle_bvh.find_nearest(spine_b[i], min_clear * 2.0)
        if loc is not None and dist < min_clear:
            push_dir = (spine_b[i] - loc)
            push_dir = nrm if (push_dir.length < 1e-6 or push_dir.dot(nrm) < 0) else push_dir.normalized()
            spine_b[i] = loc + push_dir * (min_clear + 0.001)

    # Sculpted Ming bronze serpent body: overlapping hexagonal/diamond dorsal scales + ribbed belly plates!
    def _serp_scale_prof(u, th):
        # th=0/pi flanks, +pi/2 dorsal spine (+nrm), -pi/2 ventral belly (-nrm)
        # Note: in create_lofted_tube, ni = approx up (+Z in Blender) so cos(th) aligns with ni (dorsal/ventral)!
        # Let's check Bishop frame: up_hint=(0,0,1), so ni points generally UP (+Z)!
        dorsal = max(0.0, math.cos(th))
        ventral = max(0.0, -math.cos(th))
        ridge_top = 0.14 * (dorsal ** 3.0)
        belly_flat = -0.14 * ventral
        # Overlapping diamond scale embossing along dorsal & flanks + transverse ventral belly pleating!
        diamond = 0.055 * math.sin(th * 7.0 + u * 155.0) * math.sin(th * 7.0 - u * 155.0) * (1.0 - 0.7 * ventral)
        belly_pleat = 0.035 * math.sin(u * 210.0) * ventral
        r_mult = 1.0 + ridge_top + belly_flat + diamond + belly_pleat
        return (math.cos(th) * r_mult * 0.94, math.sin(th) * r_mult * 1.04)

    serp_body = create_lofted_tube(
        "serp_body", spine_b,
        radius_fn=_serp_rad,
        radial_segs=24,
        profile_fn=_serp_scale_prof,
    )
    parts.append(serp_body)

    # Crisp 3D gilded dorsal ridge wire + swept bronze-gold flame dorsal spines (`鎏金背棘`)!
    dorsal_pts = []
    for k in range(10, n_pts - 4, 2):
        u = k / (n_pts - 1)
        p = spine_b[k]
        tang = (spine_b[k + 1] - spine_b[k - 1]).normalized()
        up_v = Vector((0, 0, 1))
        if abs(tang.dot(up_v)) > 0.92:
            up_v = Vector((1, 0, 0))
        side_v = tang.cross(up_v).normalized()
        nrm_up = side_v.cross(tang).normalized()
        if nrm_up.z < 0:
            nrm_up = -nrm_up
        r = _serp_rad(u)
        dorsal_pts.append(p + nrm_up * (r * 1.06))
        if k % 5 == 0 and k < n_pts - 10:
            sp_base = p + nrm_up * (r * 0.90)
            sp_mid = p + nrm_up * (r * 1.28) - tang * (r * 0.32)
            sp_tip = p + nrm_up * (r * 1.56) - tang * (r * 0.72)
            gilt_parts.append(create_lofted_tube(
                f"serp_fin_{k}", [sp_base, sp_mid, sp_tip],
                radius_fn=lambda s: 0.0125 * (1.0 - 0.82 * s) + 0.002,
                radial_segs=6,
            ))
    gilt_parts.append(create_lofted_tube(
        "serp_dorsal_gold", dorsal_pts,
        radius_fn=lambda u: 0.0115 * (0.48 + 0.62 * math.sin(u * math.pi)),
        radial_segs=8,
    ))

    # --- Seamless Voxel-Fused Horned Ming Serpent Head (`腾蛇首`) ---
    # Anchor head right at the final spine point, aiming directly at the dragon-tortoise face!
    sh_b = spine_b[-1]
    target_b = g2b(0.0, 0.96, 1.08)
    fwd_b = (target_b - sh_b).normalized()
    # Slightly level the gaze so the serpent looks regal & fierce (not diving straight down)
    fwd_b = (fwd_b * 0.85 + Vector((fwd_b.x, fwd_b.y, -0.18)).normalized() * 0.15).normalized()
    right_b = fwd_b.cross(Vector((0, 0, 1))).normalized()
    up_b = right_b.cross(fwd_b).normalized()

    def _sh_pt(rx, ry_up, rfwd):
        """Local serpent-head frame -> Blender world coordinate."""
        return sh_b + right_b * rx + up_b * ry_up + fwd_b * rfwd

    # Build rich local head basis matrix for oriented ellipsoids
    head_rot_mat = Matrix((
        (right_b.x, fwd_b.x, up_b.x),
        (right_b.y, fwd_b.y, up_b.y),
        (right_b.z, fwd_b.z, up_b.z),
    ))
    head_euler = head_rot_mat.to_euler('XYZ')

    sh_fuse_parts = []
    # Broad angular diamond-shaped cranium
    sh_fuse_parts.append(create_ellipsoid("sh_cranium", (0.084, 0.105, 0.056), loc=_sh_pt(0, 0.006, 0.045), rot=head_euler, segs=20, rings=12))
    # Continuous tapered serpent snout bridge
    sh_snout_pts = catmull_rom([
        _sh_pt(0, 0.012, 0.02),
        _sh_pt(0, 0.010, 0.095),
        _sh_pt(0, 0.008, 0.165),
        _sh_pt(0, 0.016, 0.205),
    ], samples_per_seg=6)
    sh_fuse_parts.append(create_lofted_tube(
        "sh_snout_loft", sh_snout_pts,
        radius_fn=lambda u: (0.064 * (1.0 - 0.36 * u), 0.044 * (1.0 - 0.32 * u)),
        radial_segs=16, up_hint=up_b,
    ))
    # Fierce angled supraorbital brow shields + cheek flare fins + flared nostril crest
    for sx in (-1, 1):
        sb_pts = catmull_rom([
            _sh_pt(sx * 0.022, 0.036, 0.140),
            _sh_pt(sx * 0.062, 0.052, 0.088),
            _sh_pt(sx * 0.086, 0.044, 0.018),
            _sh_pt(sx * 0.080, 0.028, -0.042),
        ], samples_per_seg=5)
        sh_fuse_parts.append(create_lofted_tube(f"sh_brow_{sx}", sb_pts, radius_fn=lambda u: 0.020 * (0.65 + 0.50 * math.sin(u * math.pi)), radial_segs=10, up_hint=up_b))
        # Swept angular cheek ridge fin (gives unmistakable Ming imperial bronze serpent silhouette!)
        cf_pts = catmull_rom([
            _sh_pt(sx * 0.066, -0.008, 0.065),
            _sh_pt(sx * 0.096, -0.004, -0.010),
            _sh_pt(sx * 0.082, +0.012, -0.075),
        ], samples_per_seg=5)
        sh_fuse_parts.append(create_lofted_tube(f"sh_cheekfin_{sx}", cf_pts, radius_fn=lambda u: 0.020 * (1.0 - 0.72 * u) + 0.004, radial_segs=8, up_hint=up_b))
        # Nostril ridge
        sh_fuse_parts.append(create_ellipsoid(f"sh_nost_{sx}", (0.020, 0.024, 0.016), loc=_sh_pt(sx * 0.028, 0.018, 0.182), rot=head_euler, segs=12, rings=8))

    # Fuse serpent head into ONE sleek cast-bronze piece (ZERO green jelly-bean seams!)
    sh_fused = _voxel_fuse(sh_fuse_parts, "sh_head_fused", voxel_size=0.0075, smooth_iters=5, smooth_factor=0.48, decimate_ratio=0.38)
    parts.append(sh_fused)

    # Articulated open lower jaw (fierce hissing face-off!)
    sjaw_pts = catmull_rom([
        _sh_pt(0, -0.020, 0.025),
        _sh_pt(0, -0.056, 0.105),
        _sh_pt(0, -0.062, 0.178),
    ], samples_per_seg=5)
    parts.append(create_lofted_tube("sh_jaw_loft", sjaw_pts, radius_fn=lambda u: (0.048 * (1.0 - 0.38 * u), 0.020 * (1.0 - 0.25 * u)), radial_segs=12, up_hint=up_b))

    # Gilded Serpent Head Accents: swept twin dragon-serpent horns, fierce jeweled eyes, fangs & forked tongue
    for sx in (-1, 1):
        h_pts = catmull_rom([
            _sh_pt(sx * 0.042, 0.042, 0.015),
            _sh_pt(sx * 0.078, 0.098, -0.075),
            _sh_pt(sx * 0.092, 0.142, -0.165),
        ], samples_per_seg=6)
        gilt_parts.append(create_lofted_tube(f"sh_horn_{sx}", h_pts, radius_fn=lambda u: 0.0145 * (1.0 - 0.78 * u) + 0.002, radial_segs=8, up_hint=up_b))
        # Gleaming eye nestled cleanly beneath brow shield
        gilt_parts.append(create_ellipsoid(f"sh_eye_{sx}", (0.018, 0.018, 0.018), loc=_sh_pt(sx * 0.054, 0.022, 0.098), segs=12, rings=8))
        # Recurved upper venom fangs
        gilt_parts.append(create_lofted_tube(
            f"sh_fang_{sx}",
            [_sh_pt(sx * 0.032, -0.006, 0.165), _sh_pt(sx * 0.030, -0.042, 0.156)],
            radius_fn=lambda u: 0.0068 * (1.0 - 0.80 * u) + 0.001, radial_segs=6, up_hint=up_b,
        ))

    # Flicking sinuous forked gold tongue pointing dramatically toward dragon-tortoise!
    t_mid = _sh_pt(0.0, -0.034, 0.245)
    gilt_parts.append(create_lofted_tube("sh_tongue_0", [_sh_pt(0.0, -0.024, 0.145), _sh_pt(0.0, -0.028, 0.195), t_mid], radius_fn=lambda u: 0.0052 * (1.0 - 0.25 * u), radial_segs=6, up_hint=up_b))
    for sx in (-1, 1):
        gilt_parts.append(create_lofted_tube(
            f"sh_tongue_{sx}",
            [t_mid, _sh_pt(sx * 0.026, -0.046, 0.295)],
            radius_fn=lambda u: 0.0038 * (1.0 - 0.65 * u) + 0.0008, radial_segs=6, up_hint=up_b,
        ))

    serp = join_objects(parts, "Serpent_Coil", smooth=True)
    _clean_mesh_topology(serp, merge_dist=0.0003)
    return serp, gilt_parts


# ==============================================================================
# 5. MAIN BUILD, BVH AO/CURVATURE PATINA BAKING & EXPORT
# ==============================================================================

def main():
    clear_scene()

    plinth, clouds, brass_plinth = build_museum_plinth_and_clouds()
    carapace, gilt_shell = build_imperial_carapace()
    tort_body, gilt_body = build_dragon_tortoise_body()
    serpent, gilt_serp = build_imperial_coiled_serpent(carapace, tort_body, clouds, brass_plinth + gilt_shell + gilt_body)

    gilt_accents = join_objects(brass_plinth + gilt_shell + gilt_body + gilt_serp, "Gilt_Accents", smooth=True)
    _clean_mesh_topology(gilt_accents, merge_dist=0.0002)

    all_objs = [plinth, clouds, carapace, tort_body, serpent, gilt_accents]

    # Clean stretch-free triplanar UVs on EVERY mesh for crisp Three.js bronzeBump / celadonCrackleBump!
    for o in all_objs:
        _apply_triplanar_uv(o, scale=1.9)

    print("Computing 36-ray BVH raytraced AO & curvature patina for Museum Vitrine Xuanwu v4...")
    bvh = build_scene_bvh(all_objs)

    # Palace Museum Ming Yongle Bronze Palette:
    # Balanced luminance so BOTH default `xuan_bronze_gold` AND tinted `yongle_gilt` / `qinglv_mineral` shine richly!
    C_EBONY      = np.array([0.095, 0.100, 0.122])
    C_CLOUD_DEEP = np.array([0.22, 0.27, 0.34])
    C_CLOUD_MID  = np.array([0.36, 0.42, 0.49])
    C_CLOUD_HI   = np.array([0.62, 0.66, 0.72])
    C_SHELL_DEEP = np.array([0.14, 0.13, 0.11])
    C_SHELL_BRZ  = np.array([0.42, 0.35, 0.24])
    C_SHELL_GOLD = np.array([0.84, 0.68, 0.36])
    C_VERDIGRIS  = np.array([0.13, 0.38, 0.35])
    C_BODY_BRZ   = np.array([0.44, 0.36, 0.25])
    C_SERP_DEEP  = np.array([0.12, 0.28, 0.25])
    C_SERP_JADE  = np.array([0.18, 0.40, 0.35])
    C_SERP_GOLD  = np.array([0.74, 0.62, 0.32])
    C_GILT       = np.array([0.96, 0.80, 0.40])

    def col_plinth(pos, nrm, ao, curv, uv0):
        # Rich dark ebony lacquer with subtle bevel sheen on chamfer edges
        edge = max(0.0, curv - 0.53) * 1.4
        c = C_EBONY * (0.68 + 0.32 * ao) + np.array([0.055, 0.055, 0.065]) * min(1.0, edge)
        return tuple(np.clip(c, 0.05, 0.95))

    def col_clouds(pos, nrm, ao, curv, uv0):
        # Cast dark-iron/silver-bronze auspicious wave-clouds: shadowed troughs + burnished wave crests!
        hi = max(0.0, curv - 0.49) * 1.9
        up = max(0.0, min(1.0, nrm.z * 0.5 + 0.5))
        base = C_CLOUD_DEEP * (1.0 - up * 0.55) + C_CLOUD_MID * (up * 0.55)
        c = base * (0.50 + 0.50 * ao) + (C_CLOUD_HI - base) * min(0.85, hi) * ao
        return tuple(np.clip(c, 0.08, 0.92))

    def col_carapace(pos, nrm, ao, curv, uv0):
        # Deep antique verdigris patina inside hexagonal V-grooves + warm Xuan-bronze terraces + burnished gold crests!
        edge_wear = max(0.0, curv - 0.52) * 2.4
        crevice = max(0.0, 0.68 - ao) * 1.7 + max(0.0, 0.48 - curv) * 2.2
        crevice = min(0.70, crevice)
        c = C_SHELL_DEEP * (1.0 - ao) * 0.40 + C_SHELL_BRZ * (0.58 + 0.42 * ao)
        c = c * (1.0 - crevice) + C_VERDIGRIS * crevice
        c = c * (1.0 - min(0.82, edge_wear)) + C_SHELL_GOLD * min(0.82, edge_wear)
        return tuple(np.clip(c, 0.08, 0.96))

    def col_body(pos, nrm, ao, curv, uv0):
        # Burnished Ming bronze dragon-tortoise: subtle verdigris in deep jaw/neck creases + warm gold ridge highlights
        edge_wear = max(0.0, curv - 0.51) * 1.9
        crevice = min(0.35, max(0.0, 0.56 - ao) * 1.3)
        c = C_BODY_BRZ * (0.52 + 0.48 * ao)
        c = c * (1.0 - crevice) + C_VERDIGRIS * crevice
        c = c + (C_SHELL_GOLD - c) * min(0.75, edge_wear)
        return tuple(np.clip(c, 0.09, 0.95))

    def col_serpent(pos, nrm, ao, curv, uv0):
        # Antique emerald-verdigris patina bronze serpent with burnished gold scale-crest highlights
        edge_wear = max(0.0, curv - 0.51) * 2.0
        base = C_SERP_DEEP * (1.0 - ao) * 0.45 + C_SERP_JADE * (0.55 + 0.45 * ao)
        c = base + (C_SERP_GOLD - base) * min(0.78, edge_wear)
        return tuple(np.clip(c, 0.07, 0.95))

    def col_gilt(pos, nrm, ao, curv, uv0):
        c = C_GILT * (0.72 + 0.28 * ao)
        return tuple(np.clip(c, 0.30, 0.99))

    specs = [
        (plinth,       col_plinth,   make_vcol_pbr_material("MAT_VX_Plinth",   roughness=0.22, metallic=0.14, coat=0.80, coat_roughness=0.16)),
        (clouds,       col_clouds,   make_vcol_pbr_material("MAT_VX_Clouds",   roughness=0.44, metallic=0.48, bump_scale=38.0, bump_strength=0.05)),
        (carapace,     col_carapace, make_vcol_pbr_material("MAT_VX_Carapace", roughness=0.26, metallic=0.86, coat=0.26, bump_scale=56.0, bump_strength=0.06)),
        (tort_body,    col_body,     make_vcol_pbr_material("MAT_VX_Body",     roughness=0.30, metallic=0.84, coat=0.20, bump_scale=48.0, bump_strength=0.05)),
        (serpent,      col_serpent,  make_vcol_pbr_material("MAT_VX_Serpent",  roughness=0.22, metallic=0.82, coat=0.38, bump_scale=64.0, bump_strength=0.06)),
        (gilt_accents, col_gilt,     make_vcol_pbr_material("MAT_VX_Gilt",     roughness=0.16, metallic=0.95, coat=0.30)),
    ]

    for o, cfn, mat in specs:
        ao, curv = compute_vertex_ao_and_curvature(o, scene_bvh=bvh, ao_dist=0.42, n_rays=32)
        write_vcol_and_uv1(o, cfn, ao_arr=ao, curv_arr=curv)
        assign_material(o, mat)

    # Diagnostic summary right in build log (including simulated vitrine turntable fit check!)
    bpy.context.view_layer.update()
    all_pts_g = [b2g(o.matrix_world @ Vector(c)) for o in all_objs for c in o.bound_box]
    min_g = Vector((min(p.x for p in all_pts_g), min(p.y for p in all_pts_g), min(p.z for p in all_pts_g)))
    max_g = Vector((max(p.x for p in all_pts_g), max(p.y for p in all_pts_g), max(p.z for p in all_pts_g)))
    size_g = max_g - min_g
    center_g = (min_g + max_g) * 0.5
    s_vitrine = 2.52 / max(size_g.x, size_g.y, size_g.z)
    pl_pts_g = [b2g(plinth.matrix_world @ v.co) for v in plinth.data.vertices]
    pl_max_r = max(math.hypot((p.x - center_g.x) * s_vitrine, (p.z - center_g.z) * s_vitrine) for p in pl_pts_g)
    pl_cz_shifted = ((min(p.z for p in pl_pts_g) + max(p.z for p in pl_pts_g)) * 0.5 - center_g.z) * s_vitrine
    print(
        f"[VITRINE FIT CHECK] size_g=({size_g.x:.3f}, {size_g.y:.3f}, {size_g.z:.3f}) "
        f"center_g=({center_g.x:.3f}, {center_g.y:.3f}, {center_g.z:.3f}) s={s_vitrine:.4f} "
        f"Plinth_max_R={pl_max_r:.4f} (limit < 1.120) Plinth_Z_offset={pl_cz_shifted:+.4f}"
    )

    out_base = os.path.join(OUT_DIR, "vitrine_xuanwu")
    export_all_formats(all_objs, out_base, export_stl=False, save_blend=True)

    render_4angle_sheet(
        all_objs,
        os.path.join(RENDER_DIR, "preview_vitrine_xuanwu.png"),
        title="01 Vitrine Xuanwu · Museum Collector Bronze v4",
        samples=40,
        angles=[
            ("Hero 3/4", -36, 22, 2.55),
            ("Side Profile", -82, 16, 2.60),
            ("Front Face-Off", 10, 18, 2.45),
            ("Rear Crown & Dipper", 142, 34, 2.55),
        ],
    )


if __name__ == "__main__":
    main()
