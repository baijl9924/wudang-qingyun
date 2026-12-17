#!/usr/bin/env python3
r"""
Blender 5.3.1 (and 3.4+) script: Build & export P0 flagship hero asset `zixiao_main_hall.glb`
(紫霄大殿 — High-Craft True 3D Double-Eave Ming Imperial Palace Hall)

Upgrades:
  - Real 3D cylindrical peacock-turquoise barrel-tile ribs (筒瓦) + round drip-tile ends (瓦当) on BOTH lower & upper roofs
  - Curve-hugging exposed dark-cedar eave rafters (檐椽) underneath BOTH lower & upper eaves
  - Sculpted curved diagonal hip ridges (垂脊/戗脊) + miniature guardian beasts (走兽) + sculpted ceramic dragon-fish Chiwen (鸱吻)
  - Dense multi-tier polychrome Ming Dougong brackets (斗拱) + real `ming_hexi_caihua.webp` painted beam frieze (和玺彩画)
  - Real `glazed_peacock_diff.webp` / `glazed_tile_nor.webp` & `ming_plaster_diff.webp` / `ming_plaster_nor.webp` PBR maps
  - Ultra-crisp 2048x1024 Ming plaque atlas (紫霄殿 / 雲外清都 / 協贊中天 / 始判六天) with Windows + Linux CJK font support
  - Weathered Ming cinnabar walls, refined 4-leaf carved lattice bays with warm inner candlelight glow, pale Hanbaiyu column bases
  - Deep warm walk-through Ming sanctuary interior opening onto 紫霄后庭云台

Hard Contracts:
  - Exact 9 merged `Hall_*` mesh names:
      Hall_Walls_Columns, Hall_Lattice_Facade, Hall_Door_Left, Hall_Door_Right,
      Hall_Plaques, Hall_Roof_Lower, Hall_Roof_Upper, Hall_Dougong_Timber, Hall_Interior_Details
  - Walk-through clearance: |X| < 1.25 (Z in [0.0, 4.25]) 100% open & unobstructed
  - Lean 60fps Budget: <= 30,000 tris, <= 3.5 MB, compressed with `gltfpack -cc -km -kn`

Run:
  "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --python scripts/blender_build_zixiao_hall.py
  npx --yes gltfpack -i public/models/zixiao_main_hall.raw.glb -o public/models/zixiao_main_hall.glb -cc -km -kn
"""
import math
import os
import subprocess
import sys
import tempfile
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
OUT_RAW = REPO_ROOT / "public" / "models" / "zixiao_main_hall.raw.glb"
TEX_DIR = Path(tempfile.gettempdir()) / "wudang_blender_tex" / "hall_v2"
TEX_DIR.mkdir(parents=True, exist_ok=True)
OUT_RAW.parent.mkdir(parents=True, exist_ok=True)


# ---------------------------------------------------------------------------
# 1. REAL-PHOTO + PROCEDURAL PBR TEXTURES (Runs via PIL/NumPy; auto-delegates
#    to system `python` when Blender's bundled Python lacks Pillow)
# ---------------------------------------------------------------------------
def _find_cjk_font(prefer_kaiti=False):
    candidates = (
        [
            r"C:\Windows\Fonts\STKAITI.TTF",
            r"C:\Windows\Fonts\STZHONGS.TTF",
            r"C:\Windows\Fonts\STSONG.TTF",
            r"C:\Windows\Fonts\simkai.ttf",
            r"C:\Windows\Fonts\simsun.ttc",
        ]
        if prefer_kaiti
        else [
            r"C:\Windows\Fonts\STXINWEI.TTF",
            r"C:\Windows\Fonts\STKAITI.TTF",
            r"C:\Windows\Fonts\STZHONGS.TTF",
            r"C:\Windows\Fonts\STSONG.TTF",
        ]
    ) + [
        r"C:\Windows\Fonts\simhei.ttf",
        r"C:\Windows\Fonts\msyhbd.ttc",
        r"C:\Windows\Fonts\msyh.ttc",
        "/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc",
        "/usr/share/fonts/noto-cjk/NotoSerifCJK-Bold.ttc",
        "/usr/share/fonts/truetype/arphic/uming.ttc",
        "/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc",
    ]
    for fp in candidates:
        if Path(fp).exists():
            return fp
    return None


