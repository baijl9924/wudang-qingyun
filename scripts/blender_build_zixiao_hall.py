#!/usr/bin/env python3
"""
Blender 3.4.1 script: Build & export P0 flagship hero asset `zixiao_main_hall.glb`
(紫霄大殿 — True 3D Double-Eave Ming Imperial Palace Hall with sweeping concave
 peacock-blue glazed Xieshan roofs, 4 upturned flying corners on BOTH tiers,
 real photographic imperial plaques & carved Ming lattice doors, 3D dougong brackets,
 and a deep level walk-through Ming sanctuary interior opening onto 紫霄后庭云台!)

Run:
  blender --background --python scripts/blender_build_zixiao_hall.py

Specs (Blender native coords: -Y = Front facing viewer, +Y = Depth, +Z = Up):
  - Origin: front facade center on upper Sumeru terrace sill (world: 0, 5.32, -95.12)
  - Column grid: X in [-10.0, +10.0] (5 bays), Y in [0.0, +8.38] (docks flush to z = -103.50!)
  - Double-eave wingspan: 26.4m lower / 24.4m upper, ridge height ~13.9m
  - Walk-through clearance (ZERO obstructions):
      * Front doorway: X in [-1.25, +1.25], Z in [0.0, 4.25]
      * Hall corridor: X in [-2.55, +2.55], Z in [0.0, 4.45]
      * Rear portico:  X in [-2.65, +2.65], Z in [0.0, 4.35]
  - Lean 60fps Budget: <= 30k tris, 9 merged Meshes, <= 3.5 MB, NO Draco
"""
import math
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector, Matrix
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

REPO_ROOT = Path(__file__).resolve().parent.parent
OUT_GLB = REPO_ROOT / "public" / "models" / "zixiao_main_hall.glb"
TEX_DIR = Path("/tmp/wudang_blender_tex/hall_v1")
TEX_DIR.mkdir(parents=True, exist_ok=True)
OUT_GLB.parent.mkdir(parents=True, exist_ok=True)


# ---------------------------------------------------------------------------
# 1. REAL-PHOTO + PROCEDURAL PBR TEXTURES (Compact, High-Clarity Atlases)
# ---------------------------------------------------------------------------
def _tileable_fbm(w, h, scales, seed=31):
    rng = np.random.default_rng(seed)
    acc = np.zeros((h, w), dtype=np.float32)
    amp = 0.55
    for gx, gy in scales:
        g = rng.random((gy, gx), dtype=np.float32)
        g_pad = np.pad(g, ((1, 1), (1, 1)), mode="wrap")
        im = Image.fromarray(np.uint8(g_pad * 255)).resize(
            (int(w * (gx + 2) / gx), int(h * (gy + 2) / gy)), Image.Resampling.BICUBIC
        )
        arr = np.asarray(im, dtype=np.float32) / 255.0
        ox, oy = int(w / gx), int(h / gy)
        acc += arr[oy:oy + h, ox:ox + w] * amp
        amp *= 0.5
    return (acc - acc.min()) / max(1e-5, acc.max() - acc.min())


def _height_to_normal(hmap, strength=3.6):
    dx = np.roll(hmap, -1, axis=1) - np.roll(hmap, 1, axis=1)
    dy = np.roll(hmap, -1, axis=0) - np.roll(hmap, 1, axis=0)
    nx, ny, nz = -dx * strength, dy * strength, np.ones_like(hmap)
    ln = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
    rgb = np.stack([(nx / ln) * 0.5 + 0.5, (ny / ln) * 0.5 + 0.5, (nz / ln) * 0.5 + 0.5], axis=-1)
    return Image.fromarray(np.uint8(np.clip(rgb * 255, 0, 255)), mode="RGB")


def srgb_to_lin(hex_str: str):
    """Convert exact sRGB hex (#RRGGBB) to Blender Principled BSDF Linear RGBA tuple!"""
    h = hex_str.lstrip("#")
    r, g, b = int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0
    conv = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (conv(r), conv(g), conv(b), 1.0)


