#!/usr/bin/env python3
"""
Shared Museum-Grade Blender 4.2 LTS Procedural Sculpting, BVH-AO Baking,
PBR Material, Multi-Angle Cycles+OIDN Verification Render, and GLB/STL Export Library
for 《青云问道 · 武当》 (wudang-qingyun) — Plan B (6-Model Full Suite).

Conventions:
- Author in Blender Z-up (front = -Y or +Y depending on model contract; see each script).
- glTF export with export_yup=True maps Blender (x, y, z) -> glTF (x, z, -y).
  Wait: specifically Blender X -> glTF X, Blender Y -> glTF -Z, Blender Z -> glTF +Y!
  So to match glTF coordinates (gx, gy, gz), place in Blender at (gx, -gz, gy)!
  Helper `gltf_to_blender(gx, gy, gz)` = `(gx, -gz, gy)` guarantees 100% exact
  orientation & bounding-box parity with Three.js!
"""
import math
import os
import sys
import struct
import json
import numpy as np
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler
from mathutils.bvhtree import BVHTree


def g2b(gx, gy=None, gz=None):
    """Convert glTF Y-up (gx, gy, gz) -> Blender Z-up (gx, -gz, gy)."""
    if gy is None:
        gx, gy, gz = gx[0], gx[1], gx[2]
    return Vector((float(gx), float(-gz), float(gy)))


def b2g(bx, by=None, bz=None):
    """Convert Blender Z-up (bx, by, bz) -> glTF Y-up (bx, bz, -by)."""
    if by is None:
        bx, by, bz = bx[0], bx[1], bx[2]
    return Vector((float(bx), float(bz), float(-by)))


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1.0
    return scene


def set_bsdf(bsdf, name, value):
    """Safe Principled BSDF input setter across Blender 3.x / 4.x."""
    aliases = {
        'Specular': ['Specular IOR Level', 'Specular'],
        'Specular IOR Level': ['Specular IOR Level', 'Specular'],
        'Clearcoat': ['Coat Weight', 'Clearcoat'],
        'Coat Weight': ['Coat Weight', 'Clearcoat'],
        'Clearcoat Roughness': ['Coat Roughness', 'Clearcoat Roughness'],
        'Coat Roughness': ['Coat Roughness', 'Clearcoat Roughness'],
        'Sheen': ['Sheen Weight', 'Sheen'],
        'Sheen Weight': ['Sheen Weight', 'Sheen'],
        'Sheen Roughness': ['Sheen Roughness'],
        'Sheen Tint': ['Sheen Tint'],
        'Subsurface': ['Subsurface Weight', 'Subsurface'],
        'Subsurface Weight': ['Subsurface Weight', 'Subsurface'],
        'Emission': ['Emission Color', 'Emission'],
        'Emission Color': ['Emission Color', 'Emission'],
        'Transmission': ['Transmission Weight', 'Transmission'],
        'Transmission Weight': ['Transmission Weight', 'Transmission'],
    }
    candidates = aliases.get(name, [name])
    for cand in candidates:
        for inp in bsdf.inputs:
            if inp.name == cand:
                if hasattr(inp.default_value, '__len__') and isinstance(value, (int, float)):
                    inp.default_value = (value,) * len(inp.default_value)
                elif hasattr(inp.default_value, '__len__') and len(inp.default_value) == 4 and len(value) == 3:
                    inp.default_value = (*value, 1.0)
                elif not hasattr(inp.default_value, '__len__') and hasattr(value, '__len__'):
                    inp.default_value = float(sum(value[:3]) / max(1, min(3, len(value))))
                else:
                    inp.default_value = value
                return True
    return False


def make_vcol_pbr_material(
    name,
    base_tint=(1.0, 1.0, 1.0, 1.0),
    metallic=0.0,
    roughness=0.5,
    coat=0.0,
    coat_roughness=0.15,
    sheen=0.0,
    sheen_roughness=0.5,
    sheen_tint=(1.0, 0.95, 0.90, 1.0),
    subsurface=0.0,
    emission=None,
    emission_strength=0.0,
    use_vcol=True,
    vcol_name="Color",
    bump_scale=0.0,
    bump_strength=0.0,
    bump_detail=6.0,
    double_sided=False,
    alpha=1.0,
):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = not double_sided
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new('ShaderNodeOutputMaterial')
    out.location = (600, 0)
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    bsdf.location = (260, 0)
    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])

    set_bsdf(bsdf, 'Base Color', base_tint)
    set_bsdf(bsdf, 'Metallic', metallic)
    set_bsdf(bsdf, 'Roughness', roughness)
    if coat > 0:
        set_bsdf(bsdf, 'Coat Weight', coat)
        set_bsdf(bsdf, 'Coat Roughness', coat_roughness)
    if sheen > 0:
        set_bsdf(bsdf, 'Sheen Weight', sheen)
        set_bsdf(bsdf, 'Sheen Roughness', sheen_roughness)
        set_bsdf(bsdf, 'Sheen Tint', sheen_tint)
    if subsurface > 0:
        set_bsdf(bsdf, 'Subsurface Weight', subsurface)
    if emission is not None and emission_strength > 0:
        set_bsdf(bsdf, 'Emission Color', emission)
        set_bsdf(bsdf, 'Emission Strength', emission_strength)
    if alpha < 0.999:
        set_bsdf(bsdf, 'Alpha', alpha)
        if hasattr(mat, 'blend_method'):
            mat.blend_method = 'BLEND'

    if use_vcol:
        attr = nt.nodes.new('ShaderNodeVertexColor')
        attr.layer_name = vcol_name
        attr.location = (-320, 120)
        if base_tint[:3] == (1.0, 1.0, 1.0):
            nt.links.new(attr.outputs['Color'], bsdf.inputs['Base Color'])
        else:
            mix = nt.nodes.new('ShaderNodeMix')
            mix.data_type = 'RGBA'
            mix.blend_type = 'MULTIPLY'
            mix.inputs['Factor'].default_value = 1.0
            mix.inputs['B'].default_value = (*base_tint[:3], 1.0)
            mix.location = (-40, 120)
            nt.links.new(attr.outputs['Color'], mix.inputs['A'])
            nt.links.new(mix.outputs['Result'], bsdf.inputs['Base Color'])

    if bump_scale > 0 and bump_strength > 0:
        tex_coord = nt.nodes.new('ShaderNodeTexCoord')
        tex_coord.location = (-520, -200)
        noise = nt.nodes.new('ShaderNodeTexNoise')
        noise.location = (-280, -200)
        noise.inputs['Scale'].default_value = bump_scale
        noise.inputs['Detail'].default_value = bump_detail
        noise.inputs['Roughness'].default_value = 0.62
        nt.links.new(tex_coord.outputs['Object'], noise.inputs['Vector'])

        bump = nt.nodes.new('ShaderNodeBump')
        bump.location = (0, -200)
        bump.inputs['Strength'].default_value = bump_strength
        bump.inputs['Distance'].default_value = 0.015
        nt.links.new(noise.outputs['Fac'], bump.inputs['Height'])
        nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])

    return mat


def assign_material(obj, mat):
    if obj.data.materials:
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)


def set_smooth(obj, smooth=True):
    mesh = obj.data
    n = len(mesh.polygons)
    if n > 0:
        mesh.polygons.foreach_set('use_smooth', [smooth] * n)
    mesh.update()


