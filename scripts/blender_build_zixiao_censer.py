#!/usr/bin/env python3
r"""
Blender 5.3.1 (and 3.4+) script: Build & export P0 hero asset `zixiao_censer.glb`
(紫霄宝鼎 — Ming Imperial Cast-Bronze Double-Eave Hexagonal Incense Censer
 atop a Pale Weathered Hanbaiyu Carved Octagonal Sumeru Stone Plinth)

Run:
  "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --python scripts/blender_build_zixiao_censer.py
  npx --yes gltfpack -i public/models/zixiao_censer.raw.glb -o public/models/zixiao_censer.glb -cc -km -kn

Specs:
  - Origin: bottom center of octagonal stone plinth at (0, 0, 0)
  - Front: Blender -Y -> glTF/Three.js +Z (embossed 「紫 霄 宮」 faces viewer)
  - Dimensions: ~1.64m footprint, 3.16m total height
  - Budget: ~9k-12k tris, 3 merged Meshes + 1 Empty (Censer_Incense_Origin), <= 1.2 MB
"""
import math
import os
import subprocess
import sys
import tempfile
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
OUT_RAW = REPO_ROOT / "public" / "models" / "zixiao_censer.raw.glb"
TEX_DIR = Path(tempfile.gettempdir()) / "wudang_blender_tex" / "censer_v2"
TEX_DIR.mkdir(parents=True, exist_ok=True)
OUT_RAW.parent.mkdir(parents=True, exist_ok=True)


# ---------------------------------------------------------------------------
# 1. PROCEDURAL + PIL PBR TEXTURE GENERATION (Antique Patinated Bronze + 「紫霄宮」
#    + Pale Weathered Hanbaiyu Carved Octagonal Stone Plinth)
# ---------------------------------------------------------------------------
def _find_serif_font():
    candidates = [
        r"C:\Windows\Fonts\STKAITI.TTF",
        r"C:\Windows\Fonts\STZHONGS.TTF",
        r"C:\Windows\Fonts\STSONG.TTF",
        r"C:\Windows\Fonts\simkai.ttf",
        r"C:\Windows\Fonts\simsun.ttc",
        r"C:\Windows\Fonts\simhei.ttf",
        r"C:\Windows\Fonts\msyhbd.ttc",
        "/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc",
        "/usr/share/fonts/noto-cjk/NotoSerifCJK-Bold.ttc",
        "/usr/share/fonts/truetype/noto/NotoSerifSC-Bold.ttf",
        "/usr/share/fonts/truetype/arphic/uming.ttc",
        "/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc",
    ]
    for p in candidates:
        if os.path.exists(p):
            return p
    return None


