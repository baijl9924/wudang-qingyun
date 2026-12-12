#!/usr/bin/env python3
"""
Blender 3.4.1 script: Build & export P0 hero asset `zixiao_censer.glb`
(紫霄宝鼎 — Ming Imperial Cast-Bronze Double-Eave Hexagonal Incense Censer)

Run:
  blender --background --python scripts/blender_build_zixiao_censer.py

Specs:
  - Origin: bottom center of octagonal stone plinth at (0, 0, 0)
  - Front: Blender -Y -> glTF/Three.js +Z (embossed 「紫 霄 宮」 faces viewer)
  - Dimensions: ~1.64m footprint, 3.15m total height
  - Budget: ~9k-12k tris, 3 merged Meshes + 1 Empty (Censer_Incense_Origin), <= 1.2 MB
"""
import math
import os
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector, Matrix, Euler
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

REPO_ROOT = Path(__file__).resolve().parent.parent
OUT_GLB = REPO_ROOT / "public" / "models" / "zixiao_censer.glb"
TEX_DIR = Path("/tmp/wudang_blender_tex/censer")
TEX_DIR.mkdir(parents=True, exist_ok=True)
OUT_GLB.parent.mkdir(parents=True, exist_ok=True)


# ---------------------------------------------------------------------------
# 1. PROCEDURAL + PIL PBR TEXTURE GENERATION (Antique Ming Bronze + 「紫霄宮」)
# ---------------------------------------------------------------------------
def _find_serif_font():
    candidates = [
        "/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc",
        "/usr/share/fonts/noto-cjk/NotoSerifCJK-Bold.ttc",
        "/usr/share/fonts/truetype/noto/NotoSerifSC-Bold.ttf",
        "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc",
        "/usr/share/fonts/truetype/arphic/uming.ttc",
        "/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc",
    ]
    for p in candidates:
        if os.path.exists(p):
            return p
    # Search system fonts for any CJK serif/sans font
    for root_dir in ("/usr/share/fonts", "/home/ai-hacks/wudang-act2-proto/public"):
        if not os.path.exists(root_dir):
            continue
        for r, _, files in os.walk(root_dir):
            for f in files:
                fl = f.lower()
                if fl.endswith((".ttf", ".otf", ".ttc", ".woff2")) and any(k in fl for k in ("serif", "song", "noto", "cjk", "wqy", "han", "ming")):
                    if not fl.endswith(".woff2"):
                        return os.path.join(r, f)
    return None


def _tileable_fbm(w, h, seed=42):
    rng = np.random.default_rng(seed)
    acc = np.zeros((h, w), dtype=np.float32)
    amp = 0.55
    for gx, gy in [(8, 4), (16, 8), (32, 16), (64, 32)]:
        g = rng.random((gy, gx), dtype=np.float32)
        # Wrap padding for seamless tiling
        g_pad = np.pad(g, ((1, 1), (1, 1)), mode="wrap")
        im = Image.fromarray(np.uint8(g_pad * 255)).resize(
            (int(w * (gx + 2) / gx), int(h * (gy + 2) / gy)), Image.Resampling.BICUBIC
        )
        arr = np.asarray(im, dtype=np.float32) / 255.0
        ox = int(w / gx)
        oy = int(h / gy)
        acc += arr[oy:oy + h, ox:ox + w] * amp
        amp *= 0.5
    acc = (acc - acc.min()) / max(1e-5, acc.max() - acc.min())
    return acc


def _height_to_normal(hmap, strength=3.8):
    dx = np.roll(hmap, -1, axis=1) - np.roll(hmap, 1, axis=1)
    dy = np.roll(hmap, -1, axis=0) - np.roll(hmap, 1, axis=0)
    nx = -dx * strength
    ny = dy * strength
    nz = np.ones_like(hmap)
    ln = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
    rgb = np.stack([(nx / ln) * 0.5 + 0.5, (ny / ln) * 0.5 + 0.5, (nz / ln) * 0.5 + 0.5], axis=-1)
    return Image.fromarray(np.uint8(np.clip(rgb * 255, 0, 255)), mode="RGB")