def apply_all_modifiers(obj):
    if not obj.modifiers:
        return
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    for mod in list(obj.modifiers):
        try:
            bpy.ops.object.modifier_apply(modifier=mod.name)
        except Exception as e:
            print(f"Warn: modifier_apply {mod.name} on {obj.name}: {e}")


def join_objects(objs, name, smooth=True):
    """Join a list of mesh objects into one cleanly named mesh object at origin."""
    valid = [o for o in objs if o is not None and o.type == 'MESH']
    if not valid:
        raise ValueError(f"join_objects({name}): empty list")
    for o in valid:
        apply_all_modifiers(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in valid:
        o.select_set(True)
    bpy.context.view_layer.objects.active = valid[0]
    if len(valid) > 1:
        bpy.ops.object.join()
    res = bpy.context.view_layer.objects.active
    res.name = name
    res.data.name = f"{name}_Mesh"
    # Apply transforms so vertex coordinates are world-space!
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    # Clean normals
    bm = bmesh.new()
    bm.from_mesh(res.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(res.data)
    bm.free()
    if smooth is not None:
        set_smooth(res, smooth)
    return res


def ensure_clean_mesh(obj, remove_doubles_dist=0.0):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    if remove_doubles_dist > 0:
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=remove_doubles_dist)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


# ==============================================================================
# CURVE / LOFT / LATHE / SCULPTING PRIMITIVES (High-Craft BMesh Builders)
# ==============================================================================

def catmull_rom(pts, samples_per_seg=12, closed=False):
    pts = [Vector(p) for p in pts]
    n = len(pts)
    if n < 2:
        return pts
    out = []
    segs = n if closed else n - 1
    for i in range(segs):
        p0 = pts[(i - 1) % n] if closed else pts[max(0, i - 1)]
        p1 = pts[i]
        p2 = pts[(i + 1) % n]
        p3 = pts[(i + 2) % n] if closed else pts[min(n - 1, i + 2)]
        steps = samples_per_seg
        for s in range(steps):
            t = s / steps
            t2 = t * t
            t3 = t2 * t
            v = 0.5 * (
                (2.0 * p1)
                + (-p0 + p2) * t
                + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2
                + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3
            )
            out.append(v)
    if not closed:
        out.append(pts[-1].copy())
    return out


def resample_polyline(pts, n_samples):
    pts = [Vector(p) for p in pts]
    dists = [0.0]
    for i in range(1, len(pts)):
        dists.append(dists[-1] + (pts[i] - pts[i - 1]).length)
    total = dists[-1]
    if total < 1e-8:
        return [pts[0].copy() for _ in range(n_samples)]
    res = []
    j = 0
    for k in range(n_samples):
        target = total * k / max(1, n_samples - 1)
        while j < len(dists) - 2 and dists[j + 1] < target:
            j += 1
        seg = max(dists[j + 1] - dists[j], 1e-9)
        a = (target - dists[j]) / seg
        res.append(pts[j].lerp(pts[j + 1], a))
    return res


def bishop_frames(pts, up_hint=Vector((0, 0, 1))):
    n = len(pts)
    tangents = []
    for i in range(n):
        if i == 0:
            t = pts[1] - pts[0]
        elif i == n - 1:
            t = pts[-1] - pts[-2]
        else:
            t = pts[i + 1] - pts[i - 1]
        if t.length < 1e-9:
            t = Vector((0, 0, 1))
        else:
            t.normalize()
        tangents.append(t)

    # Initial normal orthogonal to tangents[0]
    ref = up_hint if abs(tangents[0].dot(up_hint)) < 0.92 else Vector((1, 0, 0))
    n0 = (ref - tangents[0] * ref.dot(tangents[0])).normalized()
    normals = [n0]
    binormals = [tangents[0].cross(n0).normalized()]

    for i in range(1, n):
        t_prev = tangents[i - 1]
        t_cur = tangents[i]
        axis = t_prev.cross(t_cur)
        sin_a = axis.length
        cos_a = max(-1.0, min(1.0, t_prev.dot(t_cur)))
        if sin_a > 1e-7:
            axis.normalize()
            angle = math.atan2(sin_a, cos_a)
            rot = Matrix.Rotation(angle, 3, axis)
            ni = (rot @ normals[-1]).normalized()
        else:
            ni = normals[-1].copy()
        # Re-orthogonalize
        ni = (ni - t_cur * ni.dot(t_cur)).normalized()
        bi = t_cur.cross(ni).normalized()
        normals.append(ni)
        binormals.append(bi)
    return tangents, normals, binormals


def create_lofted_tube(
    name,
    pts,
    radius_fn,
    radial_segs=18,
    cap_start=True,
    cap_end=True,
    profile_fn=None,
    up_hint=Vector((0, 0, 1)),
    twist_fn=None,
    smooth=True,
):
    """
    Create a smooth Bishop-frame lofted tube with UVMap (u=along, v=around).
    radius_fn(u) -> float or (rx, ry)
    profile_fn(u, theta) -> (x_mult, y_mult) or scalar radius multiplier
    """
    pts = [Vector(p) for p in pts]
    n = len(pts)
    tangents, normals, binormals = bishop_frames(pts, up_hint=up_hint)

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    rings = []

    for i in range(n):
        u = i / max(1, n - 1)
        r = radius_fn(u) if callable(radius_fn) else radius_fn
        if isinstance(r, (tuple, list)):
            rx, ry = float(r[0]), float(r[1])
        else:
            rx = ry = float(r)
        tw = twist_fn(u) if callable(twist_fn) else 0.0
        ni = normals[i]
        bi = binormals[i]
        ring = []
        for j in range(radial_segs):
            v = j / radial_segs
            theta = v * 2.0 * math.pi + tw
            ca = math.cos(theta)
            sa = math.sin(theta)
            if profile_fn is not None:
                pm = profile_fn(u, theta)
                if isinstance(pm, (tuple, list)):
                    px, py = rx * pm[0], ry * pm[1]
                else:
                    px, py = rx * ca * pm, ry * sa * pm
            else:
                px, py = rx * ca, ry * sa
            pos = pts[i] + ni * px + bi * py
            ring.append(bm.verts.new(pos))
        rings.append((u, ring))

    for i in range(n - 1):
        u0, r0 = rings[i]
        u1, r1 = rings[i + 1]
        for j in range(radial_segs):
            jn = (j + 1) % radial_segs
            v0 = j / radial_segs
            v1 = (j + 1) / radial_segs
            try:
                f = bm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))
                f.loops[0][uv_layer].uv = (u0, v0)
                f.loops[1][uv_layer].uv = (u1, v0)
                f.loops[2][uv_layer].uv = (u1, v1)
                f.loops[3][uv_layer].uv = (u0, v1)
            except ValueError:
                pass

    if cap_start:
        c0 = bm.verts.new(pts[0] - tangents[0] * (0.002))
        r0 = rings[0][1]
        for j in range(radial_segs):
            jn = (j + 1) % radial_segs
            try:
                f = bm.faces.new((c0, r0[jn], r0[j]))
                for lp in f.loops:
                    lp[uv_layer].uv = (0.0, 0.5)
            except ValueError:
                pass

    if cap_end:
        c1 = bm.verts.new(pts[-1] + tangents[-1] * (0.002))
        r1 = rings[-1][1]
        for j in range(radial_segs):
            jn = (j + 1) % radial_segs
            try:
                f = bm.faces.new((c1, r1[j], r1[jn]))
                for lp in f.loops:
                    lp[uv_layer].uv = (1.0, 0.5)
            except ValueError:
                pass

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    set_smooth(obj, smooth)
    return obj


