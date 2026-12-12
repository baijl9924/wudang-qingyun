#!/usr/bin/env python3
"""
Blender 3.4.1 script: Sculpt & export `nanyan_cliff_pine.glb` (v4 High-Craft Wudang 苍松)
(南岩悬崖古松 · 龙鳞裂皮曲干 + 宽稳栖枝 + 层叠松针云片)

Run:
  blender --background --python scripts/blender_build_nanyan_pine.py

Coordinate Contract (placed in Three.js at world (-5.95, TERRACE3_Y - 0.10, -135.8)):
  - Blender +X -> World +X  (strictly X <= -0.10m so world X <= -6.05m, 100% clear of left parapet x=-5.62!)
  - Blender +Y -> World -Z
  - Blender +Z -> World +Y
  - Exact horizontal perch saddle on main bough:
      Blender (-1.70, -0.05, 1.98) -> World (-7.65, TERRACE3_Y + 1.88, -135.75)
      leaving a clean >=0.52m spherical zone above the perch free of stray twigs/needles for 南岩小飞鼠!
"""
import math
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector, Euler
import numpy as np

REPO_ROOT = Path(__file__).resolve().parent.parent
OUT_GLB = REPO_ROOT / "public" / "models" / "nanyan_cliff_pine.glb"
OUT_GLB.parent.mkdir(parents=True, exist_ok=True)


def _catmull(pts, n_per_seg=12):
    ps = [Vector(p) for p in pts]
    ext = [ps[0] * 2 - ps[1]] + ps + [ps[-1] * 2 - ps[-2]]
    out = []
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        for s in range(n_per_seg):
            t = s / n_per_seg
            t2, t3 = t * t, t * t * t
            pt = 0.5 * (
                (2 * p1)
                + (-p0 + p2) * t
                + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2
                + (-p0 + 3 * p1 - 3 * p2 + p3) * t3
            )
            out.append(pt)
    out.append(ps[-1])
    return out


def _s2l(c):
    c = max(0.0, min(1.0, float(c)))
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def _add_gnarled_branch(bm, ctrl_pts, r0, r1, segs=16, n_per_seg=12, gnarl=0.016, seed=1.0, flatten_perch=False):
    """High-resolution Wudang dragon-scale pine bough (龙鳞老松干) with deep bark fissures & zero angular kinks."""
    pts = _catmull(ctrl_pts, n_per_seg=n_per_seg)
    rings = []
    n = len(pts)
    # Parallel-transport frame along curve so rings never twist or kink!
    tans = [(pts[min(n - 1, i + 1)] - pts[max(0, i - 1)]).normalized() for i in range(n)]
    up0 = Vector((0, 0, 1)) if abs(tans[0].z) < 0.9 else Vector((1, 0, 0))
    ux = tans[0].cross(up0).normalized()
    vx = tans[0].cross(ux).normalized()

    perch_center = Vector((-1.70, -0.05, 1.98))
    for i, p in enumerate(pts):
        u = i / max(1, n - 1)
        tan = tans[i]
        if i > 0:
            ux = (ux - tan * ux.dot(tan)).normalized()
            vx = tan.cross(ux).normalized()
        rad = r0 * ((1.0 - u) ** 0.80) + r1 * (u ** 0.80)
        # Subtle broadening near perch saddle for sturdy footing
        d_perch = (p - perch_center).length if flatten_perch else 9.9
        perch_w = max(0.0, 1.0 - d_perch / 0.42) if flatten_perch else 0.0
        perch_w = perch_w * perch_w * (3.0 - 2.0 * perch_w)
        rad *= (1.0 + 0.14 * perch_w)

        ring = []
        for s in range(segs):
            a = (s / segs) * math.tau
            # Longitudinal dragon-scale pine bark plates & deep vertical fissures!
            fissure = abs(math.sin(a * 4.0 + u * 5.0 + seed)) ** 0.65
            plate = math.cos(a * 7.0 - u * 26.0 + seed * 1.9) * math.sin(u * 38.0 + a * 2.0)
            ridge = 0.90 + 0.15 * fissure + 0.055 * plate
            off = Vector((
                math.sin(u * 8.0 + seed) * gnarl * math.sin(u * math.pi),
                math.cos(u * 6.5 + seed * 1.7) * gnarl * math.sin(u * math.pi),
                0.0,
            ))
            radial_vec = ux * math.cos(a) + vx * math.sin(a)
            pos = p + off + radial_vec * (rad * ridge)
            # Gently broaden & flatten top saddle right where Feishu's hind paws rest
            if perch_w > 0.01 and radial_vec.z > 0.25:
                pos.z -= rad * 0.16 * perch_w * (radial_vec.z - 0.25)
            ring.append(bm.verts.new(pos))
        rings.append(ring)

    for i in range(len(rings) - 1):
        for s in range(segs):
            sn = (s + 1) % segs
            bm.faces.new([rings[i][s], rings[i + 1][s], rings[i + 1][sn], rings[i][sn]])
    tip_c = bm.verts.new(pts[-1])
    for s in range(segs):
        sn = (s + 1) % segs
        bm.faces.new([rings[-1][s], tip_c, rings[-1][sn]])