def generate_censer_textures():
    W, H = 1024, 512
    rel = Image.new("L", (W, H), 72)
    draw = ImageDraw.Draw(rel)

    # Molded cast-bronze collar bands & Ming cloud-key-fret (云雷纹)
    for y0, y1 in [(66, 78), (126, 136), (366, 378), (420, 430)]:
        draw.rectangle([0, y0, W, y1], fill=208)
    for x in range(8, W, 32):
        draw.rectangle([x, 86, x + 22, 118], outline=196, width=3)
        draw.rectangle([x + 6, 94, x + 16, 110], outline=196, width=2)
        draw.rectangle([x, 386, x + 22, 412], outline=196, width=3)
    # Raised cast rivets (乳钉纹) along lower band
    for x in range(16, W, 32):
        draw.ellipse([x - 7, 444, x + 7, 458], fill=232)

    # Embossed 「紫  霄  宮」 inscription at u=0.25 (front -Y) and u=0.75 (back +Y)
    font_path = _find_serif_font()
    if font_path:
        font = ImageFont.truetype(font_path, 74)
    else:
        font = ImageFont.load_default()
    text = "紫  霄  宮"
    for cx in [int(W * 0.25), int(W * 0.75)]:
        bbox = draw.textbbox((0, 0), text, font=font)
        tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
        draw.text((cx - tw // 2, 248 - th // 2 - bbox[1]), text, fill=244, font=font)
        # Ornate bronze cartouche frame around inscription
        draw.rounded_rectangle(
            [cx - tw // 2 - 28, 178, cx + tw // 2 + 28, 322],
            radius=16, outline=212, width=5
        )

    rel_soft = rel.filter(ImageFilter.GaussianBlur(radius=1.1))
    rel_arr = np.asarray(rel_soft, dtype=np.float32) / 255.0
    grain = _tileable_fbm(W, H, seed=19)
    patina_n = _tileable_fbm(W, H, seed=73)
    yy = np.linspace(0.0, 1.0, H, dtype=np.float32)[:, None]

    hmap = np.clip(rel_arr * 0.82 + grain * 0.18, 0.0, 1.0)
    is_relief = np.clip((rel_arr - 0.36) / 0.45, 0.0, 1.0)
    verdigris = (1.0 - is_relief) * np.clip((patina_n - 0.48) * 1.9, 0.0, 1.0) * (0.35 + 0.65 * yy)

    # Antique Xuande cast-bronze base + mineral verdigris + burnished antique-gold relief
    r = 62.0 + (grain - 0.5) * 18.0
    g = 48.0 + (grain - 0.5) * 14.0
    b = 33.0 + (grain - 0.5) * 10.0

    r = r * (1 - verdigris) + 64.0 * verdigris
    g = g * (1 - verdigris) + 104.0 * verdigris
    b = b * (1 - verdigris) + 90.0 * verdigris

    r = r * (1 - is_relief) + 196.0 * is_relief
    g = g * (1 - is_relief) + 156.0 * is_relief
    b = b * (1 - is_relief) + 86.0 * is_relief

    base_img = Image.fromarray(
        np.uint8(np.clip(np.stack([r, g, b], axis=-1), 0, 255)), mode="RGB"
    )
    rough = np.clip(0.54 - is_relief * 0.24 + verdigris * 0.32 + (0.5 - grain) * 0.10, 0.24, 0.90)
    metal = np.clip(0.84 - verdigris * 0.68 + is_relief * 0.08, 0.12, 0.92)
    ao = np.clip(0.76 + 0.24 * is_relief - 0.12 * (1.0 - grain), 0.5, 1.0)
    # glTF ORM packing: R=AO, G=Roughness, B=Metallic
    orm_img = Image.fromarray(
        np.uint8(np.clip(np.stack([ao, rough, metal], axis=-1) * 255, 0, 255)), mode="RGB"
    )
    nor_img = _height_to_normal(hmap, strength=4.2)

    p_base = TEX_DIR / "bronze_base.jpg"
    p_orm = TEX_DIR / "bronze_orm.jpg"
    p_nor = TEX_DIR / "bronze_nor.jpg"
    base_img.save(p_base, quality=92)
    orm_img.save(p_orm, quality=90)
    nor_img.save(p_nor, quality=92)

    # Carved weathered Wudang bluestone texture for octagonal Sumeru plinth
    SW = 512
    sg = _tileable_fbm(SW, SW, seed=101)
    sr = 88.0 + (sg - 0.5) * 28.0
    sgg = 98.0 + (sg - 0.5) * 28.0
    sb = 108.0 + (sg - 0.5) * 28.0
    p_stone_b = TEX_DIR / "stone_base.jpg"
    p_stone_n = TEX_DIR / "stone_nor.jpg"
    Image.fromarray(np.uint8(np.clip(np.stack([sr, sgg, sb], axis=-1), 0, 255)), mode="RGB").save(p_stone_b, quality=90)
    _height_to_normal(sg, strength=2.6).save(p_stone_n, quality=90)
    return {
        "bronze_base": str(p_base),
        "bronze_orm": str(p_orm),
        "bronze_nor": str(p_nor),
        "stone_base": str(p_stone_b),
        "stone_nor": str(p_stone_n),
    }


# ---------------------------------------------------------------------------
# 2. BLENDER HELPERS
# ---------------------------------------------------------------------------
def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat_pbr(name, base_rgba, metallic=0.0, roughness=0.8,
                 base_tex=None, orm_tex=None, nor_tex=None, nor_strength=1.0,
                 emission_rgba=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    bsdf = nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = base_rgba
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission_rgba and emission_strength > 0:
        bsdf.inputs["Emission"].default_value = emission_rgba
        bsdf.inputs["Emission Strength"].default_value = emission_strength

    if base_tex:
        t = nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(base_tex)
        t.image.pack()
        links.new(t.outputs["Color"], bsdf.inputs["Base Color"])

    if orm_tex:
        t = nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(orm_tex)
        t.image.colorspace_settings.name = "Non-Color"
        t.image.pack()
        sep = nodes.new("ShaderNodeSeparateColor")
        links.new(t.outputs["Color"], sep.inputs["Color"])
        links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
        links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])

    if nor_tex:
        t = nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(nor_tex)
        t.image.colorspace_settings.name = "Non-Color"
        t.image.pack()
        nmap = nodes.new("ShaderNodeNormalMap")
        nmap.inputs["Strength"].default_value = nor_strength
        links.new(t.outputs["Color"], nmap.inputs["Color"])
        links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def ensure_non_degenerate_uvs(bm, scale=1.0):
    """Guarantee EVERY face has non-zero UV gradients so Three.js normal-map dFdx/dFdy NEVER produces NaN!"""
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        uvs = [lp[uv_layer].uv for lp in f.loops]
        du = max(u.x for u in uvs) - min(u.x for u in uvs)
        dv = max(u.y for u in uvs) - min(u.y for u in uvs)
        if du < 1e-4 or dv < 1e-4:
            n = f.normal
            an = (abs(n.x), abs(n.y), abs(n.z))
            for lp in f.loops:
                co = lp.vert.co
                if an[2] >= an[0] and an[2] >= an[1]:
                    lp[uv_layer].uv = (co.x * scale, co.y * scale)
                elif an[0] >= an[1]:
                    lp[uv_layer].uv = (co.y * scale, co.z * scale)
                else:
                    lp[uv_layer].uv = (co.x * scale, co.z * scale)


def create_mesh_obj(name, bm, mat=None, smooth=True, auto_smooth_deg=38.0):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ensure_non_degenerate_uvs(bm, scale=1.2)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    if mat is not None:
        obj.data.materials.append(mat)
    if smooth:
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
        mesh.use_auto_smooth = True
        mesh.auto_smooth_angle = math.radians(auto_smooth_deg)
    return obj


def join_objects(objs, final_name, smooth=True, auto_smooth_deg=38.0):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    res = bpy.context.active_object
    res.name = final_name
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if smooth:
        res.data.polygons.foreach_set("use_smooth", [True] * len(res.data.polygons))
        res.data.use_auto_smooth = True
        res.data.auto_smooth_angle = math.radians(auto_smooth_deg)
    return res


def add_lathe_bmesh(bm, profile_rz, segs=36, z_offset=0.0, uv_cyl=True, v_range=(0.0, 1.0)):
    """Revolve (r, z) profile around Z axis with crisp cylindrical UVs facing -Y at u=0.25."""
    uv_layer = bm.loops.layers.uv.verify()
    rings = []
    n_p = len(profile_rz)
    for pi, (r, z) in enumerate(profile_rz):
        ring = []
        for s in range(segs):
            # Shift angle so s/segs = 0.25 sits at -Y (front facing viewer!)
            ang = (s / segs) * math.tau - math.pi
            x = math.cos(ang) * r
            y = math.sin(ang) * r
            ring.append(bm.verts.new((x, y, z + z_offset)))
        rings.append(ring)

    zmin = min(p[1] for p in profile_rz)
    zmax = max(p[1] for p in profile_rz)
    zspan = max(1e-5, zmax - zmin)

    for pi in range(n_p - 1):
        v0 = v_range[0] + ((profile_rz[pi][1] - zmin) / zspan) * (v_range[1] - v_range[0])
        v1 = v_range[0] + ((profile_rz[pi + 1][1] - zmin) / zspan) * (v_range[1] - v_range[0])
        for s in range(segs):
            sn = (s + 1) % segs
            u0 = s / segs
            u1 = (s + 1) / segs
            verts = [rings[pi][s], rings[pi][sn], rings[pi + 1][sn], rings[pi + 1][s]]
            try:
                f = bm.faces.new(verts)
                if uv_cyl:
                    uvs = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
                    for lp, uv in zip(f.loops, uvs):
                        lp[uv_layer].uv = uv
            except ValueError:
                pass


def add_swept_tube_bmesh(bm, points_and_radii, ring_segs=10, cap_ends=True):
    """Sweep a smooth circular cross-section along 3D centerline points [(Vector, r), ...]."""
    uv_layer = bm.loops.layers.uv.verify()
    rings = []
    n = len(points_and_radii)
    for i, (pt, rad) in enumerate(points_and_radii):
        if i == 0:
            tangent = (points_and_radii[1][0] - pt).normalized()
        elif i == n - 1:
            tangent = (pt - points_and_radii[i - 1][0]).normalized()
        else:
            tangent = (points_and_radii[i + 1][0] - points_and_radii[i - 1][0]).normalized()
        up_ref = Vector((0, 1, 0)) if abs(tangent.y) < 0.85 else Vector((1, 0, 0))
        side_u = tangent.cross(up_ref).normalized()
        side_v = tangent.cross(side_u).normalized()
        ring = []
        for s in range(ring_segs):
            a = (s / ring_segs) * math.tau
            p = pt + (side_u * math.cos(a) + side_v * math.sin(a)) * rad
            ring.append(bm.verts.new(p))
        rings.append(ring)

    for i in range(n - 1):
        for s in range(ring_segs):
            sn = (s + 1) % ring_segs
            try:
                f = bm.faces.new([rings[i][s], rings[i][sn], rings[i + 1][sn], rings[i + 1][s]])
                for lp in f.loops:
                    lp[uv_layer].uv = (s / ring_segs, i / max(1, n - 1))
            except ValueError:
                pass
    if cap_ends:
        try:
            bm.faces.new(list(reversed(rings[0])))
            bm.faces.new(rings[-1])
        except ValueError:
            pass


# ---------------------------------------------------------------------------
# 3. BUILD PART 1: CARVED OCTAGONAL SUMERU STONE PLINTH (Z = 0.00 -> 0.54m)
# ---------------------------------------------------------------------------
def build_plinth(mat_stone, mat_basalt):
    objs = []
    # Multi-tier octagonal Sumeru base with beveled chamfers
    bm = bmesh.new()
    plinth_profile = [
        (0.01, 0.00),
        (0.84, 0.00),
        (0.84, 0.10),
        (0.76, 0.14),
        (0.74, 0.18),
        (0.64, 0.22),  # recessed waist (束腰)
        (0.64, 0.36),
        (0.75, 0.41),
        (0.80, 0.45),
        (0.80, 0.52),
        (0.74, 0.54),
        (0.01, 0.54),
    ]
    add_lathe_bmesh(bm, plinth_profile, segs=8, uv_cyl=True)
    # Rotate by 22.5 deg so flat octagonal facets face X/Y axes symmetrically
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 8.0, 3, "Z"))
    # Sculpted lotus petal relief tabs around all 8 Sumeru waist facets
    for k in range(8):
        ang = (k + 0.5) * (math.tau / 8.0)
        for sub in (-0.16, 0.0, 0.16):
            local_m = Matrix.Rotation(ang, 4, "Z") @ Matrix.Translation((0.625, sub, 0.29))
            bmesh.ops.create_cube(bm, size=1.0, matrix=local_m @ Matrix.Diagonal((0.05, 0.12, 0.12, 1.0)))
    objs.append(create_mesh_obj("Plinth_Stone", bm, mat_stone, smooth=False))

    # Dark basalt top bevel cap & lower plinth skirt
    bm_b = bmesh.new()
    add_lathe_bmesh(bm_b, [(0.86, 0.0), (0.86, 0.05), (0.83, 0.07), (0.83, 0.0)], segs=8)
    add_lathe_bmesh(bm_b, [(0.74, 0.48), (0.82, 0.48), (0.82, 0.53), (0.72, 0.545), (0.01, 0.545)], segs=8)
    bmesh.ops.rotate(bm_b, verts=bm_b.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 8.0, 3, "Z"))
    objs.append(create_mesh_obj("Plinth_Basalt", bm_b, mat_basalt, smooth=False))
    return join_objects(objs, "Censer_Stone_Plinth", smooth=False)