def generate_censer_textures(tex_dir: Path):
    import numpy as np
    from PIL import Image, ImageDraw, ImageFilter, ImageFont

    tex_dir.mkdir(parents=True, exist_ok=True)

    def _tileable_fbm(w, h, seed=42):
        rng = np.random.default_rng(seed)
        acc = np.zeros((h, w), dtype=np.float32)
        amp = 0.55
        for gx, gy in [(8, 4), (16, 8), (32, 16), (64, 32)]:
            g = rng.random((gy, gx), dtype=np.float32)
            g_pad = np.pad(g, ((1, 1), (1, 1)), mode="wrap")
            im = Image.fromarray(np.uint8(g_pad * 255)).resize(
                (int(w * (gx + 2) / gx), int(h * (gy + 2) / gy)), Image.Resampling.BICUBIC
            )
            arr = np.asarray(im, dtype=np.float32) / 255.0
            ox = int(w / gx)
            oy = int(h / gy)
            acc += arr[oy:oy + h, ox:ox + w] * amp
            amp *= 0.5
        return (acc - acc.min()) / max(1e-5, acc.max() - acc.min())

    def _height_to_normal(hmap, strength=3.8):
        dx = np.roll(hmap, -1, axis=1) - np.roll(hmap, 1, axis=1)
        dy = np.roll(hmap, -1, axis=0) - np.roll(hmap, 1, axis=0)
        nx, ny, nz = -dx * strength, dy * strength, np.ones_like(hmap)
        ln = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
        rgb = np.stack([(nx / ln) * 0.5 + 0.5, (ny / ln) * 0.5 + 0.5, (nz / ln) * 0.5 + 0.5], axis=-1)
        return Image.fromarray(np.uint8(np.clip(rgb * 255, 0, 255)), mode="RGB")

    W, H = 1024, 512
    rel = Image.new("L", (W, H), 72)
    draw = ImageDraw.Draw(rel)

    for y0, y1 in [(66, 78), (126, 136), (366, 378), (420, 430)]:
        draw.rectangle([0, y0, W, y1], fill=204)
    for x in range(8, W, 32):
        draw.rectangle([x, 86, x + 22, 118], outline=192, width=3)
        draw.rectangle([x + 6, 94, x + 16, 110], outline=192, width=2)
        draw.rectangle([x, 386, x + 22, 412], outline=192, width=3)
    for x in range(16, W, 32):
        draw.ellipse([x - 7, 444, x + 7, 458], fill=224)

    font_path = _find_serif_font()
    font = ImageFont.truetype(font_path, 78) if font_path else ImageFont.load_default()
    text = "紫  霄  宮"
    for cx in [int(W * 0.25), int(W * 0.75)]:
        bbox = draw.textbbox((0, 0), text, font=font)
        tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
        draw.text((cx - tw // 2 - bbox[0], 248 - th // 2 - bbox[1]), text, fill=244, font=font, stroke_width=2)
        draw.rounded_rectangle(
            [cx - tw // 2 - 28, 178, cx + tw // 2 + 28, 322],
            radius=16, outline=208, width=5
        )

    rel_soft = rel.filter(ImageFilter.GaussianBlur(radius=1.0))
    rel_arr = np.asarray(rel_soft, dtype=np.float32) / 255.0
    grain = _tileable_fbm(W, H, seed=19)
    patina_n = _tileable_fbm(W, H, seed=73)
    yy = np.linspace(0.0, 1.0, H, dtype=np.float32)[:, None]

    hmap = np.clip(rel_arr * 0.80 + grain * 0.20, 0.0, 1.0)
    is_relief = np.clip((rel_arr - 0.36) / 0.44, 0.0, 1.0)
    verdigris = (1.0 - is_relief) * np.clip((patina_n - 0.44) * 1.95, 0.0, 1.0) * (0.35 + 0.65 * yy)

    # Warm weathered antique Ming olive-brass / patinated temple bronze (matching act2_target_a/b!)
    r = 104.0 + (grain - 0.5) * 26.0
    g = 86.0 + (grain - 0.5) * 22.0
    b = 54.0 + (grain - 0.5) * 16.0

    # Subtle sage-mineral verdigris patina in recesses
    r = r * (1 - verdigris) + 74.0 * verdigris
    g = g * (1 - verdigris) + 104.0 * verdigris
    b = b * (1 - verdigris) + 84.0 * verdigris

    # Burnished warm antique-brass embossed calligraphy & cloud-fret relief
    r = r * (1 - is_relief) + 188.0 * is_relief
    g = g * (1 - is_relief) + 158.0 * is_relief
    b = b * (1 - is_relief) + 98.0 * is_relief

    base_img = Image.fromarray(
        np.uint8(np.clip(np.stack([r, g, b], axis=-1), 0, 255)), mode="RGB"
    )
    rough = np.clip(0.50 - is_relief * 0.18 + verdigris * 0.34 + (0.5 - grain) * 0.12, 0.28, 0.90)
    metal = np.clip(0.78 - verdigris * 0.62 + is_relief * 0.10, 0.14, 0.88)
    ao = np.clip(0.76 + 0.24 * is_relief - 0.12 * (1.0 - grain), 0.5, 1.0)
    orm_img = Image.fromarray(
        np.uint8(np.clip(np.stack([ao, rough, metal], axis=-1) * 255, 0, 255)), mode="RGB"
    )
    nor_img = _height_to_normal(hmap, strength=4.2)

    p_base = tex_dir / "bronze_base.jpg"
    p_orm = tex_dir / "bronze_orm.jpg"
    p_nor = tex_dir / "bronze_nor.jpg"
    base_img.save(p_base, quality=92)
    orm_img.save(p_orm, quality=90)
    nor_img.save(p_nor, quality=92)

    # Real weathered dark-grey Wudang bluestone texture for carved octagonal Sumeru plinth (ZERO smooth cream clay!)
    src_stone_d = REPO_ROOT / "public" / "pbr" / "baked" / "bluestone_diff.webp"
    src_stone_n = REPO_ROOT / "public" / "pbr" / "baked" / "bluestone_nor.webp"
    p_stone_b = tex_dir / "stone_base.jpg"
    p_stone_n = tex_dir / "stone_nor.jpg"
    if src_stone_d.exists() and src_stone_n.exists():
        im_sd = Image.open(src_stone_d).convert("RGB").resize((512, 512), Image.Resampling.LANCZOS)
        im_sn = Image.open(src_stone_n).convert("RGB").resize((512, 512), Image.Resampling.LANCZOS)
        s_arr = np.asarray(im_sd, dtype=np.float32)
        s_grain = _tileable_fbm(512, 512, seed=101)
        s_yy = np.linspace(0.0, 1.0, 512, dtype=np.float32)[:, None]
        # Warm weathered grey Wudang bluestone matching terrace stairs & balustrades (ZERO dark charcoal!)
        damp = 0.84 + 0.16 * np.clip(s_yy / 0.30, 0.0, 1.0)
        s_arr[:, :, 0] = s_arr[:, :, 0] * 0.78 * damp * (0.90 + 0.20 * s_grain)
        s_arr[:, :, 1] = s_arr[:, :, 1] * 0.78 * damp * (0.90 + 0.20 * s_grain)
        s_arr[:, :, 2] = s_arr[:, :, 2] * 0.74 * damp * (0.90 + 0.20 * s_grain)
        Image.fromarray(np.uint8(np.clip(s_arr, 0, 255)), mode="RGB").save(p_stone_b, quality=92)
        im_sn.save(p_stone_n, quality=92)
    else:
        SW = 512
        sg = _tileable_fbm(SW, SW, seed=101)
        sr = 108.0 + (sg - 0.5) * 32.0
        sgg = 112.0 + (sg - 0.5) * 30.0
        sb = 110.0 + (sg - 0.5) * 28.0
        Image.fromarray(np.uint8(np.clip(np.stack([sr, sgg, sb], axis=-1), 0, 255)), mode="RGB").save(p_stone_b, quality=90)
        _height_to_normal(sg, strength=3.4).save(p_stone_n, quality=90)

    return {
        "bronze_base": str(p_base),
        "bronze_orm": str(p_orm),
        "bronze_nor": str(p_nor),
        "stone_base": str(p_stone_b),
        "stone_nor": str(p_stone_n),
    }


def ensure_textures(tex_dir: Path):
    try:
        import PIL  # noqa: F401
        return generate_censer_textures(tex_dir)
    except ImportError:
        subprocess.check_call(["python", str(Path(__file__).resolve()), "--gen-textures", str(tex_dir)])
        return {
            "bronze_base": str(tex_dir / "bronze_base.jpg"),
            "bronze_orm": str(tex_dir / "bronze_orm.jpg"),
            "bronze_nor": str(tex_dir / "bronze_nor.jpg"),
            "stone_base": str(tex_dir / "stone_base.jpg"),
            "stone_nor": str(tex_dir / "stone_nor.jpg"),
        }


if "--gen-textures" in sys.argv:
    idx = sys.argv.index("--gen-textures")
    out_dir = Path(sys.argv[idx + 1]) if idx + 1 < len(sys.argv) else TEX_DIR
    res = generate_censer_textures(out_dir)
    print(f"[CENSER TEXTURES READY] {len(res)} maps in {out_dir}")
    sys.exit(0)


# ---------------------------------------------------------------------------
# 2. BLENDER 5.3+ HELPERS
# ---------------------------------------------------------------------------
import bpy  # noqa: E402
import bmesh  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402


def srgb_to_lin(hex_str: str):
    h = hex_str.lstrip("#")
    r, g, b = int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0
    conv = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (conv(r), conv(g), conv(b), 1.0)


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
        em_inp = bsdf.inputs.get("Emission Color") or bsdf.inputs.get("Emission")
        if em_inp:
            em_inp.default_value = emission_rgba
        if "Emission Strength" in bsdf.inputs:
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


def create_mesh_obj(name, bm, mat=None, smooth=True):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ensure_non_degenerate_uvs(bm, scale=1.2)
    for f in bm.faces:
        f.smooth = smooth
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    if mat is not None:
        obj.data.materials.append(mat)
    return obj


def join_objects(objs, final_name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    res = bpy.context.active_object
    res.name = final_name
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return res


def add_lathe_bmesh(bm, profile_rz, segs=36, z_offset=0.0, uv_cyl=True, v_range=(0.0, 1.0)):
    uv_layer = bm.loops.layers.uv.verify()
    rings = []
    n_p = len(profile_rz)
    for r, z in profile_rz:
        ring = []
        for s in range(segs):
            ang = (s / segs) * math.tau - math.pi
            ring.append(bm.verts.new((math.cos(ang) * r, math.sin(ang) * r, z + z_offset)))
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
            try:
                f = bm.faces.new([rings[pi][s], rings[pi][sn], rings[pi + 1][sn], rings[pi + 1][s]])
                if uv_cyl:
                    for lp, uv in zip(f.loops, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]):
                        lp[uv_layer].uv = uv
            except ValueError:
                pass


def add_swept_tube_bmesh(bm, points_and_radii, ring_segs=10, cap_ends=True):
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
# 3. PART 1: CARVED WEATHERED BLUESTONE OCTAGONAL SUMERU PLINTH (Z = 0 -> 0.54m)
#    (Stepped Square Base + 16 Sculpted Upward Lotus Petals + Deeply Recessed
#     Sumeru Waist with 8 Corner Pilasters & Framed Niche Panels + Inverted
#     Lotus Collar + Beveled Octagonal Capstone — ZERO smooth cream clay!)
# ---------------------------------------------------------------------------
def build_plinth(mat_stone, mat_stone_trim):
    objs = []
    bm = bmesh.new()
    # Core octagonal Sumeru profile with deep crisp waist shadow undercut
    plinth_profile = [
        (0.01, 0.00),
        (0.86, 0.00),
        (0.86, 0.09),
        (0.79, 0.12),
        (0.76, 0.17),
        (0.68, 0.21),
        (0.61, 0.23),
        (0.61, 0.37),
        (0.70, 0.40),
        (0.78, 0.45),
        (0.83, 0.48),
        (0.83, 0.53),
        (0.75, 0.545),
        (0.01, 0.545),
    ]
    add_lathe_bmesh(bm, plinth_profile, segs=8, uv_cyl=True)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 8.0, 3, "Z"))

    # 8 Carved Sumeru Waist Recessed Niche Panels (壶门) & 8 Bold Corner Pilasters (角柱)
    for k in range(8):
        ang_face = (k + 0.5) * (math.tau / 8.0)
        ang_corner = k * (math.tau / 8.0) + math.pi / 8.0
        # Corner vertical pilaster column framing each octagonal face
        pil_m = Matrix.Rotation(ang_corner, 4, "Z") @ Matrix.Translation((0.635, 0.0, 0.30))
        bmesh.ops.create_cube(bm, size=1.0, matrix=pil_m @ Matrix.Diagonal((0.068, 0.068, 0.165, 1.0)))
        # Raised carved lotus-scroll medallion & upper/lower molding frame inside each waist panel
        face_m = Matrix.Rotation(ang_face, 4, "Z")
        bmesh.ops.create_cube(bm, size=1.0, matrix=face_m @ Matrix.Translation((0.585, 0.0, 0.30)) @ Matrix.Diagonal((0.042, 0.24, 0.075, 1.0)))
        for sub_y in (-0.145, 0.145):
            bmesh.ops.create_cube(bm, size=1.0, matrix=face_m @ Matrix.Translation((0.592, sub_y, 0.30)) @ Matrix.Diagonal((0.036, 0.042, 0.125, 1.0)))

    # 16 Sculpted 3D Upward Lotus Petals (仰莲瓣, Z=0.14..0.22) + 16 Inverted Lotus Petals (覆莲瓣, Z=0.38..0.45)
    for p_i in range(16):
        ang_p = (p_i + 0.5) * (math.tau / 16.0)
        rot_p = Matrix.Rotation(ang_p, 4, "Z")
        # Lower upward-flaring carved lotus petal
        lo_m = rot_p @ Matrix.Translation((0.735, 0.0, 0.178)) @ Matrix.Rotation(math.radians(-22.0), 4, "Y")
        bmesh.ops.create_cube(bm, size=1.0, matrix=lo_m @ Matrix.Diagonal((0.045, 0.135, 0.088, 1.0)))
        # Upper downward-flaring carved lotus petal
        hi_m = rot_p @ Matrix.Translation((0.728, 0.0, 0.415)) @ Matrix.Rotation(math.radians(22.0), 4, "Y")
        bmesh.ops.create_cube(bm, size=1.0, matrix=hi_m @ Matrix.Diagonal((0.045, 0.132, 0.082, 1.0)))

    objs.append(create_mesh_obj("Plinth_Stone", bm, mat_stone, smooth=False))

    # Clean beveled octagonal lower foot & upper capstone rim (ZERO protruding dark square base plate!)
    bm_b = bmesh.new()
    add_lathe_bmesh(bm_b, [(0.01, 0.0), (0.89, 0.0), (0.89, 0.085), (0.83, 0.115), (0.83, 0.0)], segs=8)
    add_lathe_bmesh(bm_b, [(0.74, 0.475), (0.85, 0.475), (0.85, 0.532), (0.74, 0.548), (0.01, 0.548)], segs=8)
    bmesh.ops.rotate(bm_b, verts=bm_b.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 8.0, 3, "Z"))
    objs.append(create_mesh_obj("Plinth_StoneTrim", bm_b, mat_stone_trim, smooth=False))
    return join_objects(objs, "Censer_Stone_Plinth")


