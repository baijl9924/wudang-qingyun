#!/usr/bin/env python3
"""
Vitrine Luxury Exhibit #01 (Epilogue Collector Edition ONLY):
天柱玄武 · 水火既济镇山塑 (Ming Imperial Yongle Bronze Xuanwu Museum Collectible)

Dedicated museum-grade sculpture for `wudang-figurines.json` -> `/models/vitrine_xuanwu.glb`
(does NOT alter Act 4's sky cloud-apparition `wudang_xuanwu.glb`!).

Art Direction (Palace Museum / Wudang Golden Hall Bronze Collectible):
- Stepped octagonal Ming Sumeru ebony/slate exhibition base (`Plinth_Base`) with
  gleaming recessed gilded key-fret brass border (`Plinth_Brass`).
- Layered sculptural cast-bronze Ruyi auspicious clouds (`Cloud_Throne`) cradling the tortoise.
- Individually beveled 3D plated imperial tortoise carapace (`Tortoise_Carapace`):
  13 raised central/lateral hexagonal scute armor plates with stepped growth bevels +
  24 marginal skirt scutes + crisp gilded Big Dipper / Bagua crown inlay (`Gilt_Accents`).
- Muscular dragon-headed tortoise (`Tortoise_Body_Head`) with sculpted brow crests,
  curved antler horns, flared snout, flowing cheek mane, jeweled eyes, and clawed armored legs
  gripping tightly into the bronze cloud bed (ZERO balloon-sausage limbs!).
- Sleek, tautly coiled horned serpent (`Serpent_Coil`) with crisp overlapping 3D scale rings,
  tapered tail, raised gilded dorsal ridge spine (`Gilt_Accents`), rearing in dramatic S-curve
  face-off tension against the dragon-tortoise head (ZERO bloated garden-hose tubing!).
"""
import math
import os
import sys
import numpy as np
import bpy
import bmesh
from mathutils import Vector, Matrix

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
    create_ellipsoid,
    create_ruyi_cloud_scroll,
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


def _shell_dome_point(gx, gz):
    """Exact Ming imperial tortoise carapace dome surface in glTF space (centered at (0, 0.30, -0.02))."""
    rx, rz, ry = 0.72, 0.90, 0.44
    nx = gx / rx
    nz = (gz + 0.02) / rz
    r2 = nx * nx + nz * nz
    if r2 >= 1.0:
        return Vector((gx, 0.30, gz)), Vector((nx, 0.25, nz)).normalized()
    # Slightly vaulted ridge crest along spine (nx≈0) like real Ming bronze Xuanwu!
    dome = math.sqrt(max(0.0, 1.0 - r2)) ** 0.78
    ridge = 0.032 * math.exp(-((nx / 0.26) ** 2)) * (1.0 - nz * nz * 0.5)
    gy = 0.30 + ry * dome + ridge
    # Analytical outward normal estimate
    eps = 0.015
    def _h(x, z):
        u, v = x / rx, (z + 0.02) / rz
        rr = min(0.999, u * u + v * v)
        return 0.30 + ry * (max(0.0, 1.0 - rr) ** 0.78) + 0.032 * math.exp(-((u / 0.26) ** 2)) * (1.0 - v * v * 0.5)
    dhdx = (_h(gx + eps, gz) - _h(gx - eps, gz)) / (2 * eps)
    dhdz = (_h(gx, gz + eps) - _h(gx, gz - eps)) / (2 * eps)
    nrm = Vector((-dhdx, 1.0, -dhdz)).normalized()
    return Vector((gx, gy, gz)), nrm


def _create_stepped_scute_plate(name, center_xz, radius_x, radius_z, n_sides=6, rot_rad=0.0, height=0.042):
    """
    Create a crisp 3-tier stepped hexagonal/pentagonal carapace armor plate conformed directly
    to _shell_dome_point(gx, gz) — real sculpted Ming bronze relief plates with deep bevel shadows!
    """
    cx, cz = center_xz
    bm = bmesh.new()
    tiers = [
        (1.00, -0.008),  # Base embedded in under-shell
        (0.94, height * 0.46),  # Outer bevel rim
        (0.70, height * 0.80),  # Middle growth step
        (0.42, height * 1.00),  # Crown terrace
    ]
    rings = []
    for scale, lift in tiers:
        ring = []
        for k in range(n_sides):
            a = rot_rad + (2.0 * math.pi * k) / n_sides
            gx = cx + math.cos(a) * radius_x * scale
            gz = cz + math.sin(a) * radius_z * scale
            gp, gn = _shell_dome_point(gx, gz)
            ring.append(bm.verts.new(g2b(gp + gn * lift)))
        rings.append(ring)

    # Center crown apex
    cp, cn = _shell_dome_point(cx, cz)
    c_apex = bm.verts.new(g2b(cp + cn * (height * 1.08)))

    for ti in range(len(tiers) - 1):
        r0, r1 = rings[ti], rings[ti + 1]
        for k in range(n_sides):
            kn = (k + 1) % n_sides
            bm.faces.new((r0[k], r0[kn], r1[kn], r1[k]))
    top_r = rings[-1]
    for k in range(n_sides):
        bm.faces.new((top_r[k], top_r[(k + 1) % n_sides], c_apex))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    set_smooth(obj, False)  # Crisp stepped architectural bronze facets!
    return obj


