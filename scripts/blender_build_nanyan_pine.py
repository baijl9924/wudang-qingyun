#!/usr/bin/env python3
"""
Blender 3.4.1 script: Sculpt & export `nanyan_cliff_pine.glb` (v5 Masterpiece Wudang 苍松)
(南岩悬崖古松 · 512px 龙鳞裂皮曲干 + 盘根抱岩 + 宽稳栖枝 + 512px RGBA 镂空放射松针云片)

Run:
  blender --background --python scripts/blender_build_nanyan_pine.py

Coordinate Contract (placed in Three.js at world (-5.95, TERRACE3_Y - 0.10, -135.8)):
  - Blender +X -> World +X  (strictly X <= -0.08m so world X <= -6.03m, 41cm clear of left parapet x=-5.62!)
  - Blender +Y -> World -Z
  - Blender +Z -> World +Y
  - Exact horizontal perch saddle on main bough:
      Blender (-1.70, -0.05, 1.98) -> World (-7.65, TERRACE3_Y + 1.88, -135.75)
      with >= 0.60m spherical sanctuary around Feishu body center (-1.70, -0.05, 2.24) strictly clear of twigs & needles!
"""
import math
import sys
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from blender_build_zixiao_cliff_island import (  # noqa: E402
    _s2l,
    generate_shanshui_rock_textures,
    generate_pine_bark_textures,
    generate_pine_needle_sprig_texture,
    _add_pine_cloud_pad,
)

REPO_ROOT = SCRIPT_DIR.parent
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