def generate_hall_textures(tex_dir: Path):
    import numpy as np
    from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont

    tex_dir.mkdir(parents=True, exist_ok=True)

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

    src_hall = REPO_ROOT / "public" / "real_v7" / "zixiao_diorama" / "zixiao_hall_cutout.webp"
    src_caihua = REPO_ROOT / "public" / "pbr" / "baked" / "ming_hexi_caihua.webp"
    src_tile_d = REPO_ROOT / "public" / "pbr" / "baked" / "glazed_peacock_diff.webp"
    src_tile_n = REPO_ROOT / "public" / "pbr" / "baked" / "glazed_tile_nor.webp"
    src_plaster_d = REPO_ROOT / "public" / "pbr" / "baked" / "ming_plaster_diff.webp"
    src_plaster_n = REPO_ROOT / "public" / "pbr" / "baked" / "ming_plaster_nor.webp"
    src_stone_d = REPO_ROOT / "public" / "pbr" / "baked" / "bluestone_diff.webp"
    src_stone_n = REPO_ROOT / "public" / "pbr" / "baked" / "bluestone_nor.webp"

    im_hall = Image.open(src_hall).convert("RGB")

    # -------------------------------------------------------------------------
    # A. 2048x1024 ULTRA-CRISP 4-PLAQUE ATLAS (Obsidian Lacquer + Burnished Gold
    #    Calligraphy for lower 3 plaques; Lapis-Indigo + Gold 紫霄殿 for upper)
    # -------------------------------------------------------------------------
    atlas = Image.new("RGB", (2048, 1024), (16, 15, 13))

    font_kaiti = _find_cjk_font(prefer_kaiti=True)

    def build_horizontal_plaque(title_chars_ltr, seed=51, is_center=False):
        """Render museum-grade obsidian-lacquer Ming plaque at EXACT 3.0:1 aspect (1008x336 -> 1:1 stately upright calligraphy, ZERO horizontal squash!)."""
        W, H = 1008, 336
        grain = _tileable_fbm(W, H, [(4, 16), (12, 48)], seed=seed)
        yy = np.linspace(0.0, 1.0, H, dtype=np.float32)[:, None]
        lacquer_v = 0.78 + 0.22 * np.sin(yy * math.pi)
        bg_r = (11.0 + grain * 7.5) * lacquer_v
        bg_g = (11.5 + grain * 7.0) * lacquer_v
        bg_b = (12.5 + grain * 6.5) * lacquer_v
        out_im = Image.fromarray(
            np.uint8(np.clip(np.stack([bg_r, bg_g, bg_b], axis=-1), 0, 255))
        )
        d = ImageDraw.Draw(out_im)
        # Slim antique recessed bronze-gold double border + corner key-fret
        d.rectangle([7, 7, W - 8, H - 8], outline=(168, 134, 72), width=6)
        d.rectangle([19, 19, W - 20, H - 20], outline=(130, 102, 52), width=3)
        for cx, cy, sx, sy in [(19, 19, 1, 1), (W - 20, 19, -1, 1), (19, H - 20, 1, -1), (W - 20, H - 20, -1, -1)]:
            d.line([(cx, cy + sy * 22), (cx + sx * 22, cy + sy * 22), (cx + sx * 22, cy)], fill=(158, 124, 64), width=3)

        if font_kaiti:
            f_sz = 196 if is_center else 188
            f_h = ImageFont.truetype(font_kaiti, f_sz)
            n_ch = len(title_chars_ltr)
            x_pad = 152 if is_center else 148
            step_x = (W - 2 * x_pad) / max(1, n_ch - 1)
            mask_im = Image.new("L", (W, H), 0)
            md = ImageDraw.Draw(mask_im)
            shadow_im = Image.new("L", (W, H), 0)
            sd_draw = ImageDraw.Draw(shadow_im)
            for idx_ch, ch in enumerate(title_chars_ltr):
                bb = md.textbbox((0, 0), ch, font=f_h, stroke_width=3)
                cw, ch_h = bb[2] - bb[0], bb[3] - bb[1]
                xc = int(x_pad + idx_ch * step_x)
                yc = H // 2
                tx = xc - cw // 2 - bb[0]
                ty = yc - ch_h // 2 - bb[1]
                sd_draw.text((tx + 5, ty + 6), ch, fill=255, font=f_h, stroke_width=4)
                md.text((tx, ty), ch, fill=255, font=f_h, stroke_width=3)

            arr = np.asarray(out_im, dtype=np.float32)
            sh_m = np.asarray(shadow_im.filter(ImageFilter.GaussianBlur(radius=2.5)), dtype=np.float32) / 255.0
            fg_m = np.asarray(mask_im, dtype=np.float32) / 255.0
            arr *= (1.0 - sh_m[..., None] * 0.65)
            g_pat = (0.86 + 0.18 * grain) * (1.06 - 0.14 * yy)
            gold_rgb = np.stack([234.0 * g_pat, 194.0 * g_pat, 110.0 * g_pat], axis=-1)
            arr = arr * (1.0 - fg_m[..., None]) + gold_rgb * fg_m[..., None]
            out_im = Image.fromarray(np.uint8(np.clip(arr, 0, 255)))
        return out_im

    p_l = build_horizontal_plaque("天中贊協", seed=53, is_center=False)
    p_c = build_horizontal_plaque("都清外雲", seed=51, is_center=True)
    p_r = build_horizontal_plaque("天六判始", seed=59, is_center=False)

    # Upper vertical plaque: Deep midnight-indigo lacquer with slim antique gold border & carved `紫霄殿`
    p_t_hi = Image.new("RGB", (512, 1024), (14, 24, 52))
    td = ImageDraw.Draw(p_t_hi)
    for yy_i in range(1024):
        t_v = yy_i / 1023.0
        sh = int(10 * math.sin(t_v * math.pi))
        td.line([(0, yy_i), (512, yy_i)], fill=(12 + sh // 2, 22 + sh, 48 + int(sh * 1.1)))
    td.rectangle([12, 12, 499, 1011], outline=(172, 138, 72), width=11)
    td.rectangle([34, 34, 477, 989], outline=(136, 108, 54), width=4)
    for cx_c, cy_c in ((56, 56), (455, 56), (56, 967), (455, 967)):
        td.rounded_rectangle([cx_c - 14, cy_c - 14, cx_c + 14, cy_c + 14], radius=5, outline=(176, 142, 74), width=4)

    font_p = _find_cjk_font()
    if font_p:
        f_v = ImageFont.truetype(font_p, 212)
        for idx_ch, ch in enumerate("紫霄殿"):
            bb = td.textbbox((0, 0), ch, font=f_v)
            cw, ch_h = bb[2] - bb[0], bb[3] - bb[1]
            yc = 218 + idx_ch * 290
            tx = 256 - cw // 2 - bb[0]
            ty = yc - ch_h // 2 - bb[1]
            # Deep carved recess shadow + warm antique-gold highlight + crisp ivory-gold face
            td.text((tx + 6, ty + 7), ch, fill=(7, 11, 24), font=f_v)
            td.text((tx - 2, ty - 2), ch, fill=(166, 130, 56), font=f_v)
            td.text((tx, ty), ch, fill=(238, 206, 128), font=f_v)
    p_t = p_t_hi.resize((496, 496), Image.Resampling.LANCZOS)

    atlas.paste(p_l, (8, 8))
    atlas.paste(p_c, (1032, 8))
    atlas.paste(p_r, (8, 520))
    atlas.paste(p_t, (1032, 520))
    p_atlas = tex_dir / "hall_plaques_atlas.jpg"
    atlas.save(p_atlas, quality=94)

    # -------------------------------------------------------------------------
    # B. REAL CARVED MING LATTICE DOOR LEAF (Deep Weathered Cinnabar Lacquer
    #    + Rich Under-Eave AO + Warm Candlelit Inner-Bay Variant!)
    # -------------------------------------------------------------------------
    lat_im = im_hall.crop((936, 650, 1018, 868)).resize((384, 768), Image.Resampling.LANCZOS)
    lat_im = lat_im.filter(ImageFilter.UnsharpMask(radius=1.4, percent=145, threshold=2))
    lat_arr = np.asarray(lat_im, dtype=np.float32)

    yy_l = np.linspace(0.0, 1.0, 768, dtype=np.float32)[:, None]
    # Deep overhanging eave shadow across upper 38% + grounded threshold AO along bottom 12%
    ao_v = (0.48 + 0.52 * np.clip(yy_l / 0.38, 0.0, 1.0)) * (0.74 + 0.26 * np.clip((1.0 - yy_l) / 0.14, 0.0, 1.0))
    lat_lum = (0.299 * lat_arr[:, :, 0] + 0.587 * lat_arr[:, :, 1] + 0.114 * lat_arr[:, :, 2]) / 255.0
    # Deepen open lattice shadow holes while keeping carved wood ribs rich aged imperial cinnabar!
    cavity = np.clip((lat_lum - 0.18) / 0.55, 0.0, 1.0)
    wood_mult = 0.48 + 0.52 * np.power(cavity, 0.82)

    lat_graded = lat_arr.copy()
    lat_graded[:, :, 0] = lat_graded[:, :, 0] * 0.62 * wood_mult
    lat_graded[:, :, 1] = lat_graded[:, :, 1] * 0.37 * wood_mult
    lat_graded[:, :, 2] = lat_graded[:, :, 2] * 0.30 * wood_mult
    lat_graded = np.clip(lat_graded * ao_v[..., None], 0, 255)

    # Keep all flanking lattice leaves authentic carved weathered Ming cinnabar wood (ZERO fake peach spotlight ovals!)
    lat_lit = lat_graded.copy()

    lat_nor = _height_to_normal(lat_lum, strength=4.0)
    p_lat_b = tex_dir / "hall_lattice_base.jpg"
    p_lat_lit = tex_dir / "hall_lattice_lit.jpg"
    p_lat_n = tex_dir / "hall_lattice_nor.jpg"
    Image.fromarray(lat_graded.astype(np.uint8)).save(p_lat_b, quality=92)
    Image.fromarray(lat_lit.astype(np.uint8)).save(p_lat_lit, quality=92)
    lat_nor.save(p_lat_n, quality=88)

    # -------------------------------------------------------------------------
    # C. REAL GLAZED PEACOCK-TURQUOISE CERAMIC ROOF TILES (anti-aliased satin!)
    # -------------------------------------------------------------------------
    im_tile_d = Image.open(src_tile_d).convert("RGB").resize((512, 512), Image.Resampling.LANCZOS)
    im_tile_n = Image.open(src_tile_n).convert("RGB").resize((512, 512), Image.Resampling.LANCZOS).filter(ImageFilter.GaussianBlur(radius=0.85))
    # Rich jewel peacock-turquoise ceramic calibration matching act2_target_a/b
    t_arr = np.asarray(im_tile_d, dtype=np.float32)
    t_arr[:, :, 0] *= 0.80
    t_arr[:, :, 1] *= 1.02
    t_arr[:, :, 2] *= 1.06
    p_tile_b = tex_dir / "hall_glazed_tile_base.jpg"
    p_tile_n = tex_dir / "hall_glazed_tile_nor.jpg"
    Image.fromarray(np.uint8(np.clip(t_arr, 0, 255))).save(p_tile_b, quality=92)
    im_tile_n.save(p_tile_n, quality=90)

    # -------------------------------------------------------------------------
    # D. REAL WEATHERED MING CINNABAR LIME PLASTER WALLS (from baked PBR + under-eave shadow!)
    # -------------------------------------------------------------------------
    im_wall_d = Image.open(src_plaster_d).convert("RGB").resize((512, 512), Image.Resampling.LANCZOS)
    im_wall_n = Image.open(src_plaster_n).convert("RGB").resize((512, 512), Image.Resampling.LANCZOS)
    w_arr = np.asarray(im_wall_d, dtype=np.float32)
    # Rich sunlit historic Zixiao terracotta-cinnabar lime plaster (warm weathered imperial red matching act2_target_b!)
    w_arr[:, :, 0] *= 0.52
    w_arr[:, :, 1] *= 0.29
    w_arr[:, :, 2] *= 0.22
    p_wall_b = tex_dir / "hall_red_wall_base.jpg"
    p_wall_n = tex_dir / "hall_red_wall_nor.jpg"
    Image.fromarray(np.uint8(np.clip(w_arr, 0, 255))).save(p_wall_b, quality=90)
    im_wall_n.save(p_wall_n, quality=88)

    # -------------------------------------------------------------------------
    # D2. WEATHERED GREY WUDANG BLUESTONE FOR COLUMN BASES (柱础) & SILLS!
    # -------------------------------------------------------------------------
    im_st_d = Image.open(src_stone_d).convert("RGB").resize((512, 512), Image.Resampling.LANCZOS)
    im_st_n = Image.open(src_stone_n).convert("RGB").resize((512, 512), Image.Resampling.LANCZOS)
    st_arr = np.asarray(im_st_d, dtype=np.float32)
    st_arr[:, :, 0] *= 0.62
    st_arr[:, :, 1] *= 0.64
    st_arr[:, :, 2] *= 0.64
    p_stone_b = tex_dir / "hall_bluestone_base.jpg"
    p_stone_n = tex_dir / "hall_bluestone_nor.jpg"
    Image.fromarray(np.uint8(np.clip(st_arr, 0, 255))).save(p_stone_b, quality=90)
    im_st_n.save(p_stone_n, quality=88)

    # -------------------------------------------------------------------------
    # E. REAL MING HEXI CAIHUA (和玺彩画) PAINTED BEAM FRIEZE
    # -------------------------------------------------------------------------
    im_ch = Image.open(src_caihua).convert("RGB").resize((1024, 256), Image.Resampling.LANCZOS)
    ch_arr = np.asarray(im_ch, dtype=np.float32) * 0.94
    p_caihua = tex_dir / "hall_hexi_caihua.jpg"
    Image.fromarray(np.uint8(np.clip(ch_arr, 0, 255))).save(p_caihua, quality=92)

    # -------------------------------------------------------------------------
    # F. HONED IMPERIAL SANCTUARY FLOOR TILES ("金砖墁地")
    # -------------------------------------------------------------------------
    FS = 512
    fl_im = Image.new("RGB", (FS, FS), (36, 34, 32))
    fd = ImageDraw.Draw(fl_im)
    step = FS // 4
    rng_f = np.random.default_rng(91)
    for gy in range(4):
        for gx in range(4):
            t = int(32 + rng_f.uniform(0, 12))
            fd.rectangle([gx * step + 2, gy * step + 2, (gx + 1) * step - 2, (gy + 1) * step - 2], fill=(t + 4, t + 2, t))
            fd.rectangle([gx * step + 4, gy * step + 4, (gx + 1) * step - 4, (gy + 1) * step - 4], outline=(54, 50, 46), width=1)
    for i in range(5):
        fd.line([(i * step, 0), (i * step, FS)], fill=(15, 14, 14), width=3)
        fd.line([(0, i * step), (FS, i * step)], fill=(15, 14, 14), width=3)
    p_floor_b = tex_dir / "hall_floor_base.jpg"
    fl_im.save(p_floor_b, quality=88)

    return {
        "plaques_atlas": str(p_atlas),
        "lattice_base": str(p_lat_b),
        "lattice_lit": str(p_lat_lit),
        "lattice_nor": str(p_lat_n),
        "tile_base": str(p_tile_b),
        "tile_nor": str(p_tile_n),
        "wall_base": str(p_wall_b),
        "wall_nor": str(p_wall_n),
        "stone_base": str(p_stone_b),
        "stone_nor": str(p_stone_n),
        "caihua_base": str(p_caihua),
        "floor_base": str(p_floor_b),
    }


def ensure_textures(tex_dir: Path):
    """Generate textures directly if PIL is available, else invoke system python."""
    try:
        import PIL  # noqa: F401
        return generate_hall_textures(tex_dir)
    except ImportError:
        subprocess.check_call(["python", str(Path(__file__).resolve()), "--gen-textures", str(tex_dir)])
        return {
            "plaques_atlas": str(tex_dir / "hall_plaques_atlas.jpg"),
            "lattice_base": str(tex_dir / "hall_lattice_base.jpg"),
            "lattice_lit": str(tex_dir / "hall_lattice_lit.jpg"),
            "lattice_nor": str(tex_dir / "hall_lattice_nor.jpg"),
            "tile_base": str(tex_dir / "hall_glazed_tile_base.jpg"),
            "tile_nor": str(tex_dir / "hall_glazed_tile_nor.jpg"),
            "wall_base": str(tex_dir / "hall_red_wall_base.jpg"),
            "wall_nor": str(tex_dir / "hall_red_wall_nor.jpg"),
            "stone_base": str(tex_dir / "hall_bluestone_base.jpg"),
            "stone_nor": str(tex_dir / "hall_bluestone_nor.jpg"),
            "caihua_base": str(tex_dir / "hall_hexi_caihua.jpg"),
            "floor_base": str(tex_dir / "hall_floor_base.jpg"),
        }


if "--gen-textures" in sys.argv:
    idx = sys.argv.index("--gen-textures")
    out_dir = Path(sys.argv[idx + 1]) if idx + 1 < len(sys.argv) else TEX_DIR
    res = generate_hall_textures(out_dir)
    print(f"[TEXTURES READY] {len(res)} maps in {out_dir}")
    sys.exit(0)


# ---------------------------------------------------------------------------
# 2. BLENDER 5.3+ HELPERS (Zero legacy Blender 3.x API calls!)
# ---------------------------------------------------------------------------
import bpy  # noqa: E402
import bmesh  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402
import numpy as np  # noqa: E402


def srgb_to_lin(hex_str: str):
    h = hex_str.lstrip("#")
    r, g, b = int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0
    conv = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (conv(r), conv(g), conv(b), 1.0)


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
        em_inp = bsdf.inputs.get("Emission Color") or bsdf.inputs.get("Emission")
        if em_inp:
            em_inp.default_value = emission_rgba
        if "Emission Strength" in bsdf.inputs:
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


def make_obj(name, bm, mat, smooth=False):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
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


def join_meshes(objs, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    res = bpy.context.active_object
    res.name = name
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return res


def add_box(bm, cx, cy, cz, sx, sy, sz, uv_box=1.0, rot_euler=(0, 0, 0)):
    uv_layer = bm.loops.layers.uv.verify()
    m = (
        Matrix.Translation((cx, cy, cz))
        @ Matrix.Rotation(rot_euler[2], 4, "Z")
        @ Matrix.Rotation(rot_euler[1], 4, "Y")
        @ Matrix.Rotation(rot_euler[0], 4, "X")
        @ Matrix.Diagonal((sx, sy, sz, 1.0))
    )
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
    uv_layer = bm.loops.layers.uv.verify()
    hw, ht, hh = w * 0.5, thick * 0.5, h * 0.5
    rot = Matrix.Rotation(tilt_x, 3, "X")
    c = Vector((cx, cy, cz))
    pts = [
        Vector((-hw, -ht, -hh)), Vector(( hw, -ht, -hh)),
        Vector(( hw, -ht,  hh)), Vector((-hw, -ht,  hh)),
        Vector((-hw,  ht, -hh)), Vector(( hw,  ht, -hh)),
        Vector(( hw,  ht,  hh)), Vector((-hw,  ht,  hh)),
    ]
    vs = [bm.verts.new(c + rot @ p) for p in pts]
    f_front = bm.faces.new([vs[0], vs[1], vs[2], vs[3]])
    for lp, uv in zip(f_front.loops, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]):
        lp[uv_layer].uv = uv
    for idx_list in (
        [vs[5], vs[4], vs[7], vs[6]],
        [vs[4], vs[0], vs[3], vs[7]],
        [vs[1], vs[5], vs[6], vs[2]],
        [vs[3], vs[2], vs[6], vs[7]],
        [vs[4], vs[5], vs[1], vs[0]],
    ):
        f = bm.faces.new(idx_list)
        for lp in f.loops:
            lp[uv_layer].uv = (u0 + 0.01, v0 + 0.01)


def add_cylinder(bm, cx, cy, z0, z1, r_bot, r_top, segs=14):
    uv_layer = bm.loops.layers.uv.verify()
    depth = z1 - z0
    m = Matrix.Translation((cx, cy, (z0 + z1) * 0.5))
    ret = bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segs,
        radius1=r_bot, radius2=r_top, depth=depth, matrix=m
    )
    verts = set(ret["verts"])
    for f in bm.faces:
        if all(v in verts for v in f.verts):
            for lp in f.loops:
                co = lp.vert.co
                a = math.atan2(co.y - cy, co.x - cx)
                lp[uv_layer].uv = ((a / math.tau) + 0.5, (co.z - z0) * 0.35)


# ---------------------------------------------------------------------------
# 3. HIGH-CRAFT 3D CONCAVE MING ROOF BUILDER
#    (3D Cylindrical Barrel-Tile Ribs 筒瓦 + Drip-Tile Ends 瓦当 + Exposed
#     Curve-Hugging Cedar Rafters 檐椽 + Curved Hip Ridges + Guardian Beasts +
#     Sculpted Coiled Ceramic Dragon-Fish Chiwen 鸱吻!)
# ---------------------------------------------------------------------------
def add_ridge_beast(bm, uv_layer, p, yaw, scale=1.0, is_lead=False):
    """Sculpted upright 3D Ming hip-ridge guardian beast (仙人骑凤 / 脊兽) with distinct tiered silhouette (24 tris)."""
    h_base = 0.085 * scale
    w_base = 0.105 * scale
    add_box(bm, p.x, p.y, p.z + h_base * 0.5, w_base, w_base * 1.35, h_base, rot_euler=(0, 0, yaw))
    if is_lead:
        # Immortal riding phoenix (仙人骑凤) — taller iconic lead figurine at hip tip
        body_h = 0.34 * scale
        add_box(bm, p.x, p.y, p.z + h_base + body_h * 0.48, 0.095 * scale, 0.18 * scale, body_h, rot_euler=(0, 0, yaw))
        head_h = 0.14 * scale
        ox = math.cos(yaw) * 0.03 * scale
        oy = math.sin(yaw) * 0.03 * scale
        add_box(bm, p.x + ox, p.y + oy, p.z + h_base + body_h + head_h * 0.38, 0.08 * scale, 0.11 * scale, head_h, rot_euler=(0, 0, yaw))
    else:
        # Crouching horned ridge beast (龙/凤/狮子/天马/海马/狻猊) with upright head crest
        body_h = 0.22 * scale
        add_box(bm, p.x, p.y, p.z + h_base + body_h * 0.45, 0.092 * scale, 0.145 * scale, body_h, rot_euler=(0, 0, yaw))
        crest_h = 0.11 * scale
        ox = math.cos(yaw) * 0.025 * scale
        oy = math.sin(yaw) * 0.025 * scale
        add_box(bm, p.x + ox, p.y + oy, p.z + h_base + body_h + crest_h * 0.36, 0.072 * scale, 0.088 * scale, crest_h, rot_euler=(0, 0, yaw))


def build_ming_hip_roof_bmesh(
    bm_tiles, bm_trim, bm_soffit, bm_rafters,
    y_center, x_top_half, y_top_half, x_eave_half, y_eave_half,
    z_eave, z_top, upkick=0.52, corner_flare=0.26, ridge_sag=0.14,
    tile_uv_scale=0.52, add_main_ridge=True, is_xieshan=False,
    front_ribs=42, side_ribs=10, front_rafters=38, side_rafters=12,
    beast_count=7,
):
    uv_t = bm_tiles.loops.layers.uv.verify()
    uv_tr = bm_trim.loops.layers.uv.verify()
    uv_s = bm_soffit.loops.layers.uv.verify()
    uv_r = bm_rafters.loops.layers.uv.verify()

    s_steps = 7
    u_steps_x = 16
    u_steps_y = 8
    thick = 0.19

    def roof_pt(side, u, s, drop_z=0.0):
        cu = abs(u)
        lip = max(0.0, (s - 0.50) / 0.50)
        corner_w = cu ** 2.35
        # Subtle graceful ridge sag across X center (like real Ming Xieshan roof!)
        sag = -ridge_sag * (1.0 - cu * cu) * (1.0 - s * 0.72) if side in ("front", "back") else 0.0
        # Sweeping concave Ming roof catenary (反宇举折) + stately upturned flying eaves (飞檐起翘)
        z_curve = z_eave + ((1.0 - s) ** 2.08) * (z_top - z_eave) + sag
        z_kick = (lip * lip) * upkick * (0.16 + 0.84 * corner_w)
        flare = 1.0 + (lip * lip) * corner_w * (corner_flare / max(x_eave_half, 4.0))

        xh = (x_top_half + (x_eave_half - x_top_half) * s) * flare
        yh = (y_top_half + (y_eave_half - y_top_half) * s) * flare

        if is_xieshan and s < 0.44:
            pinch = 1.0 - 0.12 * ((1.0 - s / 0.44) ** 1.4)
            xh *= pinch

        if side == "front":
            x, y = u * xh, y_center - yh
        elif side == "back":
            x, y = -u * xh, y_center + yh
        elif side == "right":
            x, y = xh, y_center + u * yh
        else:
            x, y = -xh, y_center - u * yh
        return Vector((x, y, z_curve + z_kick - drop_z))

    # A. Main 4-slope glazed tile deck + dark-cedar underside soffit + eave fascia
    for side, nu in [("front", u_steps_x), ("back", u_steps_x), ("left", u_steps_y), ("right", u_steps_y)]:
        top_g, bot_g = [], []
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
        slope_l = math.hypot(y_eave_half - y_top_half, z_top - z_eave)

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
                    fb = bm_soffit.faces.new([bot_g[si][ui], bot_g[si][ui + 1], bot_g[si + 1][ui + 1], bot_g[si + 1][ui]])
                    for lp in fb.loops:
                        lp[uv_s].uv = (u0, v0)
                except ValueError:
                    pass

        # Thick glazed outer eave lip board closing s = 1.0
        f_top = [bm_trim.verts.new(roof_pt(side, -1.0 + 2.0 * (ui / nu), 1.0, -0.02)) for ui in range(nu + 1)]
        f_bot = [bm_trim.verts.new(roof_pt(side, -1.0 + 2.0 * (ui / nu), 1.0, thick + 0.02)) for ui in range(nu + 1)]
        for ui in range(nu):
            try:
                ff = bm_trim.faces.new([f_top[ui], f_bot[ui], f_bot[ui + 1], f_top[ui + 1]])
                for lp in ff.loops:
                    lp[uv_tr].uv = (ui / nu, 0.5)
            except ValueError:
                pass

    # B. Sculpted Smooth 3-Point Arched 3D Cylindrical Barrel-Tile Ribs (筒瓦) + Drip-Tile Ends (瓦当)
    rib_r = 0.076
    rib_h = 0.132
    front_rib_segs = 5 if is_xieshan else 4
    for ri in range(front_ribs):
        u = -0.96 + 1.92 * (ri / max(1, front_ribs - 1))
        prev_ring = None
        for k in range(front_rib_segs + 1):
            s = k / front_rib_segs
            p = roof_pt("front", u, s, 0.0)
            ring = [
                bm_tiles.verts.new((p.x - rib_r, p.y, p.z + 0.004)),
                bm_tiles.verts.new((p.x, p.y, p.z + rib_h)),
                bm_tiles.verts.new((p.x + rib_r, p.y, p.z + 0.004)),
            ]
            if prev_ring is not None:
                u_t = (ri / max(1, front_ribs - 1)) * (x_eave_half * 2.0) * tile_uv_scale
                for j in range(2):
                    try:
                        f = bm_tiles.faces.new([prev_ring[j], ring[j], ring[j + 1], prev_ring[j + 1]])
                        for lp in f.loops:
                            lp[uv_t].uv = (u_t, s * 2.2)
                    except ValueError:
                        pass
            prev_ring = ring
        # Round glazed Wadang drip-tile end cap at front eave lip (s = 1.0)
        wp = roof_pt("front", u, 1.0, 0.0)
        m_wd = (
            Matrix.Translation((wp.x, wp.y - 0.025, wp.z + 0.032))
            @ Matrix.Rotation(math.pi * 0.5, 4, "X")
        )
        ret = bmesh.ops.create_cone(
            bm_trim, cap_ends=True, cap_tris=False, segments=5,
            radius1=0.078, radius2=0.078, depth=0.11, matrix=m_wd
        )
        for v in ret["verts"]:
            for f in v.link_faces:
                for lp in f.loops:
                    lp[uv_tr].uv = (0.5, 0.5)

    # Side slope 3D ribs & Wadang caps
    for side in ("left", "right"):
        s_sign = -1.0 if side == "left" else 1.0
        for ri in range(side_ribs):
            u = -0.90 + 1.80 * (ri / max(1, side_ribs - 1))
            prev_ring = None
            for k in range(4):
                s = k / 3.0
                p = roof_pt(side, u, s, 0.0)
                ring = [
                    bm_tiles.verts.new((p.x, p.y - rib_r, p.z + 0.004)),
                    bm_tiles.verts.new((p.x, p.y, p.z + rib_h)),
                    bm_tiles.verts.new((p.x, p.y + rib_r, p.z + 0.004)),
                ]
                if prev_ring is not None:
                    for j in range(2):
                        try:
                            f = bm_tiles.faces.new([prev_ring[j], ring[j], ring[j + 1], prev_ring[j + 1]])
                            for lp in f.loops:
                                lp[uv_t].uv = (ri * 0.35, s * 1.8)
                        except ValueError:
                            pass
                prev_ring = ring
            wp = roof_pt(side, u, 1.0, 0.0)
            m_wd = (
                Matrix.Translation((wp.x + s_sign * 0.025, wp.y, wp.z + 0.03))
                @ Matrix.Rotation(math.pi * 0.5, 4, "Y")
            )
            ret = bmesh.ops.create_cone(
                bm_trim, cap_ends=True, cap_tris=False, segments=5,
                radius1=0.072, radius2=0.072, depth=0.10, matrix=m_wd
            )
            for v in ret["verts"]:
                for f in v.link_faces:
                    for lp in f.loops:
                        lp[uv_tr].uv = (0.5, 0.5)

    # C. Prominent Exposed Warm-Cedar Eave Rafters (檐椽 + 飞椽) + Fanning Corner Wing Rafters (翼角椽)
    #    + Transverse Eave Purlins (桁檩) — COMPLETELY ELIMINATES bare flat soffit triangles!
    def add_rafter_beam(p0, p1, half_w=0.056, h_drop=0.105):
        vdir = p1 - p0
        vlen = vdir.length
        if vlen < 1e-4:
            return
        vdir /= vlen
        right = vdir.cross(Vector((0.0, 0.0, 1.0)))
        if right.length < 1e-4:
            right = Vector((1.0, 0.0, 0.0))
        else:
            right.normalize()
        up = right.cross(vdir).normalized()
        pts0 = [
            p0 - right * half_w + up * 0.025,
            p0 - right * half_w - up * h_drop,
            p0 + right * half_w - up * h_drop,
            p0 + right * half_w + up * 0.025,
        ]
        pts1 = [
            p1 - right * half_w + up * 0.025,
            p1 - right * half_w - up * h_drop,
            p1 + right * half_w - up * h_drop,
            p1 + right * half_w + up * 0.025,
        ]
        v0 = [bm_rafters.verts.new(pt) for pt in pts0]
        v1 = [bm_rafters.verts.new(pt) for pt in pts1]
        for j in range(4):
            jn = (j + 1) % 4
            try:
                f = bm_rafters.faces.new([v0[j], v0[jn], v1[jn], v1[j]])
                for lp in f.loops:
                    lp[uv_r].uv = (j * 0.25, 0.5)
            except ValueError:
                pass
        # End cap at eave tip so exposed square rafter tips catch warm morning bounce!
        try:
            fe = bm_rafters.faces.new([v1[0], v1[3], v1[2], v1[1]])
            for lp in fe.loops:
                lp[uv_r].uv = (0.5, 0.5)
        except ValueError:
            pass

    # Front radiating rafters spanning deep under-eave soffit all the way out to eave lip (s = 0.24..0.98)
    for i in range(front_rafters):
        u = -0.94 + 1.88 * (i / max(1, front_rafters - 1))
        p_a = roof_pt("front", u, 0.24, thick + 0.01)
        p_b = roof_pt("front", u, 0.64, thick + 0.01)
        p_c = roof_pt("front", u, 0.98, thick + 0.01)
        add_rafter_beam(p_a, p_b, half_w=0.056, h_drop=0.105)
        add_rafter_beam(p_b, p_c, half_w=0.052, h_drop=0.105)

    # Side exposed rafters
    for side in ("left", "right"):
        for i in range(side_rafters):
            u = -0.88 + 1.76 * (i / max(1, side_rafters - 1))
            p_a = roof_pt(side, u, 0.30, thick + 0.01)
            p_b = roof_pt(side, u, 0.96, thick + 0.01)
            add_rafter_beam(p_a, p_b, half_w=0.054, h_drop=0.10)

    # Fanning diagonal corner wing rafters (扇形翼角椽) + main corner diagonal beam (老角梁/仔角梁)
    # filling BOTH front left & right flared upturned corner triangles!
    for sx in (-1.0, 1.0):
        origin_c = roof_pt("front", sx * 0.80, 0.34, thick + 0.015)
        # Heavy diagonal corner beam (角梁) reaching the tip
        corner_tip = roof_pt("front", sx * 1.0, 0.99, thick + 0.025)
        add_rafter_beam(origin_c, corner_tip, half_w=0.095, h_drop=0.15)
        # 5 fanning wing rafters on front corner flare + 4 on side corner flare
        for fi in range(5):
            uf = sx * (0.86 + 0.13 * (fi / 4.0))
            pt_tip = roof_pt("front", uf, 0.98, thick + 0.01)
            add_rafter_beam(origin_c, pt_tip, half_w=0.048, h_drop=0.098)
        side_name = "left" if sx < 0 else "right"
        for fi in range(4):
            us = -0.96 + 0.24 * (fi / 3.0) if sx > 0 else 0.96 - 0.24 * (fi / 3.0)
            pt_tip = roof_pt(side_name, us, 0.98, thick + 0.01)
            add_rafter_beam(origin_c, pt_tip, half_w=0.048, h_drop=0.098)

    # Transverse stepped eave purlins (挑檐桁 & 正心桁) crossing under front rafters for crisp architectural grid!
    for s_purlin in (0.48, 0.78):
        for k in range(10):
            u0 = -0.96 + 1.92 * (k / 10.0)
            u1 = -0.96 + 1.92 * ((k + 1) / 10.0)
            p0 = roof_pt("front", u0, s_purlin, thick + 0.065)
            p1 = roof_pt("front", u1, s_purlin, thick + 0.065)
            add_rafter_beam(p0, p1, half_w=0.075, h_drop=0.115)

    # Solid dark-cedar underside shadow ceiling sealing the entire roof interior cavity (prevents any sky leak under eaves!)
    c_bot_z = z_eave + 0.02
    add_box(bm_soffit, 0.0, y_center, c_bot_z, x_eave_half * 1.68, y_eave_half * 1.66, 0.16, uv_box=0.3)

    # D. Sculpted Curved Diagonal Hip Ridges (垂脊/戗脊) + 7 Sculpted Guardian Beasts on ALL 4 Hip Ridges!
    for sx in (-1.0, 1.0):
        for sy in (-1.0, 1.0):
            side_ref = "front" if sy < 0 else "back"
            u_corner = sx if sy < 0 else -sx
            prev_h = None
            hr = 0.125
            for k in range(s_steps + 1):
                s = k / s_steps
                p = roof_pt(side_ref, u_corner, s, -0.075)
                ring = [
                    bm_trim.verts.new((p.x - hr, p.y, p.z - 0.04)),
                    bm_trim.verts.new((p.x, p.y - hr, p.z + hr * 1.65)),
                    bm_trim.verts.new((p.x + hr, p.y, p.z - 0.04)),
                    bm_trim.verts.new((p.x, p.y + hr, p.z + hr * 1.65)),
                ]
                if prev_h is not None:
                    for j in range(4):
                        jn = (j + 1) % 4
                        try:
                            f = bm_trim.faces.new([prev_h[j], ring[j], ring[jn], prev_h[jn]])
                            for lp in f.loops:
                                lp[uv_tr].uv = (s, j * 0.25)
                        except ValueError:
                            pass
                prev_h = ring
            # Sculpted upturned dragon-head corner tip finial (翘角套兽)
            tip = roof_pt(side_ref, u_corner, 1.0, -0.14)
            yaw_corner = math.atan2(sy, sx)
            add_box(bm_trim, tip.x + sx * 0.10, tip.y + sy * 0.10, tip.z + 0.16, 0.16, 0.28, 0.24, rot_euler=(0, 0, yaw_corner))

            # 7 Prominent Sculpted Upright Ming Guardian Ridge Beasts (仙人骑凤 + 6 脊兽) on ALL 4 corner ridges!
            for bi in range(beast_count):
                bs = 0.44 + (bi / max(1, beast_count - 1)) * 0.51
                bp = roof_pt(side_ref, u_corner, bs, -0.19)
                is_lead = (bi == beast_count - 1)
                b_scale = 1.18 if is_lead else (0.82 + 0.18 * (bi / max(1, beast_count - 2)))
                add_ridge_beast(bm_trim, uv_tr, bp, yaw_corner, scale=b_scale, is_lead=is_lead)

    # E. Curved Catenary Main Ridge (正脊) + Twin Sculpted Ceramic Dragon-Fish Chiwen (鸱吻)!
    if add_main_ridge:
        r_half = x_top_half * (0.88 if is_xieshan else 1.0)
        prev_mr = None
        for k in range(17):
            u = -1.0 + 2.0 * (k / 16.0)
            rx = u * r_half
            sag = -ridge_sag * (1.0 - u * u)
            rz = z_top + sag
            rw, rh = 0.20, 0.44
            ring = [
                bm_trim.verts.new((rx, y_center - rw, rz - 0.04)),
                bm_trim.verts.new((rx, y_center - rw * 1.15, rz + rh)),
                bm_trim.verts.new((rx, y_center + rw * 1.15, rz + rh)),
                bm_trim.verts.new((rx, y_center + rw, rz - 0.04)),
            ]
            if prev_mr is not None:
                for j in range(4):
                    jn = (j + 1) % 4
                    try:
                        f = bm_trim.faces.new([prev_mr[j], ring[j], ring[jn], prev_mr[jn]])
                        for lp in f.loops:
                            lp[uv_tr].uv = (k / 16.0, j * 0.25)
                    except ValueError:
                        pass
            prev_mr = ring

        # Twin Sculpted Curled Ceramic Dragon-Fish Chiwen Finials (琉璃鸱吻 — iconic curved dorsal crest & inward curl!)
        for sx in (-1.0, 1.0):
            cx = sx * (r_half - 0.16)
            cz = z_top + 0.18
            profile = [
                (0.0,        0.00, 0.34, 0.16),
                (-sx * 0.08, 0.30, 0.31, 0.15),
                (-sx * 0.15, 0.62, 0.26, 0.135),
                (-sx * 0.06, 0.94, 0.22, 0.12),
                ( sx * 0.12, 1.18, 0.16, 0.095),
                ( sx * 0.28, 1.05, 0.11, 0.072),
                ( sx * 0.20, 0.82, 0.065, 0.05),
            ]
            prev_ring = None
            for (ox, oz, rx_c, ry_c) in profile:
                ring = [
                    bm_trim.verts.new((cx + ox - rx_c, y_center - ry_c, cz + oz)),
                    bm_trim.verts.new((cx + ox + rx_c, y_center - ry_c, cz + oz)),
                    bm_trim.verts.new((cx + ox + rx_c, y_center + ry_c, cz + oz)),
                    bm_trim.verts.new((cx + ox - rx_c, y_center + ry_c, cz + oz)),
                ]
                if prev_ring is not None:
                    for j in range(4):
                        jn = (j + 1) % 4
                        try:
                            f = bm_trim.faces.new([prev_ring[j], prev_ring[jn], ring[jn], ring[j]])
                            for lp in f.loops:
                                lp[uv_tr].uv = (0.5, oz * 0.5)
                        except ValueError:
                            pass
                prev_ring = ring
            # Sculpted dorsal dragon spines & open jaw biting the ridge
            for sp_z, sp_x, sp_r in [(0.42, -sx * 0.34, 0.10), (0.74, -sx * 0.30, 0.11), (1.02, -sx * 0.14, 0.10), (0.22, sx * 0.26, 0.115)]:
                ret = bmesh.ops.create_icosphere(bm_trim, subdivisions=1, radius=sp_r)
                bmesh.ops.scale(bm_trim, verts=ret["verts"], vec=(1.35, 0.78, 1.38))
                bmesh.ops.translate(bm_trim, verts=ret["verts"], vec=(cx + sp_x, y_center, cz + sp_z))
                for v in ret["verts"]:
                    for f in v.link_faces:
                        for lp in f.loops:
                            lp[uv_tr].uv = (0.5, 0.5)

        # Central Imperial Glazed Pagoda Ridge Finial (`宝顶 / 火焰宝珠`) crowning midpoint of upper main ridge (act2_target_a/b!)
        bd_z = z_top - ridge_sag + 0.40
        add_cylinder(bm_trim, 0.0, y_center, bd_z, bd_z + 0.14, 0.25, 0.20, segs=8)
        add_cylinder(bm_trim, 0.0, y_center, bd_z + 0.14, bd_z + 0.28, 0.17, 0.24, segs=8)
        ret_orb = bmesh.ops.create_icosphere(bm_trim, subdivisions=1, radius=0.22)
        bmesh.ops.scale(bm_trim, verts=ret_orb["verts"], vec=(1.0, 1.0, 1.25))
        bmesh.ops.translate(bm_trim, verts=ret_orb["verts"], vec=(0.0, y_center, bd_z + 0.46))
        for v in ret_orb["verts"]:
            for f in v.link_faces:
                for lp in f.loops:
                    lp[uv_tr].uv = (0.5, 0.5)
        add_cylinder(bm_trim, 0.0, y_center, bd_z + 0.66, bd_z + 1.08, 0.11, 0.018, segs=8)


# ---------------------------------------------------------------------------
# 4. DENSE POLYCHROME MING DOUGONG BRACKETS + CARVED FRETWORK SPANDRELS
# ---------------------------------------------------------------------------
def add_dougong_cluster(bm_jade, bm_crimson, bm_cedar, bm_gold, x, y, z, face_sign_y=-1.0, rot_z=0.0):
    """Bold 4-tier cantilevered polychrome Ming Dougong bracket cluster (坐斗 + 华拱 + 红色泥道拱 + 二跳斜昂 + 撩檐拱 + 散斗)."""
    c = Vector((x, y, z))
    rz = Matrix.Rotation(rot_z, 3, "Z")

    def place(bm, lx, ly, lz, sx, sy, sz, pitch=0.0):
        p = c + rz @ Vector((lx, ly * face_sign_y, lz))
        add_box(bm, p.x, p.y, p.z, sx, sy, sz, rot_euler=(face_sign_y * pitch, 0.0, rot_z))

    # Tier 0: Capital block (坐斗)
    place(bm_cedar,   0.0, 0.00, 0.00, 0.28, 0.30, 0.15)
    # Tier 1: Jade-teal first projection arm (一跳华拱)
    place(bm_jade,    0.0, 0.22, 0.14, 0.56, 0.52, 0.12)
    # Tier 2: Imperial crimson transverse arm + cantilevered downward Ang beak (二跳斜昂)
    place(bm_crimson, 0.0, 0.44, 0.27, 0.74, 0.72, 0.12)
    place(bm_cedar,   0.0, 0.76, 0.24, 0.14, 0.48, 0.10, pitch=-0.28)
    # Tier 3: Wide jade-teal upper eave corbel cradle (三跳撩檐枋)
    place(bm_jade,    0.0, 0.64, 0.40, 0.88, 0.92, 0.12)
    # Antique-gold Sandou bearing blocks + crimson collar accents so brackets read crisply under eaves!
    for sx in (-0.28, 0.0, 0.28):
        place(bm_gold, sx, 0.68, 0.33, 0.095, 0.12, 0.065)


def add_ming_fretwork_spandrel(bm_cedar, bm_bronze, y_pos, top_z, span_w=5.12, drop_h=0.58):
    """Refined dark-cedar & patinated-bronze Ming openwork spandrel (明代雕花挂落 — deep walnut tone, zero harsh bright bars!)."""
    d = 0.10
    add_box(bm_cedar, 0.0, y_pos, top_z - 0.04, span_w, d + 0.02, 0.09)
    add_box(bm_cedar, 0.0, y_pos, top_z - drop_h + 0.03, span_w, d, 0.07)
    add_box(bm_bronze, 0.0, y_pos, top_z - drop_h - 0.01, span_w - 0.1, d + 0.02, 0.024)

    slots = 10
    sw = span_w / slots
    for i in range(slots + 1):
        mx = -span_w * 0.5 + i * sw
        add_box(bm_cedar, mx, y_pos, top_z - drop_h * 0.5, 0.064, d * 0.88, drop_h)
        if i < slots:
            cx = mx + sw * 0.5
            add_box(bm_cedar, cx, y_pos, top_z - drop_h * 0.30, sw * 0.60, d * 0.72, 0.032)
            add_box(bm_cedar, cx, y_pos, top_z - drop_h * 0.70, sw * 0.60, d * 0.72, 0.032)
            add_box(bm_bronze, cx - sw * 0.28, y_pos, top_z - drop_h * 0.50, 0.026, d * 0.70, drop_h * 0.42)
            add_box(bm_bronze, cx + sw * 0.28, y_pos, top_z - drop_h * 0.50, 0.026, d * 0.70, drop_h * 0.42)

    side_w = 1.04
    for sd in (-1.0, 1.0):
        sx = sd * (span_w * 0.5 - side_w * 0.5)
        add_box(bm_cedar, sx, y_pos, top_z - drop_h - 0.22, side_w, d, 0.42)
        add_box(bm_bronze, sx, y_pos, top_z - drop_h - 0.43, side_w - 0.12, d + 0.02, 0.032)
        add_box(bm_cedar, sd * (span_w * 0.5 - side_w * 0.26), y_pos, top_z - drop_h - 0.64, side_w * 0.48, d, 0.44)
        fx = sd * (span_w * 0.5 - side_w + 0.08)
        add_cylinder(bm_bronze, fx, y_pos, top_z - drop_h - 0.60, top_z - drop_h - 0.42, 0.028, 0.088, segs=8)


# ---------------------------------------------------------------------------
# 5. MAIN BUILD FUNCTION (STRICTLY 9 CLEAN MERGED MESHES!)
# ---------------------------------------------------------------------------
def build_zixiao_hall():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    tex = ensure_textures(TEX_DIR)

    # PBR Materials (calibrated linear sRGB!)
    mat_red_wall = make_pbr(
        "MAT_Hall_RedWall", (1.0, 1.0, 1.0, 1.0),
        metallic=0.0, roughness=0.88,
        base_tex=tex["wall_base"], nor_tex=tex["wall_nor"], nor_strength=1.15
    )
    mat_pillar = make_pbr("MAT_Hall_CinnabarPillar", srgb_to_lin("#521A13"), metallic=0.02, roughness=0.72)
    mat_stone_base = make_pbr(
        "MAT_Hall_HanbaiyuBase", (1.0, 1.0, 1.0, 1.0),
        metallic=0.0, roughness=0.92,
        base_tex=tex["stone_base"], nor_tex=tex["stone_nor"], nor_strength=1.45
    )
    mat_stone_sill = make_pbr(
        "MAT_Hall_GraniteSill", (1.0, 1.0, 1.0, 1.0),
        metallic=0.0, roughness=0.92,
        base_tex=tex["stone_base"], nor_tex=tex["stone_nor"], nor_strength=1.35
    )
    mat_lattice = make_pbr(
        "MAT_Hall_Lattice", (1.0, 1.0, 1.0, 1.0),
        metallic=0.02, roughness=0.78,
        base_tex=tex["lattice_base"], nor_tex=tex["lattice_nor"], nor_strength=1.15
    )
    mat_lattice_lit = make_pbr(
        "MAT_Hall_LatticeLit", (1.0, 1.0, 1.0, 1.0),
        metallic=0.02, roughness=0.78,
        base_tex=tex["lattice_lit"], nor_tex=tex["lattice_nor"], nor_strength=1.15
    )
    mat_caihua = make_pbr(
        "MAT_Hall_HexiCaihua", (1.0, 1.0, 1.0, 1.0),
        metallic=0.05, roughness=0.72,
        base_tex=tex["caihua_base"]
    )
    mat_plaques = make_pbr(
        "MAT_Hall_PlaquesAtlas", (1.0, 1.0, 1.0, 1.0),
        metallic=0.14, roughness=0.42,
        base_tex=tex["plaques_atlas"]
    )
    mat_gold = make_pbr("MAT_Hall_AntiqueGold", srgb_to_lin("#7E6334"), metallic=0.78, roughness=0.44)
    mat_tile = make_pbr(
        "MAT_Hall_PeacockGlazeTile", (1.0, 1.0, 1.0, 1.0),
        metallic=0.04, roughness=0.44,
        base_tex=tex["tile_base"], nor_tex=tex["tile_nor"], nor_strength=0.55,
        double_sided=True
    )
    mat_ridge_glaze = make_pbr("MAT_Hall_RidgeGoldGlaze", srgb_to_lin("#1D4E55"), metallic=0.06, roughness=0.44, double_sided=True)
    # Legible aged walnut-umber eaves & rafters + crisp polychrome Ming dougong (paired with warm upward plaza-bounce shader!)
    mat_cedar = make_pbr("MAT_Hall_DarkCedar", srgb_to_lin("#23160F"), metallic=0.0, roughness=0.90, double_sided=True)
    mat_rafters = make_pbr("MAT_Hall_EaveRafters", srgb_to_lin("#4B3020"), metallic=0.0, roughness=0.84, double_sided=True)
    mat_dougong_teal = make_pbr("MAT_Hall_DougongPolychrome", srgb_to_lin("#266B73"), metallic=0.04, roughness=0.70)
    mat_dougong_red = make_pbr("MAT_Hall_DougongCrimson", srgb_to_lin("#6B241A"), metallic=0.03, roughness=0.72)
    mat_floor = make_pbr(
        "MAT_Hall_InteriorFloor", (1.0, 1.0, 1.0, 1.0),
        metallic=0.04, roughness=0.78,
        base_tex=tex["floor_base"]
    )
    mat_bronze_dark = make_pbr("MAT_Hall_DarkBronze", srgb_to_lin("#2A2016"), metallic=0.52, roughness=0.64)
    mat_lantern_silk = make_pbr(
        "MAT_Hall_LanternSilk", srgb_to_lin("#FFE8B6"),
        metallic=0.0, roughness=0.32,
        emission_rgba=srgb_to_lin("#FFA238"), emission_strength=2.15
    )

    HALL_D = 8.38  # Blender +Y depth (world z = -95.12 -> -103.50 flush with Rear Courtyard!)
    HALL_Y_MID = HALL_D * 0.5

    # =========================================================================
    # MESH 1: Hall_Walls_Columns (5-bay colonnade, upper clerestory, gable walls, 6 interior 金柱!)
    # =========================================================================
    bm_wall = bmesh.new()
    bm_pil = bmesh.new()
    bm_base = bmesh.new()
    bm_sill = bmesh.new()
    bm_up_ch = bmesh.new()

    for sd in (-1.0, 1.0):
        # Pale Hanbaiyu foundation sill flanking central open doorway (|X| < 1.25 stays 100% flat!)
        add_box(bm_sill, sd * 5.78, 0.0, 0.14, 8.95, 0.72, 0.28, uv_box=0.4)
        # Side masonry gable walls
        add_box(bm_wall, sd * 9.90, HALL_Y_MID, 3.45, 0.52, HALL_D, 6.20, uv_box=0.28)
        add_box(bm_base, sd * 9.90, HALL_Y_MID, 0.42, 0.64, HALL_D + 0.08, 0.84, uv_box=0.35)
        # Interior sanctuary side walls
        add_box(bm_wall, sd * 5.65, HALL_Y_MID, 2.72, 0.36, HALL_D - 0.1, 5.44, uv_box=0.3)
        add_box(bm_base, sd * 5.65, HALL_Y_MID, 0.38, 0.46, HALL_D - 0.1, 0.76, uv_box=0.35)
        # Rear portico flanking return walls (X in [-2.75, +2.75] wide open!)
        add_box(bm_wall, sd * 6.38, HALL_D - 0.22, 3.30, 7.25, 0.44, 6.40, uv_box=0.28)
        add_box(bm_base, sd * 6.38, HALL_D - 0.22, 0.42, 7.35, 0.56, 0.84, uv_box=0.35)

    # Front 6 main exterior columns (5 bays: X = ±2.30, ±6.10, ±9.90) + Rear outer columns
    for cx in (-9.90, -6.10, -2.30, 2.30, 6.10, 9.90):
        # Carved weathered grey bluestone square plinth + stepped octagonal lotus drum base (`柱础`, ZERO bare white cylinders!)
        add_box(bm_base, cx, -0.18, 0.11, 0.78, 0.78, 0.22, uv_box=0.8)
        add_cylinder(bm_base, cx, -0.18, 0.20, 0.42, 0.36, 0.27, segs=8)
        add_cylinder(bm_pil,  cx, -0.18, 0.36, 5.95, 0.245, 0.218, segs=14)
        if abs(cx) >= 5.5:
            add_box(bm_base, cx, HALL_D - 0.12, 0.11, 0.72, 0.72, 0.22, uv_box=0.8)
            add_cylinder(bm_base, cx, HALL_D - 0.12, 0.20, 0.40, 0.33, 0.26, segs=8)
            add_cylinder(bm_pil,  cx, HALL_D - 0.12, 0.36, 5.95, 0.23, 0.21, segs=12)

    # 6 Monumental Interior Ming Cinnabar 金柱 Pillars (X = ±2.75, Y = 1.60 / 4.70 / 8.05)
    for py in (1.60, 4.70, 8.05):
        for sd in (-1.0, 1.0):
            px = sd * 2.75
            add_cylinder(bm_base, px, py, 0.0, 0.40, 0.32, 0.25, segs=10)
            add_cylinder(bm_pil,  px, py, 0.36, 5.00, 0.21, 0.19, segs=14)

    # Upper Story Second-Tier Clerestory Pavilion packed with HeXi Caihua bands + dark framed mullions (ZERO bare bright-red wall!)
    add_box(bm_wall, 0.0, HALL_Y_MID, 8.12, 15.60, 6.44, 2.55, uv_box=0.25)
    for ux in (-7.65, -4.60, -1.65, 1.65, 4.60, 7.65):
        add_cylinder(bm_pil, ux, 0.86, 6.85, 9.42, 0.195, 0.175, segs=10)
    # Lower painted HeXi Caihua frieze band + Upper painted HeXi Caihua architrave directly below dense upper dougong!
    add_uv_quad_box(bm_up_ch, 0.0, 0.80, 7.42, 15.50, 0.24, 0.56, 0.0, 3.0, 0.02, 0.98)
    add_uv_quad_box(bm_up_ch, 0.0, 0.80, 9.04, 15.50, 0.24, 0.62, 0.0, 3.0, 0.02, 0.98)

    join_meshes([
        make_obj("W_Red", bm_wall, mat_red_wall, smooth=False),
        make_obj("W_Pil", bm_pil, mat_pillar, smooth=True),
        make_obj("W_Base", bm_base, mat_stone_base, smooth=True),
        make_obj("W_Sill", bm_sill, mat_stone_sill, smooth=False),
        make_obj("W_UpCaihua", bm_up_ch, mat_caihua, smooth=False),
    ], "Hall_Walls_Columns")

    # =========================================================================
    # MESH 2: Hall_Lattice_Facade (Refined 4-leaf carved bays + warm lit inner leaves + real HeXi Caihua frieze!)
    # =========================================================================
    bm_lat = bmesh.new()
    bm_lat_lit = bmesh.new()
    bm_frieze = bmesh.new()

    # 4 tall narrow carved leaves per outer bay (次间 & 梢间), plus 1 flanking leaf inside 明间!
    bay_panels = [
        (-9.66, -6.34, 4, False),  # Left 梢间
        (-5.86, -2.54, 4, True),   # Left 次间 (warm candlelit glow subtly visible on inner two leaves!)
        (-2.14, -1.30, 1, True),   # Left 明间 flanking leaf (warm sanctuary glow!)
        ( 1.30,  2.14, 1, True),   # Right 明间 flanking leaf (warm sanctuary glow!)
        ( 2.54,  5.86, 4, False),  # Right 次间
        ( 6.34,  9.66, 4, False),  # Right 梢间
    ]
    for x0, x1, count, allow_lit in bay_panels:
        pw = (x1 - x0) / count
        for i in range(count):
            cx = x0 + (i + 0.5) * pw
            # Warm sanctuary candlelight subtly shining through the inner-left & central-flanking lattice screens (like act2_target_b!)
            use_lit = allow_lit and (count == 1 or (x0 < -2.4 and i >= 2))
            bm_target = bm_lat_lit if use_lit else bm_lat
            add_uv_quad_box(bm_target, cx, 0.08, 2.22, pw - 0.035, 0.10, 3.92, 0.01, 0.99, 0.01, 0.99)

    # Upper Story Clerestory Recessed Carved Lattice Panels (packs the bare upper wall between lower & upper eaves!)
    upper_cl_bays = [
        (-7.42, -4.82, 3),
        (-4.38, -1.88, 3),
        ( 1.88,  4.38, 3),
        ( 4.82,  7.42, 3),
    ]
    for x0, x1, cnt in upper_cl_bays:
        pw = (x1 - x0) / cnt
        for i in range(cnt):
            cx = x0 + (i + 0.5) * pw
            add_uv_quad_box(bm_lat, cx, 0.82, 8.20, pw - 0.05, 0.10, 1.08, 0.02, 0.98, 0.42, 0.96)

    # Real Ming HeXi Caihua (和玺彩画) painted architrave frieze above ALL 5 bays (Z = 4.28..5.44)
    add_uv_quad_box(bm_frieze, 0.0, -0.02, 4.86, 19.65, 0.24, 1.12, 0.0, 4.0, 0.02, 0.98)

    join_meshes([
        make_obj("Lat_Panels", bm_lat, mat_lattice, smooth=False),
        make_obj("Lat_PanelsLit", bm_lat_lit, mat_lattice_lit, smooth=False),
        make_obj("Lat_CaihuaFrieze", bm_frieze, mat_caihua, smooth=False),
    ], "Hall_Lattice_Facade")

    # =========================================================================
    # MESH 3 & 4: Hall_Door_Left & Hall_Door_Right (Open central lattice doors swung inward 104°!)
    # =========================================================================
    def build_open_door(name, side_sign):
        bm_d = bmesh.new()
        leaf_w = 1.16
        add_uv_quad_box(bm_d, -side_sign * leaf_w * 0.5, 0.0, 2.18, leaf_w, 0.09, 3.92, 0.02, 0.98, 0.02, 0.98)
        obj = make_obj(name, bm_d, mat_lattice, smooth=False)
        obj.location = (side_sign * 1.28, 0.08, 0.0)
        obj.rotation_euler = (0.0, 0.0, -side_sign * math.radians(104.0))
        return obj

    build_open_door("Hall_Door_Left", -1.0)
    build_open_door("Hall_Door_Right", 1.0)

    # =========================================================================
    # MESH 5: Hall_Plaques (4 Ultra-Crisp Imperial Plaques + Sculpted Antique-Gold Frames!)
    # =========================================================================
    bm_plq = bmesh.new()
    bm_plq_frame = bmesh.new()
    # Atlas UV coords (2048x1024; PIL y=0 is TOP -> Blender/glTF v=1 is TOP):
    #   Horizontal plaques are 1008x336 (EXACT 3.00:1 matching 2.94x0.98 & 3.30x1.08 boxes -> ZERO horizontal squash!):
    #   Top-Left  (天中贊協): x=8..1016,    y=8..344    -> u=[0.004, 0.496], v=[0.6641, 0.9922]
    #   Top-Right (都清外雲): x=1032..2040, y=8..344    -> u=[0.504, 0.996], v=[0.6641, 0.9922]
    #   Bot-Left  (天六判始): x=8..1016,    y=520..856  -> u=[0.004, 0.496], v=[0.1641, 0.4922]
    #   Bot-Right (紫霄殿):   x=1032..1528, y=520..1016 -> u=[0.504, 0.746], v=[0.0080, 0.4922]
    plaque_specs = [
        (-4.20, -0.48, 4.94, 2.94, 0.98, math.radians(-10.0), 0.004, 0.496, 0.6641, 0.9922),  # 協贊中天
        ( 0.00, -0.54, 5.02, 3.24, 1.08, math.radians(-10.0), 0.504, 0.996, 0.6641, 0.9922),  # 雲外清都
        ( 4.20, -0.48, 4.94, 2.94, 0.98, math.radians(-10.0), 0.004, 0.496, 0.1641, 0.4922),  # 始判六天
        ( 0.00,  0.44, 8.22, 0.98, 1.98, math.radians( -6.0), 0.504, 0.746, 0.0080, 0.4922),  # 紫霄殿
    ]
    for cx, cy, cz, w, h, tilt, u0, u1, v0, v1 in plaque_specs:
        add_uv_quad_box(bm_plq, cx, cy, cz, w, 0.09, h, u0, u1, v0, v1, tilt_x=tilt)
        rot = Matrix.Rotation(tilt, 3, "X")
        c = Vector((cx, cy, cz))
        for bx, bz, bw, bh in [
            (0,  h * 0.5 + 0.028, w + 0.11, 0.056),
            (0, -h * 0.5 - 0.028, w + 0.11, 0.056),
            (-w * 0.5 - 0.028, 0, 0.056, h + 0.08),
            ( w * 0.5 + 0.028, 0, 0.056, h + 0.08),
        ]:
            p = c + rot @ Vector((bx, 0.008, bz))
            add_box(bm_plq_frame, p.x, p.y, p.z, bw, 0.12, bh, rot_euler=(tilt, 0, 0))

    join_meshes([
        make_obj("Plq_Faces", bm_plq, mat_plaques, smooth=False),
        make_obj("Plq_Frames", bm_plq_frame, mat_gold, smooth=False),
    ], "Hall_Plaques")

    # =========================================================================
    # MESH 6: Hall_Roof_Lower (Stately Concave Peacock-Turquoise Skirt Roof + 3D Ribs/Wadang/Radiating Rafters/28 Beasts!)
    # =========================================================================
    bm_rl_t, bm_rl_tr, bm_rl_s, bm_rl_r = bmesh.new(), bmesh.new(), bmesh.new(), bmesh.new()
    build_ming_hip_roof_bmesh(
        bm_rl_t, bm_rl_tr, bm_rl_s, bm_rl_r,
        y_center=HALL_Y_MID,
        x_top_half=8.00, y_top_half=3.28,
        x_eave_half=11.82, y_eave_half=5.62,
        z_eave=6.08, z_top=7.64,
        upkick=0.48, corner_flare=0.26, ridge_sag=0.06,
        tile_uv_scale=0.50, add_main_ridge=False, is_xieshan=False,
        front_ribs=42, side_ribs=10, front_rafters=36, side_rafters=10,
        beast_count=7,
    )
    join_meshes([
        make_obj("RL_Tiles", bm_rl_t, mat_tile, smooth=True),
        make_obj("RL_Trim", bm_rl_tr, mat_ridge_glaze, smooth=True),
        make_obj("RL_Soffit", bm_rl_s, mat_cedar, smooth=False),
        make_obj("RL_Rafters", bm_rl_r, mat_rafters, smooth=False),
    ], "Hall_Roof_Lower")

    # =========================================================================
    # MESH 7: Hall_Roof_Upper (Monumental Xieshan Roof + 3D Ribs/Wadang/Radiating Rafters + 28 Beasts + Sculpted Dragon Chiwen!)
    # =========================================================================
    bm_ru_t, bm_ru_tr, bm_ru_s, bm_ru_r = bmesh.new(), bmesh.new(), bmesh.new(), bmesh.new()
    build_ming_hip_roof_bmesh(
        bm_ru_t, bm_ru_tr, bm_ru_s, bm_ru_r,
        y_center=HALL_Y_MID,
        x_top_half=6.30, y_top_half=0.16,
        x_eave_half=10.85, y_eave_half=5.12,
        z_eave=9.76, z_top=13.48,
        upkick=0.56, corner_flare=0.28, ridge_sag=0.18,
        tile_uv_scale=0.48, add_main_ridge=True, is_xieshan=True,
        front_ribs=40, side_ribs=10, front_rafters=34, side_rafters=10,
        beast_count=7,
    )
    join_meshes([
        make_obj("RU_Tiles", bm_ru_t, mat_tile, smooth=True),
        make_obj("RU_Trim", bm_ru_tr, mat_ridge_glaze, smooth=True),
        make_obj("RU_Soffit", bm_ru_s, mat_cedar, smooth=False),
        make_obj("RU_Rafters", bm_ru_r, mat_rafters, smooth=False),
    ], "Hall_Roof_Upper")

    # =========================================================================
    # MESH 8: Hall_Dougong_Timber (Dense 4-Tier Polychrome Dougong + 45° Corner 角科 + Coffered Ceiling + Sanctuary Altars!)
    # =========================================================================
    bm_dg_jade = bmesh.new()
    bm_dg_red = bmesh.new()
    bm_cd = bmesh.new()
    bm_gd = bmesh.new()
    bm_brz_t = bmesh.new()
    bm_dg_ch = bmesh.new()

    # Lower front & rear eave architraves + Caihua shadow beam + 21 front + 2 diagonal corner 角科 + 6 side + 7 rear polychrome Dougong!
    add_box(bm_cd, 0.0, -0.22, 5.66, 20.6, 0.44, 0.36)
    add_box(bm_dg_jade, 0.0, -0.82, 6.08, 22.4, 0.28, 0.18)  # lower eave purlin (撩檐枋)
    add_box(bm_cd, 0.0, HALL_D + 0.10, 5.66, 20.5, 0.44, 0.36)
    for dx in np.linspace(-9.75, 9.75, 21):
        add_dougong_cluster(bm_dg_jade, bm_dg_red, bm_cd, bm_gd, float(dx), -0.32, 5.70, face_sign_y=-1.0)
    # Diagonal 45° corner 角科斗拱 projecting into the flared lower roof corners!
    for sd in (-1.0, 1.0):
        add_dougong_cluster(bm_dg_jade, bm_dg_red, bm_cd, bm_gd, sd * 10.15, -0.34, 5.74, face_sign_y=-1.0, rot_z=sd * -0.785)
        for dy_s in (0.65, 2.25, 4.15):
            add_dougong_cluster(bm_dg_jade, bm_dg_red, bm_cd, bm_gd, sd * 10.12, dy_s, 5.72, face_sign_y=-1.0, rot_z=sd * -1.5708)
    for dx in np.linspace(-8.8, 8.8, 7):
        add_dougong_cluster(bm_dg_jade, bm_dg_red, bm_cd, bm_gd, float(dx), HALL_D + 0.14, 5.72, face_sign_y=1.0)

    # Upper eave architraves + 19 front + 2 diagonal corner 角科 + 4 side + 5 rear polychrome Dougong!
    add_box(bm_cd, 0.0, 0.80, 9.36, 16.4, 0.44, 0.34)
    add_box(bm_dg_jade, 0.0, 0.12, 9.74, 18.6, 0.28, 0.18)  # upper eave purlin
    add_box(bm_cd, 0.0, HALL_D - 0.80, 9.36, 16.2, 0.44, 0.34)
    for dx in np.linspace(-7.65, 7.65, 19):
        add_dougong_cluster(bm_dg_jade, bm_dg_red, bm_cd, bm_gd, float(dx), 0.68, 9.38, face_sign_y=-1.0)
    # Diagonal 45° upper corner 角科斗拱 filling the flared upper roof corners!
    for sd in (-1.0, 1.0):
        add_dougong_cluster(bm_dg_jade, bm_dg_red, bm_cd, bm_gd, sd * 8.05, 0.66, 9.42, face_sign_y=-1.0, rot_z=sd * -0.785)
        for dy_s in (1.75, 3.65):
            add_dougong_cluster(bm_dg_jade, bm_dg_red, bm_cd, bm_gd, sd * 8.02, dy_s, 9.40, face_sign_y=-1.0, rot_z=sd * -1.5708)
    for dx in np.linspace(-6.8, 6.8, 5):
        add_dougong_cluster(bm_dg_jade, bm_dg_red, bm_cd, bm_gd, float(dx), HALL_D - 0.72, 9.40, face_sign_y=1.0)

    # Recessed Caihua side strip right below upper dougong on front
    add_uv_quad_box(bm_dg_ch, 0.0, 0.72, 9.32, 15.6, 0.08, 0.34, 0.0, 3.0, 0.04, 0.96)

    # Interior Dark Cedar Coffered Ceiling (Z = 5.15m) + Heavy Transverse Beams + Recessed Octagonal Caisson!
    add_box(bm_cd, 0.0, HALL_Y_MID, 5.30, 12.2, HALL_D + 0.2, 0.36)
    add_box(bm_cd, 0.0, 8.16, 5.18, 6.2, 0.36, 0.88)
    add_box(bm_brz_t, 0.0, 8.16, 4.74, 5.8, 0.38, 0.036)
    for by in (1.35, 3.65, 5.95, 8.15):
        add_box(bm_cd, 0.0, by, 4.96, 11.4, 0.36, 0.38)
        add_box(bm_brz_t, 0.0, by, 4.76, 11.2, 0.39, 0.028)
    for rx in (-2.75, -0.92, 0.92, 2.75):
        add_box(bm_cd, rx, HALL_Y_MID, 5.06, 0.22, HALL_D - 0.1, 0.22)
        add_box(bm_brz_t, rx, HALL_Y_MID, 4.94, 0.24, HALL_D - 0.1, 0.022)
    for oct_i in range(8):
        ang = (oct_i / 8.0) * math.tau + math.pi / 8.0
        ox = math.cos(ang) * 1.18
        oy = 4.25 + math.sin(ang) * 1.18
        add_box(bm_cd, ox, oy, 4.98, 0.98, 0.18, 0.22, rot_euler=(0, 0, ang + math.pi * 0.5))
        add_box(bm_brz_t, ox * 0.92, 4.25 + math.sin(ang) * 1.08, 4.87, 0.88, 0.08, 0.045, rot_euler=(0, 0, ang + math.pi * 0.5))
    add_cylinder(bm_gd, 0.0, 4.25, 4.96, 5.06, 0.52, 0.52, segs=14)
    add_cylinder(bm_cd, 0.0, 4.25, 5.05, 5.14, 0.44, 0.44, segs=14)

    # Front doorway inner dark-cedar lintel & recessed reveal jambs (strictly outside |X| < 1.25!)
    add_box(bm_cd, 0.0, 0.40, 4.46, 3.15, 0.65, 0.34)
    add_box(bm_brz_t, 0.0, 0.72, 4.29, 2.75, 0.04, 0.032)
    for sd in (-1.0, 1.0):
        add_box(bm_cd, sd * 1.38, 0.40, 2.15, 0.24, 0.65, 4.30)
        # Flanking Sanctuary Altar Tables & Shrine Screens (|X| >= 2.75, walking corridor 100% open!)
        add_box(bm_cd, sd * 3.15, 4.40, 0.50, 0.82, 2.80, 1.00)
        add_box(bm_gd, sd * 3.15, 4.40, 1.01, 0.86, 2.86, 0.045)
        add_box(bm_gd, sd * 2.74, 4.40, 0.72, 0.04, 2.40, 0.46)
        for ly in (3.12, 5.68):
            add_box(bm_cd, sd * 2.82, ly, 0.48, 0.14, 0.14, 0.96)
        add_box(bm_cd, sd * 3.82, 4.40, 2.38, 0.22, 2.95, 2.90)
        add_box(bm_gd, sd * 3.70, 4.40, 2.38, 0.05, 2.55, 2.45)
        add_box(bm_cd, sd * 3.45, 4.40, 3.88, 0.88, 3.05, 0.24)
        add_box(bm_gd, sd * 3.45, 4.40, 3.75, 0.92, 3.10, 0.045)
        for by_b in (2.55, 6.20):
            add_box(bm_gd, sd * 2.34, by_b, 3.25, 0.04, 0.36, 1.65)
            add_box(bm_cd, sd * 2.34, by_b, 4.10, 0.08, 0.42, 0.08)

    # Dark-cedar & patinated-bronze carved openwork spandrels (no bright white bars through doorway!)
    add_ming_fretwork_spandrel(bm_cd, bm_brz_t, y_pos=4.70, top_z=4.75, span_w=5.12, drop_h=0.56)
    add_ming_fretwork_spandrel(bm_cd, bm_brz_t, y_pos=8.05, top_z=4.75, span_w=5.12, drop_h=0.60)

    join_meshes([
        make_obj("DG_Polychrome", bm_dg_jade, mat_dougong_teal, smooth=False),
        make_obj("DG_Crimson", bm_dg_red, mat_dougong_red, smooth=False),
        make_obj("DG_Cedar", bm_cd, mat_cedar, smooth=False),
        make_obj("DG_Gold", bm_gd, mat_gold, smooth=False),
        make_obj("DG_BronzeTrim", bm_brz_t, mat_bronze_dark, smooth=False),
        make_obj("DG_Caihua", bm_dg_ch, mat_caihua, smooth=False),
    ], "Hall_Dougong_Timber")

    # =========================================================================
    # MESH 9: Hall_Interior_Details (Flat 金砖 Floor + Pale Foundation Podium +
    #         4 Hex Silk Lanterns + Warm Sanctuary Candle Stands!)
    # =========================================================================
    bm_flr = bmesh.new()
    bm_pod = bmesh.new()
    bm_brz = bmesh.new()
    bm_gld = bmesh.new()
    bm_slk = bmesh.new()
    bm_tas = bmesh.new()

    # Completely flat sanctuary floor strictly bounded Y in [0.02, 8.36]
    add_box(bm_flr, 0.0, HALL_Y_MID, -0.06, 11.6, HALL_D - 0.04, 0.12, uv_box=0.32)
    # Full-width solid pale stone foundation podium supporting outer hall bays (matches Hanbaiyu terrace!)
    add_box(bm_pod, 0.0, HALL_Y_MID, -1.16, 20.5, HALL_D - 0.04, 2.12, uv_box=0.25)

    for sd in (-1.0, 1.0):
        add_box(bm_gld, sd * 1.48, HALL_Y_MID, 0.008, 0.036, HALL_D - 0.25, 0.014)
        for py in (1.60, 4.70, 8.05):
            add_cylinder(bm_gld, sd * 2.75, py, 4.54, 4.62, 0.23, 0.23, segs=12)

        # Ritual Bronze Five-Offerings on flanking altars (X = ±3.10)
        ax = sd * 3.10
        add_cylinder(bm_brz, ax, 4.40, 1.03, 1.34, 0.16, 0.21, segs=10)
        add_cylinder(bm_gld, ax, 4.40, 1.34, 1.42, 0.22, 0.19, segs=10)
        for cy_off in (-0.64, 0.64):
            add_cylinder(bm_brz, ax, 4.40 + cy_off, 1.03, 1.48, 0.09, 0.045, segs=8)
            add_cylinder(bm_gld, ax, 4.40 + cy_off, 1.48, 1.54, 0.12, 0.11, segs=8)
            add_cylinder(bm_tas, ax, 4.40 + cy_off, 1.54, 1.88, 0.042, 0.038, segs=8)
            add_cylinder(bm_slk, ax, 4.40 + cy_off, 1.88, 2.04, 0.034, 0.008, segs=8)
        for vy_off in (-1.12, 1.12):
            add_cylinder(bm_brz, ax, 4.40 + vy_off, 1.03, 1.38, 0.08, 0.11, segs=8)
            add_cylinder(bm_gld, ax, 4.40 + vy_off, 1.38, 1.52, 0.11, 0.14, segs=8)

        # Standing Bronze Sanctuary Candle Lamps visible right inside doorway (X = ±1.72 & ±2.18, strictly outside |X|<1.25!)
        for lx, ly in [(sd * 1.72, 2.95), (sd * 2.16, 5.15)]:
            add_cylinder(bm_brz, lx, ly, 0.00, 0.14, 0.22, 0.16, segs=8)
            add_cylinder(bm_brz, lx, ly, 0.12, 1.44, 0.046, 0.034, segs=8)
            add_cylinder(bm_gld, lx, ly, 1.42, 1.58, 0.10, 0.19, segs=10)
            add_cylinder(bm_slk, lx, ly, 1.56, 1.84, 0.095, 0.10, segs=8)
            add_cylinder(bm_brz, lx, ly, 1.82, 1.92, 0.18, 0.02, segs=6)

    # 4 Suspended Hexagonal Ming Palace Silk Lanterns (Z ≈ 3.15m, clear of eye rail!)
    for lx, ly, lz in [(-1.82, 2.45, 3.22), (1.82, 2.45, 3.22), (-1.68, 6.25, 3.08), (1.68, 6.25, 3.08)]:
        add_cylinder(bm_brz, lx, ly, lz + 0.36, 4.95, 0.015, 0.015, segs=6)
        add_cylinder(bm_brz, lx, ly, lz + 0.30, lz + 0.40, 0.25, 0.10, segs=6)
        add_cylinder(bm_gld, lx, ly, lz + 0.26, lz + 0.31, 0.28, 0.26, segs=6)
        add_cylinder(bm_slk, lx, ly, lz - 0.19, lz + 0.27, 0.16, 0.19, segs=6)
        for ri in range(6):
            ra = (ri / 6.0) * math.tau
            add_box(bm_brz, lx + math.cos(ra) * 0.178, ly + math.sin(ra) * 0.178, lz + 0.04, 0.022, 0.022, 0.48)
        add_cylinder(bm_brz, lx, ly, lz - 0.26, lz - 0.18, 0.12, 0.22, segs=6)
        add_cylinder(bm_gld, lx, ly, lz - 0.29, lz - 0.26, 0.14, 0.14, segs=6)
        add_cylinder(bm_tas, lx, ly, lz - 0.54, lz - 0.28, 0.042, 0.022, segs=6)

    join_meshes([
        make_obj("Int_Floor", bm_flr, mat_floor, smooth=False),
        make_obj("Int_Podium", bm_pod, mat_stone_sill, smooth=False),
        make_obj("Int_Bronze", bm_brz, mat_bronze_dark, smooth=True),
        make_obj("Int_Gold", bm_gld, mat_gold, smooth=True),
        make_obj("Int_Silk", bm_slk, mat_lantern_silk, smooth=True),
        make_obj("Int_Tassel", bm_tas, mat_pillar, smooth=True),
    ], "Hall_Interior_Details")

    # =========================================================================
    # 6. QA METRICS, HARD-CONTRACT CHECKS & GLB EXPORT
    # =========================================================================
    expected_names = {
        "Hall_Walls_Columns", "Hall_Lattice_Facade", "Hall_Door_Left", "Hall_Door_Right",
        "Hall_Plaques", "Hall_Roof_Lower", "Hall_Roof_Upper", "Hall_Dougong_Timber", "Hall_Interior_Details"
    }
    found_names = set()
    total_tris = 0
    bb_min = Vector((1e9, 1e9, 1e9))
    bb_max = Vector((-1e9, -1e9, -1e9))
    for obj in bpy.context.scene.objects:
        if obj.type == "MESH":
            found_names.add(obj.name)
            obj.data.calc_loop_triangles()
            t = len(obj.data.loop_triangles)
            total_tris += t
            print(f"  mesh {obj.name:24s}: {t:6d} tris")
            for v in obj.bound_box:
                wv = obj.matrix_world @ Vector(v)
                for ax in range(3):
                    bb_min[ax] = min(bb_min[ax], wv[ax])
                    bb_max[ax] = max(bb_max[ax], wv[ax])

    assert found_names == expected_names, f"Mesh name contract mismatch! got={found_names}"
    assert total_tris <= 30000, f"Triangle budget exceeded! tris={total_tris} > 30000"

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
    print(f"[DONE] {OUT_RAW.name}: {sz_kb:.1f} KB ({sz_kb/1024:.2f} MB) | meshes={len(found_names)} | tris={total_tris} | bbox=({dims.x:.2f}x{dims.y:.2f}x{dims.z:.2f}m)")


if __name__ == "__main__":
    build_zixiao_hall()