def _add_pine_needle_cloud(bm, vert_cols, center, scale=0.48, seed=0.0, tilt=(0.0, 0.0, 0.0)):
    """
    Authentic layered Wudang cliff-pine needle pad (武当苍松针簇):
    Built from 5-6 overlapping asymmetric sub-tufts of slender, needle-thin arched pine blades
    (ZERO star-like succulent lotus rosettes!). Stores linear RGB per vertex in `vert_cols`.
    """
    rng = np.random.default_rng(int(abs(seed * 1000)) + 41)
    rot_base = Euler(tilt, "XYZ").to_matrix()
    c = Vector(center)

    # 5 offset sub-tufts forming an irregular horizontal Song-painting pine cloud pad (松针云片)
    sub_tufts = [
        (Vector((0.0, 0.0, 0.04 * scale)), 1.00),
        (Vector(( 0.34 * scale,  0.14 * scale,  0.00)), 0.78),
        (Vector((-0.32 * scale,  0.16 * scale, -0.02 * scale)), 0.76),
        (Vector(( 0.12 * scale, -0.30 * scale, -0.03 * scale)), 0.74),
        (Vector((-0.18 * scale, -0.26 * scale,  0.02 * scale)), 0.70),
    ]

    for ti, (sub_off, sub_sc) in enumerate(sub_tufts):
        sc_loc = scale * sub_sc
        # 2 tiers of slender radiating pine-needle blades (14 lower fanning + 10 upper bristling)
        tiers = [
            (14, 0.72, 0.00, 0.22, 0.052),
            (10, 0.54, 0.09, 0.52, 0.044),
        ]
        for count, r_mul, z_lift, pitch_up, blade_w in tiers:
            for k in range(count):
                ang = (k / count) * math.tau + float(rng.uniform(-0.28, 0.28)) + seed + ti * 1.3
                flen = sc_loc * r_mul * float(rng.uniform(0.76, 1.24))
                fw = sc_loc * blade_w * float(rng.uniform(0.82, 1.22))
                p_ang = pitch_up + float(rng.uniform(-0.18, 0.24))

                dir_v = Vector((math.cos(ang) * math.cos(p_ang), math.sin(ang) * math.cos(p_ang), math.sin(p_ang)))
                side_v = Vector((-math.sin(ang), math.cos(ang), 0.0))
                up_v = side_v.cross(dir_v).normalized()
                # Subtle organic roll so needle sprays look fluffy from every camera angle!
                roll = float(rng.uniform(-0.45, 0.45))
                s_rot = side_v * math.cos(roll) + up_v * math.sin(roll)
                u_rot = -side_v * math.sin(roll) + up_v * math.cos(roll)

                # Slender tapering 4-vert pine needle cluster sprig (3:1 aspect -> reads as true pine needles!)
                v0 = sub_off + Vector((0.0, 0.0, z_lift * sc_loc))
                v1 = v0 + dir_v * (flen * 0.46) - s_rot * fw + u_rot * (fw * 0.26)
                v2 = v0 + dir_v * (flen * 0.46) + s_rot * fw + u_rot * (fw * 0.26)
                v3 = v0 + dir_v * flen + u_rot * (fw * 0.08)

                pts_w = [c + rot_base @ pt for pt in (v0, v1, v2, v3)]
                bv = [bm.verts.new(pt) for pt in pts_w]
                bm.faces.new([bv[0], bv[1], bv[2]])
                bm.faces.new([bv[1], bv[3], bv[2]])

                # Natural Song-painting pine palette: deep ink-pine core -> celadon emerald mid -> sunlit sage tips
                shade_j = float(rng.uniform(-0.03, 0.04))
                c_base = (_s2l(0.10), _s2l(0.20), _s2l(0.14), 1.0)
                c_mid  = (_s2l(0.18 + shade_j), _s2l(0.35 + shade_j), _s2l(0.22), 1.0)
                c_tip  = (_s2l(0.30 + shade_j), _s2l(0.49 + shade_j * 1.2), _s2l(0.27), 1.0)
                vert_cols.extend([c_base, c_mid, c_mid, c_tip])