def create_ribbon(name, pts, width_fn, thick=0.0, up_hint=Vector((0, 0, 1)), twist_fn=None):
    """Create a sculpted ribbon (with optional solid thickness) and UVMap (u=along, v=across)."""
    pts = [Vector(p) for p in pts]
    n = len(pts)
    tangents, normals, binormals = bishop_frames(pts, up_hint=up_hint)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    rows = []
    for i in range(n):
        u = i / max(1, n - 1)
        w = width_fn(u) if callable(width_fn) else float(width_fn)
        tw = twist_fn(u) if callable(twist_fn) else 0.0
        ni = normals[i] * math.cos(tw) + binormals[i] * math.sin(tw)
        v_left = bm.verts.new(pts[i] - ni * (w * 0.5))
        v_mid = bm.verts.new(pts[i])
        v_right = bm.verts.new(pts[i] + ni * (w * 0.5))
        rows.append((u, [v_left, v_mid, v_right]))
    for i in range(n - 1):
        u0, r0 = rows[i]
        u1, r1 = rows[i + 1]
        for j in range(2):
            v0 = j * 0.5
            v1 = (j + 1) * 0.5
            try:
                f = bm.faces.new((r0[j], r1[j], r1[j + 1], r0[j + 1]))
                f.loops[0][uv_layer].uv = (u0, v0)
                f.loops[1][uv_layer].uv = (u1, v0)
                f.loops[2][uv_layer].uv = (u1, v1)
                f.loops[3][uv_layer].uv = (u0, v1)
            except ValueError:
                pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    if thick > 0:
        sol = obj.modifiers.new("Solidify", 'SOLIDIFY')
        sol.thickness = thick
        sol.offset = 0.0
        apply_all_modifiers(obj)
    set_smooth(obj, True)
    return obj


def create_lathe(name, profile_rz, segments=36, loc=(0, 0, 0), rot=(0, 0, 0), cap_bottom=True, cap_top=True, smooth=True, radial_mod_fn=None):
    """Create a revolved mesh around local Z axis from list of (r, z) tuples."""
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    rings = []
    n_p = len(profile_rz)
    for i, (r, z) in enumerate(profile_rz):
        v = i / max(1, n_p - 1)
        ring = []
        for j in range(segments):
            u = j / segments
            ang = u * 2.0 * math.pi
            rm = radial_mod_fn(r, z, ang, v) if radial_mod_fn else r
            ring.append(bm.verts.new(Vector((rm * math.cos(ang), rm * math.sin(ang), z))))
        rings.append((v, ring))

    for i in range(n_p - 1):
        v0, r0 = rings[i]
        v1, r1 = rings[i + 1]
        for j in range(segments):
            jn = (j + 1) % segments
            u0 = j / segments
            u1 = (j + 1) / segments
            try:
                f = bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
                f.loops[0][uv_layer].uv = (u0, v0)
                f.loops[1][uv_layer].uv = (u1, v0)
                f.loops[2][uv_layer].uv = (u1, v1)
                f.loops[3][uv_layer].uv = (u0, v1)
            except ValueError:
                pass

    if cap_bottom and profile_rz[0][0] > 1e-5:
        c = bm.verts.new(Vector((0, 0, profile_rz[0][1])))
        r0 = rings[0][1]
        for j in range(segments):
            jn = (j + 1) % segments
            try:
                f = bm.faces.new((c, r0[jn], r0[j]))
                for lp in f.loops:
                    lp[uv_layer].uv = (0.5, 0.0)
            except ValueError:
                pass
    if cap_top and profile_rz[-1][0] > 1e-5:
        c = bm.verts.new(Vector((0, 0, profile_rz[-1][1])))
        r1 = rings[-1][1]
        for j in range(segments):
            jn = (j + 1) % segments
            try:
                f = bm.faces.new((c, r1[j], r1[jn]))
                for lp in f.loops:
                    lp[uv_layer].uv = (0.5, 1.0)
            except ValueError:
                pass

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot, 'XYZ')
    bpy.context.scene.collection.objects.link(obj)
    set_smooth(obj, smooth)
    return obj


def create_beveled_box(name, size, loc=(0, 0, 0), rot=(0, 0, 0), bevel_w=0.015, bevel_segs=2, subsurf=0, smooth=True):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = Vector(size)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel_w > 0:
        bev = obj.modifiers.new("Bevel", 'BEVEL')
        bev.width = bevel_w
        bev.segments = bevel_segs
        bev.limit_method = 'ANGLE'
        bev.angle_limit = math.radians(30)
    if subsurf > 0:
        sub = obj.modifiers.new("SubSurf", 'SUBSURF')
        sub.levels = subsurf
        sub.render_levels = subsurf
    apply_all_modifiers(obj)
    set_smooth(obj, smooth)
    return obj


def create_ellipsoid(name, radii, loc=(0, 0, 0), rot=(0, 0, 0), segs=24, rings=16, deform_fn=None, smooth=True):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=1.0, location=(0, 0, 0))
    obj = bpy.context.active_object
    obj.name = name
    rx, ry, rz = radii
    mesh = obj.data
    for v in mesh.vertices:
        p = Vector((v.co.x * rx, v.co.y * ry, v.co.z * rz))
        if deform_fn is not None:
            p = deform_fn(p, v.co)
        v.co = p
    mesh.update()
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot, 'XYZ')
    set_smooth(obj, smooth)
    return obj