# ---------------------------------------------------------------------------
# 4. PART 2: SCULPTED ANTIQUE BRONZE CAULDRON, 3 BEAST LEGS & TWIN DRAGON EARS
# ---------------------------------------------------------------------------
def build_bronze_body(mat_bronze_inscribed, mat_bronze_plain, mat_gold, mat_ember):
    objs = []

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
        (0.61, 1.96),
        (0.61, 2.02),
        (0.53, 2.02),
        (0.48, 1.94),
        (0.44, 1.88),
    ]
    add_lathe_bmesh(bm_belly, belly_profile, segs=36, uv_cyl=True, v_range=(0.0, 1.0))
    objs.append(create_mesh_obj("Belly_Inscribed", bm_belly, mat_bronze_inscribed, smooth=True))

    bm_legs = bmesh.new()
    for k in range(3):
        ang = math.radians(-150 + k * 120)
        rot = Matrix.Rotation(ang, 3, "Z")
        pts = [
            (rot @ Vector((0.52, 0.0, 0.51)), 0.088),
            (rot @ Vector((0.54, 0.0, 0.58)), 0.068),
            (rot @ Vector((0.46, 0.0, 0.72)), 0.062),
            (rot @ Vector((0.43, 0.0, 0.88)), 0.074),
            (rot @ Vector((0.48, 0.0, 1.04)), 0.096),
            (rot @ Vector((0.42, 0.0, 1.18)), 0.086),
        ]
        add_swept_tube_bmesh(bm_legs, pts, ring_segs=10)
        claw_m = Matrix.Rotation(ang, 4, "Z") @ Matrix.Translation((0.54, 0.0, 0.54)) @ Matrix.Diagonal((0.18, 0.16, 0.08, 1.0))
        bmesh.ops.create_icosphere(bm_legs, subdivisions=1, radius=0.5, matrix=claw_m)
        knee_m = Matrix.Rotation(ang, 4, "Z") @ Matrix.Translation((0.52, 0.0, 1.03)) @ Matrix.Diagonal((0.16, 0.19, 0.18, 1.0))
        bmesh.ops.create_icosphere(bm_legs, subdivisions=2, radius=0.5, matrix=knee_m)

    for sd in (-1.0, 1.0):
        ear_pts = [
            (Vector((sd * 0.52, 0.0, 1.36)), 0.052),
            (Vector((sd * 0.69, 0.0, 1.44)), 0.048),
            (Vector((sd * 0.80, 0.0, 1.62)), 0.046),
            (Vector((sd * 0.82, 0.0, 1.86)), 0.044),
            (Vector((sd * 0.76, 0.0, 2.08)), 0.046),
            (Vector((sd * 0.68, 0.0, 2.22)), 0.054),
            (Vector((sd * 0.58, 0.0, 2.15)), 0.036),
            (Vector((sd * 0.55, 0.0, 1.98)), 0.038),
        ]
        add_swept_tube_bmesh(bm_legs, ear_pts, ring_segs=10)
        for mz, mx in [(1.58, 0.84), (1.78, 0.86), (1.98, 0.82)]:
            fm = Matrix.Translation((sd * mx, 0.0, mz)) @ Matrix.Diagonal((0.06, 0.04, 0.08, 1.0))
            bmesh.ops.create_icosphere(bm_legs, subdivisions=1, radius=0.5, matrix=fm)

    objs.append(create_mesh_obj("Legs_And_Ears", bm_legs, mat_bronze_plain, smooth=True))

    bm_g = bmesh.new()
    add_lathe_bmesh(bm_g, [(0.60, 1.98), (0.625, 1.995), (0.60, 2.025)], segs=36)
    for k in range(18):
        a = (k / 18.0) * math.tau
        sm = Matrix.Translation((math.cos(a) * 0.568, math.sin(a) * 0.568, 1.24))
        bmesh.ops.create_icosphere(bm_g, subdivisions=1, radius=0.020, matrix=sm)
    objs.append(create_mesh_obj("Bronze_Gilded_Trim", bm_g, mat_gold, smooth=True))

    bm_e = bmesh.new()
    bmesh.ops.create_cone(
        bm_e, cap_ends=True, cap_tris=False, segments=24,
        radius1=0.46, radius2=0.38, depth=0.08,
        matrix=Matrix.Translation((0, 0, 1.91))
    )
    objs.append(create_mesh_obj("Incense_Ember_Bed", bm_e, mat_ember, smooth=True))

    return join_objects(objs, "Censer_Bronze_Body")