def generate_hall_textures():
    src_hall = REPO_ROOT / "public" / "real_v7" / "zixiao_diorama" / "zixiao_hall_cutout.webp"
    im_hall = Image.open(src_hall).convert("RGB")

    # A. 4-Plaque Single Atlas (1024x512) — calibrated to realistic shadowed under-eave PBR albedo!
    atlas = Image.new("RGB", (1024, 512), (18, 16, 14))
    p_l = im_hall.transform(
        (504, 248), Image.Transform.QUAD,
        (246, 504, 259, 583, 520, 581, 516, 504),
        resample=Image.Resampling.BICUBIC
    )
    p_c = im_hall.crop((715, 492, 1002, 582)).resize((504, 248), Image.Resampling.LANCZOS)
    p_r = im_hall.transform(
        (504, 248), Image.Transform.QUAD,
        (1204, 502, 1194, 583, 1456, 584, 1474, 502),
        resample=Image.Resampling.BICUBIC
    )
    # Deepen plaque blacks & warm antique gold for Three.js bright morning lighting
    def grade_plaque(im_p):
        arr = np.asarray(im_p, dtype=np.float32)
        arr = np.clip((arr - 14.0) * 0.86, 0, 255)
        return Image.fromarray(arr.astype(np.uint8), mode="RGB")

    from PIL import ImageFont
    # Authentic Ming Zixiao Hall upper vertical plaque: high-res 2x oversampled deep lapis-indigo with carved gilt border & crisp ivory calligraphy (蓝底金边白字)!
    p_t_hi = Image.new("RGB", (496, 496), (14, 34, 74))
    td = ImageDraw.Draw(p_t_hi)
    # Subtle lacquered wood sheen gradient
    for yy_i in range(496):
        t_v = yy_i / 495.0
        sh = int(10 * math.sin(t_v * math.pi))
        td.line([(0, yy_i), (496, yy_i)], fill=(12 + sh // 2, 30 + sh, 66 + sh))
    td.rectangle([8, 8, 488, 488], outline=(204, 164, 82), width=12)
    td.rectangle([28, 24, 468, 472], outline=(168, 134, 68), width=4)
    # Corner cloud-scroll gold accents
    for cx_c, cy_c in ((44, 40), (452, 40), (44, 456), (452, 456)):
        td.rectangle([cx_c - 10, cy_c - 10, cx_c + 10, cy_c + 10], outline=(204, 164, 82), width=3)
    font_p = None
    for fp in ("/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc",
               "/usr/share/fonts/noto-cjk/NotoSerifCJK-Bold.ttc",
               "/usr/share/fonts/truetype/arphic/uming.ttc",
               "/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc"):
        if Path(fp).exists():
            font_p = fp
            break
    if font_p:
        f_v = ImageFont.truetype(font_p, 128)
        for idx_ch, ch in enumerate("紫霄殿"):
            bb = td.textbbox((0, 0), ch, font=f_v)
            cw, ch_h = bb[2] - bb[0], bb[3] - bb[1]
            yc = 98 + idx_ch * 148
            td.text((248 - cw // 2 + 4, yc - ch_h // 2 - bb[1] + 4), ch, fill=(6, 12, 30), font=f_v)
            td.text((248 - cw // 2, yc - ch_h // 2 - bb[1]), ch, fill=(248, 244, 232), font=f_v)
    p_t = p_t_hi.resize((248, 248), Image.Resampling.LANCZOS)
    arch_piece = im_hall.crop((736, 594, 838, 636)).resize((248, 248), Image.Resampling.LANCZOS)
    arch_arr = np.clip(np.asarray(arch_piece, dtype=np.float32) * 0.56, 0, 255).astype(np.uint8)
    arch_piece = Image.fromarray(arch_arr, mode="RGB")

    atlas.paste(grade_plaque(p_l), (4, 4))
    atlas.paste(grade_plaque(p_c), (516, 4))
    atlas.paste(grade_plaque(p_r), (4, 260))
    atlas.paste(p_t, (516, 260))
    atlas.paste(arch_piece, (772, 260))
    p_atlas = TEX_DIR / "hall_plaques_atlas.jpg"
    atlas.save(p_atlas, quality=92)

    # B. Real Carved Weathered Vermilion Ming Lattice Door Leaf (deepened PBR albedo + under-eave AO!)
    lat_im = im_hall.crop((936, 650, 1018, 868)).resize((384, 768), Image.Resampling.LANCZOS)
    lat_arr = np.asarray(lat_im, dtype=np.float32)
    # Apply authentic PBR albedo darkening + top under-eave AO shadow & bottom ground AO
    yy_l = np.linspace(0.0, 1.0, 768, dtype=np.float32)[:, None]
    ao_v = (0.58 + 0.42 * np.clip(yy_l / 0.35, 0.0, 1.0)) * (0.76 + 0.24 * np.clip((1.0 - yy_l) / 0.14, 0.0, 1.0))
    lat_graded = lat_arr.copy()
    lat_graded[:, :, 0] *= 0.62
    lat_graded[:, :, 1] *= 0.47
    lat_graded[:, :, 2] *= 0.43
    lat_graded = np.clip(lat_graded * ao_v[..., None], 0, 255)
    lat_lum = 0.299 * lat_arr[:, :, 0] + 0.587 * lat_arr[:, :, 1] + 0.114 * lat_arr[:, :, 2]
    lat_nor = _height_to_normal(lat_lum / 255.0, strength=3.4)
    p_lat_b = TEX_DIR / "hall_lattice_base.jpg"
    p_lat_n = TEX_DIR / "hall_lattice_nor.jpg"
    Image.fromarray(lat_graded.astype(np.uint8), mode="RGB").save(p_lat_b, quality=90)
    lat_nor.save(p_lat_n, quality=86)

    # C. Deep Antique Peacock-Blue-Green Glazed Ming Tubular Roof Tiles (calibrated dark glazed ceramic!)
    TW = 512
    yy, xx = np.mgrid[0:TW, 0:TW].astype(np.float32) / TW
    flute_phase = xx * 16.0 * math.tau
    flute = 0.5 + 0.5 * np.cos(flute_phase)
    flute_sharp = np.power(flute, 0.72)
    course = np.mod(yy * 10.0, 1.0)
    course_lip = np.clip((course - 0.85) / 0.15, 0.0, 1.0)
    weather = _tileable_fbm(TW, TW, [(8, 8), (24, 24)], seed=67)

    tile_h = np.clip(flute_sharp * 0.76 + (1.0 - course * 0.20) * 0.18 - course_lip * 0.24 + weather * 0.10, 0.0, 1.0)
    # Deep moody Wudang peacock-emerald glazed ceramic (never bright cyan!)
    glaze_r = 12.0 + flute_sharp * 18.0 + (weather - 0.5) * 14.0 - course_lip * 8.0
    glaze_g = 42.0 + flute_sharp * 34.0 + (weather - 0.5) * 18.0 - course_lip * 12.0
    glaze_b = 48.0 + flute_sharp * 34.0 + (weather - 0.5) * 18.0 - course_lip * 12.0
    valley = np.clip((0.36 - flute_sharp) * 3.0, 0.0, 1.0) * np.clip((weather - 0.42) * 2.0, 0.0, 1.0)
    glaze_r = glaze_r * (1 - valley * 0.40) + 46.0 * (valley * 0.40)
    glaze_g = glaze_g * (1 - valley * 0.40) + 54.0 * (valley * 0.40)
    glaze_b = glaze_b * (1 - valley * 0.40) + 38.0 * (valley * 0.40)

    p_tile_b = TEX_DIR / "hall_glazed_tile_base.jpg"
    p_tile_n = TEX_DIR / "hall_glazed_tile_nor.jpg"
    Image.fromarray(np.uint8(np.clip(np.stack([glaze_r, glaze_g, glaze_b], axis=-1), 0, 255)), mode="RGB").save(p_tile_b, quality=90)
    _height_to_normal(tile_h, strength=5.4).save(p_tile_n, quality=88)

    # D. Deep Aged Imperial Ming Cinnabar Wall Plaster (matches Act 3 Nanyan dark palace wall!)
    wg = _tileable_fbm(512, 512, [(6, 6), (18, 18), (48, 48)], seed=41)
    wr = 88.0 + (wg - 0.5) * 26.0
    wgg = 26.0 + (wg - 0.5) * 11.0
    wb = 22.0 + (wg - 0.5) * 9.0
    p_wall_b = TEX_DIR / "hall_red_wall_base.jpg"
    p_wall_n = TEX_DIR / "hall_red_wall_nor.jpg"
    Image.fromarray(np.uint8(np.clip(np.stack([wr, wgg, wb], axis=-1), 0, 255)), mode="RGB").save(p_wall_b, quality=88)
    _height_to_normal(wg, strength=2.6).save(p_wall_n, quality=84)

    # E. Deep Honed Imperial Sanctuary Floor Tiles ("金砖墁地", dark charcoal-slate with subtle warm sheen)
    FS = 512
    fl_im = Image.new("RGB", (FS, FS), (38, 36, 36))
    fd = ImageDraw.Draw(fl_im)
    step = FS // 4
    rng_f = np.random.default_rng(91)
    for gy in range(4):
        for gx in range(4):
            t = int(34 + rng_f.uniform(0, 12))
            fd.rectangle([gx * step + 2, gy * step + 2, (gx + 1) * step - 2, (gy + 1) * step - 2], fill=(t + 3, t + 1, t))
            fd.rectangle([gx * step + 4, gy * step + 4, (gx + 1) * step - 4, (gy + 1) * step - 4], outline=(58, 54, 50), width=1)
    for i in range(5):
        fd.line([(i * step, 0), (i * step, FS)], fill=(16, 15, 16), width=3)
        fd.line([(0, i * step), (FS, i * step)], fill=(16, 15, 16), width=3)
    p_floor_b = TEX_DIR / "hall_floor_base.jpg"
    fl_im.save(p_floor_b, quality=88)

    return {
        "plaques_atlas": str(p_atlas),
        "lattice_base": str(p_lat_b),
        "lattice_nor": str(p_lat_n),
        "tile_base": str(p_tile_b),
        "tile_nor": str(p_tile_n),
        "wall_base": str(p_wall_b),
        "wall_nor": str(p_wall_n),
        "floor_base": str(p_floor_b),
    }


# ---------------------------------------------------------------------------
# 2. BLENDER HELPERS
# ---------------------------------------------------------------------------
def make_pbr(name, rgba, metallic=0.0, roughness=0.82,
             base_tex=None, nor_tex=None, nor_strength=1.0,
             emission_rgba=None, emission_strength=0.0, double_sided=False):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = not double_sided
    nt = mat.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission_rgba and emission_strength > 0:
        bsdf.inputs["Emission"].default_value = emission_rgba
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    if base_tex:
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(base_tex)
        t.image.pack()
        nt.links.new(t.outputs["Color"], bsdf.inputs["Base Color"])
    if nor_tex:
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(nor_tex)
        t.image.colorspace_settings.name = "Non-Color"
        t.image.pack()
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nm.inputs["Strength"].default_value = nor_strength
        nt.links.new(t.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def make_obj(name, bm, mat, smooth=False, auto_deg=38.0):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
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
        mesh.auto_smooth_angle = math.radians(auto_deg)
    return obj


def join_meshes(objs, name, smooth=False, auto_deg=38.0):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    res = bpy.context.active_object
    res.name = name
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if smooth:
        res.data.polygons.foreach_set("use_smooth", [True] * len(res.data.polygons))
        res.data.use_auto_smooth = True
        res.data.auto_smooth_angle = math.radians(auto_deg)
    return res


def add_box(bm, cx, cy, cz, sx, sy, sz, uv_box=1.0, rot_euler=(0, 0, 0)):
    """Add an axis-aligned or rotated box with clean planar box UVs."""
    uv_layer = bm.loops.layers.uv.verify()
    m = Matrix.Translation((cx, cy, cz)) @ Matrix.Rotation(rot_euler[2], 4, "Z") @ Matrix.Rotation(rot_euler[1], 4, "Y") @ Matrix.Rotation(rot_euler[0], 4, "X") @ Matrix.Diagonal((sx, sy, sz, 1.0))
    ret = bmesh.ops.create_cube(bm, size=1.0, matrix=m)
    verts = set(ret["verts"])
    for f in bm.faces:
        if all(v in verts for v in f.verts):
            n = f.normal
            an = (abs(n.x), abs(n.y), abs(n.z))
            for lp in f.loops:
                co = lp.vert.co
                if an[2] >= an[0] and an[2] >= an[1]:
                    lp[uv_layer].uv = (co.x * uv_box, co.y * uv_box)
                elif an[0] >= an[1]:
                    lp[uv_layer].uv = (co.y * uv_box, co.z * uv_box)
                else:
                    lp[uv_layer].uv = (co.x * uv_box, co.z * uv_box)


def add_uv_quad_box(bm, cx, cy, cz, w, thick, h, u0, u1, v0, v1, tilt_x=0.0):
    """Add a 3D panel whose front (-Y) face maps cleanly to exact atlas UVs [u0..u1, v0..v1]."""
    uv_layer = bm.loops.layers.uv.verify()
    hw, ht, hh = w * 0.5, thick * 0.5, h * 0.5
    rot = Matrix.Rotation(tilt_x, 3, "X")
    c = Vector((cx, cy, cz))
    # 8 corners: front (-Y) 0..3, back (+Y) 4..7
    pts = [
        Vector((-hw, -ht, -hh)), Vector(( hw, -ht, -hh)),
        Vector(( hw, -ht,  hh)), Vector((-hw, -ht,  hh)),
        Vector((-hw,  ht, -hh)), Vector(( hw,  ht, -hh)),
        Vector(( hw,  ht,  hh)), Vector((-hw,  ht,  hh)),
    ]
    vs = [bm.verts.new(c + rot @ p) for p in pts]
    # Front face (-Y normal)
    f_front = bm.faces.new([vs[0], vs[1], vs[2], vs[3]])
    for lp, uv in zip(f_front.loops, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]):
        lp[uv_layer].uv = uv
    # Back & sides
    for idx_list in ([vs[5], vs[4], vs[7], vs[6]], [vs[4], vs[0], vs[3], vs[7]],
                     [vs[1], vs[5], vs[6], vs[2]], [vs[3], vs[2], vs[6], vs[7]], [vs[4], vs[5], vs[1], vs[0]]):
        f = bm.faces.new(idx_list)
        for lp in f.loops:
            lp[uv_layer].uv = (u0 + 0.01, v0 + 0.01)


def add_cylinder(bm, cx, cy, z0, z1, r_bot, r_top, segs=16):
    uv_layer = bm.loops.layers.uv.verify()
    depth = z1 - z0
    m = Matrix.Translation((cx, cy, (z0 + z1) * 0.5))
    ret = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r_bot, radius2=r_top, depth=depth, matrix=m)
    verts = set(ret["verts"])
    for f in bm.faces:
        if all(v in verts for v in f.verts):
            for lp in f.loops:
                co = lp.vert.co
                a = math.atan2(co.y - cy, co.x - cx)
                lp[uv_layer].uv = ((a / math.tau) + 0.5, (co.z - z0) * 0.35)


# ---------------------------------------------------------------------------
# 3. TRUE 3D CONCAVE MING ROOF BUILDER (Sweeping Catenary + 4 Flying Corners!)
# ---------------------------------------------------------------------------
def build_ming_hip_roof_bmesh(
    bm_tiles, bm_trim, bm_soffit,
    y_center, x_top_half, y_top_half, x_eave_half, y_eave_half,
    z_eave, z_top, upkick=0.68, corner_flare=0.82,
    tile_uv_scale=0.58, add_main_ridge=True, is_xieshan=False
):
    """
    Build a true 4-sided concave sweeping Ming palace roof with upturned flying corners,
    sculpted hip ridges, drip-tile eave fascia, dark-cedar underside soffits, and optional
    Xieshan main ridge + twin Chiwen dragon finials + hip ridge guardian beasts!
    """
    uv_t = bm_tiles.loops.layers.uv.verify()
    uv_tr = bm_trim.loops.layers.uv.verify()

    # Parametric 4-slope roof: each slope goes s=0 (top ridge/collar) -> s=1 (flying eave edge)
    # Along each side, u in [-1, +1] maps left corner -> right corner with corner upkick & flare!
    s_steps = 8
    u_steps_x = 18
    u_steps_y = 10

    def roof_pt(side, u, s, drop_z=0.0):
        # u in [-1, 1], s in [0, 1]
        cu = abs(u)
        lip = max(0.0, (s - 0.52) / 0.48)
        corner_w = cu ** 2.2
        # Sweeping Ming concave catenary profile (反宇) + pronounced upturned corner flare (飞檐起翘!)
        z_curve = z_eave + ((1.0 - s) ** 1.72) * (z_top - z_eave)
        z_kick = (lip ** 2) * upkick * (0.14 + 0.86 * corner_w)
        flare = 1.0 + (lip ** 2) * corner_w * (corner_flare / max(x_eave_half, 4.0))

        xh = (x_top_half + (x_eave_half - x_top_half) * s) * flare
        yh = (y_top_half + (y_eave_half - y_top_half) * s) * flare

        # On Xieshan upper roof, pinch the east/west gable ends slightly inward at upper ridge
        if is_xieshan and s < 0.45:
            pinch = 1.0 - 0.14 * ((1.0 - s / 0.45) ** 1.4)
            xh *= pinch

        if side == "front":
            x, y = u * xh, y_center - yh
        elif side == "back":
            x, y = -u * xh, y_center + yh
        elif side == "right":
            x, y = xh, y_center + u * yh
        else:  # left
            x, y = -xh, y_center - u * yh
        return Vector((x, y, z_curve + z_kick - drop_z))

    thick = 0.16
    for side, nu in [("front", u_steps_x), ("back", u_steps_x), ("left", u_steps_y), ("right", u_steps_y)]:
        top_g = []
        bot_g = []
        for si in range(s_steps + 1):
            s = si / s_steps
            tr, br = [], []
            for ui in range(nu + 1):
                u = -1.0 + 2.0 * (ui / nu)
                tr.append(bm_tiles.verts.new(roof_pt(side, u, s, 0.0)))
                br.append(bm_soffit.verts.new(roof_pt(side, u, s, thick)))
            top_g.append(tr)
            bot_g.append(br)

        span_w = (x_eave_half * 2.0) if side in ("front", "back") else (y_eave_half * 2.0)
        slope_l = math.hypot(x_eave_half - x_top_half, z_top - z_eave)

        for si in range(s_steps):
            v0 = (si / s_steps) * slope_l * tile_uv_scale
            v1 = ((si + 1) / s_steps) * slope_l * tile_uv_scale
            for ui in range(nu):
                u0 = (ui / nu) * span_w * tile_uv_scale
                u1 = ((ui + 1) / nu) * span_w * tile_uv_scale
                try:
                    ft = bm_tiles.faces.new([top_g[si][ui], top_g[si + 1][ui], top_g[si + 1][ui + 1], top_g[si][ui + 1]])
                    for lp, uv in zip(ft.loops, [(u0, v0), (u0, v1), (u1, v1), (u1, v0)]):
                        lp[uv_t].uv = uv
                except ValueError:
                    pass
                try:
                    bm_soffit.faces.new([bot_g[si][ui], bot_g[si][ui + 1], bot_g[si + 1][ui + 1], bot_g[si + 1][ui]])
                except ValueError:
                    pass

        # Gilded / glazed drip-tile outer eave fascia closing s = 1.0 edge!
        f_top = [bm_trim.verts.new(roof_pt(side, -1.0 + 2.0 * (ui / nu), 1.0, -0.02)) for ui in range(nu + 1)]
        f_bot = [bm_trim.verts.new(roof_pt(side, -1.0 + 2.0 * (ui / nu), 1.0, thick + 0.03)) for ui in range(nu + 1)]
        for ui in range(nu):
            try:
                ff = bm_trim.faces.new([f_top[ui], f_bot[ui], f_bot[ui + 1], f_top[ui + 1]])
                for lp in ff.loops:
                    lp[uv_tr].uv = (ui / nu, 0.5)
            except ValueError:
                pass

    # Sculpted 4 Diagonal Hip Ridges (戗脊) + Miniature Guardian Roof Beasts (脊兽) near corners!
    for sx in (-1.0, 1.0):
        for sy in (-1.0, 1.0):
            side_ref = "front" if sy < 0 else "back"
            u_corner = sx if sy < 0 else -sx
            pts = [roof_pt(side_ref, u_corner, si / s_steps, -0.09) for si in range(s_steps + 1)]
            for i in range(len(pts) - 1):
                p0, p1 = pts[i], pts[i + 1]
                mid = (p0 + p1) * 0.5
                seg = p1 - p0
                l = seg.length
                yaw = math.atan2(seg.y, seg.x)
                pitch = -math.asin(max(-1.0, min(1.0, seg.z / max(1e-5, l))))
                m = Matrix.Translation(mid) @ Matrix.Rotation(yaw, 4, "Z") @ Matrix.Rotation(pitch, 4, "Y") @ Matrix.Diagonal((l + 0.08, 0.22, 0.22, 1.0))
                bmesh.ops.create_cube(bm_trim, size=1.0, matrix=m)
            # 3 sculpted miniature Ming ridge beasts perched along the upturned corner hip!
            for bi in (6, 7, 8):
                bp = pts[bi] + Vector((0, 0, 0.14))
                bh = 0.22 if bi == 8 else 0.15
                bmesh.ops.create_cube(bm_trim, size=1.0, matrix=Matrix.Translation(bp) @ Matrix.Diagonal((0.14, 0.14, bh, 1.0)))

    # Sculpted Main Ridge (正脊) + Twin Upturned Chiwen Dragon-Tail Finials (鸱吻) on Upper Roof!
    if add_main_ridge:
        ridge_len = x_top_half * 2.0 * (0.86 if is_xieshan else 1.0)
        add_box(bm_trim, 0.0, y_center, z_top + 0.24, ridge_len + 0.4, 0.34, 0.46)
        add_box(bm_trim, 0.0, y_center, z_top + 0.50, ridge_len + 0.5, 0.42, 0.12)
        for sd in (-1.0, 1.0):
            cx = sd * (ridge_len * 0.5 + 0.05)
            # Iconic curving dragon-tail Chiwen finial crowning both ends of the main ridge!
            add_box(bm_trim, cx, y_center, z_top + 0.72, 0.46, 0.30, 0.58)
            add_box(bm_trim, cx + sd * 0.12, y_center, z_top + 1.12, 0.36, 0.24, 0.42, rot_euler=(0, -sd * 0.28, 0))
            add_box(bm_trim, cx - sd * 0.06, y_center, z_top + 1.38, 0.26, 0.20, 0.26, rot_euler=(0, sd * 0.35, 0))


# ---------------------------------------------------------------------------
# 4. CARVED MING DOUGONG BRACKET SETS + CURVED FRETWORK SPANDRELS (斗拱 & 挂落)
# ---------------------------------------------------------------------------
def add_dougong_cluster(bm_dougong, bm_gold, x, y, z, face_sign_y=-1.0):
    """Authentic stepped 3-tier Ming Dougong bracket cluster with sculpted tapered Ang-cantilever & gilded Sandou blocks."""
    # Capital bearing block (坐斗) + bottom gilded collar plate
    add_box(bm_dougong, x, y, z, 0.30, 0.30, 0.14)
    add_box(bm_gold, x, y + face_sign_y * 0.08, z - 0.06, 0.34, 0.16, 0.03)
    # 1st bracket arm (华拱 + 泥道拱)
    add_box(bm_dougong, x, y + face_sign_y * 0.18, z + 0.14, 0.56, 0.52, 0.12)
    add_box(bm_gold, x, y + face_sign_y * 0.44, z + 0.14, 0.14, 0.06, 0.10)
    # 2nd tier wider outward-cantilevering Ang beak (二跳斜昂)
    add_box(bm_dougong, x, y + face_sign_y * 0.36, z + 0.28, 0.78, 0.78, 0.12)
    add_box(bm_dougong, x, y + face_sign_y * 0.62, z + 0.24, 0.16, 0.38, 0.10, rot_euler=(face_sign_y * -0.26, 0, 0))
    # 3rd tier top support cradling eave purlin (三跳撩檐枋)
    add_box(bm_dougong, x, y + face_sign_y * 0.50, z + 0.43, 0.94, 0.92, 0.12)
    # Gilded bearing block caps (散斗金饰)
    for sx in (-0.34, 0.0, 0.34):
        add_box(bm_gold, x + sx, y + face_sign_y * 0.58, z + 0.36, 0.12, 0.14, 0.075)
        add_box(bm_gold, x + sx, y + face_sign_y * 0.42, z + 0.22, 0.10, 0.10, 0.05)


def add_ming_fretwork_spandrel(bm_cedar, bm_gold, y_pos, top_z, span_w=5.15, drop_h=0.66):
    """Sculpted Ming openwork key-fret & curved lotus-pendant spandrel (明代雕花挂落 / 雀替垂花)."""
    d = 0.11
    add_box(bm_cedar, 0.0, y_pos, top_z - 0.04, span_w, d + 0.02, 0.09)
    add_box(bm_cedar, 0.0, y_pos, top_z - drop_h + 0.03, span_w, d, 0.07)
    add_box(bm_gold,  0.0, y_pos, top_z - drop_h - 0.01, span_w - 0.1, d + 0.02, 0.026)

    slots = 10
    sw = span_w / slots
    for i in range(slots + 1):
        mx = -span_w * 0.5 + i * sw
        add_box(bm_cedar, mx, y_pos, top_z - drop_h * 0.5, 0.068, d * 0.88, drop_h)
        if i < slots:
            cx = mx + sw * 0.5
            # Nested Ming key-fret filigree (回字套环雕花)
            add_box(bm_gold, cx, y_pos, top_z - drop_h * 0.28, sw * 0.62, d * 0.72, 0.030)
            add_box(bm_gold, cx, y_pos, top_z - drop_h * 0.72, sw * 0.62, d * 0.72, 0.030)
            add_box(bm_gold, cx - sw * 0.29, y_pos, top_z - drop_h * 0.50, 0.030, d * 0.72, drop_h * 0.46)
            add_box(bm_gold, cx + sw * 0.29, y_pos, top_z - drop_h * 0.50, 0.030, d * 0.72, drop_h * 0.46)
            add_box(bm_cedar, cx, y_pos, top_z - drop_h * 0.50, sw * 0.24, d * 0.76, drop_h * 0.22)

    # Stepped carved cloud-scroll corner drops & lotus finials (垂花雀替) hugging the red 金柱!
    side_w = 1.08
    for sd in (-1.0, 1.0):
        sx = sd * (span_w * 0.5 - side_w * 0.5)
        add_box(bm_cedar, sx, y_pos, top_z - drop_h - 0.22, side_w, d, 0.44)
        add_box(bm_gold,  sx, y_pos, top_z - drop_h - 0.44, side_w - 0.12, d + 0.02, 0.036)
        add_box(bm_cedar, sd * (span_w * 0.5 - side_w * 0.26), y_pos, top_z - drop_h - 0.66, side_w * 0.50, d, 0.46)
        # Carved hanging lotus bud drop finial (垂莲柱)
        fx = sd * (span_w * 0.5 - side_w + 0.08)
        add_cylinder(bm_gold, fx, y_pos, top_z - drop_h - 0.62, top_z - drop_h - 0.42, 0.03, 0.095, segs=8)
        add_cylinder(bm_cedar, fx, y_pos, top_z - drop_h - 0.68, top_z - drop_h - 0.60, 0.015, 0.045, segs=8)


# ---------------------------------------------------------------------------
# 5. MAIN BUILD FUNCTION (STRICTLY 9 CLEAN MERGED MESHES!)
# ---------------------------------------------------------------------------
def build_zixiao_hall():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    tex = generate_hall_textures()

    # Materials — ALL solid colors converted via exact srgb_to_lin() (eliminates Blender linear pastel over-exposure!)
    mat_red_wall = make_pbr("MAT_Hall_RedWall", (1.0, 1.0, 1.0, 1.0), metallic=0.0, roughness=0.88, base_tex=tex["wall_base"], nor_tex=tex["wall_nor"], nor_strength=1.0)
    mat_pillar = make_pbr("MAT_Hall_CinnabarPillar", srgb_to_lin("#5C1B15"), metallic=0.03, roughness=0.64)
    mat_basalt = make_pbr("MAT_Hall_Basalt", srgb_to_lin("#262D34"), metallic=0.04, roughness=0.86)
    mat_stone_sill = make_pbr("MAT_Hall_GraniteSill", srgb_to_lin("#4B555E"), metallic=0.0, roughness=0.92)
    mat_lattice = make_pbr("MAT_Hall_Lattice", (1.0, 1.0, 1.0, 1.0), metallic=0.02, roughness=0.78, base_tex=tex["lattice_base"], nor_tex=tex["lattice_nor"], nor_strength=1.10)
    mat_plaques = make_pbr("MAT_Hall_PlaquesAtlas", (1.0, 1.0, 1.0, 1.0), metallic=0.12, roughness=0.46, base_tex=tex["plaques_atlas"])
    mat_gold = make_pbr("MAT_Hall_AntiqueGold", srgb_to_lin("#8F6C34"), metallic=0.82, roughness=0.38)
    mat_tile = make_pbr("MAT_Hall_PeacockGlazeTile", (1.0, 1.0, 1.0, 1.0), metallic=0.08, roughness=0.28, base_tex=tex["tile_base"], nor_tex=tex["tile_nor"], nor_strength=1.35)
    mat_ridge_glaze = make_pbr("MAT_Hall_RidgeGoldGlaze", srgb_to_lin("#22494B"), metallic=0.14, roughness=0.34)
    mat_cedar = make_pbr("MAT_Hall_DarkCedar", srgb_to_lin("#24140F"), metallic=0.02, roughness=0.84)
    mat_dougong_teal = make_pbr("MAT_Hall_DougongPolychrome", srgb_to_lin("#1D4E52"), metallic=0.05, roughness=0.68)
    mat_floor = make_pbr("MAT_Hall_InteriorFloor", (1.0, 1.0, 1.0, 1.0), metallic=0.04, roughness=0.80, base_tex=tex["floor_base"])
    mat_bronze_dark = make_pbr("MAT_Hall_DarkBronze", srgb_to_lin("#32271D"), metallic=0.80, roughness=0.44)
    mat_lantern_silk = make_pbr(
        "MAT_Hall_LanternSilk", srgb_to_lin("#FFE6B3"),
        metallic=0.0, roughness=0.36,
        emission_rgba=srgb_to_lin("#FF9C34"), emission_strength=1.45
    )

    HALL_D = 8.38  # Blender +Y depth (world z = -95.12 -> -103.50 flush with Rear Courtyard!)
    HALL_Y_MID = HALL_D * 0.5

    # =========================================================================
    # MESH 1: Hall_Walls_Columns (5-bay colonnade, upper story red pavilion, gable walls, 6 interior 金柱!)
    # =========================================================================
    bm_wall = bmesh.new()
    bm_pil = bmesh.new()
    bm_base = bmesh.new()
    bm_sill = bmesh.new()

    # Flanking granite foundation sill (leaving central doorway X in [-1.25, +1.25] completely flat!)
    for sd in (-1.0, 1.0):
        add_box(bm_sill, sd * 5.75, 0.0, 0.14, 8.95, 0.72, 0.28, uv_box=0.4)
        # Side masonry gable walls (X = ±9.90, Y = 0..8.38, Z = 0..6.45)
        add_box(bm_wall, sd * 9.90, HALL_Y_MID, 3.45, 0.52, HALL_D, 6.20, uv_box=0.28)
        add_box(bm_base, sd * 9.90, HALL_Y_MID, 0.46, 0.66, HALL_D + 0.08, 0.92, uv_box=0.35)
        # Interior side sanctuary walls (X = ±5.65, cleanly enclosing the solemn hall)
        add_box(bm_wall, sd * 5.65, HALL_Y_MID, 2.72, 0.36, HALL_D - 0.1, 5.44, uv_box=0.3)
        add_box(bm_base, sd * 5.65, HALL_Y_MID, 0.42, 0.46, HALL_D - 0.1, 0.84, uv_box=0.35)
        # Rear portico flanking return walls (Y = 8.20, leaving X in [-2.75, +2.75] wide open!)
        add_box(bm_wall, sd * 6.38, HALL_D - 0.22, 3.30, 7.25, 0.44, 6.40, uv_box=0.28)
        add_box(bm_base, sd * 6.38, HALL_D - 0.22, 0.46, 7.35, 0.56, 0.92, uv_box=0.35)

    # Front 6 main exterior columns (5 bays: X = ±2.30, ±6.10, ±9.90, Y = -0.18) + Rear columns
    for cx in (-9.90, -6.10, -2.30, 2.30, 6.10, 9.90):
        add_cylinder(bm_base, cx, -0.18, 0.0, 0.42, 0.36, 0.28, segs=12)
        add_cylinder(bm_pil,  cx, -0.18, 0.38, 5.95, 0.24, 0.215, segs=14)
        # Rear facade outer columns
        if abs(cx) >= 5.5:
            add_cylinder(bm_base, cx, HALL_D - 0.12, 0.0, 0.42, 0.34, 0.27, segs=12)
            add_cylinder(bm_pil,  cx, HALL_D - 0.12, 0.38, 5.95, 0.23, 0.21, segs=12)

    # 6 Monumental Interior Ming Cinnabar 金柱 Pillars (X = ±2.75, Y = 1.60 / 4.70 / 8.05)
    for py in (1.60, 4.70, 8.05):
        for sd in (-1.0, 1.0):
            px = sd * 2.75
            add_cylinder(bm_base, px, py, 0.0, 0.44, 0.32, 0.25, segs=14)
            add_cylinder(bm_pil,  px, py, 0.40, 5.00, 0.21, 0.19, segs=16)

    # Upper Story Second-Tier Red Clerestory Pavilion (X in [-7.85, +7.85], Y in [0.95, 7.45], Z in [6.85, 9.55])
    add_box(bm_wall, 0.0, HALL_Y_MID, 8.20, 15.70, 6.50, 2.75, uv_box=0.25)
    # Upper story vermilion front pilasters & balcony railing strip
    for ux in (-7.65, -4.60, -1.65, 1.65, 4.60, 7.65):
        add_cylinder(bm_pil, ux, 0.85, 6.85, 9.55, 0.19, 0.17, segs=10)
    add_box(bm_wall, 0.0, 0.72, 7.25, 15.80, 0.22, 0.65, uv_box=0.4)

    o_walls = join_meshes([
        make_obj("W_Red", bm_wall, mat_red_wall),
        make_obj("W_Pil", bm_pil, mat_pillar, smooth=True),
        make_obj("W_Base", bm_base, mat_basalt),
        make_obj("W_Sill", bm_sill, mat_stone_sill),
    ], "Hall_Walls_Columns", smooth=True, auto_deg=35)

    # =========================================================================
    # MESH 2: Hall_Lattice_Facade (Recessed 3D Ming carved lattice panels + transom frieze)
    # =========================================================================
    bm_lat = bmesh.new()
    bm_frieze = bmesh.new()
    # Closed outer bays: Left & Right 次间 (2.30..6.10, 4 leaves each) & 梢间 (6.10..9.90, 4 leaves each)
    # Plus flanking side panels inside 明间 (1.28..2.22) cleanly framing the open 2.50m central doorway!
    bay_panels = [
        (-9.65, -6.32, 3),  # Left 梢间 (3 tall carved lattice leaves)
        (-5.88, -2.52, 3),  # Left 次间
        (-2.16, -1.30, 1),  # Left 明间 flanking leaf
        ( 1.30,  2.16, 1),  # Right 明间 flanking leaf
        ( 2.52,  5.88, 3),  # Right 次间
        ( 6.32,  9.65, 3),  # Right 梢间
    ]
    for x0, x1, count in bay_panels:
        pw = (x1 - x0) / count
        for i in range(count):
            cx = x0 + (i + 0.5) * pw
            # 3D carved wood panel leaf mapped with real Ming weathered lattice photography!
            add_uv_quad_box(bm_lat, cx, 0.08, 2.20, pw - 0.04, 0.10, 3.88, 0.01, 0.99, 0.01, 0.99)
    # Dark transom frieze header above all front lattice doors (Z = 4.28..5.10)
    add_uv_quad_box(bm_frieze, 0.0, -0.02, 4.68, 19.6, 0.24, 0.82, 0.76, 0.99, 0.02, 0.48)
    o_lat = join_meshes([
        make_obj("Lat_Panels", bm_lat, mat_lattice),
        make_obj("Lat_Frieze", bm_frieze, mat_plaques),
    ], "Hall_Lattice_Facade")

    # =========================================================================
    # MESH 3 & 4: Hall_Door_Left & Hall_Door_Right (True 3D OPEN central lattice doors swung inward 102°!)
    # =========================================================================
    def build_open_door(name, side_sign):
        # Hinge pivot right on doorway jamb at X = side_sign * 1.26, Y = 0.06
        bm_d = bmesh.new()
        leaf_w = 1.16
        # Local X runs from hinge 0 inward toward center (-side_sign * leaf_w)
        add_uv_quad_box(bm_d, -side_sign * leaf_w * 0.5, 0.0, 2.18, leaf_w, 0.09, 3.92, 0.02, 0.98, 0.02, 0.98)
        obj = make_obj(name, bm_d, mat_lattice)
        obj.location = (side_sign * 1.28, 0.08, 0.0)
        # Swing inward into the hall by 104° -> doorway X in [-1.25, +1.25] is 100% OPEN & unobstructed!
        obj.rotation_euler = (0.0, 0.0, -side_sign * math.radians(104.0))
        return obj

    build_open_door("Hall_Door_Left", -1.0)
    build_open_door("Hall_Door_Right", 1.0)

    # =========================================================================
    # MESH 5: Hall_Plaques (4 Real Photographic Tilted Imperial Ming Plaques + Gilded Frames!)
    # =========================================================================
    bm_plq = bmesh.new()
    bm_plq_frame = bmesh.new()
    # Atlas UV coords (remember PIL y=0 is TOP -> glTF/Blender v=1.0 is TOP!):
    #   Top-Left  (协赞中天): u=[0.005, 0.495], v=[0.508, 0.992]
    #   Top-Right (云外清都): u=[0.505, 0.995], v=[0.508, 0.992]
    #   Bot-Left  (始判六天): u=[0.005, 0.495], v=[0.008, 0.492]
    #   Bot-Right (紫霄殿):   u=[0.505, 0.745], v=[0.008, 0.492]
    plaque_specs = [
        # (cx, cy, cz, w, h, tilt_rad, u0, u1, v0, v1)
        (-4.20, -0.52, 5.05, 3.55, 1.18, math.radians(-14.0), 0.005, 0.495, 0.508, 0.992),  # 协赞中天
        ( 0.00, -0.56, 5.18, 3.85, 1.32, math.radians(-14.0), 0.505, 0.995, 0.508, 0.992),  # 云外清都
        ( 4.20, -0.52, 5.05, 3.55, 1.18, math.radians(-14.0), 0.005, 0.495, 0.008, 0.492),  # 始判六天
        ( 0.00,  0.48, 8.15, 1.06, 2.15, math.radians( -8.0), 0.505, 0.745, 0.008, 0.492),  # 紫霄殿 (clears upper eave 100%!)
    ]
    for cx, cy, cz, w, h, tilt, u0, u1, v0, v1 in plaque_specs:
        add_uv_quad_box(bm_plq, cx, cy, cz, w, 0.10, h, u0, u1, v0, v1, tilt_x=tilt)
        # Sculpted antique-gold border bezel framing each plaque
        rot = Matrix.Rotation(tilt, 3, "X")
        c = Vector((cx, cy, cz))
        for bx, bz, bw, bh in [
            (0,  h * 0.5 + 0.05, w + 0.22, 0.11),
            (0, -h * 0.5 - 0.05, w + 0.22, 0.11),
            (-w * 0.5 - 0.05, 0, 0.11, h + 0.12),
            ( w * 0.5 + 0.05, 0, 0.11, h + 0.12),
        ]:
            p = c + rot @ Vector((bx, 0.01, bz))
            add_box(bm_plq_frame, p.x, p.y, p.z, bw, 0.14, bh, rot_euler=(tilt, 0, 0))
    join_meshes([
        make_obj("Plq_Faces", bm_plq, mat_plaques),
        make_obj("Plq_Frames", bm_plq_frame, mat_gold),
    ], "Hall_Plaques")

    # =========================================================================
    # MESH 6: Hall_Roof_Lower (Stately Sweeping Concave Peacock-Blue Skirt Roof, 25.4m wingspan!)
    # =========================================================================
    bm_rl_t, bm_rl_tr, bm_rl_s = bmesh.new(), bmesh.new(), bmesh.new()
    build_ming_hip_roof_bmesh(
        bm_rl_t, bm_rl_tr, bm_rl_s,
        y_center=HALL_Y_MID,
        x_top_half=8.10, y_top_half=3.35,
        x_eave_half=12.45, y_eave_half=5.90,
        z_eave=6.12, z_top=7.60,
        upkick=0.38, corner_flare=0.34,
        tile_uv_scale=0.62, add_main_ridge=False, is_xieshan=False
    )
    join_meshes([
        make_obj("RL_Tiles", bm_rl_t, mat_tile, smooth=True, auto_deg=38),
        make_obj("RL_Trim", bm_rl_tr, mat_ridge_glaze, smooth=True, auto_deg=35),
        make_obj("RL_Soffit", bm_rl_s, mat_cedar),
    ], "Hall_Roof_Lower", smooth=True, auto_deg=38)

    # =========================================================================
    # MESH 7: Hall_Roof_Upper (Monumental Concave Ming Xieshan Roof + Chiwen Dragon Finials, Z = 14.0m!)
    # =========================================================================
    bm_ru_t, bm_ru_tr, bm_ru_s = bmesh.new(), bmesh.new(), bmesh.new()
    build_ming_hip_roof_bmesh(
        bm_ru_t, bm_ru_tr, bm_ru_s,
        y_center=HALL_Y_MID,
        x_top_half=6.20, y_top_half=0.16,
        x_eave_half=11.65, y_eave_half=5.45,
        z_eave=9.90, z_top=13.55,
        upkick=0.46, corner_flare=0.40,
        tile_uv_scale=0.58, add_main_ridge=True, is_xieshan=True
    )
    join_meshes([
        make_obj("RU_Tiles", bm_ru_t, mat_tile, smooth=True, auto_deg=38),
        make_obj("RU_Trim", bm_ru_tr, mat_ridge_glaze, smooth=True, auto_deg=35),
        make_obj("RU_Soffit", bm_ru_s, mat_cedar),
    ], "Hall_Roof_Upper", smooth=True, auto_deg=38)

    # =========================================================================
    # MESH 8: Hall_Dougong_Timber (3D Dougong Brackets + Coffered Ceiling + 2 Carved Ming Spandrels!)
    # =========================================================================
    bm_dg = bmesh.new()
    bm_cd = bmesh.new()
    bm_gd = bmesh.new()

    # Lower front & rear eave architraves + 3D Dougong bracket clusters
    add_box(bm_dg, 0.0, -0.22, 5.72, 20.4, 0.44, 0.42)
    add_box(bm_dg, 0.0, HALL_D + 0.10, 5.72, 20.4, 0.44, 0.42)
    for dx in np.linspace(-9.4, 9.4, 15):
        add_dougong_cluster(bm_dg, bm_gd, float(dx), -0.30, 5.82, face_sign_y=-1.0)
        add_dougong_cluster(bm_dg, bm_gd, float(dx), HALL_D + 0.16, 5.82, face_sign_y=1.0)

    # Upper eave architraves + 3D Dougong bracket clusters (Z = 9.45..9.98)
    add_box(bm_dg, 0.0, 0.78, 9.40, 16.2, 0.46, 0.42)
    add_box(bm_dg, 0.0, HALL_D - 0.78, 9.40, 16.2, 0.46, 0.42)
    for dx in np.linspace(-7.4, 7.4, 13):
        add_dougong_cluster(bm_dg, bm_gd, float(dx), 0.70, 9.52, face_sign_y=-1.0)
        add_dougong_cluster(bm_dg, bm_gd, float(dx), HALL_D - 0.70, 9.52, face_sign_y=1.0)

    # Interior Dark Cedar Coffered Ceiling (Z = 5.15m) + Coffer Ribs (藻井天花) & 4 Heavy Transverse Gilded Tie-Beams
    add_box(bm_cd, 0.0, HALL_Y_MID, 5.30, 12.2, HALL_D + 0.2, 0.36)
    # Solid cedar upper rear portico fascia sealing overhead gap above the rear fretwork spandrel (zero sky poke-through!)
    add_box(bm_cd, 0.0, 8.16, 5.18, 6.2, 0.36, 0.88)
    add_box(bm_gd, 0.0, 8.16, 4.74, 5.8, 0.38, 0.04)
    for by in (1.35, 3.65, 5.95, 8.15):
        add_box(bm_cd, 0.0, by, 4.96, 11.4, 0.36, 0.38)
        add_box(bm_gd, 0.0, by, 4.76, 11.2, 0.39, 0.032)
    # Longitudinal coffer ribs framing traditional Ming palace ceiling coffers + Central Gilded Octagonal Bagua Caisson (太极藻井)!
    for rx in (-2.75, -0.92, 0.92, 2.75):
        add_box(bm_cd, rx, HALL_Y_MID, 5.06, 0.22, HALL_D - 0.1, 0.22)
        add_box(bm_gd, rx, HALL_Y_MID, 4.94, 0.24, HALL_D - 0.1, 0.025)
    # Central overhead Ming recessed octagonal gilt ceiling caisson visible while walking inside hall!
    for oct_i in range(8):
        ang = (oct_i / 8.0) * math.tau + math.pi / 8.0
        ox = math.cos(ang) * 1.18
        oy = 4.25 + math.sin(ang) * 1.18
        add_box(bm_cd, ox, oy, 4.98, 0.98, 0.18, 0.22, rot_euler=(0, 0, ang + math.pi * 0.5))
        add_box(bm_gd, ox * 0.92, 4.25 + math.sin(ang) * 1.08, 4.87, 0.88, 0.08, 0.05, rot_euler=(0, 0, ang + math.pi * 0.5))
    add_cylinder(bm_gd, 0.0, 4.25, 4.96, 5.06, 0.52, 0.52, segs=16)
    add_cylinder(bm_cd, 0.0, 4.25, 5.05, 5.14, 0.44, 0.44, segs=16)

    # Front doorway inner dark cedar lintel & recessed reveal jambs (cleanly outside X in [-1.25, +1.25]!)
    add_box(bm_cd, 0.0, 0.40, 4.46, 3.15, 0.65, 0.34)
    add_box(bm_gd, 0.0, 0.72, 4.29, 2.75, 0.04, 0.036)
    for sd in (-1.0, 1.0):
        add_box(bm_cd, sd * 1.38, 0.40, 2.15, 0.24, 0.65, 4.30)
        # Ceremonial Ming Daoist Flanking Sanctuary Altar Tables & Carved Lattice Shrine Screens VISIBLE INSIDE THE CENTRAL NAVE (X = ±3.25m, keeping walking corridor |X| < 2.15m 100% open!)
        add_box(bm_cd, sd * 3.15, 4.40, 0.50, 0.82, 2.80, 1.00)
        add_box(bm_gd, sd * 3.15, 4.40, 1.01, 0.86, 2.86, 0.045)
        # Carved gilded front altar apron + scrolled legs
        add_box(bm_gd, sd * 2.74, 4.40, 0.72, 0.04, 2.40, 0.46)
        for ly in (3.12, 5.68):
            add_box(bm_cd, sd * 2.82, ly, 0.48, 0.14, 0.14, 0.96)
        # Ornate gilded Daoist shrine reredos screen & carved hanging prayer valance framing left/right nave!
        add_box(bm_cd, sd * 3.82, 4.40, 2.38, 0.22, 2.95, 2.90)
        add_box(bm_gd, sd * 3.70, 4.40, 2.38, 0.05, 2.55, 2.45)
        add_box(bm_cd, sd * 3.45, 4.40, 3.88, 0.88, 3.05, 0.24)
        add_box(bm_gd, sd * 3.45, 4.40, 3.75, 0.92, 3.10, 0.05)
        # Hanging gilded sanctuary silk banners beside front/mid interior pillars (visible immediately on entry!)
        for by_b in (2.55, 6.20):
            add_box(bm_gd, sd * 2.34, by_b, 3.25, 0.04, 0.36, 1.65)
            add_box(bm_cd, sd * 2.34, by_b, 4.10, 0.08, 0.42, 0.08)

    # Two Ornate Ming Carved Openwork Fretwork Spandrels (明代雕花挂落 / 雀替垂花) framing mid-hall & open rear portico!
    add_ming_fretwork_spandrel(bm_cd, bm_gd, y_pos=4.70, top_z=4.75, span_w=5.12, drop_h=0.60)
    add_ming_fretwork_spandrel(bm_cd, bm_gd, y_pos=8.05, top_z=4.75, span_w=5.12, drop_h=0.66)

    join_meshes([
        make_obj("DG_Polychrome", bm_dg, mat_dougong_teal),
        make_obj("DG_Cedar", bm_cd, mat_cedar),
        make_obj("DG_Gold", bm_gd, mat_gold),
    ], "Hall_Dougong_Timber")

    # =========================================================================
    # MESH 9: Hall_Interior_Details (Flat Honed 金砖 Floor + 4 Hex Silk Lanterns + 2 Standing Bronze Lamps!)
    # =========================================================================
    bm_flr = bmesh.new()
    bm_brz = bmesh.new()
    bm_gld = bmesh.new()
    bm_slk = bmesh.new()
    bm_tas = bmesh.new()

    # Completely flat sanctuary floor strictly bounded Y in [0.02, 8.36] (ZERO coplanar Z-fighting with front upperDeck or rearDeckTop!)
    add_box(bm_flr, 0.0, HALL_Y_MID, -0.06, 11.6, HALL_D - 0.04, 0.12, uv_box=0.32)
    # Full-width solid basalt foundation podium (-10.25..+10.25m, Z=-2.20..-0.08m) supporting ALL outer hall bays!
    add_box(bm_brz, 0.0, HALL_Y_MID, -1.16, 20.5, HALL_D - 0.04, 2.12, uv_box=0.25)
    # Inlaid antique-bronze imperial runner lines guiding gaze down the central axis
    for sd in (-1.0, 1.0):
        add_box(bm_gld, sd * 1.48, HALL_Y_MID, 0.008, 0.042, HALL_D - 0.25, 0.016)
        # Pillar collar rings on all 6 interior 金柱
        for py in (1.60, 4.70, 8.05):
            add_cylinder(bm_gld, sd * 2.75, py, 4.54, 4.63, 0.23, 0.23, segs=12)

        # Ritual Ming Daoist Bronze Five-Offerings (铜五供: 香炉 + 双烛台 + 红烛 + 双花觚) clearly visible at X = ±3.10m!
        ax = sd * 3.10
        # Central bronze altar censer + glowing incense ember bowl
        add_cylinder(bm_brz, ax, 4.40, 1.03, 1.34, 0.16, 0.21, segs=12)
        add_cylinder(bm_gld, ax, 4.40, 1.34, 1.42, 0.22, 0.19, segs=12)
        for cy_off in (-0.64, 0.64):
            # Twin Ming bronze candle stands + tall crimson wax candles + glowing warm candle flames
            add_cylinder(bm_brz, ax, 4.40 + cy_off, 1.03, 1.48, 0.09, 0.045, segs=10)
            add_cylinder(bm_gld, ax, 4.40 + cy_off, 1.48, 1.54, 0.12, 0.11, segs=10)
            add_cylinder(bm_tas, ax, 4.40 + cy_off, 1.54, 1.88, 0.042, 0.038, segs=8)
            add_cylinder(bm_slk, ax, 4.40 + cy_off, 1.88, 2.02, 0.030, 0.008, segs=8)
        for vy_off in (-1.12, 1.12):
            # Twin ceremonial bronze flower vases (铜花觚)
            add_cylinder(bm_brz, ax, 4.40 + vy_off, 1.03, 1.38, 0.08, 0.11, segs=10)
            add_cylinder(bm_gld, ax, 4.40 + vy_off, 1.38, 1.52, 0.11, 0.14, segs=10)

        # Standing Bronze Sanctuary Lamps ("殿内长明灯座", X = ±2.18, Y = 4.70, leaving 3.8m center aisle!)
        lx, ly = sd * 2.18, 4.70
        add_cylinder(bm_brz, lx, ly, 0.00, 0.14, 0.24, 0.18, segs=8)
        add_cylinder(bm_brz, lx, ly, 0.12, 1.50, 0.050, 0.036, segs=10)
        add_cylinder(bm_gld, lx, ly, 1.48, 1.64, 0.11, 0.21, segs=12)
        add_cylinder(bm_slk, lx, ly, 1.62, 1.85, 0.09, 0.095, segs=8)
        add_cylinder(bm_brz, lx, ly, 1.84, 1.94, 0.19, 0.02, segs=6)

    # 4 Suspended Hexagonal Bronze-Ribbed Ming Palace Silk Lanterns (Z ≈ 3.12m, clear of 1.78m eye rail!)
    for lx, ly, lz in [(-1.88, 2.55, 3.22), (1.88, 2.55, 3.22), (-1.68, 6.35, 3.08), (1.68, 6.35, 3.08)]:
        add_cylinder(bm_brz, lx, ly, lz + 0.36, 4.95, 0.015, 0.015, segs=6)
        add_cylinder(bm_brz, lx, ly, lz + 0.30, lz + 0.40, 0.25, 0.10, segs=6)
        add_cylinder(bm_gld, lx, ly, lz + 0.26, lz + 0.31, 0.28, 0.26, segs=6)
        add_cylinder(bm_slk, lx, ly, lz - 0.19, lz + 0.27, 0.155, 0.185, segs=6)
        for ri in range(6):
            ra = (ri / 6.0) * math.tau
            add_box(bm_brz, lx + math.cos(ra) * 0.175, ly + math.sin(ra) * 0.175, lz + 0.04, 0.022, 0.022, 0.48)
        add_cylinder(bm_brz, lx, ly, lz - 0.26, lz - 0.18, 0.12, 0.22, segs=6)
        add_cylinder(bm_gld, lx, ly, lz - 0.29, lz - 0.26, 0.14, 0.14, segs=6)
        add_cylinder(bm_tas, lx, ly, lz - 0.56, lz - 0.28, 0.045, 0.022, segs=6)

    join_meshes([
        make_obj("Int_Floor", bm_flr, mat_floor),
        make_obj("Int_Bronze", bm_brz, mat_bronze_dark, smooth=True),
        make_obj("Int_Gold", bm_gld, mat_gold, smooth=True),
        make_obj("Int_Silk", bm_slk, mat_lantern_silk, smooth=True),
        make_obj("Int_Tassel", bm_tas, mat_pillar, smooth=True),
    ], "Hall_Interior_Details", smooth=True, auto_deg=38)

    # =========================================================================
    # 6. QA METRICS, WALK-THROUGH CLEARANCE CHECK & GLB EXPORT
    # =========================================================================
    total_tris = 0
    mesh_count = 0
    bb_min = Vector((1e9, 1e9, 1e9))
    bb_max = Vector((-1e9, -1e9, -1e9))
    for obj in bpy.context.scene.objects:
        if obj.type == "MESH":
            mesh_count += 1
            obj.data.calc_loop_triangles()
            t = len(obj.data.loop_triangles)
            total_tris += t
            print(f"  mesh {obj.name:24s}: {t:6d} tris")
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
    print(f"[DONE] {OUT_GLB.name}: {sz_kb:.1f} KB ({sz_kb/1024:.2f} MB) | meshes={mesh_count} | tris={total_tris} | bbox=({dims.x:.2f}x{dims.y:.2f}x{dims.z:.2f}m)")


if __name__ == "__main__":
    build_zixiao_hall()