def create_ruyi_cloud_scroll(name, scale=1.0, loc=(0, 0, 0), rot=(0, 0, 0), height=0.32, flip_x=False):
    """
    Crisp sculpted Ming Imperial Ruyi Auspicious Cloud (明代如意祥云座/浮雕云卷):
    Built from layered spiral-scrolled beveled lobes + raised scroll-ridge curls (NOT blobs!).
    """
    parts = []
    sx = -1.0 if flip_x else 1.0

    # Primary Ruyi heart-scroll head (3 stepped lobes with crisp beveled rim!)
    lobe_specs = [
        (0.0, 0.0, 0.0, 0.52, 0.42, height * 0.56),
        (-0.36 * sx, -0.06, -0.03, 0.36, 0.32, height * 0.44),
        (0.38 * sx, -0.04, -0.02, 0.38, 0.32, height * 0.46),
        (0.0, 0.24, 0.05, 0.30, 0.24, height * 0.38),
    ]
    for idx, (lx, ly, lz, rx, ry, rz) in enumerate(lobe_specs):
        def _carve_lobe(p, raw, _rz=rz):
            # Flatten bottom, sharpen upper cornice edge like carved Ming stone/bronze cloud!
            z_norm = raw.z
            if z_norm < -0.25:
                p.z = -_rz * 0.52 + (z_norm + 0.25) * _rz * 0.22
            elif z_norm > 0.45:
                # Crisp carved rim shelf + slight central dish
                r_xy = math.hypot(raw.x, raw.y)
                rim = math.exp(-((r_xy - 0.72) / 0.18) ** 2) * _rz * 0.22
                p.z += rim
            return p
        o = create_ellipsoid(
            f"{name}_lobe_{idx}",
            (rx * scale, ry * scale, rz * scale),
            loc=(lx * scale, ly * scale, lz * scale),
            segs=24, rings=14, deform_fn=_carve_lobe
        )
        parts.append(o)

    # Raised spiral scroll curls (卷云脊线) sweeping cleanly over the lobes
    for side in (-1, 1):
        pts = []
        for k in range(28):
            t = k / 27.0
            ang = t * 2.55 * math.pi
            rad = (0.36 * (1.0 - 0.68 * t)) * scale
            px = (side * 0.30 * sx + side * sx * math.cos(ang) * rad * 0.85) * scale
            py = (0.04 + math.sin(ang) * rad * 0.78) * scale
            pz = (height * (0.28 + 0.26 * (1.0 - t))) * scale
            pts.append(Vector((px, py, pz)))
        curl = create_lofted_tube(
            f"{name}_curl_{side}",
            pts,
            radius_fn=lambda u, _s=scale, _h=height: _s * _h * (0.16 * (1.0 - 0.55 * u)),
            radial_segs=10,
            cap_start=True,
            cap_end=True,
        )
        parts.append(curl)

    # Compact sculpted Ming cloud tail scroll (thick curled volute — zero stray thin strands!)
    tail_pts = catmull_rom([
        Vector((0.26 * sx * scale, -0.06 * scale, height * 0.08 * scale)),
        Vector((0.58 * sx * scale, -0.14 * scale, height * 0.14 * scale)),
        Vector((0.88 * sx * scale, -0.02 * scale, height * 0.18 * scale)),
        Vector((1.06 * sx * scale,  0.14 * scale, height * 0.12 * scale)),
        Vector((0.92 * sx * scale,  0.22 * scale, height * 0.08 * scale)),
    ], samples_per_seg=8)
    tail = create_lofted_tube(
        f"{name}_tail",
        tail_pts,
        radius_fn=lambda u, _s=scale, _h=height: (
            _s * _h * (0.42 * (1.0 - 0.55 * u) + 0.08),
            _s * _h * (0.28 * (1.0 - 0.52 * u) + 0.06),
        ),
        radial_segs=14,
    )
    parts.append(tail)

    obj = join_objects(parts, name, smooth=True)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot, 'XYZ')
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return obj