# ---------------------------------------------------------------------------
# 4. BUILD PART 2: SCULPTED BRONZE CAULDRON, 3 BEAST LEGS & TWIN DRAGON EARS
# ---------------------------------------------------------------------------
def build_bronze_body(mat_bronze_inscribed, mat_bronze_plain, mat_gold, mat_ember):
    objs = []

    # 2A. Main Revolved Cauldron Belly (Z = 1.02 -> 2.02m) with exact cylindrical UV for 「紫 霄 宮」
    bm_belly = bmesh.new()
    belly_profile = [
        (0.06, 1.02),
        (0.32, 1.03),
        (0.49, 1.12),
        (0.57, 1.28),
        (0.59, 1.46),
        (0.56, 1.66),
        (0.49, 1.80),
        (0.51, 1.88),
        (0.61, 1.96),  # wide flanged lip (折沿炉口)
        (0.61, 2.02),
        (0.53, 2.02),
        (0.48, 1.94),
        (0.44, 1.88),
    ]
    add_lathe_bmesh(bm_belly, belly_profile, segs=36, uv_cyl=True, v_range=(0.0, 1.0))
    objs.append(create_mesh_obj("Belly_Inscribed", bm_belly, mat_bronze_inscribed, smooth=True, auto_smooth_deg=42))

    # 2B. Three Sculpted Cabriole Beast-Mask Legs (三足饕餮兽首鼎足, Z = 0.50 -> 1.24m)
    bm_legs = bmesh.new()
    for k in range(3):
        # Place 2 legs symmetrically forward-left & forward-right (-Y side), 1 rear (+Y)
        ang = math.radians(-150 + k * 120)
        rot = Matrix.Rotation(ang, 3, "Z")
        pts = [
            (rot @ Vector((0.52, 0.0, 0.51)), 0.088),  # lion claw foot seated INTO plinth
            (rot @ Vector((0.54, 0.0, 0.58)), 0.068),
            (rot @ Vector((0.46, 0.0, 0.72)), 0.062),
            (rot @ Vector((0.43, 0.0, 0.88)), 0.074),
            (rot @ Vector((0.48, 0.0, 1.04)), 0.096),  # sculpted taotie beast knee swelling
            (rot @ Vector((0.42, 0.0, 1.18)), 0.086),  # deeply embedded into belly underside
        ]
        add_swept_tube_bmesh(bm_legs, pts, ring_segs=10)
        # Sculpted beast-mask boss & claw pads
        claw_m = Matrix.Rotation(ang, 4, "Z") @ Matrix.Translation((0.54, 0.0, 0.54)) @ Matrix.Diagonal((0.18, 0.16, 0.08, 1.0))
        bmesh.ops.create_icosphere(bm_legs, subdivisions=1, radius=0.5, matrix=claw_m)
        knee_m = Matrix.Rotation(ang, 4, "Z") @ Matrix.Translation((0.52, 0.0, 1.03)) @ Matrix.Diagonal((0.16, 0.19, 0.18, 1.0))
        bmesh.ops.create_icosphere(bm_legs, subdivisions=2, radius=0.5, matrix=knee_m)

    # 2C. Twin Sculpted S-Curve Panlong Dragon Ears (左右双蟠龙朝天耳, X = ±0.56..0.82, Z = 1.38..2.26m)
    for sd in (-1.0, 1.0):
        ear_pts = [
            (Vector((sd * 0.52, 0.0, 1.36)), 0.052),  # anchored deep in lower belly
            (Vector((sd * 0.69, 0.0, 1.44)), 0.048),
            (Vector((sd * 0.80, 0.0, 1.62)), 0.046),
            (Vector((sd * 0.82, 0.0, 1.86)), 0.044),
            (Vector((sd * 0.76, 0.0, 2.08)), 0.046),
            (Vector((sd * 0.68, 0.0, 2.22)), 0.054),  # dragon head crest soaring above rim!
            (Vector((sd * 0.58, 0.0, 2.15)), 0.036),  # curled dragon snout facing inward
            (Vector((sd * 0.55, 0.0, 1.98)), 0.038),  # inner strut gripping lip
        ]
        add_swept_tube_bmesh(bm_legs, ear_pts, ring_segs=10)
        # Decorative curled mane fins along outer S-curve
        for mz, mx in [(1.58, 0.84), (1.78, 0.86), (1.98, 0.82)]:
            fm = Matrix.Translation((sd * mx, 0.0, mz)) @ Matrix.Diagonal((0.06, 0.04, 0.08, 1.0))
            bmesh.ops.create_icosphere(bm_legs, subdivisions=1, radius=0.5, matrix=fm)

    objs.append(create_mesh_obj("Legs_And_Ears", bm_legs, mat_bronze_plain, smooth=True, auto_smooth_deg=45))

    # 2D. Burnished Gilded Rim Accent & Raised Studs
    bm_g = bmesh.new()
    add_lathe_bmesh(bm_g, [(0.60, 1.98), (0.625, 1.995), (0.60, 2.025)], segs=36)
    for k in range(18):
        a = (k / 18.0) * math.tau
        sm = Matrix.Translation((math.cos(a) * 0.568, math.sin(a) * 0.568, 1.24))
        bmesh.ops.create_icosphere(bm_g, subdivisions=1, radius=0.020, matrix=sm)
    objs.append(create_mesh_obj("Bronze_Gilded_Trim", bm_g, mat_gold, smooth=True))

    # 2E. Warm Glowing Incense Ember Bed recessed inside mouth (Z = 1.92m)
    bm_e = bmesh.new()
    bmesh.ops.create_cone(
        bm_e, cap_ends=True, cap_tris=False, segments=24,
        radius1=0.46, radius2=0.38, depth=0.08,
        matrix=Matrix.Translation((0, 0, 1.91))
    )
    objs.append(create_mesh_obj("Incense_Ember_Bed", bm_e, mat_ember, smooth=True))

    return join_objects(objs, "Censer_Bronze_Body", smooth=True, auto_smooth_deg=42)