# ---------------------------------------------------------------------------
# 5. PART 3: CONCAVE DOUBLE-TIER HEXAGONAL MING PAGODA ROOF + CORNER BELLS
# ---------------------------------------------------------------------------
def add_hex_curved_roof_bmesh(bm, bm_bells, z_base, r_top, r_bot, height, upkick=0.095, thick=0.032):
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
    for c in range(total_c):
        cn = (c + 1) % total_c
        try:
            bm.faces.new([top_grid[rings][c], bot_grid[rings][c], bot_grid[rings][cn], top_grid[rings][cn]])
        except ValueError:
            pass

    for si in range(sides):
        rib_pts = []
        for r in range(rings + 1):
            p = eval_pt(si * sub, r / rings, False)
            rib_pts.append((p + Vector((0, 0, 0.014)), 0.016 * (1.0 - 0.15 * (r / rings))))
        add_swept_tube_bmesh(bm, rib_pts, ring_segs=6, cap_ends=True)
        tip = eval_pt(si * sub, 1.0, True)
        # Hanging antique-brass corner wind bells clearly visible in act2_target_b!
        bmesh.ops.create_cone(
            bm_bells, cap_ends=True, segments=8, radius1=0.032, radius2=0.012, depth=0.072,
            matrix=Matrix.Translation(tip + Vector((0, 0, -0.048)))
        )