def create_imperial_dragon_head(name, scale=1.0, loc=(0, 0, 0), rot=(0, 0, 0), mouth_open=0.35):
    """
    Museum-grade Ming/Yuan Imperial Sculpted Dragon Head (facing +Y in local Blender space,
    +Z up, +/-X symmetric) — rich anatomical layering: cranium, heavy furrowed brow ridges,
    orbital sockets + eyeballs, upturned snout with ruyi nose crest & flared nostrils,
    articulated upper/lower jaws with fangs & curled tongue, swept branching stag horns,
    flowing cheek mane tufts & dorsal neck crest!
    """
    parts = []
    S = scale

    # 1. Cranium & Muscular Cheekbones (颅顶与颧骨)
    def _cranium(p, raw):
        # Broaden brow & flatten crown slightly like Ming bronze/stone carving
        if raw.y > 0.1 and raw.z > 0.0:
            p.x *= 1.0 + 0.18 * raw.y
        if raw.z > 0.55:
            p.z -= 0.06 * S * (raw.z - 0.55)
        return p
    parts.append(create_ellipsoid(f"{name}_cranium", (0.42 * S, 0.48 * S, 0.36 * S), loc=(0, 0.0, 0.14 * S), segs=24, rings=16, deform_fn=_cranium))

    # 2. Upper Snout Bridge + Upturned Ruyi Nose Crest (高隆龙鼻与如意鼻头)
    snout_pts = catmull_rom([
        Vector((0, 0.18 * S, 0.16 * S)),
        Vector((0, 0.52 * S, 0.15 * S)),
        Vector((0, 0.84 * S, 0.18 * S)),
        Vector((0, 1.02 * S, 0.25 * S)),
    ], samples_per_seg=8)
    def _snout_prof(u, th):
        # Flattened underside, rounded-faceted upper ridge
        x = math.cos(th) * (1.0 + 0.15 * math.sin(u * math.pi))
        y = math.sin(th)
        if y < 0:
            y *= 0.52
        return (x, y)
    parts.append(create_lofted_tube(
        f"{name}_snout",
        snout_pts,
        radius_fn=lambda u: (0.29 * S * (1.0 - 0.22 * u), 0.20 * S * (1.0 - 0.12 * u)),
        radial_segs=18,
        profile_fn=_snout_prof,
    ))

    # Curled Ruyi snout tip & Twin Flared Nostrils (卷云鼻翼)
    parts.append(create_ellipsoid(f"{name}_nose_crest", (0.24 * S, 0.16 * S, 0.14 * S), loc=(0, 1.03 * S, 0.30 * S), rot=(0.35, 0, 0), segs=20, rings=12))
    for sx in (-1, 1):
        parts.append(create_ellipsoid(f"{name}_nostril_{sx}", (0.12 * S, 0.13 * S, 0.10 * S), loc=(sx * 0.17 * S, 0.90 * S, 0.23 * S), rot=(0.15, sx * 0.2, sx * -0.35), segs=16, rings=10))
        # Upper lip scroll curling outward (龙吻翻唇)
        lip_pts = catmull_rom([
            Vector((sx * 0.24 * S, 0.98 * S, 0.14 * S)),
            Vector((sx * 0.34 * S, 0.72 * S, 0.08 * S)),
            Vector((sx * 0.36 * S, 0.36 * S, 0.04 * S)),
            Vector((sx * 0.42 * S, 0.12 * S, 0.12 * S)),
        ], samples_per_seg=6)
        parts.append(create_lofted_tube(f"{name}_ulip_{sx}", lip_pts, radius_fn=lambda u: 0.085 * S * (0.95 - 0.35 * u), radial_segs=10))

    # 3. Heavy Sculpted Eyebrow Ridges & Fierce Prominent Eyeballs (浓眉环眼)
    for sx in (-1, 1):
        brow_pts = catmull_rom([
            Vector((sx * 0.09 * S, 0.56 * S, 0.33 * S)),
            Vector((sx * 0.28 * S, 0.46 * S, 0.44 * S)),
            Vector((sx * 0.44 * S, 0.26 * S, 0.40 * S)),
            Vector((sx * 0.50 * S, 0.02 * S, 0.34 * S)),
        ], samples_per_seg=7)
        parts.append(create_lofted_tube(
            f"{name}_brow_{sx}",
            brow_pts,
            radius_fn=lambda u: 0.095 * S * (0.65 + 0.55 * math.sin(u * math.pi)),
            radial_segs=12,
        ))
        # Upper & lower eyelid collar + fierce round eyeball
        parts.append(create_ellipsoid(f"{name}_eyeball_{sx}", (0.105 * S, 0.105 * S, 0.105 * S), loc=(sx * 0.31 * S, 0.38 * S, 0.28 * S), segs=18, rings=12))
        parts.append(create_ellipsoid(f"{name}_cheekboss_{sx}", (0.20 * S, 0.22 * S, 0.16 * S), loc=(sx * 0.35 * S, 0.20 * S, 0.10 * S), segs=16, rings=10))

    # 4. Articulated Lower Jaw, Chin Beard & Fangs (张口獠牙与龙须)
    jaw_drop = mouth_open * S
    jaw_pts = catmull_rom([
        Vector((0, 0.06 * S, -0.06 * S)),
        Vector((0, 0.44 * S, -0.14 * S - jaw_drop * 0.45)),
        Vector((0, 0.80 * S, -0.12 * S - jaw_drop * 0.85)),
        Vector((0, 0.96 * S, -0.02 * S - jaw_drop * 0.72)),
    ], samples_per_seg=7)
    parts.append(create_lofted_tube(
        f"{name}_jaw",
        jaw_pts,
        radius_fn=lambda u: (0.25 * S * (1.0 - 0.34 * u), 0.11 * S * (1.0 - 0.18 * u)),
        radial_segs=14,
    ))
    # Curled tongue inside mouth
    tongue_pts = catmull_rom([
        Vector((0, 0.28 * S, -0.05 * S - jaw_drop * 0.25)),
        Vector((0, 0.58 * S, -0.04 * S - jaw_drop * 0.48)),
        Vector((0, 0.76 * S, 0.04 * S - jaw_drop * 0.32)),
    ], samples_per_seg=6)
    parts.append(create_lofted_tube(f"{name}_tongue", tongue_pts, radius_fn=lambda u: (0.11 * S * (1.0 - 0.5 * u), 0.045 * S), radial_segs=10))

    # Four sharp curved fangs + side teeth
    for sx in (-1, 1):
        # Upper fang
        uf_pts = [
            Vector((sx * 0.20 * S, 0.84 * S, 0.10 * S)),
            Vector((sx * 0.21 * S, 0.86 * S, -0.02 * S)),
            Vector((sx * 0.19 * S, 0.83 * S, -0.14 * S)),
        ]
        parts.append(create_lofted_tube(f"{name}_ufang_{sx}", uf_pts, radius_fn=lambda u: 0.042 * S * (1.0 - 0.85 * u) + 0.005 * S, radial_segs=8))
        # Lower fang
        lf_pts = [
            Vector((sx * 0.16 * S, 0.76 * S, -0.08 * S - jaw_drop * 0.72)),
            Vector((sx * 0.17 * S, 0.78 * S, 0.02 * S - jaw_drop * 0.65)),
            Vector((sx * 0.15 * S, 0.77 * S, 0.11 * S - jaw_drop * 0.58)),
        ]
        parts.append(create_lofted_tube(f"{name}_lfang_{sx}", lf_pts, radius_fn=lambda u: 0.035 * S * (1.0 - 0.85 * u) + 0.004 * S, radial_segs=8))
        # Long flowing Ming dragon whiskers curling gracefully back along cheeks (龙须)
        wh_pts = catmull_rom([
            Vector((sx * 0.24 * S, 0.90 * S, 0.18 * S)),
            Vector((sx * 0.46 * S, 0.76 * S, 0.12 * S)),
            Vector((sx * 0.62 * S, 0.36 * S, 0.02 * S)),
            Vector((sx * 0.56 * S, -0.12 * S, 0.10 * S)),
            Vector((sx * 0.44 * S, -0.45 * S, 0.20 * S)),
        ], samples_per_seg=8)
        parts.append(create_lofted_tube(f"{name}_whisker_{sx}", wh_pts, radius_fn=lambda u: 0.042 * S * (1.0 - 0.72 * u) + 0.008 * S, radial_segs=8))

    # 5. Swept Branching Imperial Stag Horns (双叉龙角)
    for sx in (-1, 1):
        horn_main = catmull_rom([
            Vector((sx * 0.18 * S, 0.06 * S, 0.38 * S)),
            Vector((sx * 0.28 * S, -0.22 * S, 0.62 * S)),
            Vector((sx * 0.36 * S, -0.58 * S, 0.84 * S)),
            Vector((sx * 0.32 * S, -0.88 * S, 1.02 * S)),
        ], samples_per_seg=7)
        parts.append(create_lofted_tube(f"{name}_horn_{sx}", horn_main, radius_fn=lambda u: 0.072 * S * (1.0 - 0.75 * u) + 0.012 * S, radial_segs=10))
        # Fork tine
        tine = catmull_rom([
            Vector((sx * 0.29 * S, -0.32 * S, 0.68 * S)),
            Vector((sx * 0.44 * S, -0.42 * S, 0.88 * S)),
            Vector((sx * 0.48 * S, -0.50 * S, 1.04 * S)),
        ], samples_per_seg=5)
        parts.append(create_lofted_tube(f"{name}_tine_{sx}", tine, radius_fn=lambda u: 0.046 * S * (1.0 - 0.78 * u) + 0.008 * S, radial_segs=8))

    # 6. Flowing Sculpted Cheek Mane & Crown Locks (飘逸龙鬣)
    for sx in (-1, 1):
        for k in range(3):
            z_off = (0.28 - k * 0.15) * S
            y_off = (-0.06 - k * 0.05) * S
            mane_pts = catmull_rom([
                Vector((sx * 0.34 * S, y_off + 0.12 * S, z_off)),
                Vector((sx * (0.50 + k * 0.03) * S, y_off - 0.18 * S, z_off + 0.04 * S)),
                Vector((sx * (0.44 + k * 0.02) * S, y_off - 0.52 * S, z_off + 0.12 * S)),
            ], samples_per_seg=6)
            parts.append(create_lofted_tube(f"{name}_mane_{sx}_{k}", mane_pts, radius_fn=lambda u: 0.075 * S * (1.0 - 0.82 * u) + 0.01 * S, radial_segs=8))
    # Chin goatee tuft
    chin_pts = catmull_rom([
        Vector((0, 0.72 * S, -0.18 * S - jaw_drop * 0.82)),
        Vector((0, 0.56 * S, -0.34 * S - jaw_drop * 0.78)),
        Vector((0, 0.34 * S, -0.42 * S - jaw_drop * 0.60)),
    ], samples_per_seg=5)
    parts.append(create_lofted_tube(f"{name}_chin_{name}", chin_pts, radius_fn=lambda u: 0.068 * S * (1.0 - 0.80 * u) + 0.01 * S, radial_segs=8))

    obj = join_objects(parts, name, smooth=True)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot, 'XYZ')
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return obj