# ---------------------------------------------------------------------------
# 5. BUILD PART 3: CONCAVE DOUBLE-TIER HEXAGONAL MING PAGODA ROOF (Z = 2.00 -> 3.15m)
# ---------------------------------------------------------------------------
def add_hex_curved_roof_bmesh(bm, z_base, r_top, r_bot, height, upkick=0.095, thick=0.032):
    """True concave catenary 6-sided Ming pagoda roof with flared upturned corner eaves."""
    uv_layer = bm.loops.layers.uv.verify()
    sides = 6
    sub = 4
    total_c = sides * sub
    rings = 7

    def eval_pt(col, s, bot=False):
        si = col // sub
        frac = (col % sub) / sub
        a0 = (si / sides) * math.tau + math.pi / 6.0
        a1 = ((si + 1) / sides) * math.tau + math.pi / 6.0
        rb = r_top + (r_bot - r_top) * s
        cw = abs(frac * 2.0 - 1.0) ** 1.8
        lip = max(0.0, (s - 0.55) / 0.45)
        flare = 1.0 + cw * lip * lip * 0.16
        x0, y0 = math.cos(a0) * rb * flare, math.sin(a0) * rb * flare
        x1, y1 = math.cos(a1) * rb * flare, math.sin(a1) * rb * flare
        x = x0 + (x1 - x0) * frac
        y = y0 + (y1 - y0) * frac
        z = z_base + ((1.0 - s) ** 1.85) * height + lip * lip * upkick * (0.30 + 0.70 * cw) - (thick if bot else 0.0)
        return Vector((x, y, z))

    top_grid = [[bm.verts.new(eval_pt(c, r / rings, False)) for c in range(total_c)] for r in range(rings + 1)]
    bot_grid = [[bm.verts.new(eval_pt(c, r / rings, True)) for c in range(total_c)] for r in range(rings + 1)]

    for r in range(rings):
        for c in range(total_c):
            cn = (c + 1) % total_c
            try:
                ft = bm.faces.new([top_grid[r][c], top_grid[r + 1][c], top_grid[r + 1][cn], top_grid[r][cn]])
                fb = bm.faces.new([bot_grid[r][c], bot_grid[r][cn], bot_grid[r + 1][cn], bot_grid[r + 1][c]])
                for f in (ft, fb):
                    for lp in f.loops:
                        lp[uv_layer].uv = (c / total_c, r / rings)
            except ValueError:
                pass
    # Outer fascia rim closing top & bottom
    for c in range(total_c):
        cn = (c + 1) % total_c
        try:
            bm.faces.new([top_grid[rings][c], bot_grid[rings][c], bot_grid[rings][cn], top_grid[rings][cn]])
        except ValueError:
            pass

    # Sculpted hip ridge ribs & upturned corner dragon tips + hanging corner bells
    for si in range(sides):
        a = (si / sides) * math.tau + math.pi / 6.0
        rib_pts = []
        for r in range(rings + 1):
            p = eval_pt(si * sub, r / rings, False)
            rib_pts.append((p + Vector((0, 0, 0.014)), 0.016 * (1.0 - 0.15 * (r / rings))))
        add_swept_tube_bmesh(bm, rib_pts, ring_segs=6, cap_ends=True)
        tip = eval_pt(si * sub, 1.0, True)
        bmesh.ops.create_cone(
            bm, cap_ends=True, segments=6, radius1=0.022, radius2=0.010, depth=0.055,
            matrix=Matrix.Translation(tip + Vector((0, 0, -0.035)))
        )