def _add_gnarled_branch(bm, ctrl_pts, r0, r1, segs=16, n_per_seg=12, gnarl=0.018, seed=1.0, flatten_perch=False, root_flare=False):
    """High-resolution Wudang dragon-scale pine bough (龙鳞老松干) with cylindrical UVs, bark fissures & broad Feishu perch saddle."""
    pts = _catmull(ctrl_pts, n_per_seg=n_per_seg)
    rings = []
    n = len(pts)
    tans = [(pts[min(n - 1, i + 1)] - pts[max(0, i - 1)]).normalized() for i in range(n)]
    up0 = Vector((0, 0, 1)) if abs(tans[0].z) < 0.9 else Vector((1, 0, 0))
    ux = tans[0].cross(up0).normalized()
    vx = tans[0].cross(ux).normalized()

    uv_layer = bm.loops.layers.uv.verify()
    arc_len = 0.0
    arc_lens = [0.0]
    for i in range(1, n):
        arc_len += (pts[i] - pts[i - 1]).length
        arc_lens.append(arc_len)

    perch_center = Vector((-1.70, -0.05, 1.98))
    for i, p in enumerate(pts):
        u = i / max(1, n - 1)
        tan = tans[i]
        if i > 0:
            ux = (ux - tan * ux.dot(tan)).normalized()
            vx = tan.cross(ux).normalized()
        rad = r0 * ((1.0 - u) ** 0.78) + r1 * (u ** 0.78)
        if root_flare and u < 0.22:
            rad *= 1.0 + 0.42 * ((1.0 - u / 0.22) ** 2.0)

        d_perch = (p - perch_center).length if flatten_perch else 9.9
        perch_w = max(0.0, 1.0 - d_perch / 0.42) if flatten_perch else 0.0
        perch_w = perch_w * perch_w * (3.0 - 2.0 * perch_w)
        rad *= (1.0 + 0.14 * perch_w)

        ring = []
        for s in range(segs):
            a = (s / segs) * math.tau
            fissure = abs(math.sin(a * 4.0 + u * 5.2 + seed)) ** 0.62
            plate = math.cos(a * 6.0 - u * 24.0 + seed * 1.9) * math.sin(u * 34.0 + a * 2.0)
            ridge = 0.88 + 0.17 * fissure + 0.055 * plate
            off = Vector((
                math.sin(u * 7.6 + seed) * gnarl * math.sin(u * math.pi),
                math.cos(u * 6.2 + seed * 1.7) * gnarl * math.sin(u * math.pi),
                0.0,
            ))
            radial_vec = ux * math.cos(a) + vx * math.sin(a)
            pos = p + off + radial_vec * (rad * ridge)
            if perch_w > 0.01 and radial_vec.z > 0.25:
                pos.z -= rad * 0.16 * perch_w * (radial_vec.z - 0.25)
            # Strictly keep every bark vertex outside left Nanyan parapet (x_bl <= -0.10 -> world x <= -6.05m)
            if pos.x > -0.10:
                pos.x = -0.10
            ring.append(bm.verts.new(pos))
        rings.append(ring)

    for i in range(len(rings) - 1):
        v0 = arc_lens[i] * 1.25
        v1 = arc_lens[i + 1] * 1.25
        for s in range(segs):
            sn = (s + 1) % segs
            u0 = (s / segs) * 2.0
            u1 = ((s + 1) / segs) * 2.0
            try:
                f = bm.faces.new([rings[i][s], rings[i + 1][s], rings[i + 1][sn], rings[i][sn]])
                f.loops[0][uv_layer].uv = (u0, v0)
                f.loops[1][uv_layer].uv = (u0, v1)
                f.loops[2][uv_layer].uv = (u1, v1)
                f.loops[3][uv_layer].uv = (u1, v0)
            except ValueError:
                pass

    tip_c = bm.verts.new(pts[-1])
    for s in range(segs):
        sn = (s + 1) % segs
        try:
            f = bm.faces.new([rings[-1][s], tip_c, rings[-1][sn]])
            for lp in f.loops:
                lp[uv_layer].uv = (0.5, arc_lens[-1] * 1.25)
        except ValueError:
            pass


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

    # Also ensure shared public/pbr/wudang_quartzite_{diff,nor}.jpg exist & stay synchronized with Zixiao v6!
    generate_shanshui_rock_textures()
    p_bark_base, p_bark_nor = generate_pine_bark_textures()
    p_needle_rgba = generate_pine_needle_sprig_texture()

    # 1. Ancient Wudang Dragon-Scale Pine Bark Material (512px albedo * POINT vertex AO + 512px bark normal!)
    mat_bark = bpy.data.materials.new("MAT_NanyanPine_Bark")
    mat_bark.use_nodes = True
    nt_b = mat_bark.node_tree
    bsdf_b = nt_b.nodes["Principled BSDF"]
    tbc = nt_b.nodes.new("ShaderNodeTexImage")
    tbc.image = bpy.data.images.load(p_bark_base)
    tbc.image.pack()
    vcol_b = nt_b.nodes.new("ShaderNodeVertexColor")
    vcol_b.layer_name = "Col"
    mix_b = nt_b.nodes.new("ShaderNodeMixRGB")
    mix_b.blend_type = "MULTIPLY"
    mix_b.inputs["Fac"].default_value = 1.0
    nt_b.links.new(tbc.outputs["Color"], mix_b.inputs["Color1"])
    nt_b.links.new(vcol_b.outputs["Color"], mix_b.inputs["Color2"])
    nt_b.links.new(mix_b.outputs["Color"], bsdf_b.inputs["Base Color"])
    bsdf_b.inputs["Roughness"].default_value = 0.92
    bsdf_b.inputs["Metallic"].default_value = 0.0
    tbn = nt_b.nodes.new("ShaderNodeTexImage")
    tbn.image = bpy.data.images.load(p_bark_nor)
    tbn.image.colorspace_settings.name = "Non-Color"
    tbn.image.pack()
    nmb = nt_b.nodes.new("ShaderNodeNormalMap")
    nmb.inputs["Strength"].default_value = 1.25
    nt_b.links.new(tbn.outputs["Color"], nmb.inputs["Color"])
    nt_b.links.new(nmb.outputs["Normal"], bsdf_b.inputs["Normal"])

    # 2. Botanical 512px RGBA Alpha-Cutout Radiating Pine-Needle Frond Material (DoubleSide + POINT shading!)
    mat_needles = bpy.data.materials.new("MAT_NanyanPine_Needles")
    mat_needles.use_nodes = True
    mat_needles.use_backface_culling = False
    mat_needles.blend_method = "CLIP"
    mat_needles.alpha_threshold = 0.36
    nt_n = mat_needles.node_tree
    bsdf_n = nt_n.nodes["Principled BSDF"]
    tnd = nt_n.nodes.new("ShaderNodeTexImage")
    tnd.image = bpy.data.images.load(p_needle_rgba)
    tnd.extension = "CLIP"
    tnd.image.pack()
    vcol_n = nt_n.nodes.new("ShaderNodeVertexColor")
    vcol_n.layer_name = "Col"
    mix_n = nt_n.nodes.new("ShaderNodeMixRGB")
    mix_n.blend_type = "MULTIPLY"
    mix_n.inputs["Fac"].default_value = 1.0
    nt_n.links.new(tnd.outputs["Color"], mix_n.inputs["Color1"])
    nt_n.links.new(vcol_n.outputs["Color"], mix_n.inputs["Color2"])
    nt_n.links.new(mix_n.outputs["Color"], bsdf_n.inputs["Base Color"])
    nt_n.links.new(tnd.outputs["Alpha"], bsdf_n.inputs["Alpha"])
    bsdf_n.inputs["Roughness"].default_value = 0.82
    bsdf_n.inputs["Metallic"].default_value = 0.0

    # --- BUILD HIGH-CRAFT GNARLED TRUNK, GRIPPING CLIFF ROOTS & FORKED BOUGHS ---
    # Exact Feishu perch saddle at (-1.70, -0.05, 1.98) -> world (-7.65, TERRACE3_Y + 1.88, -135.75)!
    bm_bark = bmesh.new()

    # 3 gnarled cliff-gripping buttress claw roots anchoring trunk firmly into the Nanyan root crag (-1.40 local X)
    claw_roots = [
        [(-0.42,  0.00, -0.18), (-0.78,  0.28, -0.58), (-1.18,  0.48, -1.02)],
        [(-0.42,  0.00, -0.18), (-0.82, -0.32, -0.62), (-1.22, -0.56, -1.08)],
        [(-0.44,  0.02, -0.14), (-0.98,  0.04, -0.44), (-1.42,  0.08, -0.82)],
    ]
    for ri, r_pts in enumerate(claw_roots):
        _add_gnarled_branch(bm_bark, r_pts, 0.12, 0.032, segs=10, n_per_seg=6, gnarl=0.016, seed=0.5 + ri * 1.4)

    main_bough = [
        (-0.35,  0.00, -0.48),
        (-0.52,  0.03,  0.38),
        (-0.92,  0.04,  1.24),
        (-1.38, -0.01,  1.84),
        (-1.70, -0.05,  1.98),  # <-- EXACT broad Feishu perch saddle!
        (-2.22, -0.14,  2.04),
        (-2.88, -0.26,  2.24),
    ]
    _add_gnarled_branch(bm_bark, main_bough, 0.21, 0.050, segs=16, n_per_seg=12, gnarl=0.020, seed=1.3, flatten_perch=True, root_flare=True)

    # Rear-left upper guardian limb (frames backdrop cleanly BEHIND Feishu, zero cheek/paw poke!)
    limb_back = [
        (-1.02,  0.04,  1.34),
        (-1.42,  0.66,  1.88),
        (-1.98,  1.18,  2.40),
        (-2.60,  1.48,  2.68),
    ]
    _add_gnarled_branch(bm_bark, limb_back, 0.115, 0.030, segs=12, n_per_seg=10, gnarl=0.016, seed=3.7)

    # Lower cascading cliff limb dipping gracefully over the Nanyan cloud abyss
    limb_low = [
        (-0.66,  0.02,  0.74),
        (-1.26, -0.48,  0.96),
        (-1.98, -0.86,  1.02),
        (-2.58, -1.04,  1.14),
    ]
    _add_gnarled_branch(bm_bark, limb_low, 0.105, 0.026, segs=12, n_per_seg=10, gnarl=0.016, seed=6.1)

    # Fine forked twigs sprouting strictly outward from outer tips (>= 0.65m clear of Feishu perch!)
    twigs = [
        [(-2.34, -0.16, 2.08), (-2.74,  0.26, 2.28), (-3.14,  0.48, 2.38)],
        [(-2.34, -0.16, 2.08), (-2.66, -0.62, 2.16), (-3.04, -0.84, 2.24)],
        [(-1.98,  1.18, 2.40), (-1.56,  1.48, 2.64), (-1.26,  1.66, 2.74)],
        [(-1.98,  1.18, 2.40), (-2.46,  0.92, 2.72), (-2.84,  0.80, 2.86)],
        [(-1.98, -0.86, 1.02), (-2.34, -0.50, 1.24), (-2.66, -0.36, 1.34)],
    ]
    for ti, tw in enumerate(twigs):
        _add_gnarled_branch(bm_bark, tw, 0.048, 0.016, segs=8, n_per_seg=7, gnarl=0.008, seed=9.0 + ti * 2.1)

    bmesh.ops.recalc_face_normals(bm_bark, faces=bm_bark.faces)
    bm_bark.normal_update()

    # POINT-domain AO & root-moss tint multiplied cleanly with 512px dragon-scale pine bark texture
    bark_cols = []
    for v in bm_bark.verts:
        co = v.co
        vn = v.normal
        sun = 0.64 + 0.36 * max(0.0, vn.z * 0.65 + 0.35)
        moss = max(0.0, (0.80 - co.z) / 1.10) * max(0.0, vn.z) * 0.52
        sr = (0.94 * sun) * (1.0 - moss) + 0.36 * moss
        sg = (0.90 * sun) * (1.0 - moss) + 0.66 * moss
        sb = (0.86 * sun) * (1.0 - moss) + 0.38 * moss
        bark_cols.append((_s2l(sr), _s2l(sg), _s2l(sb), 1.0))

    # --- BUILD LUSH LAYERED 3D RGBA PINE-NEEDLE CLOUD PADS (松针云片) ---
    # Positioned poetically around the outer tip, rear-left guardian backdrop & lower cascade
    # while leaving Feishu's perch saddle (-1.70, -0.05, 1.98) & body center (-1.70, -0.05, 2.24) 100% open!
    bm_nd = bmesh.new()
    uv_nd = bm_nd.loops.layers.uv.verify()
    needle_cols = []
    cluster_specs = [
        # Outer main bough tip cloud-canopy (classic Song-painting 迎客松 sweeping crown!)
        ((-2.98, -0.26, 2.28), 0.78, 1.1, ( 0.05, -0.08, 0.2), 16),
        ((-3.16,  0.48, 2.42), 0.68, 2.3, (-0.05, -0.10, 0.8), 15),
        ((-3.06, -0.84, 2.26), 0.66, 3.5, ( 0.08, -0.06, 1.4), 15),
        ((-2.64, -0.22, 2.18), 0.56, 4.7, ( 0.04, -0.04, 2.1), 13),
        # Rear-left guardian canopy framing cleanly BEHIND Feishu!
        ((-2.62,  1.50, 2.72), 0.80, 5.2, (-0.06,  0.05, 0.5), 16),
        ((-2.86,  0.80, 2.88), 0.70, 6.4, ( 0.04, -0.08, 1.7), 15),
        ((-1.26,  1.68, 2.76), 0.66, 7.6, (-0.08,  0.08, 2.6), 14),
        ((-2.02,  1.24, 2.50), 0.58, 8.8, ( 0.02,  0.04, 3.2), 13),
        # Lower cliff-draping cascade needles hovering gracefully over the cloud chasm
        ((-2.60, -1.04, 1.18), 0.76, 9.1, ( 0.10, -0.08, 0.9), 15),
        ((-2.68, -0.36, 1.36), 0.64, 10.3, ( 0.06, -0.06, 2.2), 14),
        ((-1.92, -0.82, 1.08), 0.58, 11.5, ( 0.08, -0.04, 3.1), 13),
    ]
    # Card-level Feishu sanctuary & parapet avoidance (uniformly shortens or skips intersecting cards — ZERO 14.8:1 stretched slivers!)
    feishu_body = Vector((-1.70, -0.05, 2.24))
    feishu_saddle = Vector((-1.70, -0.05, 1.98))
    MIN_BODY_R = 0.60
    MIN_SADDLE_R = 0.48
    avoid_spheres = [
        (feishu_body, MIN_BODY_R + 0.02),
        (feishu_saddle, MIN_SADDLE_R + 0.02),
    ]
    for c_pos, sc, sd, tlt, tc in cluster_specs:
        _add_pine_cloud_pad(
            bm_nd,
            needle_cols,
            uv_nd,
            c_pos,
            scale=sc,
            seed=sd,
            tilt=tlt,
            tier_count=tc,
            avoid_spheres=avoid_spheres,
            max_x=-0.10,
        )

    bmesh.ops.recalc_face_normals(bm_nd, faces=bm_nd.faces)
    bm_nd.normal_update()
    for f in bm_nd.faces:
        if f.normal.z < 0:
            f.normal_flip()
    bm_nd.normal_update()

    # Create meshes and write POINT-domain FLOAT_COLOR vertex colors (0% Blender 3.4.1 scramble!)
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
    m_n.polygons.foreach_set("use_smooth", [True] * len(m_n.polygons))
    bpy.context.collection.objects.link(o_n)

    # QA clearance assertions (parapet + Feishu body/saddle!)
    parapet_viol = 0
    feishu_viol = 0
    min_feishu_d = 99.0
    for obj in (o_b, o_n):
        for v in obj.data.vertices:
            if v.co.x > -0.08:
                parapet_viol += 1
    for v in o_n.data.vertices:
        d_body = (v.co - feishu_body).length
        d_sad = (v.co - feishu_saddle).length
        min_feishu_d = min(min_feishu_d, d_body)
        if d_body < 0.58 or d_sad < 0.46:
            feishu_viol += 1

    m_b.calc_loop_triangles()
    m_n.calc_loop_triangles()
    bark_tris = len(m_b.loop_triangles)
    nd_tris = len(m_n.loop_triangles)
    tris = bark_tris + nd_tris
    max_nd_aspect = 0.0
    for tri in m_n.loop_triangles:
        v0 = m_n.vertices[tri.vertices[0]].co
        v1 = m_n.vertices[tri.vertices[1]].co
        v2 = m_n.vertices[tri.vertices[2]].co
        e0 = (v1 - v0).length
        e1 = (v2 - v1).length
        e2 = (v0 - v2).length
        area = 0.5 * (v1 - v0).cross(v2 - v0).length
        if area > 1e-7:
            longest = max(e0, e1, e2)
            altitude = 2.0 * area / longest
            max_nd_aspect = max(max_nd_aspect, longest / max(altitude, 1e-7))

    assert parapet_viol == 0, f"Parapet clearance violated by {parapet_viol} vertices!"
    assert feishu_viol == 0, f"Feishu perch sanctuary violated by {feishu_viol} needle vertices!"
    assert max_nd_aspect < 4.5, f"Stretched needle triangle sliver detected: aspect={max_nd_aspect:.2f}!"

    bpy.ops.export_scene.gltf(
        filepath=str(OUT_GLB),
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_colors=True,
        export_materials="EXPORT",
        export_image_format="AUTO",
        export_cameras=False,
        export_lights=False,
        export_draco_mesh_compression_enable=False,
    )
    print(
        f"[DONE] {OUT_GLB.name}: {OUT_GLB.stat().st_size / 1024.0:.1f} KB | tris={tris} (bark={bark_tris}, needles={nd_tris}) "
        f"| minFeishuClearance={min_feishu_d:.2f}m | maxNeedleAspect={max_nd_aspect:.2f} | parapet_viol={parapet_viol} | feishu_viol={feishu_viol}"
    )


if __name__ == "__main__":
    build_nanyan_pine()