def create_beveled_carapace(name, rx, ry, rz, center=(0, 0, 0), stele_socket=None, segs=64, rings=38):
    """
    True 3D Ming-carved hexagonal-scute Tortoise / Bixi Carapace (龟甲六角盾片浮雕).
    Constructed in Blender Z-up: length along Y (head toward +Y or -Y), width along X, dome +Z.
    stele_socket: optional (half_w_x, half_d_y, flat_z) to carve a crisp flat Ming mortise platform on top!
    """
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    cx, cy, cz = center

    # Hexagonal scute seed centers in normalized dome (nx, ny) plane:
    # 5 central vertebral plates + 2x4 lateral costal plates
    scute_centers = []
    for k in range(5):
        sy = -0.66 + k * 0.33
        scute_centers.append((0.0, sy, 1.0))
    for side in (-1.0, 1.0):
        for k in range(4):
            sy = -0.50 + k * 0.335
            scute_centers.append((side * 0.48, sy, 0.94))

    def eval_shell(u, v):
        # u in [0, 1] around perimeter; v in [0, 1] from crown (0) to lower flared rim (1)
        ang = u * 2.0 * math.pi
        # Dome profile: proud rounded vault + crisp flared Ming skirt rim
        if v < 0.86:
            t = v / 0.86
            r_rad = math.sin(t * math.pi * 0.5)
            z_dome = math.cos(t * math.pi * 0.5) ** 0.82
        else:
            t = (v - 0.86) / 0.14
            r_rad = 1.0 + 0.10 * math.sin(t * math.pi * 0.65)
            z_dome = -0.14 * t
        nx = r_rad * math.cos(ang)
        ny = r_rad * math.sin(ang)

        # Voronoi distance to nearest two scute centers for sharp beveled hexagonal grooves!
        dists = []
        for sx, sy, w in scute_centers:
            dx = (nx - sx) * 1.08
            dy = (ny - sy) * 1.0
            dists.append(math.hypot(dx, dy) / w)
        dists.sort()
        d1, d2 = dists[0], dists[1]
        edge_gap = d2 - d1  # 0 at hexagonal seam, positive inside scute!

        # Crisp Ming beveled plateau + concentric growth rings on each scute
        scute_mask = max(0.0, min(1.0, (0.82 - r_rad) / 0.14))
        bevel_h = min(1.0, edge_gap / 0.075)
        bevel_h = bevel_h * bevel_h * (3.0 - 2.0 * bevel_h)
        growth_ring = 0.016 * math.sin(edge_gap * 68.0) * bevel_h
        # Raised central dorsal keel ridge along X=0
        keel = math.exp(-(nx / 0.095) ** 2) * 0.055 * (1.0 - min(1.0, abs(ny) / 0.85))
        # Marginal rim plates (24 beveled skirt tiles around rim)
        rim_mask = max(0.0, min(1.0, (r_rad - 0.78) / 0.10)) * (1.0 - max(0.0, min(1.0, (v - 0.94) / 0.06)))
        rim_groove = abs(math.sin(ang * 12.0))
        rim_bump = rim_mask * (0.045 * (rim_groove ** 0.35) - 0.015)

        relief = scute_mask * (0.088 * bevel_h + growth_ring + keel - 0.032) + rim_bump
        px = cx + nx * rx * (1.0 + relief * 0.16)
        py = cy + ny * ry * (1.0 + relief * 0.14)
        pz = cz + (z_dome + relief) * rz

        # Optional flat carved mortise socket on crown for Ming imperial stele!
        if stele_socket is not None:
            sw, sd, sz_top = stele_socket
            dx_s = max(0.0, abs(px - cx) - sw)
            dy_s = max(0.0, abs(py - cy) - sd)
            s_dist = math.hypot(dx_s, dy_s)
            if s_dist < 0.18:
                blend = 1.0 - s_dist / 0.18
                blend = blend * blend * (3.0 - 2.0 * blend)
                pz = pz * (1.0 - blend) + (cz + sz_top) * blend

        return Vector((px, py, pz))

    grid = []
    # Top apex
    apex = bm.verts.new(eval_shell(0.0, 0.002))
    for i in range(1, rings + 1):
        v = i / rings
        row = []
        for j in range(segs):
            u = j / segs
            row.append(bm.verts.new(eval_shell(u, v)))
        grid.append((v, row))

    # Apex fan
    v1, r1 = grid[0]
    for j in range(segs):
        jn = (j + 1) % segs
        f = bm.faces.new((apex, r1[j], r1[jn]))
        f.loops[0][uv_layer].uv = (0.5, 0.0)
        f.loops[1][uv_layer].uv = (j / segs, v1)
        f.loops[2][uv_layer].uv = ((j + 1) / segs, v1)

    for i in range(len(grid) - 1):
        v0, r0 = grid[i]
        v1, r1 = grid[i + 1]
        for j in range(segs):
            jn = (j + 1) % segs
            u0, u1 = j / segs, (j + 1) / segs
            f = bm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))
            f.loops[0][uv_layer].uv = (u0, v0)
            f.loops[1][uv_layer].uv = (u0, v1)
            f.loops[2][uv_layer].uv = (u1, v1)
            f.loops[3][uv_layer].uv = (u1, v0)

    # Solid underside plastron cap so shell is watertight for 3D printing!
    bot_c = bm.verts.new(Vector((cx, cy, cz - rz * 0.18)))
    last_r = grid[-1][1]
    for j in range(segs):
        jn = (j + 1) % segs
        f = bm.faces.new((bot_c, last_r[jn], last_r[j]))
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


# ==============================================================================
# FAST BVH RAYTRACED AMBIENT OCCLUSION + VERTEX COLOR + UV1 CONTRACT BAKER
# ==============================================================================

def _fibonacci_hemisphere(n_dirs=28):
    dirs = []
    phi = math.pi * (3.0 - math.sqrt(5.0))
    for i in range(n_dirs):
        z = (i + 0.5) / n_dirs  # [0, 1] upper hemisphere
        r = math.sqrt(max(0.0, 1.0 - z * z))
        theta = phi * i
        dirs.append(Vector((math.cos(theta) * r, math.sin(theta) * r, z)))
    return dirs


def build_scene_bvh(objs):
    """Build combined world-space BVHTree for fast multi-object AO raycasting."""
    bm = bmesh.new()
    deps = bpy.context.evaluated_depsgraph_get()
    for o in objs:
        if o.type != 'MESH':
            continue
        eo = o.evaluated_get(deps)
        me = eo.to_mesh()
        me.transform(o.matrix_world)
        bm.from_mesh(me)
        eo.to_mesh_clear()
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bvh = BVHTree.FromBMesh(bm)
    bm.free()
    return bvh


def compute_vertex_ao_and_curvature(obj, scene_bvh=None, ao_dist=0.45, n_rays=24):
    """
    Returns per-vertex (ao, curvature) numpy arrays in [0, 1].
    ao: 1.0 = fully open, 0.15 = deep crevice.
    curvature: 0.5 = flat, >0.5 = convex ridge, <0.5 = concave crease.
    """
    mesh = obj.data
    n_verts = len(mesh.vertices)
    if n_verts == 0:
        return np.ones(0, dtype=np.float32), np.full(0, 0.5, dtype=np.float32)

    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.verts.ensure_lookup_table()
    bm.normal_update()

    # Discrete mean curvature estimate via neighbor Laplacian dot normal
    curv = np.full(n_verts, 0.5, dtype=np.float32)
    for idx, v in enumerate(bm.verts):
        if not v.link_edges:
            continue
        avg = Vector((0, 0, 0))
        cnt = 0
        for e in v.link_edges:
            avg += e.other_vert(v).co
            cnt += 1
        avg /= cnt
        diff = v.co - avg
        # Positive when vertex protrudes outward along normal (ridge!)
        c_val = diff.dot(v.normal) / max(diff.length + 1e-4, 0.015)
        curv[idx] = max(0.0, min(1.0, 0.5 + c_val * 0.65))

    # BVH hemisphere AO raycast
    ao = np.ones(n_verts, dtype=np.float32)
    if scene_bvh is not None and n_rays > 0:
        hemi = _fibonacci_hemisphere(n_rays)
        mw = obj.matrix_world
        mwn = mw.to_3x3().inverted_safe().transposed()
        eps = max(0.002, ao_dist * 0.008)
        for idx, v in enumerate(bm.verts):
            p = mw @ v.co
            n = (mwn @ v.normal).normalized()
            ref = Vector((0, 0, 1)) if abs(n.z) < 0.9 else Vector((1, 0, 0))
            t1 = n.cross(ref).normalized()
            t2 = n.cross(t1).normalized()
            origin = p + n * eps
            occ = 0.0
            for d in hemi:
                ray_dir = (t1 * d.x + t2 * d.y + n * d.z).normalized()
                hit = scene_bvh.ray_cast(origin, ray_dir, ao_dist)
                if hit[0] is not None:
                    # Distance-weighted occlusion
                    occ += (1.0 - hit[3] / ao_dist) ** 0.75
            ao[idx] = max(0.14, min(1.0, 1.0 - (occ / n_rays) * 0.92))

    bm.free()
    return ao, curv