def build_pagoda_roof(mat_bronze_plain, mat_gold):
    objs = []
    bm = bmesh.new()
    bm_f = bmesh.new()

    col_r = 0.45
    for si in range(6):
        a = (si / 6.0) * math.tau + math.pi / 6.0
        cx, cy = math.cos(a) * col_r, math.sin(a) * col_r
        bmesh.ops.create_cone(
            bm, cap_ends=True, segments=8, radius1=0.030, radius2=0.026, depth=0.48,
            matrix=Matrix.Translation((cx, cy, 2.22))
        )
        a_next = ((si + 1) / 6.0) * math.tau + math.pi / 6.0
        p0 = Vector((cx, cy, 2.38))
        p1 = Vector((math.cos(a_next) * col_r, math.sin(a_next) * col_r, 2.38))
        mid = (p0 + p1) * 0.5
        seg_len = (p1 - p0).length
        ang_z = math.atan2(p1.y - p0.y, p1.x - p0.x)
        bar_m = Matrix.Translation(mid) @ Matrix.Rotation(ang_z, 4, "Z") @ Matrix.Diagonal((seg_len, 0.032, 0.065, 1.0))
        bmesh.ops.create_cube(bm, size=1.0, matrix=bar_m)

    add_hex_curved_roof_bmesh(bm, bm_f, z_base=2.40, r_top=0.28, r_bot=0.72, height=0.34, upkick=0.095, thick=0.030)

    for si in range(6):
        a = (si / 6.0) * math.tau + math.pi / 6.0
        bmesh.ops.create_cone(
            bm, cap_ends=True, segments=6, radius1=0.020, radius2=0.018, depth=0.22,
            matrix=Matrix.Translation((math.cos(a) * 0.24, math.sin(a) * 0.24, 2.76))
        )

    add_hex_curved_roof_bmesh(bm, bm_f, z_base=2.80, r_top=0.05, r_bot=0.46, height=0.22, upkick=0.075, thick=0.024)
    objs.append(create_mesh_obj("Pagoda_Roof_Bronze", bm, mat_bronze_plain, smooth=True))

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

    return join_objects(objs, "Censer_Pagoda_Roof")