def build_pagoda_roof(mat_bronze_plain, mat_gold):
    objs = []
    bm = bmesh.new()

    # 6 openwork hexagonal pavilion columns & Ming cloud-fret transoms (Z = 1.98 -> 2.46m)
    col_r = 0.45
    for si in range(6):
        a = (si / 6.0) * math.tau + math.pi / 6.0
        cx, cy = math.cos(a) * col_r, math.sin(a) * col_r
        bmesh.ops.create_cone(
            bm, cap_ends=True, segments=8, radius1=0.030, radius2=0.026, depth=0.48,
            matrix=Matrix.Translation((cx, cy, 2.22))
        )
        # Upper openwork fret lintel bar connecting to next pillar
        a_next = ((si + 1) / 6.0) * math.tau + math.pi / 6.0
        p0 = Vector((cx, cy, 2.38))
        p1 = Vector((math.cos(a_next) * col_r, math.sin(a_next) * col_r, 2.38))
        mid = (p0 + p1) * 0.5
        seg_len = (p1 - p0).length
        ang_z = math.atan2(p1.y - p0.y, p1.x - p0.x)
        bar_m = Matrix.Translation(mid) @ Matrix.Rotation(ang_z, 4, "Z") @ Matrix.Diagonal((seg_len, 0.032, 0.065, 1.0))
        bmesh.ops.create_cube(bm, size=1.0, matrix=bar_m)

    # Lower hexagonal concave flying-eave roof (Z = 2.40 -> 2.74m)
    add_hex_curved_roof_bmesh(bm, z_base=2.40, r_top=0.28, r_bot=0.72, height=0.34, upkick=0.095, thick=0.030)

    # Upper octagonal lantern drum (Z = 2.66 -> 2.86m)
    for si in range(6):
        a = (si / 6.0) * math.tau + math.pi / 6.0
        bmesh.ops.create_cone(
            bm, cap_ends=True, segments=6, radius1=0.020, radius2=0.018, depth=0.22,
            matrix=Matrix.Translation((math.cos(a) * 0.24, math.sin(a) * 0.24, 2.76))
        )

    # Upper hexagonal concave flying-eave roof (Z = 2.80 -> 3.02m)
    add_hex_curved_roof_bmesh(bm, z_base=2.80, r_top=0.05, r_bot=0.46, height=0.22, upkick=0.075, thick=0.024)
    objs.append(create_mesh_obj("Pagoda_Roof_Bronze", bm, mat_bronze_plain, smooth=True, auto_smooth_deg=36))

    # Gilded lotus base + flaming imperial pearl finial (仰莲火焰宝珠刹顶, Z = 2.98 -> 3.16m)
    bm_f = bmesh.new()
    finial_profile = [
        (0.01, 2.97),
        (0.10, 2.99),
        (0.06, 3.03),
        (0.088, 3.08),
        (0.065, 3.13),
        (0.016, 3.16),
        (0.002, 3.175),
    ]
    add_lathe_bmesh(bm_f, finial_profile, segs=20)
    objs.append(create_mesh_obj("Pagoda_Finial_Gold", bm_f, mat_gold, smooth=True))

    return join_objects(objs, "Censer_Pagoda_Roof", smooth=True, auto_smooth_deg=36)