def srgb_to_linear_rgb(rgb):
    out = []
    for c in rgb[:3]:
        c = max(0.0, min(1.0, float(c)))
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return out


def write_vcol_and_uv1(obj, color_fn, uv1_fn=None, ao_arr=None, curv_arr=None, vcol_name="Color"):
    """
    Populate Blender 4.2 Color Attribute ('Color' -> glTF COLOR_0) and second UV map ('UVMap_AO' -> glTF TEXCOORD_1).
    IMPORTANT (Blender 4.2 CustomData safety):
      1. Create all UV and Color layers BEFORE taking .data references (creation reallocates CustomData!).
      2. Keep 'UVMap' active & active_render so glTF ALWAYS exports UVMap -> TEXCOORD_0 and UVMap_AO -> TEXCOORD_1!
    """
    mesh = obj.data
    # Step 1: Ensure all layers exist first before reading/writing any .data pointers!
    if "UVMap" not in mesh.uv_layers:
        mesh.uv_layers.new(name="UVMap")
    if "UVMap_AO" not in mesh.uv_layers:
        mesh.uv_layers.new(name="UVMap_AO")
    if vcol_name in mesh.color_attributes:
        mesh.color_attributes.remove(mesh.color_attributes[vcol_name])
    # Use POINT domain FLOAT_COLOR: 100% immune to Blender 3.4.1 glTF exporter CORNER index bug
    # and exports exact linear RGBA in both Blender 3.4 and 4.2 LTS!
    mesh.color_attributes.new(name=vcol_name, type='FLOAT_COLOR', domain='POINT')

    # Step 2: Pin UVMap as active/render UV (index 0 -> TEXCOORD_0 in glTF!)
    mesh.uv_layers.active = mesh.uv_layers["UVMap"]
    mesh.uv_layers.active_index = mesh.uv_layers.find("UVMap")
    mesh.uv_layers["UVMap"].active_render = True
    col_attr = mesh.color_attributes[vcol_name]
    mesh.color_attributes.active_color = col_attr
    mesh.color_attributes.render_color_index = mesh.color_attributes.find(vcol_name)

    # Step 3: Now safely acquire layer data references
    uv0_layer = mesh.uv_layers["UVMap"].data
    uv1_layer = mesh.uv_layers["UVMap_AO"].data
    verts = mesh.vertices
    n_verts = len(verts)
    if ao_arr is None:
        ao_arr = np.ones(n_verts, dtype=np.float32)
    if curv_arr is None:
        curv_arr = np.full(n_verts, 0.5, dtype=np.float32)

    # Gather representative UV0 per vertex (average across incident loops)
    vert_uv0 = [None] * n_verts
    for poly in mesh.polygons:
        for li in poly.loop_indices:
            vi = mesh.loops[li].vertex_index
            uv0 = uv0_layer[li].uv
            u0_val, v0_val = float(uv0[0]), float(uv0[1])
            if vert_uv0[vi] is None:
                vert_uv0[vi] = (u0_val, v0_val)
            ao = float(ao_arr[vi])
            cv = float(curv_arr[vi])
            if uv1_fn is not None:
                u1, v1 = uv1_fn(verts[vi].co, verts[vi].normal, ao, cv, (u0_val, v0_val))
            else:
                u1, v1 = ao, cv
            uv1_layer[li].uv = (float(u1), float(v1))

    for vi in range(n_verts):
        v = verts[vi]
        uv0_v = vert_uv0[vi] if vert_uv0[vi] is not None else (0.0, 0.0)
        ao = float(ao_arr[vi])
        cv = float(curv_arr[vi])
        rgb_srgb = color_fn(v.co, v.normal, ao, cv, uv0_v)
        lin = srgb_to_linear_rgb(rgb_srgb)
        col_attr.data[vi].color = (lin[0], lin[1], lin[2], 1.0)

    mesh.update()


def smart_uv_if_missing(obj):
    mesh = obj.data
    if "UVMap" in mesh.uv_layers and len(mesh.uv_layers["UVMap"].data) > 0:
        # Check if non-zero
        uvs = mesh.uv_layers["UVMap"].data
        if any(abs(uvs[i].uv[0]) > 1e-5 or abs(uvs[i].uv[1]) > 1e-5 for i in range(min(50, len(uvs)))):
            return
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.02)
    bpy.ops.object.mode_set(mode='OBJECT')


# ==============================================================================
# EXPORT (.glb + .stl + .blend) & CYCLES+OIDN 4-ANGLE STUDIO VERIFICATION RENDER
# ==============================================================================