def main():
    clear_scene()
    tex = ensure_textures(TEX_DIR)

    # Carved weathered dark-grey Wudang bluestone octagonal Sumeru plinth (with real bluestone diffuse & normal!)
    mat_stone = make_mat_pbr(
        "MAT_Censer_Stone", (1.0, 1.0, 1.0, 1.0),
        metallic=0.0, roughness=0.92,
        base_tex=tex["stone_base"], nor_tex=tex["stone_nor"], nor_strength=1.55
    )
    mat_stone_trim = make_mat_pbr(
        "MAT_Censer_StoneTrim", (1.0, 1.0, 1.0, 1.0),
        metallic=0.0, roughness=0.94,
        base_tex=tex["stone_base"], nor_tex=tex["stone_nor"], nor_strength=1.65
    )
    mat_bronze_inscribed = make_mat_pbr(
        "MAT_Censer_Bronze_Inscribed", (1.0, 1.0, 1.0, 1.0),
        metallic=1.0, roughness=1.0,
        base_tex=tex["bronze_base"], orm_tex=tex["bronze_orm"], nor_tex=tex["bronze_nor"], nor_strength=1.20
    )
    mat_bronze_plain = make_mat_pbr("MAT_Censer_Bronze_Antique", srgb_to_lin("#5B4A31"), metallic=0.76, roughness=0.46)
    mat_gold = make_mat_pbr("MAT_Censer_Gold_Burnished", srgb_to_lin("#9E8048"), metallic=0.82, roughness=0.38)
    mat_ember = make_mat_pbr(
        "MAT_Censer_Ember", srgb_to_lin("#28140C"),
        metallic=0.0, roughness=0.92,
        emission_rgba=srgb_to_lin("#FF6A1A"), emission_strength=1.8
    )

    build_plinth(mat_stone, mat_stone_trim)
    build_bronze_body(mat_bronze_inscribed, mat_bronze_plain, mat_gold, mat_ember)
    build_pagoda_roof(mat_bronze_plain, mat_gold)

    empty = bpy.data.objects.new("Censer_Incense_Origin", None)
    empty.location = (0.0, 0.0, 2.02)
    bpy.context.collection.objects.link(empty)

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
        filepath=str(OUT_RAW),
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
    sz_kb = OUT_RAW.stat().st_size / 1024.0
    dims = bb_max - bb_min
    print(f"[DONE] {OUT_RAW.name}: {sz_kb:.1f} KB | meshes={mesh_count} | tris={total_tris} | bbox=({dims.x:.2f}x{dims.y:.2f}x{dims.z:.2f}m) | minZ={bb_min.z:.3f}")


if __name__ == "__main__":
    main()
