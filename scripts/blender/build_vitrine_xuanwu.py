#!/usr/bin/env python3
"""
Vitrine Luxury Exhibit #01 (Epilogue Collector Edition ONLY):
天柱玄武 · 水火既济镇山塑 (Ming Imperial Yongle Bronze Xuanwu — v6 AI-Reference Masterpiece)

Dedicated museum-grade sculpture for `wudang-figurines.json` -> `/models/vitrine_xuanwu.glb`
(does NOT alter Act 4's sky cloud-apparition `wudang_xuanwu.glb`!).

v6 Palace Museum Master Refinement (guided directly by `ref_01_xuanwu` concept reference):
- Elevated Standing Imperial Bixi Stance: Carapace vaulted monumentally (`SHELL_CY = 0.495`)
  atop 4 powerful, downward-planted, vertically-grounded scaly dragon legs gripping dramatic
  undercut Ming ocean waves (creating proud visible stance clearance under the sculpted plastron!).
- Unified Palace Museum Oxidized Bronze + Dusty Malachite-Verdigris + Warm Antique Gold Patina:
  All bronze parts share a cohesive matte-satin museum bronze shader (`roughness=0.42–0.45`,
  `metallic=0.66–0.70`, `coat=0.05`) with dusty malachite-verdigris settling into every carapace
  V-groove, dragon-scale seam, leg fold, and wave trough, accented with warm hand-burnished
  antique brass-gold on raised hexagonal scute fillets, broad ventral neck throat plates,
  shoulder cloud-scroll shields, elbow flame-guards, claws, antlers, AND the serpent's bold
  segmented transverse ventral belly plates (`鎏金蛇腹甲`).
- Majestic 14%-Larger Dragon-Tortoise Head + Lush Sunburst Mane (`火焰狮鬃`) + Broad Golden
  Ventral Throat Armor Plates (`颈腹鎏金叠甲`) + 3-Point Branching Antlers with Basal Coronets.
- Dramatic Undercut Ming `海水江崖` Swirling Ocean Waves (`Cloud_Throne`) with 16 sweeping
  fluted wave crests & 8 carved spiral Ruyi auspicious clouds (`如意祥云头`).
- Taller Carved Aged-Ebony Sumeru Pedestal (`Plinth_Base`) with curled Ruyi corner cloud-feet
  (`卷云角足`), delicate antique-brass base molding & crisp gold `"玄武"` imperial seal plaque.
- Strict Contracts Preserved: Exact 6 nodes (`Plinth_Base`, `Cloud_Throne`, `Tortoise_Carapace`,
  `Tortoise_Body_Head`, `Serpent_Coil`, `Gilt_Accents`), stretch-free triplanar `UVMap`,
  `UVMap_AO`, `Color` (`FLOAT_COLOR`, `POINT`), `EXT_meshopt_compression`, `Plinth_max_R < 1.05`,
  `|Plinth_Z_offset| < 0.04`, `min_Y = 0.000`, `65k–95k` tris, GLB `<= 2.4 MB`.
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
    build_scene_bvh,
    compute_vertex_ao_and_curvature,
    write_vcol_and_uv1,
    export_all_formats,
    render_4angle_sheet,
)

OUT_DIR = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else os.path.expanduser("~/wudang_blender/out")
RENDER_DIR = sys.argv[sys.argv.index("--") + 2] if "--" in sys.argv and len(sys.argv) > sys.argv.index("--") + 2 else os.path.expanduser("~/wudang_blender/renders")

# Shared spatial constants in glTF Y-up coordinates (gx=right, gy=up, gz=front)
PLINTH_CENTER_Z = 0.096   # Dead-center on vitrine turntable (`|Plinth_Z_offset| < 0.01`, `Plinth_max_R < 1.00`)!
PLINTH_TOP_Y    = 0.205   # Taller, nobler Ming Sumeru carved ebony pedestal matching `ref_01_xuanwu`!
WAVE_BASE_Y     = PLINTH_TOP_Y + 0.0006
SHELL_CX        = 0.0
SHELL_CY        = 0.498   # Elevated imperial Bixi standing stance above surging bronze ocean waves!
SHELL_CZ        = -0.02
SHELL_RX        = 0.65
SHELL_RZ        = 0.78
SHELL_RY        = 0.45


# ==============================================================================
# UTILITY HELPERS (Metadata Tags, Bevel, Voxel Cast Fusion, Cleanup, Triplanar UV)
# ==============================================================================

def _tag_vmeta(obj, crev=0.0, gold=0.0, role=0.0, per_vert=None):
    """
    Attach a temporary per-vertex FLOAT_VECTOR attribute `_vmeta = (crev, gold, role)`
    so `join_objects` preserves exact sculptural patina roles across all anatomical sub-parts!
    Removed cleanly before glTF export.
    """
    mesh = obj.data
    if "_vmeta" in mesh.attributes:
        mesh.attributes.remove(mesh.attributes["_vmeta"])
    attr = mesh.attributes.new(name="_vmeta", type='FLOAT_VECTOR', domain='POINT')
    n = len(mesh.vertices)
    if per_vert is not None:
        flat = np.empty(n * 3, dtype=np.float32)
        for i in range(n):
            v = per_vert[i] if i < len(per_vert) else (crev, gold, role)
            flat[i * 3] = float(v[0])
            flat[i * 3 + 1] = float(v[1])
            flat[i * 3 + 2] = float(v[2])
        attr.data.foreach_set('vector', flat)
    else:
        flat = np.tile(np.array([float(crev), float(gold), float(role)], dtype=np.float32), n)
        attr.data.foreach_set('vector', flat)
    mesh.update()
    return obj


def _read_and_strip_vmeta(obj):
    """Extract `_vmeta` as an (N, 3) float32 numpy array and strip the temporary attribute before export."""
    mesh = obj.data
    n = len(mesh.vertices)
    out = np.zeros((n, 3), dtype=np.float32)
    if "_vmeta" in mesh.attributes:
        attr = mesh.attributes["_vmeta"]
        flat = np.empty(n * 3, dtype=np.float32)
        attr.data.foreach_get('vector', flat)
        out = flat.reshape((n, 3))
        mesh.attributes.remove(attr)
        mesh.update()
    return out


def _bevel_apply(obj, width=0.005, segments=1):
    bev = obj.modifiers.new("Bevel", 'BEVEL')
    bev.width = width
    bev.segments = segments
    bev.limit_method = 'ANGLE'
    bev.angle_limit = math.radians(30)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=bev.name)


def _clean_mesh_topology(obj, merge_dist=0.00025):
    """Remove degenerate zero-area faces, tiny edges, and guarantee outward normals."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    if merge_dist > 0:
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=merge_dist)
    bmesh.ops.dissolve_degenerate(bm, dist=1e-5, edges=bm.edges)
    bad_faces = [f for f in bm.faces if f.calc_area() < 1e-9]
    if bad_faces:
        bmesh.ops.delete(bm, geom=bad_faces, context='FACES')
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


def _voxel_fuse(parts, name, voxel_size=0.0085, smooth_iters=3, smooth_factor=0.45, decimate_ratio=0.26):
    """Fuse overlapping anatomical sub-parts into ONE seamless lost-wax cast bronze mesh."""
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

    _clean_mesh_topology(obj, merge_dist=0.0004)
    set_smooth(obj, True)
    return obj


def _apply_triplanar_uv(obj, scale=2.0):
    """Stretch-free cubic/triplanar UV projection for crisp Three.js bronze micro-bump rendering."""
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
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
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