def export_all_formats(mesh_objs, out_base, export_stl=True, save_blend=True):
    """
    Export selected mesh_objs to:
      - {out_base}.glb  (Y-up WebGL2 / Three.js ready, COLOR_0 + TEXCOORD_0 + TEXCOORD_1)
      - {out_base}.stl  (3D-printable mesh)
      - {out_base}.blend
    Returns dict with stats.
    """
    os.makedirs(os.path.dirname(out_base), exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    for o in mesh_objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = mesh_objs[0]

    glb_path = f"{out_base}.glb"
    # Build safe kwargs across Blender 3.4 / 4.2
    props = {p.identifier for p in bpy.ops.export_scene.gltf.get_rna_type().properties}
    kw = dict(
        filepath=glb_path,
        export_format='GLB',
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials='EXPORT',
        export_animations=False,
    )
    if 'export_vertex_color' in props:
        kw['export_vertex_color'] = 'ACTIVE'
    elif 'export_colors' in props:
        kw['export_colors'] = True
    if 'export_all_vertex_colors' in props:
        kw['export_all_vertex_colors'] = True
    if 'export_attributes' in props:
        kw['export_attributes'] = True
    if 'export_extras' in props:
        kw['export_extras'] = True
    if 'export_meshopt_compression_enable' in props:
        kw['export_meshopt_compression_enable'] = True
    if 'export_meshopt_extension' in props:
        kw['export_meshopt_extension'] = 'EXT_meshopt_compression'

    bpy.ops.export_scene.gltf(**kw)

    stl_path = None
    if export_stl and os.environ.get("WUDANG_SKIP_STL") != "1":
        stl_path = f"{out_base}.stl"
        try:
            bpy.ops.wm.stl_export(filepath=stl_path, export_selected_objects=True, apply_modifiers=True)
        except Exception:
            try:
                bpy.ops.export_mesh.stl(filepath=stl_path, use_selection=True, use_mesh_modifiers=True)
            except Exception:
                stl_path = None

    blend_path = None
    if save_blend and os.environ.get("WUDANG_SKIP_BLEND") != "1":
        blend_path = f"{out_base}.blend"
        bpy.ops.wm.save_as_mainfile(filepath=blend_path)

    # Inspect exported GLB
    with open(glb_path, 'rb') as f:
        data = f.read()
    jlen = struct.unpack_from('<I', data, 12)[0]
    g = json.loads(data[20:20 + jlen].decode('utf-8'))
    tris = sum(
        g['accessors'][pr['indices']]['count'] // 3
        for m in g.get('meshes', [])
        for pr in m.get('primitives', [])
        if 'indices' in pr
    )
    nodes = [n.get('name') for n in g.get('nodes', []) if 'mesh' in n]
    attrs_summary = {}
    for n in g.get('nodes', []):
        if 'mesh' in n:
            pr = g['meshes'][n['mesh']]['primitives'][0]
            attrs_summary[n.get('name')] = sorted(pr['attributes'].keys())

    info = {
        'glb': glb_path,
        'glb_kb': round(len(data) / 1024.0, 1),
        'tris': tris,
        'nodes': nodes,
        'attrs': attrs_summary,
        'stl': stl_path,
        'blend': blend_path,
    }
    print(f"[EXPORT] {os.path.basename(glb_path)}: {info['glb_kb']} KB, {tris} tris, {len(nodes)} nodes")
    return info


def render_4angle_sheet(mesh_objs, out_png, title="", samples=48, tile_w=720, tile_h=540, angles=None):
    """
    Render a museum-lit 4-angle studio showcase contact sheet (Hero 3/4, Front, Side, Back/Top)
    using Cycles CPU + OpenImageDenoise (when available) and stitch into a crisp 2x2 PNG.
    """
    if os.environ.get("WUDANG_SKIP_RENDER") == "1":
        print(f"[RENDER] Skipped (WUDANG_SKIP_RENDER=1): {out_png}")
        return out_png
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    try:
        scene.cycles.use_denoising = True
        scene.cycles.denoiser = 'OPENIMAGEDENOISE'
    except Exception:
        scene.cycles.use_denoising = False
    scene.render.resolution_x = tile_w
    scene.render.resolution_y = tile_h
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = 'Filmic'
    try:
        scene.view_settings.look = 'Medium High Contrast'
    except Exception:
        pass

    # Compute world bounding box
    bpy.context.view_layer.update()
    pts = []
    for o in mesh_objs:
        for c in o.bound_box:
            pts.append(o.matrix_world @ Vector(c))
    min_v = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    max_v = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    center = (min_v + max_v) * 0.5
    size = max_v - min_v
    radius = max(size.length * 0.5, 0.25)

    # Studio environment
    world = bpy.data.worlds.new("WudangStudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.028, 0.036, 0.050, 1.0)
        bg.inputs[1].default_value = 0.55

    # Subtle dark slate museum pedestal disk under model
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=radius * 1.45, depth=radius * 0.08, location=(center.x, center.y, min_v.z - radius * 0.042))
    floor_obj = bpy.context.active_object
    floor_obj.name = "_StudioPedestal"
    floor_mat = make_vcol_pbr_material("_PedestalMat", base_tint=(0.04, 0.048, 0.062, 1.0), metallic=0.15, roughness=0.35, use_vcol=False)
    assign_material(floor_obj, floor_mat)

    # 3-point + top rim gallery lighting scaled by radius
    d = radius * 2.4
    e_scale = (d / 3.5) ** 2
    light_specs = [
        ("_Key", (center.x + d * 0.85, center.y - d * 0.90, center.z + d * 0.95), 240 * e_scale, (1.0, 0.93, 0.82), radius * 1.1),
        ("_Fill", (center.x - d * 1.05, center.y - d * 0.55, center.z + d * 0.50), 95 * e_scale, (0.72, 0.84, 1.0), radius * 1.5),
        ("_Rim", (center.x - d * 0.25, center.y + d * 1.05, center.z + d * 0.85), 185 * e_scale, (1.0, 0.86, 0.64), radius * 1.2),
    ]
    temp_objs = [floor_obj]
    for lname, lpos, energy, col, lsize in light_specs:
        ldata = bpy.data.lights.new(lname, type='AREA')
        ldata.energy = energy
        ldata.color = col
        ldata.size = lsize
        lobj = bpy.data.objects.new(lname, ldata)
        lobj.location = Vector(lpos)
        lobj.rotation_euler = (center - lobj.location).to_track_quat('-Z', 'Y').to_euler()
        scene.collection.objects.link(lobj)
        temp_objs.append(lobj)

    cam_data = bpy.data.cameras.new("_StudioCam")
    cam_data.lens = 55
    cam = bpy.data.objects.new("_StudioCam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam
    temp_objs.append(cam)

    if angles is None:
        # (label, azimuth_deg, elevation_deg, dist_mult)
        angles = [
            ("Hero 3/4", -38, 22, 2.35),
            ("Front", 0, 14, 2.25),
            ("Side Profile", -88, 16, 2.30),
            ("Rear / Detail", 142, 26, 2.35),
        ]

    tile_paths = []
    base_dir = os.path.dirname(out_png)
    os.makedirs(base_dir, exist_ok=True)
    for idx, (label, az_deg, el_deg, dmult) in enumerate(angles):
        az = math.radians(az_deg)
        el = math.radians(el_deg)
        dist = radius * dmult
        cx_cam = center.x + dist * math.cos(el) * math.sin(az)
        cy_cam = center.y - dist * math.cos(el) * math.cos(az)
        cz_cam = center.z + dist * math.sin(el)
        cam.location = Vector((cx_cam, cy_cam, cz_cam))
        cam.rotation_euler = (center - cam.location).to_track_quat('-Z', 'Y').to_euler()
        tp = os.path.join(base_dir, f"_tmp_{os.path.basename(out_png)}_{idx}.png")
        scene.render.filepath = tp
        bpy.ops.render.render(write_still=True)
        tile_paths.append((tp, label))

    # Stitch 2x2 using Blender's bundled numpy + bpy.data.images (zero PIL dependency needed!)
    grid_w, grid_h = tile_w * 2, tile_h * 2
    grid = np.zeros((grid_h, grid_w, 4), dtype=np.float32)
    grid[..., 3] = 1.0
    for idx, (tp, _label) in enumerate(tile_paths):
        img = bpy.data.images.load(tp)
        px = np.array(img.pixels[:], dtype=np.float32).reshape((tile_h, tile_w, 4))
        # Blender images are bottom-to-top! Row 0 in grid = bottom, Row 1 = top.
        col_i = idx % 2
        row_i = 1 - (idx // 2)
        grid[row_i * tile_h:(row_i + 1) * tile_h, col_i * tile_w:(col_i + 1) * tile_w, :] = px
        bpy.data.images.remove(img)
        try:
            os.remove(tp)
        except OSError:
            pass

    out_img = bpy.data.images.new("_GridOut", width=grid_w, height=grid_h, alpha=False)
    out_img.pixels.foreach_set(grid.ravel())
    out_img.filepath_raw = out_png
    out_img.file_format = 'PNG'
    out_img.save()
    bpy.data.images.remove(out_img)

    # Cleanup temporary studio objects
    for o in temp_objs:
        bpy.data.objects.remove(o, do_unlink=True)
    print(f"[RENDER] Saved 4-angle studio sheet -> {out_png}")
    return out_png