def build_museum_plinth_and_clouds():
    """Stepped octagonal ebony Sumeru pedestal + inlaid brass trim + sculpted bronze cloud throne."""
    plinth_parts = []
    brass_parts = []

    # Stepped elongated octagonal Ming Sumeru gallery plinth (fits elliptical tortoise footprint!)
    def _oct_slab(name, rx, rz, y0, y1, bev_w=0.014):
        bm = bmesh.new()
        top_v, bot_v = [], []
        for k in range(8):
            a = math.radians(22.5 + 45 * k)
            x, z = math.cos(a) * rx, math.sin(a) * rz
            bot_v.append(bm.verts.new(g2b(x, y0, z)))
            top_v.append(bm.verts.new(g2b(x, y1, z)))
        bm.faces.new(top_v)
        bm.faces.new(list(reversed(bot_v)))
        for k in range(8):
            kn = (k + 1) % 8
            bm.faces.new((bot_v[k], bot_v[kn], top_v[kn], top_v[k]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        mesh = bpy.data.meshes.new(f"{name}_Mesh")
        bm.to_mesh(mesh)
        bm.free()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        _bevel_apply(obj, width=bev_w, segments=2)
        set_smooth(obj, False)
        return obj

    plinth_parts.append(_oct_slab("plinth_foot", 1.24, 1.38, 0.00, 0.075, 0.012))
    plinth_parts.append(_oct_slab("plinth_waist", 1.12, 1.25, 0.070, 0.135, 0.010))
    plinth_parts.append(_oct_slab("plinth_deck", 1.18, 1.32, 0.130, 0.195, 0.014))

    # Gleaming brushed-brass octagonal trim bands & corner brackets
    for y_ring, rx, rz, r_tube in [(0.076, 1.15, 1.28, 0.010), (0.196, 1.15, 1.28, 0.013)]:
        pts = []
        for k in range(9):
            a = math.radians(22.5 + 45 * (k % 8))
            pts.append(g2b(math.cos(a) * rx, y_ring, math.sin(a) * rz))
        brass_parts.append(create_lofted_tube(f"plinth_brass_{y_ring:.2f}", pts, radius_fn=lambda u, r=r_tube: r, radial_segs=10))

    # Front brushed-brass museum inscription plaque on plinth face
    bm_p = bmesh.new()
    bmesh.ops.create_cube(bm_p, size=1.0)
    m_p = bpy.data.meshes.new("plinth_plaque_mesh")
    bm_p.to_mesh(m_p)
    bm_p.free()
    plaque = bpy.data.objects.new("plinth_plaque", m_p)
    bpy.context.scene.collection.objects.link(plaque)
    plaque.scale = (0.36, 0.025, 0.072)
    plaque.location = g2b(0.0, 0.105, 1.19)
    bpy.ops.object.select_all(action='DESELECT')
    plaque.select_set(True)
    bpy.context.view_layer.objects.active = plaque
    bpy.ops.object.transform_apply(scale=True)
    _bevel_apply(plaque, width=0.006, segments=2)
    brass_parts.append(plaque)

    # Sculptural Ming bronze Ruyi cloud bed resting squarely on plinth deck (y=0.195..0.34)
    cloud_parts = []
    # Smooth sculpted wave-cloud cushion core
    cloud_parts.append(create_ellipsoid("cloud_cushion", (0.98, 1.10, 0.11), loc=g2b(0.0, 0.23, -0.02), segs=36, rings=16))
    # 10 dynamic layered Ruyi cloud scrolls radiating around the perimeter (tightly composed!)
    cloud_specs = [
        (0.0, 0.25, 0.96, 0.0, 0.44),
        (-0.62, 0.25, 0.78, -0.65, 0.40),
        (0.62, 0.25, 0.78, 0.65, 0.40),
        (-0.92, 0.24, 0.16, -1.45, 0.42),
        (0.92, 0.24, 0.16, 1.45, 0.42),
        (-0.84, 0.25, -0.56, -2.25, 0.40),
        (0.84, 0.25, -0.56, 2.25, 0.40),
        (-0.42, 0.25, -0.98, -2.75, 0.38),
        (0.42, 0.25, -0.98, 2.75, 0.38),
        (0.0, 0.26, -1.04, 3.14, 0.42),
    ]
    for i, (cx, cy, cz, yaw, sc) in enumerate(cloud_specs):
        c_obj = create_ruyi_cloud_scroll(f"cloud_scroll_{i}", scale=sc, height=0.072, loc=g2b(cx, cy, cz), rot=(0.0, 0.0, yaw))
        cloud_parts.append(c_obj)

    plinth = join_objects(plinth_parts, "Plinth_Base", smooth=False)
    clouds = join_objects(cloud_parts, "Cloud_Throne", smooth=True)
    # Decimate dense Ruyi cloud throne (~46.5k -> ~10k tris) for rapid WebGL/vitrine loading with zero silhouette loss!
    dec_c = clouds.modifiers.new("DecimateCloud", 'DECIMATE')
    dec_c.ratio = 0.22
    bpy.ops.object.select_all(action='DESELECT')
    clouds.select_set(True)
    bpy.context.view_layer.objects.active = clouds
    bpy.ops.object.modifier_apply(modifier=dec_c.name)
    return plinth, clouds, brass_parts


def build_imperial_carapace():
    """
    True Ming architectural bronze tortoise shell (`Tortoise_Carapace`) +
    gilded crown filigree & Big Dipper constellations (`gilt_parts`).
    """
    shell_parts = []
    gilt_parts = []

    # 1. Dark recessed under-shell dome & beveled plastron belly rim (provides deep groove shadows!)
    bm = bmesh.new()
    nu, nv = 48, 24
    rings = []
    for iv in range(nv + 1):
        v = iv / nv  # 0 = apex, 1 = rim
        rad_f = math.sin(v * math.pi * 0.5)
        ring = []
        for iu in range(nu):
            a = (2.0 * math.pi * iu) / nu
            gx = math.cos(a) * 0.73 * rad_f
            gz = -0.02 + math.sin(a) * 0.91 * rad_f
            gp, gn = _shell_dome_point(gx, gz)
            ring.append(bm.verts.new(g2b(gp - gn * 0.006)))
        rings.append(ring)
    for iv in range(nv):
        for iu in range(nu):
            iun = (iu + 1) % nu
            bm.faces.new((rings[iv][iu], rings[iv + 1][iu], rings[iv + 1][iun], rings[iv][iun]))
    # Solid bottom cap
    c_bot = bm.verts.new(g2b(0.0, 0.27, -0.02))
    for iu in range(nu):
        bm.faces.new((rings[nv][(iu + 1) % nu], rings[nv][iu], c_bot))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    m_under = bpy.data.meshes.new("under_shell_mesh")
    bm.to_mesh(m_under)
    bm.free()
    under = bpy.data.objects.new("under_shell", m_under)
    bpy.context.scene.collection.objects.link(under)
    set_smooth(under, True)
    shell_parts.append(under)

    # 2. 5 Central Vertebral Hexagonal Armor Scutes (五块脊甲) along spine z = +0.58 .. -0.62
    for i, (cz, rx, rz, h) in enumerate([
        (0.55, 0.19, 0.16, 0.044),
        (0.27, 0.23, 0.17, 0.052),
        (-0.02, 0.25, 0.18, 0.056),
        (-0.31, 0.22, 0.17, 0.050),
        (-0.58, 0.17, 0.15, 0.042),
    ]):
        shell_parts.append(_create_stepped_scute_plate(f"scute_spine_{i}", (0.0, cz), rx, rz, n_sides=6, rot_rad=math.radians(30), height=h))

    # 3. 8 Lateral Costal Scute Armor Plates (左右各四块肋甲) interlocking seamlessly with spine plates!
    for sx in (-1, 1):
        for i, (cx, cz, rx, rz, h) in enumerate([
            (0.39, 0.40, 0.20, 0.19, 0.042),
            (0.46, 0.12, 0.22, 0.20, 0.046),
            (0.45, -0.17, 0.21, 0.20, 0.045),
            (0.36, -0.45, 0.18, 0.18, 0.040),
        ]):
            shell_parts.append(_create_stepped_scute_plate(f"scute_lat_{sx}_{i}", (sx * cx, cz), rx, rz, n_sides=6, rot_rad=0.0, height=h))

    # 4. 20 Sculpted Marginal Skirt Plates (二十缘甲 — crisp upturned Ming armored skirt!)
    n_marg = 20
    for k in range(n_marg):
        a = (2.0 * math.pi * k) / n_marg
        mx = math.cos(a) * 0.72
        mz = -0.02 + math.sin(a) * 0.90
        # Sculpted trapezoidal marginal plate flaring gently outward
        p_in = Vector((math.cos(a) * 0.65, 0.34, -0.02 + math.sin(a) * 0.82))
        p_out = Vector((math.cos(a) * 0.79, 0.295, -0.02 + math.sin(a) * 0.98))
        tan = Vector((-math.sin(a), 0.0, math.cos(a))).normalized()
        w_in, w_out = 0.088, 0.105
        bm_m = bmesh.new()
        v_bot = [
            bm_m.verts.new(g2b(p_in - tan * w_in - Vector((0, 0.032, 0)))),
            bm_m.verts.new(g2b(p_out - tan * w_out - Vector((0, 0.022, 0)))),
            bm_m.verts.new(g2b(p_out + tan * w_out - Vector((0, 0.022, 0)))),
            bm_m.verts.new(g2b(p_in + tan * w_in - Vector((0, 0.032, 0)))),
        ]
        v_top = [
            bm_m.verts.new(g2b(p_in - tan * (w_in * 0.88) + Vector((0, 0.026, 0)))),
            bm_m.verts.new(g2b(p_out - tan * (w_out * 0.86) + Vector((0, 0.018, 0)))),
            bm_m.verts.new(g2b(p_out + tan * (w_out * 0.86) + Vector((0, 0.018, 0)))),
            bm_m.verts.new(g2b(p_in + tan * (w_in * 0.88) + Vector((0, 0.026, 0)))),
        ]
        bm_m.faces.new(v_top)
        bm_m.faces.new(list(reversed(v_bot)))
        for idx in range(4):
            inext = (idx + 1) % 4
            bm_m.faces.new((v_bot[idx], v_bot[inext], v_top[inext], v_top[idx]))
        bmesh.ops.recalc_face_normals(bm_m, faces=bm_m.faces)
        mm = bpy.data.meshes.new(f"marg_{k}_mesh")
        bm_m.to_mesh(mm)
        bm_m.free()
        mo = bpy.data.objects.new(f"marg_{k}", mm)
        bpy.context.scene.collection.objects.link(mo)
        set_smooth(mo, False)
        shell_parts.append(mo)

    # 5. Gleaming Gilded Spine Ridge Filigree + Big Dipper 7-Star Bosses (`北斗七星鎏金嵌饰`) on Carapace!
    # Raised golden spine crest running cleanly over the 5 central scutes
    spine_pts = []
    for k in range(25):
        gz = 0.62 - (k / 24.0) * 1.24
        gp, gn = _shell_dome_point(0.0, gz)
        spine_pts.append(g2b(gp + gn * 0.058))
    gilt_parts.append(create_lofted_tube("gilt_spine_ridge", spine_pts, radius_fn=lambda u: 0.014 * (0.65 + 0.55 * math.sin(u * math.pi)), radial_segs=8))

    # Gilded marginal perimeter fillet wire catching dramatic rim highlights
    rim_pts = []
    for k in range(49):
        a = (2.0 * math.pi * k) / 48.0
        rim_pts.append(g2b(math.cos(a) * 0.785, 0.305, -0.02 + math.sin(a) * 0.975))
    gilt_parts.append(create_lofted_tube("gilt_shell_rim", rim_pts, radius_fn=lambda u: 0.011, radial_segs=8))

    # 7 gilded boss stars (北斗七星) studded cleanly along the crown scutes
    dipper_xz = [(-0.08, 0.44), (0.08, 0.38), (0.11, 0.22), (-0.04, 0.16), (-0.08, -0.02), (-0.02, -0.22), (0.09, -0.40)]
    dipper_3d = []
    for si, (dx, dz) in enumerate(dipper_xz):
        gp, gn = _shell_dome_point(dx, dz)
        p3 = g2b(gp + gn * 0.062)
        dipper_3d.append(p3)
        gilt_parts.append(create_ellipsoid(f"dipper_star_{si}", (0.022, 0.022, 0.016), loc=p3, segs=12, rings=8))
    gilt_parts.append(create_lofted_tube("dipper_link", dipper_3d, radius_fn=lambda u: 0.006, radial_segs=6))

    # Join keeping smooth shading on under_shell & crisp faceted bevels on armor plates!
    bpy.ops.object.select_all(action='DESELECT')
    for o in shell_parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = shell_parts[0]
    bpy.ops.object.join()
    carapace = bpy.context.active_object
    carapace.name = "Tortoise_Carapace"
    return carapace, gilt_parts


def build_dragon_tortoise_body():
    """
    Regal Ming Bronze Dragon-Tortoise Head, Neck, Muscular Armored Clawed Legs & Curled Tail
    (`Tortoise_Body_Head`) + gilded horns/eyes/claw accents (`gilt_parts`).
    """
    parts = []
    gilt_parts = []

    # 1. Noble S-curved scaled neck emerging proudly from front carapace arch
    neck_pts = catmull_rom([
        g2b(0.0, 0.38, 0.62),
        g2b(0.0, 0.46, 0.88),
        g2b(0.0, 0.66, 1.06),
        g2b(0.0, 0.86, 1.12),
        g2b(0.0, 0.94, 1.18),
    ], samples_per_seg=8)

    def _neck_prof(u, th):
        # Armored ventral throat plates + dorsal ridge
        rx = 1.0 + 0.08 * math.cos(th * 6.0)
        ry = 1.10 + 0.10 * max(0.0, math.sin(th))
        return (math.cos(th) * rx, math.sin(th) * ry)

    parts.append(create_lofted_tube("tort_neck", neck_pts, radius_fn=lambda u: 0.185 * (1.0 - 0.34 * u), radial_segs=20, profile_fn=_neck_prof))

    # Sculpted neck armor rings (ventral pleats)
    for k in range(7):
        t = 0.18 + k * 0.11
        idx = min(len(neck_pts) - 2, int(t * (len(neck_pts) - 1)))
        p = neck_pts[idx]
        r = 0.185 * (1.0 - 0.34 * t) * 1.04
        ring_pts = []
        for j in range(17):
            ang = math.radians(-160 + 320 * (j / 16.0))
            ring_pts.append(p + Vector((math.sin(ang) * r, -math.cos(ang) * r * 0.72, -math.cos(ang) * r * 0.45)))
        parts.append(create_lofted_tube(f"neck_plate_{k}", ring_pts, radius_fn=lambda u: 0.015, radial_segs=8))

    # 2. Fierce Ming Imperial Dragon-Tortoise Head (sculpted cranium, snout bridge, jaws, brow ridges, mane)
    hc = Vector((0.0, 0.96, 1.24))
    parts.append(create_ellipsoid("dh_cranium", (0.155, 0.165, 0.135), loc=g2b(hc), segs=24, rings=16))
    parts.append(create_ellipsoid("dh_snout", (0.115, 0.145, 0.082), loc=g2b(hc + Vector((0, -0.015, 0.18))), segs=20, rings=14))
    parts.append(create_ellipsoid("dh_nose_lip", (0.128, 0.078, 0.070), loc=g2b(hc + Vector((0, 0.015, 0.285))), segs=18, rings=12))
    # Lower jaw slightly open in noble roar!
    parts.append(create_ellipsoid("dh_jaw", (0.098, 0.145, 0.052), loc=g2b(hc + Vector((0, -0.105, 0.16))), rot=(0.24, 0, 0), segs=18, rings=12))

    for sx in (-1, 1):
        # Sweeping ferocious dragon brow crests
        brow_pts = catmull_rom([
            g2b(hc + Vector((sx * 0.045, 0.085, 0.16))),
            g2b(hc + Vector((sx * 0.125, 0.115, 0.08))),
            g2b(hc + Vector((sx * 0.155, 0.105, -0.05))),
        ], samples_per_seg=6)
        parts.append(create_lofted_tube(f"dh_brow_{sx}", brow_pts, radius_fn=lambda u: 0.032 * (1.0 - 0.50 * u) + 0.008, radial_segs=10))
        # Sweeping cheek mane curls
        for mi in range(3):
            m_pts = catmull_rom([
                g2b(hc + Vector((sx * 0.135, -0.02 + mi * 0.045, 0.04 - mi * 0.05))),
                g2b(hc + Vector((sx * 0.195, -0.04 + mi * 0.055, -0.06 - mi * 0.06))),
                g2b(hc + Vector((sx * 0.170, -0.01 + mi * 0.050, -0.16 - mi * 0.06))),
            ], samples_per_seg=5)
            parts.append(create_lofted_tube(f"dh_mane_{sx}_{mi}", m_pts, radius_fn=lambda u: 0.026 * (1.0 - 0.72 * u) + 0.005, radial_segs=8))
        # Sweeping Ming gilded antlers/horns + flowing whiskers + gleaming eyes (Gilt_Accents!)
        horn_pts = catmull_rom([
            g2b(hc + Vector((sx * 0.072, 0.108, -0.02))),
            g2b(hc + Vector((sx * 0.138, 0.215, -0.15))),
            g2b(hc + Vector((sx * 0.185, 0.295, -0.27))),
        ], samples_per_seg=6)
        gilt_parts.append(create_lofted_tube(f"dh_horn_{sx}", horn_pts, radius_fn=lambda u: 0.026 * (1.0 - 0.75 * u) + 0.004, radial_segs=10))
        tine_pts = [horn_pts[len(horn_pts) // 2], g2b(hc + Vector((sx * 0.195, 0.255, -0.12)))]
        gilt_parts.append(create_lofted_tube(f"dh_tine_{sx}", tine_pts, radius_fn=lambda u: 0.014 * (1.0 - 0.70 * u) + 0.003, radial_segs=8))
        whisk_pts = catmull_rom([
            g2b(hc + Vector((sx * 0.105, -0.015, 0.24))),
            g2b(hc + Vector((sx * 0.245, -0.055, 0.18))),
            g2b(hc + Vector((sx * 0.275, 0.015, 0.05))),
        ], samples_per_seg=6)
        gilt_parts.append(create_lofted_tube(f"dh_whisk_{sx}", whisk_pts, radius_fn=lambda u: 0.011 * (1.0 - 0.65 * u) + 0.002, radial_segs=8))
        gilt_parts.append(create_ellipsoid(f"dh_eye_{sx}", (0.032, 0.030, 0.030), loc=g2b(hc + Vector((sx * 0.112, 0.052, 0.105))), segs=14, rings=10))
        # Upper fang
        gilt_parts.append(create_lofted_tube(f"dh_fang_{sx}", [g2b(hc + Vector((sx * 0.072, -0.028, 0.25))), g2b(hc + Vector((sx * 0.070, -0.088, 0.245)))], radius_fn=lambda u: 0.013 * (1.0 - 0.78 * u), radial_segs=8))

    # 3. Four Sculpted Muscular Armored Legs with Layered Scale Cuffs & Bold Taloned Claws (NO sausage tubes!)
    leg_specs = [
        (-1, +1, Vector((-0.56, 0.34, 0.56)), Vector((-0.74, 0.28, 0.72)), Vector((-0.68, 0.21, 0.84))),
        (+1, +1, Vector((0.56, 0.34, 0.56)),  Vector((0.74, 0.28, 0.72)),  Vector((0.68, 0.21, 0.84))),
        (-1, -1, Vector((-0.55, 0.33, -0.52)), Vector((-0.73, 0.27, -0.62)), Vector((-0.68, 0.21, -0.74))),
        (+1, -1, Vector((0.55, 0.33, -0.52)),  Vector((0.73, 0.27, -0.62)),  Vector((0.68, 0.21, -0.74))),
    ]
    for li, (sx, sz, p0, p1, p2) in enumerate(leg_specs):
        lpts = catmull_rom([g2b(p0), g2b(p1), g2b(p2)], samples_per_seg=7)
        parts.append(create_lofted_tube(
            f"leg_{li}", lpts,
            radius_fn=lambda u: 0.145 * (1.0 - 0.18 * u) + 0.022 * math.sin(u * math.pi),
            radial_segs=16,
            profile_fn=lambda u, th: (math.cos(th) * (1.0 + 0.10 * math.cos(th * 5.0)), math.sin(th) * 0.88),
        ))
        # Sculpted armored elbow/ankle cuff rings
        parts.append(create_ellipsoid(f"paw_{li}", (0.155, 0.175, 0.068), loc=g2b(p2 + Vector((0, 0.015, sz * 0.04))), segs=18, rings=12))
        # 4 sharp gilded taloned claws digging heroically into the bronze cloud cushion!
        for ci, ang_off in enumerate((-0.48, -0.16, 0.16, 0.48)):
            base_ang = (0.0 if sz > 0 else math.pi) + sx * (0.42 if sz > 0 else -0.42) + ang_off
            dir_v = Vector((math.sin(base_ang), 0.0, math.cos(base_ang)))
            c_pts = [
                g2b(p2 + dir_v * 0.11 + Vector((0, 0.035, 0))),
                g2b(p2 + dir_v * 0.20 + Vector((0, 0.022, 0))),
                g2b(p2 + dir_v * 0.25 + Vector((0, -0.018, 0))),
            ]
            gilt_parts.append(create_lofted_tube(f"claw_{li}_{ci}", c_pts, radius_fn=lambda u: 0.024 * (1.0 - 0.80 * u) + 0.003, radial_segs=8))

    # 4. Upturned sculpted tortoise tail curling cleanly at rear
    tail_pts = catmull_rom([
        g2b(0.0, 0.34, -0.82),
        g2b(0.0, 0.32, -1.04),
        g2b(0.0, 0.44, -1.16),
        g2b(0.0, 0.56, -1.10),
    ], samples_per_seg=6)
    parts.append(create_lofted_tube("tort_tail", tail_pts, radius_fn=lambda u: 0.088 * (1.0 - 0.78 * u) + 0.012, radial_segs=14))

    body_obj = join_objects(parts, "Tortoise_Body_Head", smooth=True)
    return body_obj, gilt_parts


def build_imperial_coiled_serpent():
    """
    Sleek, Tautly Coiled Ming Imperial Horned Serpent (`Serpent_Coil`) +
    gilded dorsal ridge spines, horns & eyes (`gilt_parts`).
    Hugs the tortoise carapace organically (ZERO bloated balloon hose or floating loops!),
    rearing up to lock eyes dynamically with the dragon-tortoise head!
    """
    parts = []
    gilt_parts = []

    # Tight sculptural coil wrapping around left flank -> over rear carapace -> sweeping across
    # right flank -> rearing proudly above front-right shoulder to confront the tortoise head!
    ctrl_g = [
        Vector((-0.34, 0.34, -0.84)),   # Tapered curling tail tip gripping rear-left clouds
        Vector((-0.72, 0.44, -0.44)),   # Wrapping tightly around left rear carapace edge
        Vector((-0.68, 0.62, 0.16)),    # Climbing smoothly over left-front shell slope
        Vector((-0.24, 0.80, 0.38)),    # Sweeping tautly over upper carapace crest
        Vector((0.46, 0.72, 0.08)),     # Descending smoothly onto right costal plates
        Vector((0.66, 0.52, -0.34)),    # Looping cleanly around right-rear carapace flank
        Vector((0.36, 0.66, -0.52)),    # Sweeping back up over rear ridge
        Vector((-0.08, 0.86, -0.24)),   # Rearing S-coil over carapace center
        Vector((0.28, 1.06, 0.14)),     # Noble elevated serpent arch
        Vector((0.36, 1.24, 0.42)),     # Striking high neck curve with clean separation from tortoise antlers!
        Vector((0.24, 1.22, 0.62)),     # Head base locked in dramatic high gaze down toward tortoise head (0, 0.96, 1.24)!
    ]
    spine_b = catmull_rom([g2b(p) for p in ctrl_g], samples_per_seg=10)

    def _serp_rad(u):
        # Sleek muscular taper: slender tail -> taut athletic mid-body (r=0.095) -> refined neck (r=0.068)
        tail_taper = min(1.0, (u / 0.16) ** 0.75)
        neck_taper = 1.0 - 0.30 * max(0.0, (u - 0.78) / 0.22)
        return (0.022 + 0.076 * tail_taper) * neck_taper

    def _serp_scale_prof(u, th):
        # Subtle armored hexagonal cross-section + ventral belly ridge (looks forged, NOT balloon!)
        ridge_top = 0.16 * (max(0.0, math.sin(th)) ** 3.0)
        belly_flat = -0.10 * max(0.0, -math.sin(th))
        facet = 0.045 * math.cos(th * 8.0 + u * 85.0)
        return (math.cos(th) * (1.02 + facet), math.sin(th) * (0.94 + ridge_top + belly_flat))

    parts.append(create_lofted_tube("serp_body", spine_b, radius_fn=_serp_rad, radial_segs=20, profile_fn=_serp_scale_prof))

    # Crisp 3D gilded dorsal ridge fins & segmented bronze scale bands along the entire serpent!
    n_pts = len(spine_b)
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
        dorsal_pts.append(p + nrm_up * (r * 1.05))
        # Swept gilded dorsal fin-spike every 4th sample
        if k % 4 == 0:
            sp_base = p + nrm_up * (r * 0.92)
            sp_tip = p + nrm_up * (r * 1.48) - tang * (r * 0.55)
            gilt_parts.append(create_lofted_tube(f"serp_fin_{k}", [sp_base, sp_tip], radius_fn=lambda s: 0.015 * (1.0 - 0.78 * s) + 0.002, radial_segs=6))
    gilt_parts.append(create_lofted_tube("serp_dorsal_gold", dorsal_pts, radius_fn=lambda u: 0.014 * (0.5 + 0.6 * math.sin(u * math.pi)), radial_segs=8))

    # Fierce Horned Ming Serpent Head elevated cleanly above-right, locking eyes with tortoise head!
    sh = Vector((0.24, 1.22, 0.62))
    parts.append(create_ellipsoid("sh_skull", (0.090, 0.118, 0.074), loc=g2b(sh + Vector((-0.02, 0.01, 0.06))), rot=(-0.24, 0, 0.34), segs=20, rings=14))
    parts.append(create_ellipsoid("sh_snout", (0.064, 0.096, 0.045), loc=g2b(sh + Vector((-0.06, -0.02, 0.17))), rot=(-0.24, 0, 0.34), segs=18, rings=12))
    parts.append(create_ellipsoid("sh_jaw", (0.056, 0.088, 0.032), loc=g2b(sh + Vector((-0.06, -0.072, 0.14))), rot=(0.20, 0, 0.34), segs=16, rings=10))
    for sx in (-1, 1):
        h_pts = [g2b(sh + Vector((sx * 0.046, 0.062, 0.01))), g2b(sh + Vector((sx * 0.090 + 0.02, 0.145, -0.08))), g2b(sh + Vector((sx * 0.115 + 0.04, 0.195, -0.16)))]
        gilt_parts.append(create_lofted_tube(f"sh_horn_{sx}", h_pts, radius_fn=lambda u: 0.015 * (1.0 - 0.75 * u) + 0.002, radial_segs=8))
        gilt_parts.append(create_ellipsoid(f"sh_eye_{sx}", (0.021, 0.019, 0.019), loc=g2b(sh + Vector((sx * 0.062 - 0.04, 0.024, 0.11))), segs=12, rings=8))
    t_mid = g2b(sh + Vector((-0.09, -0.052, 0.25)))
    gilt_parts.append(create_lofted_tube("sh_tongue_0", [g2b(sh + Vector((-0.06, -0.048, 0.18))), t_mid], radius_fn=lambda u: 0.006, radial_segs=6))
    for sx in (-1, 1):
        gilt_parts.append(create_lofted_tube(f"sh_tongue_{sx}", [t_mid, g2b(sh + Vector((-0.11 + sx * 0.024, -0.065, 0.30)))], radius_fn=lambda u: 0.004 * (1.0 - 0.5 * u), radial_segs=6))

    serp = join_objects(parts, "Serpent_Coil", smooth=True)
    return serp, gilt_parts


def main():
    clear_scene()

    plinth, clouds, brass_plinth = build_museum_plinth_and_clouds()
    carapace, gilt_shell = build_imperial_carapace()
    tort_body, gilt_body = build_dragon_tortoise_body()
    serpent, gilt_serp = build_imperial_coiled_serpent()

    gilt_accents = join_objects(brass_plinth + gilt_shell + gilt_body + gilt_serp, "Gilt_Accents", smooth=True)

    all_objs = [plinth, clouds, carapace, tort_body, serpent, gilt_accents]
    for o in all_objs:
        smart_uv_if_missing(o)

    print("Computing BVH raytraced AO for Museum Luxury Vitrine Xuanwu...")
    bvh = build_scene_bvh(all_objs)

    # Luxury Palace Museum Ming Bronze Palette (rich dark Xuan-bronze + verdigris crevice + 24K brushed gold!)
    C_EBONY      = np.array([0.08, 0.085, 0.105])
    C_CLOUD_DARK = np.array([0.24, 0.28, 0.34])
    C_CLOUD_HI   = np.array([0.48, 0.52, 0.58])
    C_SHELL_DEEP = np.array([0.14, 0.13, 0.12])
    C_SHELL_BRZ  = np.array([0.38, 0.32, 0.23])
    C_SHELL_GOLD = np.array([0.78, 0.62, 0.34])
    C_VERDIGRIS  = np.array([0.14, 0.34, 0.32])
    C_SERP_JADE  = np.array([0.16, 0.35, 0.31])
    C_SERP_GOLD  = np.array([0.64, 0.54, 0.28])
    C_GILT       = np.array([0.95, 0.78, 0.38])

    def col_plinth(pos, nrm, ao, curv, uv0):
        c = C_EBONY * (0.65 + 0.35 * ao) + np.array([0.04, 0.04, 0.05]) * max(0.0, curv - 0.52)
        return tuple(np.clip(c, 0.04, 0.95))

    def col_clouds(pos, nrm, ao, curv, uv0):
        hi = max(0.0, curv - 0.48) * 1.4
        c = (C_CLOUD_DARK * (0.55 + 0.45 * ao) + (C_CLOUD_HI - C_CLOUD_DARK) * min(1.0, hi)) * (0.60 + 0.40 * ao)
        return tuple(np.clip(c, 0.06, 0.92))

    def col_carapace(pos, nrm, ao, curv, uv0):
        # Deep dark-verdigris recessed grooves + antique bronze flats + warm burnished gold beveled ridges!
        edge_wear = max(0.0, curv - 0.52) * 2.2
        crevice = max(0.0, 0.62 - ao) * 1.6
        c = C_SHELL_DEEP * (1.0 - ao) * 0.45 + C_SHELL_BRZ * (0.55 + 0.45 * ao)
        c = c * (1.0 - min(0.55, crevice)) + C_VERDIGRIS * min(0.55, crevice)
        c = c * (1.0 - min(0.85, edge_wear)) + C_SHELL_GOLD * min(0.85, edge_wear)
        return tuple(np.clip(c, 0.06, 0.96))

    def col_body(pos, nrm, ao, curv, uv0):
        edge_wear = max(0.0, curv - 0.50) * 1.6
        c = C_SHELL_BRZ * (0.52 + 0.48 * ao) + (C_SHELL_GOLD - C_SHELL_BRZ) * min(0.75, edge_wear)
        return tuple(np.clip(c, 0.08, 0.95))

    def col_serpent(pos, nrm, ao, curv, uv0):
        # Antique emerald-patina bronze serpent with burnished bronze-gold scale crests
        edge_wear = max(0.0, curv - 0.50) * 1.8
        c = C_SERP_JADE * (0.50 + 0.50 * ao) + (C_SERP_GOLD - C_SERP_JADE) * min(0.75, edge_wear)
        return tuple(np.clip(c, 0.06, 0.95))

    def col_gilt(pos, nrm, ao, curv, uv0):
        c = C_GILT * (0.68 + 0.32 * ao)
        return tuple(np.clip(c, 0.25, 0.99))

    specs = [
        (plinth, col_plinth, make_vcol_pbr_material("MAT_VX_Plinth", roughness=0.26, metallic=0.14, coat=0.75, coat_roughness=0.18)),
        (clouds, col_clouds, make_vcol_pbr_material("MAT_VX_Clouds", roughness=0.46, metallic=0.45, bump_scale=35.0, bump_strength=0.04)),
        (carapace, col_carapace, make_vcol_pbr_material("MAT_VX_Carapace", roughness=0.28, metallic=0.86, coat=0.25, bump_scale=55.0, bump_strength=0.06)),
        (tort_body, col_body, make_vcol_pbr_material("MAT_VX_Body", roughness=0.32, metallic=0.84, coat=0.18, bump_scale=48.0, bump_strength=0.05)),
        (serpent, col_serpent, make_vcol_pbr_material("MAT_VX_Serpent", roughness=0.24, metallic=0.82, coat=0.38, bump_scale=60.0, bump_strength=0.06)),
        (gilt_accents, col_gilt, make_vcol_pbr_material("MAT_VX_Gilt", roughness=0.18, metallic=0.95, coat=0.30)),
    ]

    for o, cfn, mat in specs:
        ao, curv = compute_vertex_ao_and_curvature(o, scene_bvh=bvh, ao_dist=0.45, n_rays=22)
        write_vcol_and_uv1(o, cfn, ao_arr=ao, curv_arr=curv)
        assign_material(o, mat)

    out_base = os.path.join(OUT_DIR, "vitrine_xuanwu")
    export_all_formats(all_objs, out_base, export_stl=False, save_blend=True)

    render_4angle_sheet(
        all_objs,
        os.path.join(RENDER_DIR, "preview_vitrine_xuanwu.png"),
        title="01 Vitrine Xuanwu · Museum Collector Bronze",
        samples=48,
        angles=[
            ("Hero 3/4", -36, 22, 3.65),
            ("Side Profile", -82, 16, 3.70),
            ("Front Face-Off", 12, 20, 3.55),
            ("Rear Crown & Dipper", 142, 32, 3.65),
        ],
    )


if __name__ == "__main__":
    main()