def _make_curved_lamella(name, center_b, nrm_b, right_b, fwd_b, width, height, thick, curve_r=0.14, smooth=False):
    """Sleek curved Ming bronze lamellar armor plate (`颈腹叠甲`) wrapping neck or shoulder cleanly."""
    bm = bmesh.new()
    nx, nz = 9, 3
    front_grid, back_grid = [], []
    for iz in range(nz):
        vz = (iz / (nz - 1)) - 0.5
        f_row, b_row = [], []
        w_row = width * (0.88 if iz == 0 else (1.0 if iz == 1 else 0.94))
        for ix in range(nx):
            ux = (ix / (nx - 1)) - 0.5
            ang = ux * (w_row / max(curve_r, 0.04))
            z_drop = -0.20 * height * (1.0 - abs(ux * 2.0)) if iz == 0 else 0.0
            ridge = 0.28 * thick * (1.0 - min(1.0, abs(ux * 2.0)))
            edge_taper = 1.0 - 0.30 * (abs(ux * 2.0) ** 2)
            r_out = curve_r + (thick * 0.55 + ridge) * edge_taper
            r_in = curve_r - thick * 0.45
            local_z = vz * height + z_drop
            p_pivot = center_b - nrm_b * curve_r
            dir_r = nrm_b * math.cos(ang) + right_b * math.sin(ang)
            f_row.append(bm.verts.new(p_pivot + dir_r * r_out + fwd_b * local_z))
            b_row.append(bm.verts.new(p_pivot + dir_r * r_in + fwd_b * local_z))
        front_grid.append(f_row)
        back_grid.append(b_row)

    for iz in range(nz - 1):
        for ix in range(nx - 1):
            bm.faces.new((front_grid[iz][ix], front_grid[iz][ix + 1], front_grid[iz + 1][ix + 1], front_grid[iz + 1][ix]))
            bm.faces.new((back_grid[iz][ix], back_grid[iz + 1][ix], back_grid[iz + 1][ix + 1], back_grid[iz][ix + 1]))
    for ix in range(nx - 1):
        bm.faces.new((front_grid[0][ix], back_grid[0][ix], back_grid[0][ix + 1], front_grid[0][ix + 1]))
        bm.faces.new((front_grid[-1][ix], front_grid[-1][ix + 1], back_grid[-1][ix + 1], back_grid[-1][ix]))
    for iz in range(nz - 1):
        bm.faces.new((front_grid[iz][0], front_grid[iz + 1][0], back_grid[iz + 1][0], back_grid[iz][0]))
        bm.faces.new((front_grid[iz][-1], back_grid[iz][-1], back_grid[iz + 1][-1], front_grid[iz + 1][-1]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    set_smooth(obj, smooth)
    return obj


# ==============================================================================
# 1. TALLER CARVED MING EBONY SUMERU PEDESTAL (`Plinth_Base`) + DRAMATIC WAVES (`Cloud_Throne`)
# ==============================================================================

def _build_plaque_and_inscription(plinth_front_z, waist_mid_y):
    """
    Crisp Palace Museum Ming bronze-gold `"玄武"` cartouche plaque centered cleanly on
    the tall carved dark-walnut Sumeru waist (matching `ref_01_xuanwu`!).
    """
    plinth_back_parts = []
    gilt_parts = []

    tilt_deg = 4.0
    tilt_x = math.radians(-tilt_deg)
    plate_z = plinth_front_z + 0.010
    plinth_back_parts.append(_make_box(
        "plaque_ebony_back",
        (0.415, 0.086, 0.015),
        (0.0, waist_mid_y, plate_z),
        rot_b=(tilt_x, 0.0, 0.0),
        bevel_w=0.0025, bevel_segs=1,
    ))

    def _plaque_pos(lx, ly, lz_proud=0.0098):
        ca, sa = math.cos(math.radians(tilt_deg)), math.sin(math.radians(tilt_deg))
        gy = waist_mid_y + ly * ca + lz_proud * sa
        gz = plate_z - ly * sa + lz_proud * ca
        return (lx, gy, gz)

    fw, fh, ft = 0.388, 0.074, 0.0068
    gilt_parts.append(_make_box("plaque_fr_top", (fw + ft, ft, 0.0068), _plaque_pos(0.0, +fh * 0.5), rot_b=(tilt_x, 0, 0), bevel_w=0.001))
    gilt_parts.append(_make_box("plaque_fr_bot", (fw + ft, ft, 0.0068), _plaque_pos(0.0, -fh * 0.5), rot_b=(tilt_x, 0, 0), bevel_w=0.001))
    gilt_parts.append(_make_box("plaque_fr_l",   (ft, fh + ft, 0.0068), _plaque_pos(-fw * 0.5, 0.0), rot_b=(tilt_x, 0, 0), bevel_w=0.001))
    gilt_parts.append(_make_box("plaque_fr_r",   (ft, fh + ft, 0.0068), _plaque_pos(+fw * 0.5, 0.0), rot_b=(tilt_x, 0, 0), bevel_w=0.001))

    # Subtle recessed corner notches (classic Ming plaque cartouche!)
    for sx in (-1, 1):
        for sy in (-1, 1):
            gilt_parts.append(_make_box(
                f"plaque_crn_{sx}_{sy}", (0.018, 0.012, 0.0066),
                _plaque_pos(sx * (fw * 0.5 - 0.014), sy * (fh * 0.5 - 0.011)),
                rot_b=(tilt_x, 0, 0), bevel_w=0.0008,
            ))

    def _add_glyph(prefix, cx, gw, gh, strokes):
        for si, (x0, y0, x1, y1, th) in enumerate(strokes):
            p0 = Vector((cx + x0 * gw * 0.5, y0 * gh * 0.5))
            p1 = Vector((cx + x1 * gw * 0.5, y1 * gh * 0.5))
            mid = (p0 + p1) * 0.5
            dv = p1 - p0
            length = max(dv.length, 0.005)
            ang = math.atan2(dv.y, dv.x)
            gilt_parts.append(_make_box(
                f"{prefix}_{si}",
                (length + th * gh * 0.42, th * gh, 0.0082),
                _plaque_pos(mid.x, mid.y, lz_proud=0.0115),
                rot_b=(tilt_x, -ang, 0.0),
                bevel_w=0.0008, bevel_segs=1,
            ))

    xuan_strokes = [
        (0.00,  0.96,  0.00,  0.66, 0.18),
        (-0.88, 0.56,  0.88,  0.56, 0.15),
        (0.06,  0.54, -0.58,  0.04, 0.15),
        (-0.58, 0.04,  0.26,  0.04, 0.14),
        (0.46,  0.26, -0.60, -0.78, 0.15),
        (-0.60, -0.78, 0.66, -0.62, 0.15),
        (0.40, -0.22,  0.78, -0.86, 0.17),
    ]
    wu_strokes = [
        (-0.78, 0.78,  0.08,  0.78, 0.15),
        (-0.90, 0.36,  0.86,  0.36, 0.16),
        (-0.34, 0.34, -0.34, -0.68, 0.15),
        (-0.34, -0.14, 0.08, -0.14, 0.14),
        (-0.70, 0.04, -0.70, -0.72, 0.14),
        (-0.86, -0.74, 0.16, -0.56, 0.15),
        (0.24,  0.94,  0.76, -0.84, 0.17),
        (0.76, -0.84,  0.92, -0.62, 0.14),
        (0.60,  0.86,  0.84,  0.62, 0.16),
    ]
    _add_glyph("ch_xuan", -0.072, 0.115, 0.056, xuan_strokes)
    _add_glyph("ch_wu",   +0.072, 0.115, 0.056, wu_strokes)
    return plinth_back_parts, gilt_parts


def _build_crisp_ming_ruyi_cloud(name, scale=1.0, height=0.092, loc_g=(0, 0, 0), yaw_b=0.0):
    """
    High-definition carved Ming cast-bronze Ruyi auspicious cloud scroll (`如意祥云头`)
    with stepped beveled cornice rim, sunken dish & razor-crisp spiral volute ridges!
    """
    parts = []
    S = scale
    H = height

    lobe_defs = [
        (0.00,  0.02, 0.00, 0.44, 0.36, 0.95),
        (-0.34, -0.08, -0.01, 0.30, 0.27, 0.75),
        (+0.34, -0.08, -0.01, 0.30, 0.27, 0.75),
    ]
    for li, (lx, ly, lz, rx, ry, h_mult) in enumerate(lobe_defs):
        bm = bmesh.new()
        n_seg = 14
        prof = [
            (0.92, -0.15 * H * h_mult),
            (1.02,  0.16 * H * h_mult),
            (0.98,  0.66 * H * h_mult),
            (0.76,  1.00 * H * h_mult),
            (0.42,  0.84 * H * h_mult),
        ]
        rings = []
        for rm, zm in prof:
            ring = []
            for j in range(n_seg):
                a = (j / n_seg) * 2.0 * math.pi
                heart = 1.0 - 0.15 * max(0.0, -math.sin(a)) ** 2 if li == 0 else 1.0
                px = (lx + math.cos(a) * rx * rm * heart) * S
                py = (ly + math.sin(a) * ry * rm * heart) * S
                pz = lz * S + zm
                ring.append(bm.verts.new(Vector((px, py, pz))))
            rings.append(ring)
        for ri in range(len(rings) - 1):
            r0, r1 = rings[ri], rings[ri + 1]
            for j in range(n_seg):
                jn = (j + 1) % n_seg
                bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
        cb = bm.verts.new(Vector((lx * S, ly * S, lz * S - 0.15 * H * h_mult)))
        ct = bm.verts.new(Vector((lx * S, ly * S, lz * S + 0.96 * H * h_mult)))
        for j in range(n_seg):
            jn = (j + 1) % n_seg
            bm.faces.new((cb, rings[0][jn], rings[0][j]))
            bm.faces.new((ct, rings[-1][j], rings[-1][jn]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new(f"{name}_lobe_{li}_Mesh")
        bm.to_mesh(me)
        bm.free()
        o = bpy.data.objects.new(f"{name}_lobe_{li}", me)
        bpy.context.scene.collection.objects.link(o)
        set_smooth(o, True)
        parts.append(o)

    def _volute_prof(u, th):
        c, s = math.cos(th), math.sin(th)
        sharp = 1.0 + 0.36 * max(0.0, c) ** 3
        return (c * sharp * 1.08, s * 0.90)

    for side in (-1, 1):
        pts = []
        for k in range(18):
            t = k / 17.0
            ang = -0.35 * math.pi + t * 2.45 * math.pi
            rad = (0.32 * (1.0 - 0.72 * t)) * S
            px = (side * 0.23 * S) + side * math.cos(ang) * rad * 0.92
            py = (0.04 * S) + math.sin(ang) * rad * 0.80
            pz = H * (0.78 + 0.30 * (1.0 - t * 0.45))
            pts.append(Vector((px, py, pz)))
        parts.append(create_lofted_tube(
            f"{name}_volute_{side}", pts,
            radius_fn=lambda u, _h=H: (_h * 0.22 * (1.0 - 0.50 * u) + 0.004, _h * 0.20 * (1.0 - 0.48 * u) + 0.004),
            radial_segs=6, profile_fn=_volute_prof, smooth=True,
        ))

    tail_pts = catmull_rom([
        Vector((0.28 * S, -0.06 * S, H * 0.36)),
        Vector((0.60 * S, -0.14 * S, H * 0.50)),
        Vector((0.88 * S, -0.02 * S, H * 0.54)),
        Vector((1.00 * S,  0.14 * S, H * 0.44)),
        Vector((0.82 * S,  0.22 * S, H * 0.32)),
    ], samples_per_seg=4)
    parts.append(create_lofted_tube(
        f"{name}_tail", tail_pts,
        radius_fn=lambda u, _h=H: (_h * (0.34 * (1.0 - 0.55 * u) + 0.08), _h * (0.44 * (1.0 - 0.52 * u) + 0.10)),
        radial_segs=7, profile_fn=_volute_prof, smooth=True,
    ))

    cloud_obj = join_objects(parts, name, smooth=True)
    cloud_obj.location = g2b(loc_g)
    cloud_obj.rotation_euler = Euler((0.0, 0.0, yaw_b), 'XYZ')
    bpy.ops.object.select_all(action='DESELECT')
    cloud_obj.select_set(True)
    bpy.context.view_layer.objects.active = cloud_obj
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return cloud_obj


def build_museum_plinth_and_clouds():
    """
    1. Taller Carved Dark-Walnut/Ebony Ming Sumeru Pedestal (`Plinth_Base`, height=0.205)
       with 8 curled Ruyi corner cloud-feet (`卷云角足`), stepped palace moldings, delicate
       antique-brass base inlay & crisp front `"玄武"` cartouche plaque (matching `ref_01_xuanwu`!).
    2. Dramatic Undercut Ming `海水江崖` Swirling Ocean Waves & Ruyi Clouds (`Cloud_Throne`, ~16k tris!)
       rising to `y ≈ 0.32–0.38` with 16 sweeping fluted S-waves & 8 crisp spiral Ruyi cloud heads!
    """
    plinth_parts = []
    brass_parts = []

    # Compact octagonal footprint strictly safe for turntable (`Plinth_max_R < 1.04 < 1.12`)!
    rx_base, rz_base = 0.86, 0.92
    # Taller classic Ming Sumeru palace pedestal profile (lowest vertex strictly at gy = 0.000!)
    profile = [
        (rx_base * 0.975, rz_base * 0.975, 0.000),  # Bottom contact foot bevel
        (rx_base * 1.000, rz_base * 1.000, 0.012),  # Lower foot molding base
        (rx_base * 1.000, rz_base * 1.000, 0.044),  # Lower foot vertical step
        (rx_base * 0.960, rz_base * 0.960, 0.058),  # Lower lotus ogee chamfer
        (rx_base * 0.922, rz_base * 0.922, 0.072),  # Recessed Sumeru waist bottom
        (rx_base * 0.922, rz_base * 0.922, 0.156),  # Recessed Sumeru waist top (broad palace waist!)
        (rx_base * 0.962, rz_base * 0.962, 0.168),  # Upper lotus flare
        (rx_base * 0.996, rz_base * 0.996, 0.178),  # Top cornice outer wall bottom
        (rx_base * 0.996, rz_base * 0.996, 0.197),  # Top cornice outer wall top
        (rx_base * 0.972, rz_base * 0.972, PLINTH_TOP_Y),  # Crisp top deck chamfer
    ]
    bm = bmesh.new()
    rings = []
    for rx, rz, gy in profile:
        ring = []
        for k in range(8):
            a = math.radians(22.5 + 45.0 * k)
            ring.append(bm.verts.new(g2b(math.cos(a) * rx, gy, PLINTH_CENTER_Z + math.sin(a) * rz)))
        rings.append(ring)

    for ri in range(len(rings) - 1):
        r0, r1 = rings[ri], rings[ri + 1]
        for k in range(8):
            kn = (k + 1) % 8
            bm.faces.new((r0[k], r0[kn], r1[kn], r1[k]))
    c_bot = bm.verts.new(g2b(0.0, 0.000, PLINTH_CENTER_Z))
    c_top = bm.verts.new(g2b(0.0, PLINTH_TOP_Y, PLINTH_CENTER_Z))
    for k in range(8):
        kn = (k + 1) % 8
        bm.faces.new((c_bot, rings[0][kn], rings[0][k]))
        bm.faces.new((c_top, rings[-1][k], rings[-1][kn]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    m_pl = bpy.data.meshes.new("Plinth_Core_Mesh")
    bm.to_mesh(m_pl)
    bm.free()
    plinth_core = bpy.data.objects.new("Plinth_Core", m_pl)
    bpy.context.scene.collection.objects.link(plinth_core)
    set_smooth(plinth_core, False)
    plinth_parts.append(plinth_core)

    # 8 Curled Ruyi Corner Cloud-Feet (`卷云角足`) with delicate gilded corner-scroll trim (just like `ref_01_xuanwu`!)
    for k in range(8):
        a = math.radians(22.5 + 45.0 * k)
        fx = math.cos(a) * rx_base * 0.985
        fz = PLINTH_CENTER_Z + math.sin(a) * rz_base * 0.985
        plinth_parts.append(_make_box(
            f"plinth_foot_{k}", (0.096, 0.048, 0.096), (fx, 0.024, fz),
            rot_b=(0.0, 0.0, -a), bevel_w=0.005, bevel_segs=1,
        ))
        # Delicate antique-gold curled Ruyi scroll foot accent flanking each corner foot
        rad_g = Vector((math.cos(a), 0.0, math.sin(a)))
        tan_g = Vector((-math.sin(a), 0.0, math.cos(a)))
        for s_side in (-1, 1):
            p_base = Vector((fx, 0.014, fz))
            sc_pts = [
                g2b(p_base + rad_g * 0.025 + tan_g * (s_side * 0.015)),
                g2b(p_base + rad_g * 0.032 + tan_g * (s_side * 0.052) + Vector((0, 0.008, 0))),
                g2b(p_base + rad_g * 0.026 + tan_g * (s_side * 0.072) + Vector((0, 0.024, 0))),
            ]
            brass_parts.append(create_lofted_tube(f"foot_scroll_{k}_{s_side}", sc_pts, radius_fn=lambda u: 0.0052 * (1.0 - 0.35 * u), radial_segs=5))

    # Recessed Sumeru waist panel moldings on the 7 non-front octagonal facets
    for k in range(8):
        if k == 1:
            continue
        a0 = math.radians(22.5 + 45.0 * k)
        a1 = math.radians(22.5 + 45.0 * ((k + 1) % 8))
        p0 = Vector((math.cos(a0) * rx_base * 0.924, 0.0, PLINTH_CENTER_Z + math.sin(a0) * rz_base * 0.924))
        p1 = Vector((math.cos(a1) * rx_base * 0.924, 0.0, PLINTH_CENTER_Z + math.sin(a1) * rz_base * 0.924))
        mid = (p0 + p1) * 0.5
        edge_v = p1 - p0
        out_n = Vector((mid.x, 0.0, mid.z - PLINTH_CENTER_Z)).normalized()
        yaw_edge = math.atan2(-edge_v.z, edge_v.x)
        for sy_off, tag in [(-0.028, "b"), (+0.028, "t")]:
            plinth_parts.append(_make_box(
                f"waist_trim_{k}_{tag}", (edge_v.length * 0.74, 0.008, 0.009),
                (mid.x + out_n.x * 0.004, 0.114 + sy_off, mid.z + out_n.z * 0.004),
                rot_b=(0.0, 0.0, yaw_edge), bevel_w=0.001,
            ))

    # Subtle antique-brass hairline molding band tracing lower base rim & upper deck rim (restrained like `ref_01_xuanwu`!)
    for y_ring, r_scale, r_tube in [
        (0.052, 0.985, 0.0055),
        (PLINTH_TOP_Y + 0.0045, 0.970, 0.0052),
    ]:
        pts = []
        for k in range(9):
            a = math.radians(22.5 + 45.0 * (k % 8))
            pts.append(g2b(math.cos(a) * rx_base * r_scale, y_ring, PLINTH_CENTER_Z + math.sin(a) * rz_base * r_scale))
        brass_parts.append(create_lofted_tube(f"plinth_brass_{y_ring:.3f}", pts, radius_fn=lambda u, r=r_tube: r, radial_segs=6))

    front_waist_z = PLINTH_CENTER_Z + math.cos(math.radians(22.5)) * (rz_base * 0.922)
    plaque_back, plaque_gilt = _build_plaque_and_inscription(front_waist_z, 0.115)
    plinth_parts.extend(plaque_back)
    brass_parts.extend(plaque_gilt)

    plinth = join_objects(plinth_parts, "Plinth_Base", smooth=False)
    _clean_mesh_topology(plinth, merge_dist=0.0002)

    # --------------------------------------------------------------------------
    # DRAMATIC UNDERCUT MING `海水江崖` SWIRLING OCEAN WAVES & RUYI CLOUDS (`Cloud_Throne`)
    # --------------------------------------------------------------------------
    cloud_parts = []
    cloud_cz = PLINTH_CENTER_Z - 0.045
    base_y0 = WAVE_BASE_Y

    # Layer 1: Sculpted Contoured Ming `海水江崖` Ocean Wave Bed (`84 x 20` = ~3.4k tris)
    bm_w = bmesh.new()
    w_segs, w_rings = 84, 20
    rx_w, rz_w = 0.785, 0.855

    def _eval_wave_bed(u, v):
        ang = u * 2.0 * math.pi
        if v <= 0.78:
            t = v / 0.78
            r_rad = t * 0.96
            base_h = 0.118 * (1.0 - 0.22 * (t ** 2.0))
        else:
            t = (v - 0.78) / 0.22
            r_rad = 0.96 + 0.04 * math.sin(t * math.pi * 0.5)
            base_h = 0.092 * (1.0 - t)

        # Deep sculpted scalloped concentric Ming ocean wave fans (`叠浪`)
        tier_wave = 0.0
        if v <= 0.84:
            r_phase = r_rad * 3.5
            r_frac = r_phase - math.floor(r_phase)
            tier_idx = int(math.floor(r_phase))
            ang_shift = 0.5 * (tier_idx % 2) * (2.0 * math.pi / 16.0)
            scallop = abs(math.sin((ang + ang_shift) * 8.0))
            fan_crest = (scallop ** 0.50) * (r_frac ** 0.65) * (1.0 - max(0.0, (r_frac - 0.84) / 0.16))
            tier_wave = 0.032 * fan_crest * min(1.0, r_rad / 0.20)

        # Crisp `立水` surging diagonal wave ribs around outer wall
        skirt_mask = max(0.0, min(1.0, (v - 0.58) / 0.16)) * (1.0 - max(0.0, (v - 0.95) / 0.05))
        lishui = abs(math.sin(ang * 16.0 + v * 10.0))
        lishui_rib = (lishui ** 0.42) * 0.024 * skirt_mask

        r_exp = 1.0 + 0.030 * (lishui ** 0.5) * skirt_mask
        gx = math.cos(ang) * rx_w * r_rad * r_exp
        gz = cloud_cz + math.sin(ang) * rz_w * r_rad * r_exp
        gy = base_y0 + max(0.0, base_h + tier_wave + lishui_rib)
        if v > 0.985:
            gy = base_y0
        return g2b(gx, gy, gz)

    c_top_w = bm_w.verts.new(_eval_wave_bed(0.0, 0.001))
    w_grid = []
    for iv in range(1, w_rings + 1):
        v = iv / w_rings
        w_grid.append([bm_w.verts.new(_eval_wave_bed(iu / w_segs, v)) for iu in range(w_segs)])

    for iu in range(w_segs):
        iun = (iu + 1) % w_segs
        bm_w.faces.new((c_top_w, w_grid[0][iu], w_grid[0][iun]))
    for iv in range(len(w_grid) - 1):
        r0, r1 = w_grid[iv], w_grid[iv + 1]
        for iu in range(w_segs):
            iun = (iu + 1) % w_segs
            bm_w.faces.new((r0[iu], r1[iu], r1[iun], r0[iun]))
    c_bot_w = bm_w.verts.new(g2b(0.0, base_y0, cloud_cz))
    for iu in range(w_segs):
        iun = (iu + 1) % w_segs
        bm_w.faces.new((c_bot_w, w_grid[-1][iun], w_grid[-1][iu]))

    bmesh.ops.recalc_face_normals(bm_w, faces=bm_w.faces)
    m_wb = bpy.data.meshes.new("Wave_Bed_Mesh")
    bm_w.to_mesh(m_wb)
    bm_w.free()
    wave_bed = bpy.data.objects.new("Wave_Bed", m_wb)
    bpy.context.scene.collection.objects.link(wave_bed)
    set_smooth(wave_bed, True)
    cloud_parts.append(wave_bed)

    # Layer 2: 8 Prominent Carved Ming Ruyi Auspicious Cloud Scrolls (`如意祥云头`)
    cloud_specs = [
        (0.00,  base_y0 + 0.070, +0.64,  0.00,  0.34),
        (-0.50, base_y0 + 0.072, +0.52, -0.68,  0.34),
        (+0.50, base_y0 + 0.072, +0.52, +0.68,  0.34),
        (-0.66, base_y0 + 0.068, +0.02, -1.52,  0.33),
        (+0.66, base_y0 + 0.068, +0.02, +1.52,  0.33),
        (-0.51, base_y0 + 0.072, -0.49, -2.30,  0.34),
        (+0.51, base_y0 + 0.072, -0.49, +2.30,  0.34),
        (0.00,  base_y0 + 0.070, -0.68,  3.14,  0.34),
    ]
    for i, (cx, cy, cz, yaw, sc) in enumerate(cloud_specs):
        cloud_parts.append(_build_crisp_ming_ruyi_cloud(
            f"cloud_scroll_{i}", scale=sc, height=0.088,
            loc_g=(cx, cy, cz + PLINTH_CENTER_Z * 0.18), yaw_b=yaw,
        ))

    # Layer 3: 16 Dramatic Sweeping Undercut Fluted Ming Ocean Wave Crests (`海水卷浪`, like `ref_01_xuanwu`!)
    def _wave_curl_prof(u, th):
        # Sharp sculptural fluted bronze wave ridges!
        flute = 1.0 + 0.28 * math.cos(th * 3.0)
        return (math.cos(th) * flute * 0.88, math.sin(th) * flute * 1.16)

    for wi in range(16):
        ang = (2.0 * math.pi * wi) / 16.0 + 0.10
        # Alternating inner & outer surging S-wave rings for dramatic undercut depth!
        ring_r = 0.68 if (wi % 2 == 0) else 0.56
        wx = math.cos(ang) * ring_r
        wz = cloud_cz + math.sin(ang) * (ring_r * 1.08)
        tx, tz = -math.sin(ang), math.cos(ang)
        rx_in, rz_in = -math.cos(ang), -math.sin(ang)
        h_peak = 0.168 if (wi % 2 == 0) else 0.150
        w_pts = catmull_rom([
            g2b(wx - tx * 0.13, base_y0 + 0.022, wz - tz * 0.13),
            g2b(wx - tx * 0.02, base_y0 + h_peak * 0.68, wz - tz * 0.02),
            g2b(wx + tx * 0.10 + rx_in * 0.02, base_y0 + h_peak, wz + tz * 0.10 + rz_in * 0.02),
            g2b(wx + tx * 0.14 + rx_in * 0.05, base_y0 + h_peak * 0.86, wz + tz * 0.14 + rz_in * 0.05),
            g2b(wx + tx * 0.06 + rx_in * 0.07, base_y0 + h_peak * 0.62, wz + tz * 0.06 + rz_in * 0.07),
        ], samples_per_seg=4)
        cloud_parts.append(create_lofted_tube(
            f"wave_curl_{wi}", w_pts,
            radius_fn=lambda u: 0.036 * (1.0 - 0.65 * u) + 0.006,
            radial_segs=6, profile_fn=_wave_curl_prof, smooth=True,
        ))

    clouds = join_objects(cloud_parts, "Cloud_Throne", smooth=None)
    min_bz = base_y0
    for v in clouds.data.vertices:
        if v.co.z < min_bz:
            v.co.z = min_bz
        gx = v.co.x
        gz = -v.co.y - PLINTH_CENTER_Z
        r_ell = math.hypot(gx / 0.795, gz / 0.860)
        if r_ell > 1.0:
            v.co.x /= r_ell
            v.co.y = -(PLINTH_CENTER_Z + gz / r_ell)
    clouds.data.update()
    _clean_mesh_topology(clouds, merge_dist=0.00025)

    return plinth, clouds, brass_parts


# ==============================================================================
# 2. FULL-DOME ARCHITECTURAL MING BRONZE 13-SCUTE + 24-MARGINAL CARAPACE
# ==============================================================================

_SCUTE_SEEDS = [
    # 5 central vertebral hexagonal plates (`五脊甲`)
    (0.00, +0.66, 0.95),
    (0.00, +0.33, 1.03),
    (0.00,  0.00, 1.07),
    (0.00, -0.33, 1.03),
    (0.00, -0.66, 0.93),
    # 8 large lateral costal hexagonal shields (`八肋甲`) wrapping steep dome walls!
    (-0.56, +0.50, 0.98), (+0.56, +0.50, 0.98),
    (-0.62, +0.16, 1.05), (+0.62, +0.16, 1.05),
    (-0.62, -0.17, 1.05), (+0.62, -0.17, 1.05),
    (-0.54, -0.50, 0.96), (+0.54, -0.50, 0.96),
]


def _eval_carapace_point_glTF(u, v):
    """Full-dome architectural Ming bronze 13-scute + 24-marginal carapace (`Tortoise_Carapace`)."""
    ang = u * 2.0 * math.pi
    v_eave = 0.78

    if v <= v_eave:
        t_dome = v / v_eave
        r_rad = math.sin(t_dome * math.pi * 0.5) * 0.99
        y_dome = (math.cos(t_dome * math.pi * 0.5) ** 0.76) * 0.94 + 0.06 * (1.0 - t_dome)
    elif v <= 0.945:
        t_dome = 1.0 + (v - v_eave) / (0.945 - v_eave) * 0.16
        t_sk = (v - v_eave) / (0.945 - v_eave)
        scallop_rad = 0.028 * (abs(math.sin(ang * 12.0)) ** 0.45) * math.sin(t_sk * math.pi * 0.85)
        r_rad = 0.99 + 0.145 * math.sin(t_sk * math.pi * 0.65) + scallop_rad
        y_dome = 0.06 * (1.0 - t_sk) - 0.045 * t_sk + 0.036 * math.sin(t_sk * math.pi)
    else:
        t_dome = 1.18
        t_in = (v - 0.945) / 0.055
        r_rad = 1.125 * (1.0 - 0.28 * t_in)
        y_dome = -0.045 - 0.160 * t_in

    nx = r_rad * math.cos(ang)
    nz = r_rad * math.sin(ang)

    tx = min(1.05, t_dome) * math.cos(ang)
    tz = min(1.05, t_dome) * math.sin(ang)

    dists = []
    for sx, sz, w in _SCUTE_SEEDS:
        dx = (tx - sx) * 1.06
        dz = (tz - sz) * 1.00
        dists.append(math.hypot(dx, dz) / w)
    dists.sort()
    d1, d2 = dists[0], dists[1]
    vor_gap = d2 - d1

    outer_seam_gap = max(0.0, (0.945 - t_dome) * 1.45)
    edge_gap = min(vor_gap, outer_seam_gap)

    scute_mask = max(0.0, min(1.0, (0.955 - t_dome) / 0.030))

    bevel = min(1.0, edge_gap / 0.034)
    bevel_s = bevel * bevel * (3.0 - 2.0 * bevel)

    fillet = math.exp(-((edge_gap - 0.046) / 0.015) ** 2) * 0.035
    inner_ch = math.exp(-((edge_gap - 0.072) / 0.011) ** 2) * (-0.013)

    def _sharp_step(x, edge, w=0.016):
        s = max(0.0, min(1.0, (x - edge) / w))
        return s * s * (3.0 - 2.0 * s)

    st1 = _sharp_step(edge_gap, 0.088, 0.016)
    st2 = _sharp_step(edge_gap, 0.148, 0.016)
    st3 = _sharp_step(edge_gap, 0.208, 0.018)
    terraces = (st1 * 0.028 + st2 * 0.024 + st3 * 0.018) * bevel_s

    keel_val = math.exp(-((abs(tx) / 0.058) ** 1.6)) * max(0.0, 1.0 - (tz / 0.90) ** 2)
    keel = keel_val * 0.052

    circ_seam = math.exp(-((t_dome - 0.950) / 0.024) ** 2)

    rim_mask = max(0.0, min(1.0, (t_dome - 0.945) / 0.035)) * max(0.0, min(1.0, (0.955 - v) / 0.025))
    m_wave = abs(math.sin(ang * 12.0))
    m_tile = min(1.0, m_wave / 0.14)
    m_tile = m_tile * m_tile * (3.0 - 2.0 * m_tile)
    tile_boss = math.exp(-((v - 0.855) / 0.034) ** 2) * (0.45 + 0.55 * m_tile) * 0.032
    lip_bead = math.exp(-((v - 0.910) / 0.018) ** 2) * 0.034
    rim_relief = rim_mask * (0.060 * m_tile - 0.028 + tile_boss + lip_bead)

    front_arch = math.exp(-((nx / 0.34) ** 2)) * max(0.0, (nz - 0.72) / 0.40) * 0.095 * rim_mask
    rear_arch  = math.exp(-((nx / 0.25) ** 2)) * max(0.0, (-nz - 0.76) / 0.36) * 0.062 * rim_mask

    scute_relief = scute_mask * (0.092 * bevel_s + fillet + inner_ch + terraces + keel - 0.050)
    total_relief = scute_relief + rim_relief - circ_seam * 0.044

    radial_push = 1.0 + total_relief * (0.14 + 0.32 * min(1.0, t_dome ** 1.4))
    gx = SHELL_CX + nx * SHELL_RX * radial_push
    gz = SHELL_CZ + nz * SHELL_RZ * radial_push
    gy = SHELL_CY + (y_dome + total_relief * (1.0 - 0.35 * min(1.0, t_dome ** 2))) * SHELL_RY + front_arch + rear_arch

    groove_val = min(1.0, scute_mask * (1.0 - bevel_s) * 1.18 + circ_seam * 1.15 + rim_mask * (1.0 - m_tile) * 1.05)
    fillet_hi = min(1.0, scute_mask * (fillet / 0.035) * 0.95 + keel_val * 0.85 * scute_mask + rim_mask * (lip_bead / 0.034) * 0.85)
    terrace_hi = scute_mask * (
        math.exp(-((edge_gap - 0.100) / 0.010) ** 2)
        + math.exp(-((edge_gap - 0.160) / 0.010) ** 2)
        + math.exp(-((edge_gap - 0.220) / 0.012) ** 2)
    ) * 0.62
    center_boss = scute_mask * max(0.0, min(1.0, (edge_gap - 0.21) / 0.08)) * 0.58

    meta = (groove_val, min(1.0, fillet_hi + terrace_hi + center_boss), rim_mask)
    return Vector((gx, gy, gz)), meta


def _shell_crown_surface_pt(gx, gz):
    nx = (gx - SHELL_CX) / SHELL_RX
    nz = (gz - SHELL_CZ) / SHELL_RZ
    r_rad = min(0.975, math.hypot(nx, nz))
    ang = math.atan2(nz, nx)
    u = (ang / (2.0 * math.pi)) % 1.0
    v = (math.asin(min(0.999, r_rad / 0.99)) / (math.pi * 0.5)) * 0.78
    p0, _ = _eval_carapace_point_glTF(u, v)
    eps = 0.010
    nx1, nz1 = nx + eps / SHELL_RX, nz + eps / SHELL_RZ
    px, _ = _eval_carapace_point_glTF(
        (math.atan2(nz, nx1) / (2.0 * math.pi)) % 1.0,
        (math.asin(min(0.999, math.hypot(nx1, nz) / 0.99)) / (math.pi * 0.5)) * 0.78,
    )
    pz, _ = _eval_carapace_point_glTF(
        (math.atan2(nz1, nx) / (2.0 * math.pi)) % 1.0,
        (math.asin(min(0.999, math.hypot(nx, nz1) / 0.99)) / (math.pi * 0.5)) * 0.78,
    )
    nrm = (pz - p0).cross(px - p0)
    if nrm.length < 1e-7:
        nrm = Vector((0, 1, 0))
    else:
        nrm.normalize()
        if nrm.y < 0:
            nrm = -nrm
    return p0, nrm


def _make_star_rosette(name, loc_b, nrm_b, radius=0.028, height=0.011):
    bm = bmesh.new()
    n_pts = 16
    base_ring, star_ring = [], []
    for k in range(n_pts):
        a = (k / n_pts) * 2.0 * math.pi
        r_b = radius * 1.02
        r_s = radius * (1.06 if (k % 2 == 0) else 0.62)
        base_ring.append(bm.verts.new(Vector((math.cos(a) * r_b, math.sin(a) * r_b, -0.005))))
        star_ring.append(bm.verts.new(Vector((math.cos(a) * r_s, math.sin(a) * r_s, height * 0.55))))
    apex = bm.verts.new(Vector((0.0, 0.0, height * 1.15)))
    bot_c = bm.verts.new(Vector((0.0, 0.0, -0.005)))
    for k in range(n_pts):
        kn = (k + 1) % n_pts
        bm.faces.new((base_ring[k], base_ring[kn], star_ring[kn], star_ring[k]))
        bm.faces.new((star_ring[k], star_ring[kn], apex))
        bm.faces.new((bot_c, base_ring[kn], base_ring[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = loc_b
    q_rot = Vector((0, 0, 1)).rotation_difference(nrm_b.normalized())
    obj.rotation_euler = q_rot.to_euler()
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    set_smooth(obj, False)
    return obj


def build_imperial_carapace():
    """Full-dome (`144 x 72`) Ming bronze carapace with sculpted elevated plastron underside + Big Dipper."""
    gilt_parts = []
    segs, rings = 144, 72
    bm = bmesh.new()
    vert_meta = []

    apex_g, apex_m = _eval_carapace_point_glTF(0.0, 0.002)
    apex_v = bm.verts.new(g2b(apex_g))
    vert_meta.append(apex_m)

    grid = []
    for iv in range(1, rings + 1):
        v = iv / rings
        row = []
        for iu in range(segs):
            pg, pm = _eval_carapace_point_glTF(iu / segs, v)
            row.append(bm.verts.new(g2b(pg)))
            vert_meta.append(pm)
        grid.append(row)

    r_top = grid[0]
    for iu in range(segs):
        iun = (iu + 1) % segs
        bm.faces.new((apex_v, r_top[iu], r_top[iun]))

    for iv in range(len(grid) - 1):
        r0, r1 = grid[iv], grid[iv + 1]
        for iu in range(segs):
            iun = (iu + 1) % segs
            bm.faces.new((r0[iu], r1[iu], r1[iun], r0[iun]))

    # Sculpted vaulted ventral plastron belly (`腹甲`, clearly elevated above the waves at y ≈ 0.39!)
    c_bot = bm.verts.new(g2b(SHELL_CX, SHELL_CY - 0.115, SHELL_CZ))
    vert_meta.append((0.55, 0.25, 0.0))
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
    set_smooth(carapace, True)
    _tag_vmeta(carapace, per_vert=vert_meta)

    # Restrained gilded dorsal keel crest front/rear + marginal eave rim highlight
    for seg_name, z_start, z_end, n_s in [
        ("gilt_spine_front", +0.63, +0.48, 7),
        ("gilt_spine_rear",  -0.30, -0.64, 10),
    ]:
        s_pts = []
        for k in range(n_s):
            gz = SHELL_CZ + z_start + (z_end - z_start) * (k / (n_s - 1))
            gp, gn = _shell_crown_surface_pt(0.0, gz)
            s_pts.append(g2b(gp + gn * 0.003))
        gilt_parts.append(create_lofted_tube(
            seg_name, s_pts,
            radius_fn=lambda u: 0.010 * (0.45 + 0.65 * math.sin(u * math.pi)),
            radial_segs=6,
        ))

    rim_pts = []
    for k in range(85):
        u = (k % 84) / 84.0
        pg, _ = _eval_carapace_point_glTF(u, 0.908)
        rad_dir = Vector((pg.x - SHELL_CX, 0.0, pg.z - SHELL_CZ)).normalized()
        rim_pts.append(g2b(pg + rad_dir * 0.002 + Vector((0, 0.001, 0))))
    gilt_parts.append(create_lofted_tube("gilt_shell_rim", rim_pts, radius_fn=lambda u: 0.0058, radial_segs=6))

    # 北斗七星 (Big Dipper) inlaid relief on the open rear/center crown (prominent like `ref_01_xuanwu`!)
    dipper_xz = [
        (-0.075, +0.44),   # 天枢 Dubhe
        (+0.095, +0.40),   # 天璇 Merak
        (+0.110, +0.24),   # 天玑 Phecda
        (-0.055, +0.20),   # 天权 Megrez
        (-0.105, +0.04),   # 玉衡 Alioth
        (-0.045, -0.12),   # 开阳 Mizar
        (+0.085, -0.26),   # 瑶光 Alkaid
    ]
    for si, (dx, dz) in enumerate(dipper_xz):
        gp, gn = _shell_crown_surface_pt(dx, dz)
        p_surf = gp + gn * 0.004
        gilt_parts.append(_make_star_rosette(
            f"dipper_star_{si}", g2b(p_surf), g2b(gn),
            radius=0.028 if si in (0, 6) else 0.024,
            height=0.010,
        ))

    def _surface_link(name, p0_xz, p1_xz, rad=0.0056):
        pts = []
        for s in range(6):
            t = s / 5.0
            gx = p0_xz[0] * (1.0 - t) + p1_xz[0] * t
            gz = p0_xz[1] * (1.0 - t) + p1_xz[1] * t
            gp, gn = _shell_crown_surface_pt(gx, gz)
            pts.append(g2b(gp + gn * 0.003))
        return create_lofted_tube(name, pts, radius_fn=lambda u, r=rad: (r * 0.72, r * 1.15), radial_segs=5, smooth=False)

    for si in range(len(dipper_xz) - 1):
        gilt_parts.append(_surface_link(f"dipper_ch_{si}", dipper_xz[si], dipper_xz[si + 1], rad=0.0058))
    gilt_parts.append(_surface_link("dipper_bowl_close", dipper_xz[3], dipper_xz[0], rad=0.0046))

    return carapace, gilt_parts


# ==============================================================================
# 3. ZERO-BANDING DIAMOND-SCALE BUILDER + ELEVATED IMPERIAL BIXI DRAGON-TORTOISE
# ==============================================================================

def _build_scaled_tube_mesh(
    name, spine_b, tangents, dorsal_dirs, binormals, rad_fn,
    radial_segs=32, scale_cols=8, ventral_arc=2.02, mode="serpent",
):
    """
    Mathematically ZERO-BANDING 3D Shingled Diamond-Scale + Stepped Ventral Belly-Plate Builder!
    `mode`:
      - "serpent": Crisp diagonal diamond scales + prominent 125° warm-gold segmented belly plates (`鎏金蛇腹甲`)!
      - "neck":    Broad muscular scaly flanks + dorsal ridge + tucked throat channel!
      - "leg":     360° carved Ming dragon-scale leg armor (all around the muscular standing legs!)
    Tags `_vmeta = (crev, gold_hi, belly_mask)` directly on the mesh!
    """
    n_pts = len(spine_b)
    bm = bmesh.new()
    vert_meta = []
    rings = []

    step_v = scale_cols / float(radial_segs)  # 0.25!
    step_u = 0.25

    for i in range(n_pts):
        u = i / max(1, n_pts - 1)
        r = rad_fn(u)
        ni = dorsal_dirs[i]
        bi = binormals[i]
        ring = []

        # Bold crisp stepped transverse ventral belly scutes (`鎏金蛇腹甲`, every 3 rings!)
        b_mod = i % 3
        belly_step = (-0.044 if b_mod == 0 else (0.012 if b_mod == 1 else 0.046))
        belly_crev = (0.95 if b_mod == 0 else (0.14 if b_mod == 1 else 0.0))

        for j in range(radial_segs):
            v_frac = j / radial_segs
            theta = v_frac * 2.0 * math.pi
            if theta > math.pi:
                theta -= 2.0 * math.pi

            abs_th = abs(theta)
            dorsal_w = max(0.0, math.cos(theta))
            ventral_w = max(0.0, -math.cos(theta))

            if mode == "leg":
                belly_mask = 0.0
            else:
                belly_mask = max(0.0, min(1.0, (abs_th - (ventral_arc - 0.14)) / 0.20))
            scale_mask = 1.0 - belly_mask

            u_sc = i * step_u
            v_sc = j * step_v
            p = u_sc + v_sc
            q = u_sc - v_sc
            D = 0.5 * (abs(math.sin(math.pi * p)) + abs(math.sin(math.pi * q)))
            shingle_sign = -1.0 if mode == "serpent" else 1.0
            shingle = shingle_sign * 0.15 * (math.sin(2.0 * math.pi * p) + math.sin(2.0 * math.pi * q))

            sc_disp = (D - 0.60355) * 0.118 + shingle * 0.028
            sc_crev = max(0.0, (0.66 - D) / 0.66) ** 1.25
            sc_hi = max(0.0, (D - 0.68) / 0.32) ** 1.10

            if mode == "serpent":
                end_fade = min(1.0, u / 0.05) * min(1.0, (1.0 - u) / 0.035)
                dorsal_keel = 0.14 * (dorsal_w ** 2.8)
                belly_flat = -0.14 * (ventral_w ** 1.15)
                w_x, w_y = 0.96, 1.05
                sc_amp = 1.08 * end_fade
            elif mode == "neck":
                end_fade = min(1.0, u / 0.08) * min(1.0, (1.0 - u) / 0.08)
                dorsal_keel = 0.12 * (dorsal_w ** 2.5)
                belly_flat = -0.10 * ventral_w
                w_x, w_y = 1.04, 0.98
                sc_amp = 0.95 * end_fade
            else:  # "leg"
                end_fade = min(1.0, u / 0.10) * min(1.0, (1.0 - u) / 0.10)
                dorsal_keel = 0.05 * (dorsal_w ** 2.0)
                belly_flat = 0.0
                w_x, w_y = 1.02, 0.96
                sc_amp = 0.95 * end_fade

            r_mult = 1.0 + dorsal_keel + belly_flat + scale_mask * (sc_disp * sc_amp) + belly_mask * (belly_step * end_fade)
            if mode != "leg":
                r_mult += math.exp(-((abs_th - ventral_arc) / 0.10) ** 2) * (-0.034) * end_fade

            px = r * math.cos(theta) * r_mult * w_x
            py = r * math.sin(theta) * r_mult * w_y
            ring.append(bm.verts.new(spine_b[i] + ni * px + bi * py))

            crev_v = scale_mask * sc_crev * end_fade + belly_mask * belly_crev * end_fade
            hi_v = scale_mask * sc_hi * end_fade + (dorsal_w ** 3) * 0.20 + belly_mask * (0.75 if b_mod == 2 else (0.35 if b_mod == 1 else 0.0))
            vert_meta.append((min(1.0, crev_v), min(1.0, hi_v), belly_mask))
        rings.append(ring)

    # Diagonal triangulation aligned cleanly with 45° diamond scale seams!
    for i in range(n_pts - 1):
        r0, r1 = rings[i], rings[i + 1]
        for j in range(radial_segs):
            jn = (j + 1) % radial_segs
            v00, v10, v11, v01 = r0[j], r1[j], r1[jn], r0[jn]
            s_diag1 = ((i + j) % 4 == 0) or (((i + 1) + (j + 1)) % 4 == 0)
            s_diag2 = (((i + 1) - j) % 4 == 0) or ((i - (j + 1)) % 4 == 0)
            if s_diag1 and not s_diag2:
                bm.faces.new((v00, v10, v01))
                bm.faces.new((v10, v11, v01))
            else:
                bm.faces.new((v00, v10, v11))
                bm.faces.new((v00, v11, v01))

    c0 = bm.verts.new(spine_b[0] - tangents[0] * 0.004)
    vert_meta.append((0.35, 0.0, 0.0))
    for j in range(radial_segs):
        jn = (j + 1) % radial_segs
        bm.faces.new((c0, rings[0][jn], rings[0][j]))

    c1 = bm.verts.new(spine_b[-1] + tangents[-1] * 0.004)
    vert_meta.append((0.35, 0.0, 0.0))
    for j in range(radial_segs):
        jn = (j + 1) % radial_segs
        bm.faces.new((c1, rings[-1][j], rings[-1][jn]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    set_smooth(obj, True)
    _tag_vmeta(obj, per_vert=vert_meta)
    return obj


def build_dragon_tortoise_body():
    """
    Elevated Standing Imperial Bixi Dragon-Tortoise (`Tortoise_Body_Head`) inspired by `ref_01_xuanwu`:
    - Proud upright scaly dragon neck + broad warm-gold patinated ventral throat plates (`颈腹鎏金叠甲`)
      + lush sculpted chest base bridging smoothly under the front carapace arch!
    - Majestic 14%-bolder dragon head with lush radial **sunburst mane (`火焰狮鬃`)** framing cheeks,
      jaw, temples & nape, deep furrowed brow arches, open roaring jaws with tooth rows & fangs,
      and grand 3-point branching gilded stag antlers!
    - 4 powerful **downward-planted, vertically-grounded scaly dragon legs** (`_build_scaled_tube_mesh`)
      descending cleanly from under the elevated carapace down to grip the surging wave crests, crowned
      with sculpted **gilded-bronze Ruyi cloud-scroll shoulder guards (`肩部鎏金云甲`)** & sweeping
      **curled Ming flame elbow tufts (`肘部鎏金火焰`)** + 16 bold curved gilded talons!
    - Regal S-curved scaly dragon-tortoise tail rising gracefully at the rear with a 5-plume flame crest!
    """
    final_parts = []
    gilt_parts = []

    # --- A. Proud Upright Scaly Neck + Broad Warm-Gold Ventral Throat Plates + Lower Chest ---
    # Compact, proud upright S-curve (like `ref_01_xuanwu` — rises steeply & monumentally!)
    neck_ctrl = [
        g2b(0.0, 0.48, 0.44),   # Broad sculpted scaly chest rooted cleanly under front carapace arch
        g2b(0.0, 0.62, 0.72),   # Sweeping muscular lower throat curve
        g2b(0.0, 0.85, 0.84),   # Proud upright mid-neck
        g2b(0.0, 1.07, 0.87),   # Majestic upper neck rising toward bold head
        g2b(0.0, 1.17, 0.92),   # Occiput/jaw base
    ]
    neck_pts = resample_polyline(catmull_rom(neck_ctrl, samples_per_seg=12), 48)

    n_tangs, n_dorsals, n_bins = [], [], []
    for i in range(len(neck_pts)):
        t = (neck_pts[min(len(neck_pts) - 1, i + 1)] - neck_pts[max(0, i - 1)]).normalized()
        right = Vector((1.0, 0.0, 0.0))
        dorsal = t.cross(right).normalized()
        if dorsal.z < 0 and dorsal.y < 0:
            dorsal = -dorsal
        b_dir = dorsal.cross(t).normalized()
        n_tangs.append(t)
        n_dorsals.append(dorsal)
        n_bins.append(b_dir)

    def _neck_rad(u):
        return 0.195 * (1.0 - 0.28 * u) + 0.015 * math.sin(u * math.pi)

    neck_obj = _build_scaled_tube_mesh(
        "tort_neck_armored", neck_pts, n_tangs, n_dorsals, n_bins,
        rad_fn=_neck_rad, radial_segs=32, scale_cols=8, ventral_arc=1.92, mode="neck",
    )
    final_parts.append(neck_obj)

    # 11 Broad Warm-Gold Patinated Ventral Neck & Chest Lamellar Plates (`颈腹鎏金叠甲`, role=1.0 -> warm antique gold!)
    for k in range(11):
        u_p = 0.08 + k * 0.076
        idx = min(len(neck_pts) - 2, int(u_p * (len(neck_pts) - 1)))
        p_c = neck_pts[idx]
        ventral_n = -n_dorsals[idx]
        r_n = _neck_rad(u_p)
        lam = _make_curved_lamella(
            f"neck_lamella_{k}",
            center_b=p_c + ventral_n * (r_n * 0.90),
            nrm_b=ventral_n,
            right_b=n_bins[idx],
            fwd_b=n_tangs[idx],
            width=r_n * 2.22,
            height=0.068 * (1.0 - 0.16 * u_p),
            thick=0.022,
            curve_r=r_n * 0.96,
            smooth=False,
        )
        _tag_vmeta(lam, crev=0.08, gold=0.72, role=1.0)  # Warm antique brushed gold-brass throat armor!
        final_parts.append(lam)

    # Sweeping Multi-Layered Ming Flame-Scroll Nape Mane (`火焰龙鬣`, gold-accented tips!)
    for k in range(8):
        u_m = 0.24 + k * 0.095
        idx = min(len(neck_pts) - 2, int(u_m * (len(neck_pts) - 1)))
        p_c, dn, tg = neck_pts[idx], n_dorsals[idx], n_tangs[idx]
        r_n = _neck_rad(u_m)
        len_m = 0.175 * (0.78 + 0.36 * math.sin(u_m * math.pi))
        f_pts = catmull_rom([
            p_c + dn * (r_n * 0.72),
            p_c + dn * (r_n * 1.18) - tg * (len_m * 0.40),
            p_c + dn * (r_n * 1.48) - tg * (len_m * 0.88),
            p_c + dn * (r_n * 1.24) - tg * (len_m * 1.12),
        ], samples_per_seg=4)
        nf = create_lofted_tube(
            f"nape_crest_{k}", f_pts,
            radius_fn=lambda s: (0.015 * (1.0 - 0.75 * s) + 0.003, 0.032 * (1.0 - 0.78 * s) + 0.004),
            radial_segs=6, up_hint=dn,
        )
        _tag_vmeta(nf, crev=0.10, gold=0.68, role=0.5)
        final_parts.append(nf)
        if k >= 2:
            for sx in (-1, 1):
                side_v = n_bins[idx] * sx
                fl_pts = catmull_rom([
                    p_c + dn * (r_n * 0.56) + side_v * (r_n * 0.66),
                    p_c + dn * (r_n * 0.90) + side_v * (r_n * 1.12) - tg * 0.072,
                    p_c + dn * (r_n * 0.80) + side_v * (r_n * 0.98) - tg * 0.155,
                ], samples_per_seg=3)
                fl = create_lofted_tube(
                    f"nape_flank_{k}_{sx}", fl_pts,
                    radius_fn=lambda s: 0.022 * (1.0 - 0.78 * s) + 0.0035,
                    radial_segs=6,
                )
                _tag_vmeta(fl, crev=0.10, gold=0.62, role=0.5)
                final_parts.append(fl)

    # --- B. Majestic 14%-Bolder Ming Dragon-Tortoise Head + Lush Sunburst Mane (`火焰狮鬃`) ---
    hc = Vector((0.0, 1.18, 0.97))  # Monumental upright imperial carriage!
    HS = 1.14                        # 14% bolder leonine head scale matching `ref_01_xuanwu`!
    head_fuse_parts = []

    def _hpt(dx, dy, dz):
        return g2b(hc + Vector((dx * HS, dy * HS, dz * HS)))

    def _cranium_df(p, raw):
        if raw.y < 0.0 and raw.z > 0.0:
            p.x *= 1.0 + 0.22 * (-raw.y)
        if raw.z > 0.52:
            p.z -= 0.024 * HS * (raw.z - 0.52)
        return p
    head_fuse_parts.append(create_ellipsoid("dh_cranium", (0.158 * HS, 0.170 * HS, 0.136 * HS), loc=g2b(hc), segs=22, rings=14, deform_fn=_cranium_df))

    snout_pts = catmull_rom([
        _hpt(0.0, +0.028, +0.02),
        _hpt(0.0, +0.006, +0.10),
        _hpt(0.0, -0.004, +0.185),
        _hpt(0.0, +0.024, +0.252),
    ], samples_per_seg=6)

    def _snout_prof(u, th):
        c, s = math.cos(th), math.sin(th)
        x = c * (1.06 + 0.16 * math.sin(u * math.pi))
        y = s * 0.44 if s < 0 else s * (1.0 + 0.20 * math.cos(th * 2.0))
        return (x, y)

    head_fuse_parts.append(create_lofted_tube(
        "dh_snout_loft", snout_pts,
        radius_fn=lambda u: (0.120 * HS * (1.0 - 0.11 * u), 0.086 * HS * (1.0 - 0.09 * u)),
        radial_segs=16, profile_fn=_snout_prof,
    ))
    head_fuse_parts.append(create_ellipsoid("dh_nose_ruyi", (0.104 * HS, 0.066 * HS, 0.060 * HS), loc=_hpt(0.0, +0.046, +0.244), rot=(-0.40, 0, 0), segs=16, rings=10))
    for sx in (-1, 1):
        head_fuse_parts.append(create_ellipsoid(f"dh_nostril_{sx}", (0.048 * HS, 0.052 * HS, 0.040 * HS), loc=_hpt(sx * 0.074, +0.022, +0.214), segs=12, rings=8))
        lip_pts = catmull_rom([
            _hpt(sx * 0.094, -0.012, +0.232),
            _hpt(sx * 0.130, -0.020, +0.140),
            _hpt(sx * 0.144, -0.016, +0.035),
            _hpt(sx * 0.150, +0.018, -0.042),
        ], samples_per_seg=5)
        head_fuse_parts.append(create_lofted_tube(f"dh_ulip_{sx}", lip_pts, radius_fn=lambda u: 0.035 * HS * (0.95 - 0.24 * u), radial_segs=8))
        brow_pts = catmull_rom([
            _hpt(sx * 0.034, +0.078, +0.148),
            _hpt(sx * 0.110, +0.116, +0.098),
            _hpt(sx * 0.160, +0.110, +0.015),
            _hpt(sx * 0.172, +0.086, -0.072),
        ], samples_per_seg=6)
        head_fuse_parts.append(create_lofted_tube(f"dh_brow_{sx}", brow_pts, radius_fn=lambda u: 0.038 * HS * (0.68 + 0.54 * math.sin(u * math.pi)), radial_segs=10))
        head_fuse_parts.append(create_ellipsoid(f"dh_cheek_{sx}", (0.074 * HS, 0.088 * HS, 0.060 * HS), loc=_hpt(sx * 0.126, +0.008, +0.046), segs=14, rings=8))

    head_fused = _voxel_fuse(head_fuse_parts, "tort_head_fused", voxel_size=0.0092, smooth_iters=3, smooth_factor=0.45, decimate_ratio=0.17)
    _tag_vmeta(head_fused, crev=0.12, gold=0.52, role=0.0)
    final_parts.append(head_fused)

    # Articulated roaring open lower jaw + curling tongue + 3-strand chin beard
    jaw_pts = catmull_rom([
        _hpt(0.0, -0.044, +0.01),
        _hpt(0.0, -0.106, +0.10),
        _hpt(0.0, -0.120, +0.195),
        _hpt(0.0, -0.080, +0.240),
    ], samples_per_seg=5)
    jaw_o = create_lofted_tube("dh_jaw_loft", jaw_pts, radius_fn=lambda u: (0.100 * HS * (1.0 - 0.28 * u), 0.039 * HS * (1.0 - 0.16 * u)), radial_segs=10)
    _tag_vmeta(jaw_o, crev=0.18, gold=0.30, role=0.0)
    final_parts.append(jaw_o)

    tongue_pts = catmull_rom([
        _hpt(0.0, -0.046, +0.06),
        _hpt(0.0, -0.080, +0.145),
        _hpt(0.0, -0.048, +0.208),
    ], samples_per_seg=4)
    tong_o = create_lofted_tube("dh_tongue", tongue_pts, radius_fn=lambda u: (0.046 * HS * (1.0 - 0.45 * u), 0.019 * HS), radial_segs=8)
    _tag_vmeta(tong_o, crev=0.10, gold=0.58, role=0.5)
    final_parts.append(tong_o)

    for sx in (-1, 0, 1):
        cb_pts = catmull_rom([
            _hpt(sx * 0.036, -0.122, +0.195 - abs(sx) * 0.02),
            _hpt(sx * 0.062, -0.182 + abs(sx) * 0.016, +0.132 - abs(sx) * 0.02),
            _hpt(sx * 0.044, -0.214 + abs(sx) * 0.024, +0.052),
        ], samples_per_seg=4)
        cb = create_lofted_tube(f"dh_chin_{sx}", cb_pts, radius_fn=lambda u, _s=abs(sx): (0.028 - 0.005 * _s) * HS * (1.0 - 0.78 * u) + 0.004, radial_segs=6)
        _tag_vmeta(cb, crev=0.08, gold=0.68, role=0.5)
        final_parts.append(cb)

    # Lush Sunburst Imperial Lion-Dragon Mane (`火焰狮鬃`, 9 curved radial bronze-gold locks per side + crown!)
    for sx in (-1, 1):
        for mi in range(9):
            # Fan radially from upper temple around cheek down under jaw (`ref_01_xuanwu` sunburst halo!)
            ang_m = math.radians(-58.0 + mi * 17.5)
            y_root = 0.015 + math.sin(ang_m) * 0.115
            z_root = 0.015 - abs(math.cos(ang_m)) * 0.025
            x_root = sx * (0.125 + 0.025 * math.cos(ang_m))
            flare_x = sx * (0.225 + (mi % 2) * 0.030)
            flare_y = y_root + math.sin(ang_m) * 0.075
            m_pts = catmull_rom([
                _hpt(x_root, y_root, z_root),
                _hpt(flare_x, flare_y, z_root - 0.095),
                _hpt(flare_x - sx * 0.032, flare_y + 0.042 + math.sin(ang_m) * 0.035, z_root - 0.210),
            ], samples_per_seg=4)
            ml = create_lofted_tube(f"dh_mane_{sx}_{mi}", m_pts, radius_fn=lambda u: 0.027 * HS * (1.0 - 0.80 * u) + 0.004, radial_segs=6)
            _tag_vmeta(ml, crev=0.08, gold=0.70, role=0.5)
            final_parts.append(ml)

        eye_c = hc + Vector((sx * 0.122 * HS, +0.052 * HS, +0.096 * HS))
        upper_lid = catmull_rom([
            g2b(eye_c + Vector((sx * -0.006, +0.002, +0.042))),
            g2b(eye_c + Vector((sx * +0.012, +0.034, +0.004))),
            g2b(eye_c + Vector((sx * -0.004, +0.005, -0.040))),
        ], samples_per_seg=4)
        lower_lid = catmull_rom([
            g2b(eye_c + Vector((sx * -0.006, -0.002, +0.040))),
            g2b(eye_c + Vector((sx * +0.010, -0.030, +0.004))),
            g2b(eye_c + Vector((sx * -0.004, -0.005, -0.038))),
        ], samples_per_seg=4)
        ul = create_lofted_tube(f"dh_ulid_{sx}", upper_lid, radius_fn=lambda u: 0.0115 * (0.65 + 0.45 * math.sin(u * math.pi)), radial_segs=6)
        ll = create_lofted_tube(f"dh_llid_{sx}", lower_lid, radius_fn=lambda u: 0.0095 * (0.65 + 0.40 * math.sin(u * math.pi)), radial_segs=6)
        _tag_vmeta(ul, crev=0.10, gold=0.45, role=0.0)
        _tag_vmeta(ll, crev=0.10, gold=0.45, role=0.0)
        final_parts.extend([ul, ll])
        gilt_parts.append(create_ellipsoid(f"dh_eye_{sx}", (0.030, 0.030, 0.030), loc=g2b(eye_c + Vector((sx * 0.006, 0.0, 0.002))), segs=12, rings=8))

        # Grand 3-Point Imperial Stag Antlers with Basal Coronet Burrs (`鹿角 + 角盘`)
        hb_g = hc + Vector((sx * 0.072 * HS, +0.108 * HS, -0.015 * HS))
        cor = create_ellipsoid(f"dh_coronet_{sx}", (0.042, 0.042, 0.024), loc=g2b(hb_g), segs=10, rings=6)
        _tag_vmeta(cor, crev=0.12, gold=0.60, role=0.5)
        final_parts.append(cor)
        horn_pts = catmull_rom([
            g2b(hb_g),
            _hpt(sx * 0.142, +0.220, -0.128),
            _hpt(sx * 0.185, +0.315, -0.242),
            _hpt(sx * 0.168, +0.382, -0.305),
        ], samples_per_seg=5)
        gilt_parts.append(create_lofted_tube(f"dh_horn_{sx}", horn_pts, radius_fn=lambda u: 0.029 * (1.0 - 0.76 * u) + 0.0045, radial_segs=8))
        tine1_pts = catmull_rom([
            horn_pts[len(horn_pts) // 2 - 1],
            _hpt(sx * 0.198, +0.268, -0.095),
            _hpt(sx * 0.216, +0.318, -0.055),
        ], samples_per_seg=3)
        gilt_parts.append(create_lofted_tube(f"dh_tine1_{sx}", tine1_pts, radius_fn=lambda u: 0.0165 * (1.0 - 0.76 * u) + 0.003, radial_segs=6))
        tine2_pts = catmull_rom([
            horn_pts[int(len(horn_pts) * 0.68)],
            _hpt(sx * 0.222, +0.356, -0.225),
            _hpt(sx * 0.236, +0.402, -0.200),
        ], samples_per_seg=3)
        gilt_parts.append(create_lofted_tube(f"dh_tine2_{sx}", tine2_pts, radius_fn=lambda u: 0.0135 * (1.0 - 0.76 * u) + 0.0025, radial_segs=6))

        whisk_pts = catmull_rom([
            _hpt(sx * 0.100, -0.006, +0.212),
            _hpt(sx * 0.235, -0.046, +0.180),
            _hpt(sx * 0.285, -0.012, +0.065),
            _hpt(sx * 0.238, +0.054, -0.062),
        ], samples_per_seg=5)
        gilt_parts.append(create_lofted_tube(f"dh_whisk_{sx}", whisk_pts, radius_fn=lambda u: 0.0115 * (1.0 - 0.68 * u) + 0.0022, radial_segs=6))

        gilt_parts.append(create_lofted_tube(
            f"dh_ufang_{sx}",
            [_hpt(sx * 0.072, -0.020, +0.212), _hpt(sx * 0.070, -0.088, +0.206)],
            radius_fn=lambda u: 0.0145 * (1.0 - 0.80 * u) + 0.002, radial_segs=6,
        ))
        gilt_parts.append(create_lofted_tube(
            f"dh_lfang_{sx}",
            [_hpt(sx * 0.058, -0.098, +0.194), _hpt(sx * 0.056, -0.046, +0.192)],
            radius_fn=lambda u: 0.012 * (1.0 - 0.80 * u) + 0.0018, radial_segs=6,
        ))
        for ti in range(4):
            tz = 0.165 - ti * 0.032
            tx = sx * (0.084 + ti * 0.008)
            gilt_parts.append(create_lofted_tube(
                f"dh_utooth_{sx}_{ti}",
                [_hpt(tx, -0.022, tz), _hpt(tx * 0.96, -0.052, tz)],
                radius_fn=lambda u: 0.009 * (1.0 - 0.80 * u) + 0.0012, radial_segs=5,
            ))
            gilt_parts.append(create_lofted_tube(
                f"dh_ltooth_{sx}_{ti}",
                [_hpt(tx * 0.84, -0.094 + ti * 0.006, tz - 0.010), _hpt(tx * 0.82, -0.068 + ti * 0.006, tz - 0.010)],
                radius_fn=lambda u: 0.0076 * (1.0 - 0.80 * u) + 0.0010, radial_segs=5,
            ))

    # --- C. Four Powerful Vertically-Grounded Scaly Standing Dragon Legs (`ref_01_xuanwu` Bixi Stance!) ---
    # Each leg drops powerfully from beneath the elevated shell eaves (y=0.52) down through a muscular
    # elbow/knee (y=0.42) to plant a broad clawed dragon paw firmly atop the surging waves (y=0.315)!
    leg_specs = [
        # (sx, sz, hip_g, knee_g, wrist_g, paw_g)
        (-1, +1, Vector((-0.44, 0.525, +0.40)), Vector((-0.60, 0.435, +0.52)), Vector((-0.56, 0.345, +0.58)), Vector((-0.52, 0.312, +0.62))),
        (+1, +1, Vector((+0.44, 0.525, +0.40)), Vector((+0.60, 0.435, +0.52)), Vector((+0.56, 0.345, +0.58)), Vector((+0.52, 0.312, +0.62))),
        (-1, -1, Vector((-0.43, 0.515, -0.44)), Vector((-0.59, 0.425, -0.52)), Vector((-0.55, 0.340, -0.56)), Vector((-0.51, 0.308, -0.59))),
        (+1, -1, Vector((+0.43, 0.515, -0.44)), Vector((+0.59, 0.425, -0.52)), Vector((+0.55, 0.340, -0.56)), Vector((+0.51, 0.308, -0.59))),
    ]
    for li, (sx, sz, p_hip, p_knee, p_wrist, p_paw) in enumerate(leg_specs):
        lpts_raw = catmull_rom([g2b(p_hip), g2b(p_knee), g2b(p_wrist), g2b(p_paw)], samples_per_seg=8)
        lpts = resample_polyline(lpts_raw, 24)

        # Build clean outward-facing leg frame for 360° carved Ming dragon scales!
        out_hint = g2b(Vector((sx * 0.72, 0.35, sz * 0.60)).normalized()).normalized()
        ltangs, ldors, lbins = [], [], []
        for i in range(len(lpts)):
            tg = (lpts[min(len(lpts) - 1, i + 1)] - lpts[max(0, i - 1)]).normalized()
            dn = out_hint - tg * out_hint.dot(tg)
            dn = dn.normalized() if dn.length > 1e-5 else Vector((0, 0, 1))
            bn = tg.cross(dn).normalized()
            ltangs.append(tg)
            ldors.append(dn)
            lbins.append(bn)

        # TRUE 3D SCALY STANDING DRAGON LEG (`_build_scaled_tube_mesh` — crisp carved scales down the whole limb!)
        leg_scaled = _build_scaled_tube_mesh(
            f"leg_scaled_{li}", lpts, ltangs, ldors, lbins,
            rad_fn=lambda u: 0.132 * (1.0 - 0.24 * u) + 0.018 * math.sin(u * math.pi),
            radial_segs=20, scale_cols=5, mode="leg",
        )
        final_parts.append(leg_scaled)

        # Sculpted splayed dragon paw + 4 thick splayed toes + 16 bold antique-gold curved dragon talons!
        paw_sub = [
            create_ellipsoid(f"paw_pad_{li}", (0.125, 0.132, 0.056), loc=g2b(p_paw + Vector((0, 0.008, sz * 0.016))), segs=12, rings=8),
        ]
        toe_angles = (-0.52, -0.17, +0.17, +0.52)
        base_heading = (0.0 if sz > 0 else math.pi) + sx * (0.34 if sz > 0 else -0.34)
        for ci, ang_off in enumerate(toe_angles):
            a_t = base_heading + ang_off
            dv = Vector((math.sin(a_t), 0.0, math.cos(a_t)))
            t_pts = [
                g2b(p_paw + dv * 0.048 + Vector((0, 0.022, 0))),
                g2b(p_paw + dv * 0.118 + Vector((0, 0.008, 0))),
            ]
            paw_sub.append(create_lofted_tube(f"toe_{li}_{ci}", t_pts, radius_fn=lambda u: 0.039 * (1.0 - 0.25 * u), radial_segs=8))
            paw_sub.append(create_ellipsoid(
                f"toe_kn_{li}_{ci}", (0.028, 0.036, 0.018),
                loc=g2b(p_paw + dv * 0.088 + Vector((0, 0.034, 0))),
                rot=(0.0, 0.0, -a_t), segs=8, rings=6,
            ))
            # Bold curved gilded dragon talon gripping firmly into the surging wave crests!
            c_pts = catmull_rom([
                g2b(p_paw + dv * 0.105 + Vector((0, 0.022, 0))),
                g2b(p_paw + dv * 0.160 + Vector((0, 0.004, 0))),
                g2b(p_paw + dv * 0.184 + Vector((0, -0.034, 0))),
            ], samples_per_seg=3)
            gilt_parts.append(create_lofted_tube(
                f"claw_{li}_{ci}", c_pts,
                radius_fn=lambda u: (0.024 * (1.0 - 0.78 * u) + 0.0032, 0.018 * (1.0 - 0.78 * u) + 0.0026),
                radial_segs=6,
            ))

        paw_fused = _voxel_fuse(paw_sub, f"paw_fused_{li}", voxel_size=0.0115, smooth_iters=2, smooth_factor=0.45, decimate_ratio=0.14)
        _tag_vmeta(paw_fused, crev=0.22, gold=0.38, role=0.0)
        final_parts.append(paw_fused)

        # ICONIC MING GILDED-BRONZE RUYI CLOUD-SCROLL SHOULDER SHIELD (`肩部鎏金卷云甲`, like `ref_01_xuanwu`!)
        sh_idx = int(0.32 * (len(lpts) - 1))
        sh_p = lpts[sh_idx]
        sh_n = ldors[sh_idx]
        sh_r = lbins[sh_idx]
        sh_t = ltangs[sh_idx]
        r_sh = 0.132 * (1.0 - 0.24 * 0.32) + 0.018 * math.sin(0.32 * math.pi)
        # Sculpted double Ruyi cloud-heart scroll crest embracing outer shoulder (NOT uniform bracelet!)
        for arc_i, (off_t, sc_w, span) in enumerate([(-0.024, 1.05, 1.05), (+0.026, 0.78, 0.85)]):
            arc_pts = []
            for j in range(11):
                u_j = j / 10.0
                a_s = -span + 2.0 * span * u_j
                # Pronounced Ruyi trefoil arch dip/peak + curled volute tips!
                curl_t = off_t - 0.030 * math.cos(a_s * 2.5)
                r_proud = r_sh * (0.99 + 0.08 * math.sin(u_j * math.pi))
                p_arc = sh_p + (sh_n * math.cos(a_s) + sh_r * math.sin(a_s)) * r_proud + sh_t * curl_t
                arc_pts.append(p_arc)
            gilt_parts.append(create_lofted_tube(
                f"leg_ruyi_scroll_{li}_{arc_i}", arc_pts,
                radius_fn=lambda u, _w=sc_w: 0.0145 * _w * (0.35 + 0.75 * math.sin(u * math.pi)),
                radial_segs=5,
            ))

        # Sweeping Gilded-Bronze Curled Ming Flame-Scroll Elbow Guard (`肘部鎏金火焰甲`)!
        elb_b = g2b(p_knee)
        back_g = Vector((sx * 0.48, 0.32, -sz * 0.82)).normalized()
        for fi, (h_sc, y_off) in enumerate([(1.05, 0.016), (0.76, -0.022)]):
            fl_pts = catmull_rom([
                elb_b + g2b(Vector((sx * 0.04, y_off, 0.0))),
                elb_b + g2b(back_g * (0.14 * h_sc) + Vector((sx * 0.05, y_off + 0.022, 0.0))),
                elb_b + g2b(back_g * (0.24 * h_sc) + Vector((sx * 0.02, y_off + 0.072 * h_sc, 0.0))),
                elb_b + g2b(back_g * (0.19 * h_sc) + Vector((sx * 0.01, y_off + 0.105 * h_sc, 0.0))),
            ], samples_per_seg=4)
            ef = create_lofted_tube(
                f"leg_elbow_flame_{li}_{fi}", fl_pts,
                radius_fn=lambda u, _h=h_sc: (0.026 * _h * (1.0 - 0.72 * u) + 0.004, 0.016 * _h * (1.0 - 0.70 * u) + 0.003),
                radial_segs=6,
            )
            _tag_vmeta(ef, crev=0.06, gold=0.78, role=1.0)
            final_parts.append(ef)

    # --- D. Regal Sweeping S-Curved Scaly Dragon-Tortoise Tail + 5-Plume Golden Flame Crest (`ref_01_xuanwu`!) ---
    tail_ctrl = [
        g2b(0.0, 0.48, -0.68),
        g2b(0.0, 0.46, -0.92),
        g2b(0.0, 0.62, -1.04),
        g2b(0.0, 0.84, -0.98),
        g2b(0.0, 0.96, -0.90),
    ]
    tpts = resample_polyline(catmull_rom(tail_ctrl, samples_per_seg=8), 24)
    ttangs, tdors, tbins = [], [], []
    for i in range(len(tpts)):
        tg = (tpts[min(len(tpts) - 1, i + 1)] - tpts[max(0, i - 1)]).normalized()
        dn = tg.cross(Vector((1, 0, 0))).normalized()
        bn = tg.cross(dn).normalized()
        ttangs.append(tg)
        tdors.append(dn)
        tbins.append(bn)
    tail_sc = _build_scaled_tube_mesh(
        "tort_tail_scaled", tpts, ttangs, tdors, tbins,
        rad_fn=lambda u: 0.088 * (1.0 - 0.74 * u) + 0.016,
        radial_segs=20, scale_cols=5, mode="leg",
    )
    final_parts.append(tail_sc)

    tail_plumes = [
        (0.00, 0.88, -0.96,  0.00, 1.04, -1.00,  0.00, 1.12, -0.90, 0.032),
        (-0.04, 0.80, -0.98, -0.10, 0.92, -1.04, -0.07, 1.03, -0.96, 0.025),
        (+0.04, 0.80, -0.98, +0.10, 0.92, -1.04, +0.07, 1.03, -0.96, 0.025),
        (-0.04, 0.70, -1.02, -0.11, 0.80, -1.08, -0.09, 0.89, -1.01, 0.020),
        (+0.04, 0.70, -1.02, +0.11, 0.80, -1.08, +0.09, 0.89, -1.01, 0.020),
    ]
    for pi, (x0, y0, z0, x1, y1, z1, x2, y2, z2, r0) in enumerate(tail_plumes):
        tp = catmull_rom([g2b(x0, y0, z0), g2b(x1, y1, z1), g2b(x2, y2, z2)], samples_per_seg=4)
        pl = create_lofted_tube(f"tail_plume_{pi}", tp, radius_fn=lambda u, r=r0: r * (1.0 - 0.78 * u) + 0.004, radial_segs=6)
        _tag_vmeta(pl, crev=0.06, gold=0.78, role=1.0)
        final_parts.append(pl)

    # Join directly so `_vmeta` concatenates 1:1 across every sub-part!
    body_obj = join_objects(final_parts, "Tortoise_Body_Head", smooth=None)
    bm_chk = bmesh.new()
    bm_chk.from_mesh(body_obj.data)
    bmesh.ops.recalc_face_normals(bm_chk, faces=bm_chk.faces)
    bm_chk.to_mesh(body_obj.data)
    bm_chk.free()
    body_obj.data.update()
    return body_obj, gilt_parts


# ==============================================================================
# 4. REGAL SCALY HORNED SERPENT WITH WARM-GOLD VENTRAL BELLY PLATES (`Serpent_Coil`)
# ==============================================================================

def _build_bvh_from_objs(objs):
    bm = bmesh.new()
    for o in objs:
        bm.from_mesh(o.data)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bvh = BVHTree.FromBMesh(bm)
    bm.free()
    return bvh


def _compute_serpent_frames(spine_b, shell_bvh):
    """
    Unified, smooth, torsion-free dorsal-up frame for BOTH scaly serpent body AND dorsal ridge!
    - Coiled lower body: ventral belly presses snugly onto carapace/waves while dorsal scales face out!
    - Rising S-arch (u >= 0.65): dorsal spine faces gracefully rear-up so the **bold warm-gold
      segmented ventral belly plates (`鎏金蛇腹甲`)** sweep visibly forward-outward toward the
      dragon-tortoise & camera (exact `ref_01_xuanwu` showcase composition!!).
    """
    n_pts = len(spine_b)
    tangents = []
    for i in range(n_pts):
        t = spine_b[min(n_pts - 1, i + 1)] - spine_b[max(0, i - 1)]
        tangents.append(t.normalized() if t.length > 1e-8 else Vector((0, 0, 1)))

    raw_dorsals = []
    for i in range(n_pts):
        u = i / max(1, n_pts - 1)
        p = spine_b[i]
        loc, nrm, _fidx, _dist = shell_bvh.find_nearest(p, 1.5)
        if loc is not None and (p - loc).length > 1e-5:
            out_shell = (p - loc).normalized()
            if out_shell.dot(nrm) < 0:
                out_shell = nrm.normalized()
        else:
            out_shell = Vector((0, 0, 1))

        neck_w = max(0.0, min(1.0, (u - 0.62) / 0.22))
        neck_w = neck_w * neck_w * (3.0 - 2.0 * neck_w)
        # In Blender Z-up: +Y = rear (-gz), +Z = up (+gy). Dorsal faces rear-up -> ventral gold belly faces front-out!
        arch_up = Vector((0.20, 0.72, 0.66)).normalized()
        d_des = (out_shell * 0.72 + Vector((0, 0, 1)) * 0.28).normalized()
        d_des = d_des.lerp(arch_up, neck_w).normalized()

        t = tangents[i]
        d_orth = d_des - t * d_des.dot(t)
        if d_orth.length < 1e-5:
            d_orth = Vector((0, 0, 1)).cross(t)
        d_orth.normalize()
        if i > 0 and d_orth.dot(raw_dorsals[-1]) < 0:
            d_orth = -d_orth
        raw_dorsals.append(d_orth)

    dorsals = [v.copy() for v in raw_dorsals]
    for _ in range(10):
        nxt = [dorsals[0].copy()]
        for i in range(1, n_pts - 1):
            m = (dorsals[i - 1] * 0.25 + dorsals[i] * 0.50 + dorsals[i + 1] * 0.25)
            t = tangents[i]
            m = m - t * m.dot(t)
            nxt.append(m.normalized() if m.length > 1e-6 else dorsals[i])
        nxt.append(dorsals[-1].copy())
        dorsals = nxt

    binormals = [tangents[i].cross(dorsals[i]).normalized() for i in range(n_pts)]
    return tangents, dorsals, binormals


def build_imperial_coiled_serpent(carapace_obj, body_obj, clouds_obj, gilt_existing_objs):
    """
    Monumental Coiled Ming Horned Bronze Serpent (`Serpent_Coil`) matching `ref_01_xuanwu`:
    - Substantial muscular coil (`r=0.086`) hugging the elevated carapace & draping gracefully down
      into the rear-left wave-clouds, then rising in a sweeping double-S cobra/dragon arch so its
      **warm-gold segmented ventral belly plates (`鎏金蛇腹甲`)** gleam proudly in Front & 3/4 views!
    - BVH-verified ZERO clipping into carapace, Big Dipper, neck, legs, or stag antlers!
    - Zero-banding diagonal 3D diamond scales (`192 x 32`) + restrained deeply-rooted golden dorsal ridge,
    - Bolder horned dragon-serpent head (`腾蛇首`) with lush cheek flame-mane ruff, curved twin horns,
      open hissing jaw, fangs, and sinuous forked gold tongue facing off directly with the dragon-tortoise!
    """
    parts = []
    gilt_parts = []

    shell_bvh = _build_bvh_from_objs([carapace_obj])
    obstacle_bvh = _build_bvh_from_objs([carapace_obj, body_obj, clouds_obj] + gilt_existing_objs)

    # Heroic elevated Ming Xuanwu coil path (matched to SHELL_CY = 0.498, head at (0, 1.18, 0.97)!):
    ctrl_g = [
        Vector((-0.26, 0.640, -0.74)),  # Graceful tapered whip-tail curling neatly atop rear-left costal armor!
        Vector((-0.58, 0.700, -0.44)),  # Sweeping cleanly ABOVE rear-left eaves & standing leg!
        Vector((-0.66, 0.800, +0.04)),  # Climbing left costal flank clear of Big Dipper
        Vector((-0.44, 0.990, -0.22)),  # Arching closely over left-rear costal crest
        Vector((+0.02, 1.045, -0.48)),  # Gliding behind Big Dipper across rear dorsal spine
        Vector((+0.52, 0.900, -0.26)),  # Cascading smoothly down right-rear costal plates
        Vector((+0.64, 0.740, +0.18)),  # Muscular coil wrapping right-front costal shoulder
        Vector((+0.42, 0.960, +0.26)),  # Sweeping launch upward along right flank
        Vector((+0.34, 1.250, -0.06)),  # Majestic wide rearward S-curve (showcasing golden ventral belly!)
        Vector((+0.33, 1.505, -0.04)),  # Lofty cobra/dragon crest
        Vector((+0.28, 1.615, +0.16)),  # Commanding elevated crown (dramatic air tension gap from stag antlers!)
        Vector((+0.20, 1.555, +0.36)),  # Fierce horned serpent head facing off cleanly with dragon-tortoise!
    ]
    raw_spine_b = catmull_rom([g2b(p) for p in ctrl_g], samples_per_seg=14)
    spine_b = resample_polyline(raw_spine_b, 192)

    def _serp_rad(u):
        tail_taper = min(1.0, (u / 0.22) ** 0.82)
        neck_taper = 1.0 - 0.22 * max(0.0, (u - 0.72) / 0.28)
        return (0.013 + 0.073 * tail_taper) * neck_taper

    n_pts = len(spine_b)
    for _pass in range(7):
        for i in range(n_pts):
            u = i / (n_pts - 1)
            min_clear = _serp_rad(u) * 1.13 + 0.005
            loc, nrm, _fidx, dist = obstacle_bvh.find_nearest(spine_b[i], min_clear * 2.4)
            if loc is not None and dist < min_clear:
                push_dir = spine_b[i] - loc
                if push_dir.length < 1e-6:
                    push_dir = nrm if nrm.length > 1e-6 else Vector((0, 0, 1))
                else:
                    push_dir.normalize()
                    if push_dir.dot(nrm) < 0:
                        push_dir = nrm
                spine_b[i] = loc + push_dir * (min_clear + 0.0012)
        if _pass < 5:
            smoothed = [spine_b[0].copy()]
            for i in range(1, n_pts - 1):
                smoothed.append(spine_b[i] * 0.62 + (spine_b[i - 1] + spine_b[i + 1]) * 0.19)
            smoothed.append(spine_b[-1].copy())
            spine_b = smoothed

    for i in range(n_pts):
        u = i / (n_pts - 1)
        min_clear = _serp_rad(u) * 1.14 + 0.0055
        loc, nrm, _fidx, dist = obstacle_bvh.find_nearest(spine_b[i], min_clear * 2.2)
        if loc is not None and dist < min_clear:
            push_dir = spine_b[i] - loc
            push_dir = nrm if (push_dir.length < 1e-6 or push_dir.dot(nrm) < 0) else push_dir.normalized()
            spine_b[i] = loc + push_dir * (min_clear + 0.001)

    s_tangs, s_dorsals, s_bins = _compute_serpent_frames(spine_b, shell_bvh)

    # Zero-banding 3D diamond scales + bold 125° warm-gold segmented belly plates (`ventral_arc = 2.02`!)
    serp_body = _build_scaled_tube_mesh(
        "serp_body_scaled", spine_b, s_tangs, s_dorsals, s_bins,
        rad_fn=_serp_rad, radial_segs=32, scale_cols=8, ventral_arc=2.02, mode="serpent",
    )
    parts.append(serp_body)

    # Restrained, deeply-rooted antique-gold dorsal spine crest & tight swept scale-fins (like `ref_01_xuanwu`!)
    dorsal_pts = []
    for k in range(16, n_pts - 4, 2):
        u = k / (n_pts - 1)
        p, dn, tg = spine_b[k], s_dorsals[k], s_tangs[k]
        r = _serp_rad(u)
        dorsal_pts.append(p + dn * (r * 0.96))
        if (k - 16) % 7 == 0 and k < n_pts - 10:
            fin_h = r * (0.36 + 0.16 * math.sin(u * math.pi))
            sp_root = p + dn * (r * 0.72)
            sp_mid  = p + dn * (r * 1.00 + fin_h * 0.65) - tg * (r * 0.36)
            sp_tip  = p + dn * (r * 0.96 + fin_h * 0.85) - tg * (r * 0.72)
            gilt_parts.append(create_lofted_tube(
                f"serp_fin_{k}", [sp_root, sp_mid, sp_tip],
                radius_fn=lambda s, _r=r: (_r * 0.18 * (1.0 - 0.80 * s) + 0.002, _r * 0.11 * (1.0 - 0.80 * s) + 0.0016),
                radial_segs=5, up_hint=dn,
            ))

    gilt_parts.append(create_lofted_tube(
        "serp_dorsal_gold", dorsal_pts,
        radius_fn=lambda u: 0.0085 * (0.48 + 0.58 * math.sin(u * math.pi)),
        radial_segs=5,
    ))

    # --- Bolder Fierce Ming Horned Dragon-Serpent Head (`腾蛇首`, +14% scale with lush flame ruff!) ---
    sh_b = spine_b[-1]
    target_b = g2b(0.0, 1.18, 0.97)
    fwd_b = (target_b - sh_b).normalized()
    fwd_b = (fwd_b * 0.84 + Vector((fwd_b.x, fwd_b.y, -0.14)).normalized() * 0.16).normalized()
    right_b = fwd_b.cross(Vector((0, 0, 1))).normalized()
    up_b = right_b.cross(fwd_b).normalized()

    SS = 1.14
    def _sh_pt(rx, ry_up, rfwd):
        return sh_b + right_b * (rx * SS) + up_b * (ry_up * SS) + fwd_b * (rfwd * SS)

    head_rot_mat = Matrix((
        (right_b.x, fwd_b.x, up_b.x),
        (right_b.y, fwd_b.y, up_b.y),
        (right_b.z, fwd_b.z, up_b.z),
    ))
    head_euler = head_rot_mat.to_euler('XYZ')

    sh_fuse_parts = []
    sh_fuse_parts.append(create_ellipsoid("sh_cranium", (0.092 * SS, 0.114 * SS, 0.060 * SS), loc=_sh_pt(0, 0.006, 0.044), rot=head_euler, segs=18, rings=12))
    sh_snout_pts = catmull_rom([
        _sh_pt(0, 0.014, 0.020),
        _sh_pt(0, 0.012, 0.098),
        _sh_pt(0, 0.008, 0.172),
        _sh_pt(0, 0.024, 0.215),
    ], samples_per_seg=5)
    sh_fuse_parts.append(create_lofted_tube(
        "sh_snout_loft", sh_snout_pts,
        radius_fn=lambda u: (0.068 * SS * (1.0 - 0.34 * u), 0.048 * SS * (1.0 - 0.28 * u)),
        radial_segs=14, up_hint=up_b,
        profile_fn=lambda u, th: (math.cos(th) * (1.0 + 0.14 * math.cos(th * 2.0)), math.sin(th) * (0.55 if math.sin(th) < 0 else 1.05)),
    ))
    sh_fuse_parts.append(create_ellipsoid("sh_snout_tip", (0.044 * SS, 0.034 * SS, 0.030 * SS), loc=_sh_pt(0, 0.030, 0.208), rot=head_euler, segs=12, rings=8))

    for sx in (-1, 1):
        sb_pts = catmull_rom([
            _sh_pt(sx * 0.020, 0.040, 0.148),
            _sh_pt(sx * 0.068, 0.060, 0.092),
            _sh_pt(sx * 0.096, 0.052, 0.018),
            _sh_pt(sx * 0.092, 0.036, -0.048),
        ], samples_per_seg=4)
        sh_fuse_parts.append(create_lofted_tube(f"sh_brow_{sx}", sb_pts, radius_fn=lambda u: 0.023 * SS * (0.65 + 0.52 * math.sin(u * math.pi)), radial_segs=8, up_hint=up_b))
        sh_fuse_parts.append(create_ellipsoid(f"sh_nost_{sx}", (0.024 * SS, 0.028 * SS, 0.020 * SS), loc=_sh_pt(sx * 0.030, 0.024, 0.188), rot=head_euler, segs=10, rings=6))
        sh_fuse_parts.append(create_ellipsoid(f"sh_cheek_{sx}", (0.040 * SS, 0.050 * SS, 0.030 * SS), loc=_sh_pt(sx * 0.070, 0.000, 0.055), rot=head_euler, segs=10, rings=6))

    sh_fused = _voxel_fuse(sh_fuse_parts, "sh_head_fused", voxel_size=0.0074, smooth_iters=3, smooth_factor=0.42, decimate_ratio=0.26)
    _tag_vmeta(sh_fused, crev=0.16, gold=0.22, role=0.0)
    parts.append(sh_fused)

    sjaw_pts = catmull_rom([
        _sh_pt(0, -0.020, 0.022),
        _sh_pt(0, -0.066, 0.108),
        _sh_pt(0, -0.074, 0.188),
    ], samples_per_seg=4)
    sjaw = create_lofted_tube("sh_jaw_loft", sjaw_pts, radius_fn=lambda u: (0.052 * SS * (1.0 - 0.36 * u), 0.023 * SS * (1.0 - 0.24 * u)), radial_segs=10, up_hint=up_b)
    _tag_vmeta(sjaw, crev=0.14, gold=0.45, role=0.6)
    parts.append(sjaw)

    # Lush 5-lock swept Ming cheek & crown flame-mane ruff on serpent head (just like `ref_01_xuanwu`!)
    for sx in (-1, 1):
        for fi in range(5):
            y_f = -0.034 + fi * 0.020
            z_f = 0.068 - fi * 0.020
            cf_pts = catmull_rom([
                _sh_pt(sx * 0.070, y_f, z_f),
                _sh_pt(sx * (0.124 + (fi % 2) * 0.012), y_f + 0.008, z_f - 0.080),
                _sh_pt(sx * (0.102 + (fi % 2) * 0.008), y_f + 0.032, z_f - 0.158),
            ], samples_per_seg=4)
            cf = create_lofted_tube(
                f"sh_cheekfin_{sx}_{fi}", cf_pts,
                radius_fn=lambda u: 0.020 * SS * (1.0 - 0.78 * u) + 0.003,
                radial_segs=6, up_hint=up_b,
            )
            _tag_vmeta(cf, crev=0.10, gold=0.58, role=0.5)
            parts.append(cf)

        hr = create_ellipsoid(f"sh_horn_ring_{sx}", (0.024 * SS, 0.024 * SS, 0.016 * SS), loc=_sh_pt(sx * 0.044, 0.046, 0.016), rot=head_euler, segs=8, rings=6)
        _tag_vmeta(hr, crev=0.12, gold=0.50, role=0.5)
        parts.append(hr)
        h_pts = catmull_rom([
            _sh_pt(sx * 0.044, 0.046, 0.016),
            _sh_pt(sx * 0.088, 0.112, -0.082),
            _sh_pt(sx * 0.104, 0.168, -0.186),
        ], samples_per_seg=5)
        gilt_parts.append(create_lofted_tube(f"sh_horn_{sx}", h_pts, radius_fn=lambda u: 0.0165 * SS * (1.0 - 0.78 * u) + 0.0024, radial_segs=6, up_hint=up_b))
        gilt_parts.append(create_ellipsoid(f"sh_eye_{sx}", (0.021 * SS, 0.021 * SS, 0.021 * SS), loc=_sh_pt(sx * 0.060, 0.024, 0.102), segs=10, rings=6))
        gilt_parts.append(create_lofted_tube(
            f"sh_fang_{sx}",
            [_sh_pt(sx * 0.034, -0.005, 0.172), _sh_pt(sx * 0.032, -0.048, 0.162)],
            radius_fn=lambda u: 0.0076 * SS * (1.0 - 0.80 * u) + 0.0012, radial_segs=5, up_hint=up_b,
        ))
        for ti in range(3):
            tz = 0.140 - ti * 0.028
            gilt_parts.append(create_lofted_tube(
                f"sh_tooth_{sx}_{ti}",
                [_sh_pt(sx * 0.036, -0.060 + ti * 0.008, tz), _sh_pt(sx * 0.034, -0.038 + ti * 0.008, tz)],
                radius_fn=lambda u: 0.0048 * SS * (1.0 - 0.80 * u) + 0.0008, radial_segs=5, up_hint=up_b,
            ))

    t_mid = _sh_pt(0.0, -0.034, 0.258)
    gilt_parts.append(create_lofted_tube(
        "sh_tongue_0",
        [_sh_pt(0.0, -0.024, 0.150), _sh_pt(0.0, -0.026, 0.205), t_mid],
        radius_fn=lambda u: 0.0058 * SS * (1.0 - 0.25 * u), radial_segs=5, up_hint=up_b,
    ))
    for sx in (-1, 1):
        gilt_parts.append(create_lofted_tube(
            f"sh_tongue_{sx}",
            [t_mid, _sh_pt(sx * 0.028, -0.048, 0.314)],
            radius_fn=lambda u: 0.0042 * SS * (1.0 - 0.65 * u) + 0.0009, radial_segs=5, up_hint=up_b,
        ))

    serp = join_objects(parts, "Serpent_Coil", smooth=True)
    bm_chk = bmesh.new()
    bm_chk.from_mesh(serp.data)
    bmesh.ops.recalc_face_normals(bm_chk, faces=bm_chk.faces)
    bm_chk.to_mesh(serp.data)
    bm_chk.free()
    serp.data.update()

    return serp, gilt_parts


# ==============================================================================
# 5. MAIN BUILD, UNIFIED MUSEUM VERDIGRIS-BRONZE-GOLD PATINA BAKING & EXPORT
# ==============================================================================

def main():
    clear_scene()

    plinth, clouds, brass_plinth = build_museum_plinth_and_clouds()
    carapace, gilt_shell = build_imperial_carapace()
    tort_body, gilt_body = build_dragon_tortoise_body()
    serpent, gilt_serp = build_imperial_coiled_serpent(
        carapace, tort_body, clouds, brass_plinth + gilt_shell + gilt_body
    )

    gilt_accents = join_objects(brass_plinth + gilt_shell + gilt_body + gilt_serp, "Gilt_Accents", smooth=None)
    _clean_mesh_topology(gilt_accents, merge_dist=0.0002)

    all_objs = [plinth, clouds, carapace, tort_body, serpent, gilt_accents]

    # Extract & strip temporary `_vmeta` attributes so GLB exports strictly clean attributes!
    carapace_meta = _read_and_strip_vmeta(carapace)
    body_meta     = _read_and_strip_vmeta(tort_body)
    serp_meta     = _read_and_strip_vmeta(serpent)

    for o in all_objs:
        _apply_triplanar_uv(o, scale=2.0)

    print("Computing 36-ray BVH raytraced AO + unified Palace Museum verdigris-bronze patina (v6)...")
    bvh = build_scene_bvh(all_objs)

    # --------------------------------------------------------------------------
    # UNIFIED PALACE MUSEUM ANTIQUE BRONZE + MALACHITE VERDIGRIS + WARM GOLD PALETTE
    # (Directly calibrated against `ref_01_xuanwu_1797234634336.jpg`!)
    # --------------------------------------------------------------------------
    C_WOOD_DEEP  = np.array([0.085, 0.065, 0.055])   # Deep carved aged dark walnut-ebony shadows
    C_WOOD_MID   = np.array([0.165, 0.125, 0.102])   # Rich weathered Ming dark rosewood/ebony grain
    C_WOOD_EDGE  = np.array([0.255, 0.200, 0.160])   # Subtle hand-rubbed molding highlight

    C_BRZ_SHADOW = np.array([0.075, 0.105, 0.095])   # Deep oxidized bronze-teal shadow
    C_BRZ_DARK   = np.array([0.205, 0.215, 0.175])   # Aged dark Ming antique bronze base (`暗古青铜`)
    C_VERD_DUSTY = np.array([0.215, 0.415, 0.345])   # Dusty museum malachite-verdigris patina (`石绿铜锈`)
    C_VERD_DEEP  = np.array([0.115, 0.275, 0.235])   # Deep mineral verdigris inside crevices & wave hollows
    C_GOLD_WARM  = np.array([0.675, 0.575, 0.335])   # Warm hand-burnished antique brass-gold highlights (`古鎏金`)
    C_GOLD_BELLY = np.array([0.715, 0.615, 0.360])   # Luminous warm antique gold for throat & serpent belly plates!
    C_GILT_PURE  = np.array([0.840, 0.720, 0.395])   # Museum aged imperial fire-gilding (`永乐古金`)

    def col_plinth(pos, nrm, ao, curv, uv0):
        edge = max(0.0, curv - 0.515) * 1.6
        up = max(0.0, min(1.0, nrm.z * 0.5 + 0.5))
        base = C_WOOD_DEEP * (1.0 - up * 0.45) + C_WOOD_MID * (up * 0.45)
        c = base * (0.62 + 0.38 * ao) + (C_WOOD_EDGE - base) * min(0.65, edge)
        return tuple(np.clip(c, 0.04, 0.90))

    def col_clouds(pos, nrm, ao, curv, uv0):
        # Dramatic Ming `海水江崖` waves matching `ref_01_xuanwu`:
        # Deep dusty malachite-verdigris wave hollows + aged dark bronze wave walls + warm burnished bronze crests!
        hi = max(0.0, curv - 0.505) * 2.2
        trough = min(0.82, max(0.0, 0.50 - curv) * 2.2 + max(0.0, 0.68 - ao) * 1.15)
        up = max(0.0, min(1.0, nrm.z * 0.5 + 0.5))
        base = C_BRZ_SHADOW * (1.0 - up * 0.55) + C_BRZ_DARK * (up * 0.55)
        # Dusty malachite patina coats the wave troughs and mid-slopes organically!
        base = base * (1.0 - trough * 0.62) + C_VERD_DUSTY * (trough * 0.44) + C_VERD_DEEP * (trough * 0.18)
        c = base * (0.48 + 0.52 * ao)
        # Warm antique bronze-brass wear along every sharp wave crest & Ruyi cloud spiral!
        w_hi = min(0.76, hi) * (0.45 + 0.55 * ao)
        c = c * (1.0 - w_hi) + C_GOLD_WARM * w_hi
        return tuple(np.clip(c, 0.05, 0.90))

    car_idx = [0]
    def col_carapace(pos, nrm, ao, curv, uv0):
        vi = car_idx[0]
        car_idx[0] += 1
        groove_v, fillet_hi, _rim = carapace_meta[vi] if vi < len(carapace_meta) else (0.0, 0.0, 0.0)
        # Unified museum verdigris-bronze shell: dusty malachite settles in EVERY V-groove & terrace step,
        # while raised hexagonal fillets, dorsal keel & scute bosses glow in warm hand-burnished antique brass!
        crev = min(0.88, groove_v * 0.78 + max(0.0, 0.64 - ao) * 0.95 + max(0.0, 0.48 - curv) * 1.3)
        base = C_BRZ_DARK * 0.68 + C_VERD_DUSTY * 0.32
        c = base * (0.50 + 0.50 * ao)
        # Dusty mineral malachite-verdigris packed cleanly into the hexagonal grooves & notches!
        c = c * (1.0 - crev * 0.78) + (C_VERD_DUSTY * 0.58 + C_BRZ_SHADOW * 0.42) * (crev * 0.78)
        w_gold = min(0.76, fillet_hi * 0.64 + max(0.0, curv - 0.52) * 1.6) * (1.0 - groove_v * 0.85)
        c = c * (1.0 - w_gold) + C_GOLD_WARM * w_gold
        return tuple(np.clip(c, 0.05, 0.92))

    body_idx = [0]
    def col_body(pos, nrm, ao, curv, uv0):
        vi = body_idx[0]
        body_idx[0] += 1
        sc_crev, gold_tag, role_v = body_meta[vi] if vi < len(body_meta) else (0.0, 0.0, 0.0)
        if role_v > 0.75:
            # Broad ventral neck throat plates, elbow flame guards & tail plumes -> warm antique brushed gold-brass!
            crev = min(0.72, max(0.0, 0.60 - ao) * 1.35 + max(0.0, 0.48 - curv) * 1.5)
            c = C_GOLD_BELLY * (0.56 + 0.44 * ao)
            c = c * (1.0 - crev * 0.65) + C_VERD_DEEP * (crev * 0.65)
            c = c + (C_GILT_PURE - c) * min(0.45, max(0.0, curv - 0.52) * 1.4)
        else:
            # Scaly dragon legs, neck flanks, head & sunburst mane:
            # Deep oxidized bronze infused with dusty malachite-verdigris in every scale seam + warm gold highlights!
            crev = min(0.85, sc_crev * 0.75 + max(0.0, 0.62 - ao) * 1.15 + max(0.0, 0.48 - curv) * 1.4)
            base = C_BRZ_DARK * 0.58 + C_VERD_DUSTY * 0.42
            c = base * (0.50 + 0.50 * ao)
            c = c * (1.0 - crev * 0.72) + (C_VERD_DEEP * 0.55 + C_BRZ_SHADOW * 0.45) * (crev * 0.72)
            w_gold = min(0.74, gold_tag * 0.60 + max(0.0, curv - 0.515) * 1.65) * (1.0 - sc_crev * 0.80)
            c = c * (1.0 - w_gold) + C_GOLD_WARM * w_gold
        return tuple(np.clip(c, 0.05, 0.92))

    serp_idx = [0]
    def col_serpent(pos, nrm, ao, curv, uv0):
        vi = serp_idx[0]
        serp_idx[0] += 1
        sc_crev, sc_hi, belly_m = serp_meta[vi] if vi < len(serp_meta) else (0.0, 0.0, 0.0)
        if belly_m > 0.35:
            # Signature `ref_01_xuanwu` warm antique-gold segmented transverse ventral belly plates (`鎏金蛇腹甲`)!
            b_mix = min(1.0, (belly_m - 0.35) / 0.35)
            crev = min(0.84, sc_crev * 0.80 + max(0.0, 0.58 - ao) * 0.90)
            base_g = C_VERD_DUSTY * (1.0 - b_mix) + C_GOLD_BELLY * b_mix
            c = base_g * (0.56 + 0.44 * ao)
            c = c * (1.0 - crev * 0.76) + C_BRZ_SHADOW * (crev * 0.76)
            hi = min(0.45, sc_hi * 0.35 + max(0.0, curv - 0.52) * 1.2) * (1.0 - sc_crev * 0.90)
            c = c * (1.0 - hi) + C_GILT_PURE * hi
        else:
            # Dusty museum malachite-verdigris diamond-scaled dorsal serpent harmonizing with the bronze tortoise!
            crev = min(0.85, sc_crev * 0.78 + max(0.0, 0.60 - ao) * 1.0)
            base = C_VERD_DUSTY * 0.72 + C_BRZ_DARK * 0.28
            c = base * (0.52 + 0.48 * ao)
            c = c * (1.0 - crev * 0.75) + (C_BRZ_SHADOW * 0.60 + C_VERD_DEEP * 0.40) * (crev * 0.75)
            hi = min(0.55, sc_hi * 0.42 + max(0.0, curv - 0.52) * 1.4) * (1.0 - sc_crev * 0.88)
            c = c * (1.0 - hi) + C_GOLD_WARM * hi
        return tuple(np.clip(c, 0.05, 0.92))

    def col_gilt(pos, nrm, ao, curv, uv0):
        edge = max(0.0, curv - 0.51) * 0.75
        c = C_GILT_PURE * (0.70 + 0.30 * ao) + np.array([0.06, 0.05, 0.02]) * min(1.0, edge)
        return tuple(np.clip(c, 0.26, 0.96))

    # Matte-Satin Palace Museum Cast-Bronze PBR Calibration (ZERO glossy plastic caramel/hose look!):
    specs = [
        (plinth,       col_plinth,   make_vcol_pbr_material("MAT_VX_Plinth",   roughness=0.44, metallic=0.08, coat=0.22, coat_roughness=0.30)),
        (clouds,       col_clouds,   make_vcol_pbr_material("MAT_VX_Clouds",   roughness=0.45, metallic=0.66, coat=0.05, bump_scale=46.0, bump_strength=0.055)),
        (carapace,     col_carapace, make_vcol_pbr_material("MAT_VX_Carapace", roughness=0.43, metallic=0.68, coat=0.06, bump_scale=64.0, bump_strength=0.065)),
        (tort_body,    col_body,     make_vcol_pbr_material("MAT_VX_Body",     roughness=0.43, metallic=0.68, coat=0.06, bump_scale=56.0, bump_strength=0.06)),
        (serpent,      col_serpent,  make_vcol_pbr_material("MAT_VX_Serpent",  roughness=0.41, metallic=0.66, coat=0.06, bump_scale=68.0, bump_strength=0.065)),
        (gilt_accents, col_gilt,     make_vcol_pbr_material("MAT_VX_Gilt",     roughness=0.26, metallic=0.90, coat=0.14)),
    ]

    for o, cfn, mat in specs:
        ao, curv = compute_vertex_ao_and_curvature(o, scene_bvh=bvh, ao_dist=0.42, n_rays=36)
        write_vcol_and_uv1(o, cfn, ao_arr=ao, curv_arr=curv)
        assign_material(o, mat)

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
    min_y_all = min(b2g(o.matrix_world @ v.co).y for o in all_objs for v in o.data.vertices)
    print(
        f"[VITRINE FIT CHECK] size_g=({size_g.x:.3f}, {size_g.y:.3f}, {size_g.z:.3f}) "
        f"center_g=({center_g.x:.3f}, {center_g.y:.3f}, {center_g.z:.3f}) s={s_vitrine:.4f} "
        f"Plinth_max_R={pl_max_r:.4f} (limit < 1.120) Plinth_Z_offset={pl_cz_shifted:+.4f} "
        f"min_Y={min_y_all:.4f}"
    )
    for o in all_objs:
        n_tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
        print(f"  [MESH] {o.name:20s}: {n_tris:6d} tris, {len(o.data.vertices):6d} verts")

    out_base = os.path.join(OUT_DIR, "vitrine_xuanwu")
    export_all_formats(all_objs, out_base, export_stl=False, save_blend=True)

    render_4angle_sheet(
        all_objs,
        os.path.join(RENDER_DIR, "preview_vitrine_xuanwu.png"),
        title="01 Vitrine Xuanwu · Ming Yongle Palace Bronze v6.1",
        samples=44,
        angles=[
            ("Hero 3/4", -36, 17, 2.58),
            ("Side Profile", -82, 13, 2.60),
            ("Front Face-Off", 10, 12, 2.64),
            ("Rear Crown & Dipper", 142, 31, 2.58),
        ],
    )


if __name__ == "__main__":
    main()