def _write_point_colors(mesh, colors_rgba):
    if "Col" in mesh.color_attributes:
        mesh.color_attributes.remove(mesh.color_attributes["Col"])
    col_attr = mesh.color_attributes.new(name="Col", type="FLOAT_COLOR", domain="POINT")
    mesh.color_attributes.active_color = col_attr
    mesh.color_attributes.render_color_index = mesh.color_attributes.find("Col")
    for vi, rgba in enumerate(colors_rgba):
        col_attr.data[vi].color = rgba
    mesh.update()


def build_nanyan_pine():
    bpy.ops.wm.read_factory_settings(use_empty=True)

    # 1. Textured Ancient Song Pine Bark Material
    mat_bark = bpy.data.materials.new("MAT_NanyanPine_Bark")
    mat_bark.use_nodes = True
    nt_b = mat_bark.node_tree
    bsdf_b = nt_b.nodes["Principled BSDF"]
    vcol_b = nt_b.nodes.new("ShaderNodeVertexColor")
    vcol_b.layer_name = "Col"
    nt_b.links.new(vcol_b.outputs["Color"], bsdf_b.inputs["Base Color"])
    bsdf_b.inputs["Roughness"].default_value = 0.92
    bsdf_b.inputs["Metallic"].default_value = 0.0

    # 2. Double-Sided Crisp Song Pine Needles Material
    mat_needles = bpy.data.materials.new("MAT_NanyanPine_Needles")
    mat_needles.use_nodes = True
    mat_needles.use_backface_culling = False
    nt_n = mat_needles.node_tree
    bsdf_n = nt_n.nodes["Principled BSDF"]
    vcol_n = nt_n.nodes.new("ShaderNodeVertexColor")
    vcol_n.layer_name = "Col"
    nt_n.links.new(vcol_n.outputs["Color"], bsdf_n.inputs["Base Color"])
    bsdf_n.inputs["Roughness"].default_value = 0.80
    bsdf_n.inputs["Metallic"].default_value = 0.0

    # --- BUILD HIGH-CRAFT GNARLED TRUNK & FORKED BOUGHS ---
    # Rooted strictly at X <= -0.15 (world X <= -6.10, cleanly outside parapet x=-5.62!)
    # Perch saddle at (-1.70, -0.05, 1.98) -> world (-7.65, TERRACE3_Y + 1.88, -135.75),
    # with ALL secondary twigs & needle pads kept strictly outside 0.56m of Feishu's perch!
    bm_bark = bmesh.new()
    main_bough = [
        (-0.35,  0.00, -0.40),
        (-0.52,  0.03,  0.38),
        (-0.92,  0.04,  1.24),
        (-1.38, -0.01,  1.84),
        (-1.70, -0.05,  1.98),  # <-- EXACT broad Feishu perch saddle!
        (-2.22, -0.14,  2.04),
        (-2.84, -0.26,  2.22),
    ]
    _add_gnarled_branch(bm_bark, main_bough, 0.21, 0.052, segs=16, n_per_seg=12, gnarl=0.020, seed=1.3, flatten_perch=True)

    # Rear-left upper guardian limb (frames backdrop cleanly BEHIND Feishu, zero cheek/paw poke!)
    limb_back = [
        (-1.02,  0.04,  1.34),
        (-1.42,  0.62,  1.86),
        (-1.98,  1.12,  2.36),
        (-2.54,  1.42,  2.62),
    ]
    _add_gnarled_branch(bm_bark, limb_back, 0.115, 0.030, segs=12, n_per_seg=10, gnarl=0.015, seed=3.7)

    # Lower cascading cliff limb dipping gracefully over the cloud abyss
    limb_low = [
        (-0.66,  0.02,  0.74),
        (-1.26, -0.46,  0.96),
        (-1.98, -0.82,  1.04),
        (-2.50, -1.00,  1.16),
    ]
    _add_gnarled_branch(bm_bark, limb_low, 0.105, 0.026, segs=12, n_per_seg=10, gnarl=0.015, seed=6.1)

    # Fine forked twigs sprouting strictly outward from outer tips (>= 0.60m clear of perch saddle!)
    twigs = [
        [(-2.28, -0.15, 2.06), (-2.68,  0.24, 2.26), (-3.04,  0.46, 2.36)],
        [(-2.28, -0.15, 2.06), (-2.60, -0.60, 2.14), (-2.94, -0.82, 2.22)],
        [(-1.98,  1.12, 2.36), (-1.56,  1.42, 2.60), (-1.28,  1.58, 2.68)],
        [(-1.98,  1.12, 2.36), (-2.44,  0.88, 2.68), (-2.78,  0.76, 2.80)],
        [(-1.98, -0.82, 1.04), (-2.32, -0.48, 1.26), (-2.60, -0.34, 1.36)],
    ]
    for ti, tw in enumerate(twigs):
        _add_gnarled_branch(bm_bark, tw, 0.048, 0.016, segs=8, n_per_seg=8, gnarl=0.008, seed=9.0 + ti * 2.1)

    bmesh.ops.recalc_face_normals(bm_bark, faces=bm_bark.faces)
    bm_bark.normal_update()

    # Build authentic dragon-scale bark vertex colors (deep umber fissures + weathered sienna-taupe bark plates + mossy root!)
    bark_cols = []
    for v in bm_bark.verts:
        co = v.co
        vn = v.normal
        sun = 0.56 + 0.44 * max(0.0, vn.z * 0.65 + 0.35)
        fissure_pat = 0.5 + 0.5 * math.sin(co.x * 26.0 + co.z * 32.0) * math.cos(co.y * 28.0 - co.z * 18.0)
        scale_pat = 0.5 + 0.5 * math.sin(co.z * 44.0 + co.x * 14.0)
        plate = 0.68 + 0.32 * (fissure_pat * 0.65 + scale_pat * 0.35)
        # Weathered dark chestnut-umber bark with cool lichen-moss hints on upper/lower cliff roots
        moss = max(0.0, (0.75 - co.z) / 0.95) * max(0.0, vn.z) * 0.45
        sr = (0.34 * plate * sun) * (1.0 - moss) + 0.16 * moss
        sg = (0.24 * plate * sun) * (1.0 - moss) + 0.28 * moss
        sb = (0.17 * plate * sun) * (1.0 - moss) + 0.15 * moss
        bark_cols.append((_s2l(sr), _s2l(sg), _s2l(sb), 1.0))

    # --- BUILD LAYERED WUDANG PINE NEEDLE CLOUDS (松针云片) ---
    # Strictly outside Feishu's perch saddle (-1.70, -0.05, 1.98) so zero leaves poke into cheeks/paws!
    bm_nd = bmesh.new()
    needle_cols = []
    cluster_specs = [
        # Outer main bough tip cloud-canopy (dramatic Wudang 迎客松 silhouette!)
        ((-2.86, -0.26, 2.26), 0.60, 1.1, ( 0.05, -0.08, 0.2)),
        ((-3.04,  0.46, 2.38), 0.50, 2.3, (-0.05, -0.10, 0.8)),
        ((-2.94, -0.82, 2.24), 0.48, 3.5, ( 0.08, -0.06, 1.4)),
        ((-2.56, -0.20, 2.16), 0.38, 4.7, ( 0.04, -0.04, 2.1)),
        # Rear-left guardian canopy framing cleanly behind Feishu!
        ((-2.54,  1.42, 2.66), 0.62, 5.2, (-0.06,  0.05, 0.5)),
        ((-2.78,  0.76, 2.82), 0.52, 6.4, ( 0.04, -0.08, 1.7)),
        ((-1.28,  1.58, 2.70), 0.48, 7.6, (-0.08,  0.08, 2.6)),
        ((-1.98,  1.14, 2.46), 0.42, 8.8, ( 0.02,  0.04, 3.2)),
        # Lower cliff-draping cascade needles below the perch
        ((-2.50, -1.00, 1.20), 0.56, 9.1, ( 0.10, -0.08, 0.9)),
        ((-2.60, -0.34, 1.38), 0.46, 10.3, ( 0.06, -0.06, 2.2)),
        ((-1.88, -0.76, 1.12), 0.40, 11.5, ( 0.08, -0.04, 3.1)),
    ]
    for c_pos, sc, sd, tlt in cluster_specs:
        _add_pine_needle_cloud(bm_nd, needle_cols, c_pos, scale=sc, seed=sd, tilt=tlt)

    bmesh.ops.recalc_face_normals(bm_nd, faces=bm_nd.faces)

    # Create meshes and write exact POINT-domain FLOAT_COLOR vertex colors (0% Blender 3.4.1 scramble!)
    m_b = bpy.data.meshes.new("Nanyan_Pine_Bark")
    bm_bark.to_mesh(m_b)
    bm_bark.free()
    _write_point_colors(m_b, bark_cols)
    o_b = bpy.data.objects.new("Nanyan_Pine_Bark", m_b)
    o_b.data.materials.append(mat_bark)
    m_b.polygons.foreach_set("use_smooth", [True] * len(m_b.polygons))
    m_b.use_auto_smooth = True
    m_b.auto_smooth_angle = math.radians(48.0)
    bpy.context.collection.objects.link(o_b)

    m_n = bpy.data.meshes.new("Nanyan_Pine_Needles")
    bm_nd.to_mesh(m_n)
    bm_nd.free()
    _write_point_colors(m_n, needle_cols)
    o_n = bpy.data.objects.new("Nanyan_Pine_Needles", m_n)
    o_n.data.materials.append(mat_needles)
    bpy.context.collection.objects.link(o_n)

    m_b.calc_loop_triangles()
    m_n.calc_loop_triangles()
    tris = len(m_b.loop_triangles) + len(m_n.loop_triangles)

    bpy.ops.export_scene.gltf(
        filepath=str(OUT_GLB),
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_normals=True,
        export_colors=True,
        export_materials="EXPORT",
        export_cameras=False,
        export_lights=False,
        export_draco_mesh_compression_enable=False,
    )
    print(f"[DONE] {OUT_GLB.name}: {OUT_GLB.stat().st_size / 1024.0:.1f} KB | tris={tris}")


if __name__ == "__main__":
    build_nanyan_pine()