# ---------------------------------------------------------------------------
# 6. MAIN BUILD, QA METRICS & GLB EXPORT
# ---------------------------------------------------------------------------
def main():
    clear_scene()
    tex = generate_censer_textures()

    mat_stone = make_mat_pbr(
        "MAT_Censer_Stone", (0.48, 0.54, 0.59, 1.0),
        metallic=0.0, roughness=0.90,
        base_tex=tex["stone_base"], nor_tex=tex["stone_nor"], nor_strength=0.9
    )
    mat_basalt = make_mat_pbr("MAT_Censer_Basalt", (0.20, 0.23, 0.26, 1.0), metallic=0.04, roughness=0.82)
    mat_bronze_inscribed = make_mat_pbr(
        "MAT_Censer_Bronze_Inscribed", (1.0, 1.0, 1.0, 1.0),
        metallic=1.0, roughness=1.0,
        base_tex=tex["bronze_base"], orm_tex=tex["bronze_orm"], nor_tex=tex["bronze_nor"], nor_strength=1.15
    )
    mat_bronze_plain = make_mat_pbr("MAT_Censer_Bronze_Antique", (0.24, 0.18, 0.12, 1.0), metallic=0.82, roughness=0.44)
    mat_gold = make_mat_pbr("MAT_Censer_Gold_Burnished", (0.76, 0.58, 0.30, 1.0), metallic=0.86, roughness=0.34)
    mat_ember = make_mat_pbr(
        "MAT_Censer_Ember", (0.16, 0.08, 0.05, 1.0),
        metallic=0.0, roughness=0.92,
        emission_rgba=(1.0, 0.36, 0.08, 1.0), emission_strength=1.6
    )

    build_plinth(mat_stone, mat_basalt)
    build_bronze_body(mat_bronze_inscribed, mat_bronze_plain, mat_gold, mat_ember)
    build_pagoda_roof(mat_bronze_plain, mat_gold)

    # Empty locator for Three.js incense smoke plume
    empty = bpy.data.objects.new("Censer_Incense_Origin", None)
    empty.location = (0.0, 0.0, 2.02)
    bpy.context.collection.objects.link(empty)

    # Print exact QA diagnostics
    total_tris = 0
    mesh_count = 0
    bb_min = Vector((1e9, 1e9, 1e9))
    bb_max = Vector((-1e9, -1e9, -1e9))
    for obj in bpy.context.scene.objects:
        if obj.type == "MESH":
            mesh_count += 1
            obj.data.calc_loop_triangles()
            total_tris += len(obj.data.loop_triangles)
            for v in obj.bound_box:
                wv = obj.matrix_world @ Vector(v)
                for ax in range(3):
                    bb_min[ax] = min(bb_min[ax], wv[ax])
                    bb_max[ax] = max(bb_max[ax], wv[ax])

    bpy.ops.export_scene.gltf(
        filepath=str(OUT_GLB),
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="AUTO",
        export_cameras=False,
        export_lights=False,
        export_draco_mesh_compression_enable=False,
    )
    sz_kb = OUT_GLB.stat().st_size / 1024.0
    dims = bb_max - bb_min
    print(f"[DONE] {OUT_GLB.name}: {sz_kb:.1f} KB | meshes={mesh_count} | tris={total_tris} | bbox=({dims.x:.2f}x{dims.y:.2f}x{dims.z:.2f}m) | minZ={bb_min.z:.3f}")


if __name__ == "__main__":
    main()
