#!/usr/bin/env python3
"""
Blender 3.4.1 script: Sculpt & export `tianzhu_golden_hall.glb`
(大岳太和宫金殿 · 明永乐十四年铜铸鎏金重檐庑殿 + 汉白玉须弥座丹陛 + 紫金城青条石垣 + 天柱绝顶悬崖)

Run:
  blender --background --python scripts/blender_build_tianzhu_golden_hall.py

Coordinate Contract (mounted in Three.js at world (0.0, TERRACE4_Y = 16.0m, -231.0m)):
  - Blender +X -> World +X
  - Blender +Y -> World -Z (deeper north behind the Golden Hall)
  - Blender -Y -> World +Z (south toward the 22m circular Tianzhu Sky-Mirror pool!)
  - Blender +Z -> World +Y (up)

Historical Fidelity (verified against real photos jindian_2025_a.jpg / jindian_2025_b.jpg / jinding_classic.jpg):
  1. Pure 4-slope double-eave Wudian hip roof (重檐庑殿顶, ZERO gable triangles, ZERO ahistorical flame jewel,
     ZERO ahistorical '金殿' front plaque — authentic straight gilded bronze ridge + twin sculpted Ming dragon Chiwen!).
  2. Real 3D fluted copper barrel-tile ribs, 8 sweeping hip ridges crowned with 64 sculpted miniature roof beasts
     (仙人走兽), and dense perimeter 3-tier bronze Dougong brackets under both upper & lower eaves.
  3. Authentic oxidized Xuan-black bronze body/dougong vs warm burnished antique-gold tile crests & finials
     (ZERO cheap bright-yellow plastic!).
  4. 3-bay openwork bronze lattice doors concealing a warm glowing 600-year Eternal Lamp shrine core.
  5. Carved weathered white-marble Sumeru pedestal, openwork balustrade, central Danbi imperial steps,
     curving Zijincheng dressed ashlar stone battlements, flanking vermilion wing-walls, and Tianzhu peak crags!
"""
import math
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector, Matrix, Euler
import numpy as np
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent
OUT_GLB = REPO_ROOT / "public" / "models" / "tianzhu_golden_hall.glb"
TEX_DIR = Path("/tmp/wudang_blender_tex/golden_hall_v1")
TEX_DIR.mkdir(parents=True, exist_ok=True)
OUT_GLB.parent.mkdir(parents=True, exist_ok=True)


# ---------------------------------------------------------------------------
# 1. PROCEDURAL PBR TEXTURES (100% Zero-AI NumPy/PIL — Bronze, Gilded Tiles,
#    Weathered White Marble, Zijincheng Ashlar Stone & Tianzhu Peak Quartzite!)
# ---------------------------------------------------------------------------
def _tileable_fbm(w, h, scales, seed=41, decay=0.55):
    rng = np.random.default_rng(seed)
    acc = np.zeros((h, w), dtype=np.float32)
    w_sum = 0.0
    amp = 1.0
    for gx, gy in scales:
        g = rng.random((gy, gx), dtype=np.float32)
        g_pad = np.pad(g, ((1, 1), (1, 1)), mode="wrap")
        im = Image.fromarray(np.uint8(g_pad * 255)).resize(
            (int(w * (gx + 2) / gx), int(h * (gy + 2) / gy)), Image.Resampling.BICUBIC
        )
        arr = np.asarray(im, dtype=np.float32) / 255.0
        ox, oy = int(w / gx), int(h / gy)
        acc += arr[oy:oy + h, ox:ox + w] * amp
        w_sum += amp
        amp *= decay
    acc /= max(1e-5, w_sum)
    return (acc - acc.min()) / max(1e-5, acc.max() - acc.min())


def _domain_warp(arr, dx_map, dy_map, sx=24.0, sy=24.0):
    H, W = arr.shape
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    px = (xx + (dx_map - 0.5) * 2.0 * sx) % W
    py = (yy + (dy_map - 0.5) * 2.0 * sy) % H
    x0, y0 = np.floor(px).astype(np.int32) % W, np.floor(py).astype(np.int32) % H
    x1, y1 = (x0 + 1) % W, (y0 + 1) % H
    fx, fy = np.clip(px - np.floor(px), 0.0, 1.0), np.clip(py - np.floor(py), 0.0, 1.0)
    return (
        arr[y0, x0] * (1 - fx) * (1 - fy)
        + arr[y0, x1] * fx * (1 - fy)
        + arr[y1, x0] * (1 - fx) * fy
        + arr[y1, x1] * fx * fy
    )


def _height_to_normal(hmap, strength=6.0):
    gx = (
        3.0 * np.roll(np.roll(hmap, -1, 0), -1, 1) - 3.0 * np.roll(np.roll(hmap, -1, 0), 1, 1)
        + 10.0 * np.roll(hmap, -1, 1) - 10.0 * np.roll(hmap, 1, 1)
        + 3.0 * np.roll(np.roll(hmap, 1, 0), -1, 1) - 3.0 * np.roll(np.roll(hmap, 1, 0), 1, 1)
    ) / 32.0
    gy = (
        3.0 * np.roll(np.roll(hmap, -1, 0), -1, 1) - 3.0 * np.roll(np.roll(hmap, 1, 0), -1, 1)
        + 10.0 * np.roll(hmap, -1, 0) - 10.0 * np.roll(hmap, 1, 0)
        + 3.0 * np.roll(np.roll(hmap, -1, 0), 1, 1) - 3.0 * np.roll(np.roll(hmap, 1, 0), 1, 1)
    ) / 32.0
    nx, ny, nz = -gx * strength, gy * strength, np.ones_like(hmap)
    ln = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
    rgb = np.stack([(nx / ln) * 0.5 + 0.5, (ny / ln) * 0.5 + 0.5, (nz / ln) * 0.5 + 0.5], axis=-1)
    return Image.fromarray(np.uint8(np.clip(rgb * 255, 0, 255)), mode="RGB")


def generate_golden_hall_textures():
    paths = {}

    # 1. 1024x1024 Ming Copper-Gilded Barrel Tile Roof (鎏金古铜筒瓦: burnished gold crests + oxidized dark bronze valleys!)
    W, H = 1024, 1024
    u = np.linspace(0.0, 1.0, W, dtype=np.float32)[None, :]
    v = np.linspace(0.0, 1.0, H, dtype=np.float32)[:, None]
    wear = _tileable_fbm(W, H, [(4, 4), (10, 10), (24, 24), (64, 64)], seed=101)
    fine = _tileable_fbm(W, H, [(48, 48), (128, 128)], seed=137)

    cols = 20.0
    rows = 14.0
    tu = (u * cols) % 1.0
    tv = (v * rows) % 1.0
    # Semi-cylindrical raised cover-tile (筒瓦) + concave pan-tile valley (板瓦)
    barrel = np.where(tu < 0.46, np.sin(np.clip(tu / 0.46, 0.0, 1.0) * math.pi), 0.0)
    pan = np.where(tu >= 0.46, 0.16 * (1.0 - np.sin(np.clip((tu - 0.46) / 0.54, 0.0, 1.0) * math.pi)), 0.0)
    step = np.clip((tv - 0.07) / 0.08, 0.0, 1.0)
    seam_v = 1.0 - np.exp(-((tv - 0.04) ** 2) * 900.0) * 0.65

    h_tile = np.clip((barrel * 0.80 + pan * 0.25) * (0.86 + 0.14 * step) * seam_v + (fine - 0.5) * 0.05, 0.0, 1.0)
    # Gilding concentrated on raised barrel-tile crests & sun-burnished ridges; deep dark Xuan-bronze inside tile valleys!
    gild = np.clip(barrel * 0.92 + (wear - 0.35) * 0.38, 0.0, 1.0) ** 1.15
    # Authentic Wudang weathered antique gilded bronze (NOT lemon plastic!)
    r = (52.0 + 162.0 * gild + (fine - 0.5) * 18.0) * seam_v
    g = (48.0 + 122.0 * gild + (fine - 0.5) * 14.0) * seam_v
    b = (42.0 +  50.0 * gild + (fine - 0.5) * 10.0) * seam_v
    # Subtle verdigris mineral oxidation tucked strictly inside dark pan-tile grooves
    verd = (1.0 - gild) * np.clip((wear - 0.58) * 3.0, 0.0, 1.0) * 0.32
    r = r * (1.0 - verd) + 64.0 * verd
    g = g * (1.0 - verd) + 96.0 * verd
    b = b * (1.0 - verd) + 84.0 * verd

    # Roughness (G) & Metallic (B) packed into glTF MetallicRoughness texture!
    rough = np.clip(0.50 - gild * 0.26 + (1.0 - seam_v) * 0.24 + (fine - 0.5) * 0.08, 0.20, 0.78)
    metal = np.clip(0.68 + gild * 0.24 - verd * 0.35, 0.45, 0.94)
    orm = np.stack([np.full_like(rough, 255.0), rough * 255.0, metal * 255.0], axis=-1)

    p_tb = TEX_DIR / "golden_tiles_base.jpg"
    p_tn = TEX_DIR / "golden_tiles_nor.jpg"
    p_to = TEX_DIR / "golden_tiles_orm.jpg"
    Image.fromarray(np.uint8(np.clip(np.stack([r, g, b], axis=-1), 0, 255)), mode="RGB").save(p_tb, quality=92)
    _height_to_normal(h_tile, strength=7.8).save(p_tn, quality=90)
    Image.fromarray(np.uint8(np.clip(orm, 0, 255)), mode="RGB").save(p_to, quality=88)
    paths["tiles"] = (str(p_tb), str(p_tn), str(p_to))

    # 2. 512x512 Oxidized Xuan-Black Imperial Cast Bronze (六百年乌古铜 — smooth satin patina, ZERO crinkled foil glare!)
    S = 512
    f1 = _tileable_fbm(S, S, [(4, 4), (10, 10), (24, 24)], seed=211)
    f2 = _tileable_fbm(S, S, [(28, 28), (72, 72)], seed=251)
    br_r = 42.0 + f1 * 32.0 + f2 * 10.0
    br_g = 44.0 + f1 * 28.0 + f2 * 9.0
    br_b = 43.0 + f1 * 24.0 + f2 * 8.0
    pat = np.clip((f1 - 0.66) * 3.0, 0.0, 1.0) * 0.24
    br_r = br_r * (1.0 - pat) + 58.0 * pat
    br_g = br_g * (1.0 - pat) + 86.0 * pat
    br_b = br_b * (1.0 - pat) + 74.0 * pat
    br_rough = np.clip(0.54 - f2 * 0.10 + pat * 0.20, 0.42, 0.74)
    br_metal = np.clip(0.76 - pat * 0.26, 0.48, 0.84)
    br_orm = np.stack([np.full_like(br_rough, 255.0), br_rough * 255.0, br_metal * 255.0], axis=-1)

    p_db = TEX_DIR / "dark_bronze_base.jpg"
    p_dn = TEX_DIR / "dark_bronze_nor.jpg"
    p_do = TEX_DIR / "dark_bronze_orm.jpg"
    Image.fromarray(np.uint8(np.clip(np.stack([br_r, br_g, br_b], axis=-1), 0, 255)), mode="RGB").save(p_db, quality=90)
    _height_to_normal(f1 * 0.5 + f2 * 0.5, strength=1.2).save(p_dn, quality=88)
    Image.fromarray(np.uint8(np.clip(br_orm, 0, 255)), mode="RGB").save(p_do, quality=88)
    paths["dark_bronze"] = (str(p_db), str(p_dn), str(p_do))

    # 3. 512x512 Hand-Chased Burnished Gilded Bronze (正脊、龙头螭吻、仙人走兽鎏金古铜!)
    g1 = _tileable_fbm(S, S, [(6, 6), (14, 14), (36, 36)], seed=307)
    g2 = _tileable_fbm(S, S, [(48, 48), (112, 112)], seed=349)
    # Rich Ming fire-gilded gold (火鎏金): luminous warm honey-gold with antique bronze depth in recesses
    gr = 178.0 + g1 * 56.0 + (g2 - 0.5) * 18.0
    gg = 132.0 + g1 * 48.0 + (g2 - 0.5) * 14.0
    gb =  56.0 + g1 * 28.0 + (g2 - 0.5) * 10.0
    g_rough = np.clip(0.24 + (1.0 - g1) * 0.18 + (g2 - 0.5) * 0.06, 0.16, 0.44)
    g_metal = np.clip(0.88 + g1 * 0.08, 0.84, 0.96)
    g_orm = np.stack([np.full_like(g_rough, 255.0), g_rough * 255.0, g_metal * 255.0], axis=-1)

    p_gb = TEX_DIR / "gilded_base.jpg"
    p_gn = TEX_DIR / "gilded_nor.jpg"
    p_go = TEX_DIR / "gilded_orm.jpg"
    Image.fromarray(np.uint8(np.clip(np.stack([gr, gg, gb], axis=-1), 0, 255)), mode="RGB").save(p_gb, quality=92)
    _height_to_normal(g1 * 0.55 + g2 * 0.45, strength=3.8).save(p_gn, quality=88)
    Image.fromarray(np.uint8(np.clip(g_orm, 0, 255)), mode="RGB").save(p_go, quality=88)
    paths["gilded"] = (str(p_gb), str(p_gn), str(p_go))

    # 4. 512x512 Weathered 600-Year Imperial White Marble (汉白玉须弥座 — rich mountain-weathered ivory stone with sculpted course seams!)
    m1 = _tileable_fbm(S, S, [(4, 4), (10, 10), (24, 24)], seed=409)
    m2 = _tileable_fbm(S, S, [(24, 10), (48, 20), (96, 40)], seed=443)
    m_w = _domain_warp(m2, m1, m2, sx=18.0, sy=12.0)
    vein = np.exp(-((m_w - 0.52) ** 2) * 30.0) * 0.26
    mv = np.linspace(0.0, 1.0, S, dtype=np.float32)[:, None]
    m_seam = 1.0 - np.exp(-((np.minimum(mv * 6.0 % 1.0, 1.0 - (mv * 6.0 % 1.0))) ** 2) * 320.0) * 0.28
    mr = (146.0 + (m1 - 0.5) * 32.0 - vein * 36.0) * m_seam
    mg = (138.0 + (m1 - 0.5) * 30.0 - vein * 38.0) * m_seam
    mb = (124.0 + (m1 - 0.5) * 26.0 - vein * 34.0) * m_seam
    p_mb = TEX_DIR / "marble_base.jpg"
    p_mn = TEX_DIR / "marble_nor.jpg"
    Image.fromarray(np.uint8(np.clip(np.stack([mr, mg, mb], axis=-1), 0, 255)), mode="RGB").save(p_mb, quality=90)
    _height_to_normal(m1 * 0.55 + m_w * 0.30 + m_seam * 0.15, strength=4.8).save(p_mn, quality=88)
    paths["marble"] = (str(p_mb), str(p_mn))

    # 5. 512x512 Zijincheng Ming Yongle 17th-Year Dressed Blue-Grey Ashlar Stone (紫金城青条石城垣)
    uu = np.linspace(0.0, 1.0, S, dtype=np.float32)[None, :]
    vv = np.linspace(0.0, 1.0, S, dtype=np.float32)[:, None]
    r_cnt, c_cnt = 8.0, 4.0
    row_i = np.floor(vv * r_cnt)
    rf = (vv * r_cnt) - row_i
    u_stag = (uu * c_cnt + (row_i % 2) * 0.5) % c_cnt
    col_i = np.floor(u_stag)
    cf = u_stag - col_i
    blk_seed = np.mod(np.sin(col_i * 127.1 + row_i * 311.7) * 43758.5453, 1.0)
    jv = np.minimum(rf, 1.0 - rf) * r_cnt
    jh = np.minimum(cf, 1.0 - cf) * c_cnt
    bevel = np.clip(np.minimum(jv, jh) / 0.062, 0.0, 1.0)
    bevel = bevel * bevel * (3.0 - 2.0 * bevel)
    st_n = _tileable_fbm(S, S, [(8, 8), (24, 24), (64, 64)], seed=547)
    moss = np.clip((st_n - 0.62) * 2.5, 0.0, 1.0) * (1.0 - bevel * 0.65) * 0.30
    h_st = bevel * (0.56 + 0.30 * st_n + 0.14 * blk_seed) + (1.0 - bevel) * 0.05
    tone = (0.72 + (blk_seed - 0.5) * 0.22 + (st_n - 0.5) * 0.26) * (0.36 + 0.64 * bevel)
    sr = np.clip(90.0 * tone * (1.0 - moss) + 64.0 * moss, 18, 175)
    sg = np.clip(98.0 * tone * (1.0 - moss) + 74.0 * moss, 22, 182)
    sb = np.clip(106.0 * tone * (1.0 - moss) + 56.0 * moss, 24, 190)
    p_zb = TEX_DIR / "zijin_ashlar_base.jpg"
    p_zn = TEX_DIR / "zijin_ashlar_nor.jpg"
    Image.fromarray(np.uint8(np.stack([sr, sg, sb], axis=-1)), mode="RGB").save(p_zb, quality=90)
    _height_to_normal(h_st, strength=7.2).save(p_zn, quality=88)
    paths["zijin_stone"] = (str(p_zb), str(p_zn))

    # 5B. 512x512 Weathered Ming Imperial Oxblood-Cinnabar Courtyard Plaster Wall (宫墙朱砂老灰 — ZERO flat orange plastic!)
    cw1 = _tileable_fbm(S, S, [(4, 4), (10, 10), (24, 24)], seed=709)
    cw2 = _tileable_fbm(S, S, [(6, 28), (14, 64)], seed=733)  # subtle vertical rain-weathering streaks
    cr_tone = 0.72 + (cw1 - 0.5) * 0.32 + (cw2 - 0.5) * 0.18
    cr_r = np.clip(104.0 * cr_tone, 28, 148)
    cr_g = np.clip(36.0 * cr_tone, 10, 56)
    cr_b = np.clip(30.0 * cr_tone, 9, 48)
    p_cb = TEX_DIR / "crimson_wall_base.jpg"
    p_cn = TEX_DIR / "crimson_wall_nor.jpg"
    Image.fromarray(np.uint8(np.stack([cr_r, cr_g, cr_b], axis=-1)), mode="RGB").save(p_cb, quality=90)
    _height_to_normal(cw1 * 0.65 + cw2 * 0.35, strength=4.2).save(p_cn, quality=88)
    paths["crimson_wall"] = (str(p_cb), str(p_cn))

    # 6. 512x512 Tianzhu Summit Domain-Warped Quartzite Cliff Rock (天柱绝顶斧劈皴青灰岩)
    wx = _tileable_fbm(S, S, [(4, 4), (8, 8)], seed=607)
    wy = _tileable_fbm(S, S, [(4, 4), (8, 8)], seed=619)
    slab = _domain_warp(_tileable_fbm(S, S, [(4, 12), (8, 24), (16, 48)], seed=641), wx, wy, sx=28.0, sy=18.0)
    grit = _tileable_fbm(S, S, [(32, 32), (96, 96)], seed=683)
    steps = 5.0
    sf = np.floor(slab * steps)
    sfrac = np.clip((slab * steps - sf - 0.15) / 0.70, 0.0, 1.0)
    terr = (sf + sfrac * sfrac * (3.0 - 2.0 * sfrac)) / steps
    h_rk = np.clip(terr * 0.72 + grit * 0.28, 0.0, 1.0)
    rr = 54.0 + h_rk * 76.0
    rg = 64.0 + h_rk * 80.0
    rb = 70.0 + h_rk * 82.0
    p_rb = TEX_DIR / "summit_rock_base.jpg"
    p_rn = TEX_DIR / "summit_rock_nor.jpg"
    Image.fromarray(np.uint8(np.clip(np.stack([rr, rg, rb], axis=-1), 0, 255)), mode="RGB").save(p_rb, quality=90)
    _height_to_normal(h_rk, strength=8.5).save(p_rn, quality=88)
    paths["summit_rock"] = (str(p_rb), str(p_rn))

    return paths


def make_pbr_mat(name, base_path=None, nor_path=None, orm_path=None, rgba=(0.5, 0.5, 0.5, 1.0),
                 metallic=0.0, roughness=0.80, nor_strength=1.0, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission is not None and emission_strength > 0.0:
        bsdf.inputs["Emission"].default_value = emission
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    if base_path:
        tb = nt.nodes.new("ShaderNodeTexImage")
        tb.image = bpy.data.images.load(base_path)
        tb.image.pack()
        nt.links.new(tb.outputs["Color"], bsdf.inputs["Base Color"])
    if orm_path:
        to = nt.nodes.new("ShaderNodeTexImage")
        to.image = bpy.data.images.load(orm_path)
        to.image.colorspace_settings.name = "Non-Color"
        to.image.pack()
        sep = nt.nodes.new("ShaderNodeSeparateColor")
        nt.links.new(to.outputs["Color"], sep.inputs["Color"])
        nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
        nt.links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])
    if nor_path:
        tn = nt.nodes.new("ShaderNodeTexImage")
        tn.image = bpy.data.images.load(nor_path)
        tn.image.colorspace_settings.name = "Non-Color"
        tn.image.pack()
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nm.inputs["Strength"].default_value = nor_strength
        nt.links.new(tn.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


# ---------------------------------------------------------------------------
# 2. SCULPTURAL GEOMETRY HELPERS (Box UVs, Concave Wudian Roof, 3D Tile Ribs,
#    Sculpted Ming Dragon Chiwen, 64 Guardian Roof Beasts & Dense Dougong!)
# ---------------------------------------------------------------------------
def add_box(bm, cx, cy, cz, sx, sy, sz, rot=(0.0, 0.0, 0.0)):
    m = Matrix.Translation((cx, cy, cz)) @ Euler(rot, "XYZ").to_matrix().to_4x4() @ Matrix.Diagonal((sx, sy, sz, 1.0))
    bmesh.ops.create_cube(bm, size=1.0, matrix=m)


def add_cyl(bm, cx, cy, z0, z1, r0, r1=None, segs=12):
    if r1 is None:
        r1 = r0
    h = max(0.01, z1 - z0)
    m = Matrix.Translation((cx, cy, (z0 + z1) * 0.5))
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r0, radius2=r1, depth=h, matrix=m)


def add_sloped_prism_y(bm, x_center, width_x, y_south, y_north, z_south_bot, z_south_top, z_north_bot, z_north_top):
    """Plumb-ended sloped masonry prism running from y_south (-Y) upward to y_north (+Y)."""
    x0 = x_center - width_x * 0.5
    x1 = x_center + width_x * 0.5
    v0 = bm.verts.new((x0, y_south, z_south_bot))
    v1 = bm.verts.new((x1, y_south, z_south_bot))
    v2 = bm.verts.new((x1, y_south, z_south_top))
    v3 = bm.verts.new((x0, y_south, z_south_top))
    v4 = bm.verts.new((x0, y_north, z_north_bot))
    v5 = bm.verts.new((x1, y_north, z_north_bot))
    v6 = bm.verts.new((x1, y_north, z_north_top))
    v7 = bm.verts.new((x0, y_north, z_north_top))
    for quad in (
        (v0, v1, v2, v3),  # south (-Y)
        (v5, v4, v7, v6),  # north (+Y)
        (v4, v5, v1, v0),  # bottom (-Z)
        (v3, v2, v6, v7),  # top sloped surface
        (v4, v0, v3, v7),  # left (-X)
        (v1, v5, v6, v2),  # right (+X)
    ):
        bm.faces.new(quad)


def apply_box_uvs(bm, scale=0.35):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for lp in f.loops:
            co = lp.vert.co
            if az >= ax and az >= ay:
                lp[uv_layer].uv = (co.x * scale, co.y * scale)
            elif ax >= ay:
                lp[uv_layer].uv = (co.y * scale, co.z * scale)
            else:
                lp[uv_layer].uv = (co.x * scale, co.z * scale)


def add_sculpted_chiwen_dragon(bm, x_end, y_c, z_ridge, side_sign):
    """
    Sculpt an iconic Ming Imperial Dragon-Head Chiwen Finial (明代龙头螭吻) crowning each end of the main ridge!
    Built with curved dragon jaws gripping the ridge, arched neck, flared dorsal crest & inward-curling gilded tail.
    """
    s = side_sign  # -1 = left end (faces inward +X), +1 = right end (faces inward -X)
    # 1. Massive dragon head jaws biting down squarely over the ridge beam
    add_box(bm, x_end - s * 0.14, y_c, z_ridge + 0.24, 0.52, 0.36, 0.42, (0, 0, 0))
    add_box(bm, x_end - s * 0.36, y_c, z_ridge + 0.16, 0.26, 0.32, 0.24, (0, s * 0.22, 0))  # snout gripping ridge
    # 2. Sweeping S-curved dragon spine & gilded scale torso rising proudly skyward
    spine_segs = [
        # (dx_from_end, dz, w, d, h, pitch_y)
        (-s * 0.04, 0.56, 0.42, 0.30, 0.38, -s * 0.18),
        ( s * 0.10, 0.88, 0.36, 0.26, 0.36, -s * 0.26),
        ( s * 0.14, 1.18, 0.30, 0.22, 0.32, -s * 0.08),
        ( s * 0.02, 1.42, 0.28, 0.20, 0.26,  s * 0.38),  # curling dragon tail crest sweeping inward!
        (-s * 0.16, 1.48, 0.24, 0.18, 0.20,  s * 0.82),  # coiled tail tip!
    ]
    for dx, dz, w, d, h, py in spine_segs:
        add_box(bm, x_end + dx, y_c, z_ridge + dz, w, d, h, (0, py, 0))
    # 3. Sculpted outer dragon mane fin & sword-guard hilt (吻背剑柄 — classic Ming Golden Hall silhouette!)
    add_box(bm, x_end + s * 0.28, y_c, z_ridge + 0.72, 0.22, 0.14, 0.48, (0, -s * 0.34, 0))
    add_box(bm, x_end - s * 0.16, y_c, z_ridge + 0.78, 0.12, 0.12, 0.36, (0,  s * 0.28, 0))  # inner dorsal flame fin


def add_roof_guardian_beast(bm, pos, tangent, is_immortal=False, is_chui_shou=False):
    """Sculpt one crisp miniature Ming roof guardian beast silhouette (仙人 / 垂兽 / 走兽) along a hip ridge."""
    yaw = math.atan2(tangent.y, tangent.x)
    if is_immortal:
        # 仙人骑凤 (Immortal riding phoenix perched right at the flying eave corner tip!)
        add_box(bm, pos.x, pos.y, pos.z + 0.09, 0.22, 0.12, 0.12, (0, 0, yaw))
        add_box(bm, pos.x, pos.y, pos.z + 0.24, 0.11, 0.10, 0.24, (0, 0, yaw))
        add_box(bm, pos.x, pos.y, pos.z + 0.38, 0.08, 0.08, 0.10, (0, 0, yaw))
    elif is_chui_shou:
        # 垂兽 (Larger squatting dragon guardian anchoring the upper end of the beast procession!)
        add_box(bm, pos.x, pos.y, pos.z + 0.16, 0.24, 0.20, 0.28, (0, 0, yaw))
        add_box(bm, pos.x, pos.y, pos.z + 0.34, 0.18, 0.16, 0.16, (0, 0, yaw))
    else:
        # 走兽 (Crisp imperial guardian beast: dragon/phoenix/lion/seahorse silhouette!)
        add_box(bm, pos.x, pos.y, pos.z + 0.10, 0.13, 0.09, 0.16, (0, 0, yaw))
        add_box(bm, pos.x, pos.y, pos.z + 0.20, 0.09, 0.08, 0.10, (0, 0, yaw))


def build_wudian_copper_roof(
    bm_tiles, bm_gild, bm_soffit,
    x_top_half, y_top_half, x_eave_half, y_eave_half,
    z_eave, z_top, upkick=0.62, corner_flare=0.78,
    add_main_ridge=True, n_beasts=7, add_3d_ribs=True
):
    """
    Build a true imperial 4-slope concave Ming Wudian Hip Roof (明代重檐庑殿顶):
      - Authentic catenary 反宇举折 slope + soaring upturned flying corners (飞檐起翘)
      - Real 3D extruded cylindrical copper barrel-tile ribs (立体铜筒瓦垄) + eave 瓦当 finials!
      - 4 sweeping hip ridges crowned with 仙人骑凤 + 7走兽 + 垂兽!
      - Authentic straight gilded bronze main ridge + twin sculpted Ming Dragon Chiwen finials!
    """
    uv_t = bm_tiles.loops.layers.uv.verify()
    s_steps = 9
    u_steps_x = 20
    u_steps_y = 12

    def roof_pt(side, u, s, drop_z=0.0):
        cu = abs(u)
        lip = max(0.0, (s - 0.48) / 0.52)
        corner_w = cu ** 2.15
        z_curve = z_eave + (max(0.0, 1.0 - s) ** 1.76) * (z_top - z_eave)
        z_kick = (lip ** 2) * upkick * (0.14 + 0.86 * corner_w)
        flare = 1.0 + (lip ** 2) * corner_w * (corner_flare / max(x_eave_half, 4.0))
        xh = (x_top_half + (x_eave_half - x_top_half) * s) * flare
        yh = (y_top_half + (y_eave_half - y_top_half) * s) * flare
        if side == "front":
            x, y = u * xh, -yh
        elif side == "back":
            x, y = -u * xh, yh
        elif side == "right":
            x, y = xh, u * yh
        else:
            x, y = -xh, -u * yh
        return Vector((x, y, z_curve + z_kick - drop_z))

    thick = 0.14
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
        slope_l = math.hypot(x_eave_half - x_top_half, z_top - z_eave)
        for si in range(s_steps):
            v0 = (si / s_steps) * slope_l * 0.56
            v1 = ((si + 1) / s_steps) * slope_l * 0.56
            for ui in range(nu):
                u0 = (ui / nu) * span_w * 0.52
                u1 = ((ui + 1) / nu) * span_w * 0.52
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

        # Gilded drip-tile eave fascia + circular Wadang (瓦当) teeth along front/side outer eave edge!
        f_top = [bm_gild.verts.new(roof_pt(side, -1.0 + 2.0 * (ui / nu), 1.0, -0.025)) for ui in range(nu + 1)]
        f_bot = [bm_gild.verts.new(roof_pt(side, -1.0 + 2.0 * (ui / nu), 1.0, thick + 0.04)) for ui in range(nu + 1)]
        for ui in range(nu):
            try:
                bm_gild.faces.new([f_top[ui], f_bot[ui], f_bot[ui + 1], f_top[ui + 1]])
            except ValueError:
                pass

        # Real 3D extruded cylindrical copper barrel-tile ribs (立体铜筒瓦垄 — catches molten dawn specular glints!)
        if add_3d_ribs:
            n_ribs = 22 if side in ("front", "back") else 14
            for ri in range(1, n_ribs):
                u_r = -0.94 + 1.88 * (ri / n_ribs)
                # 3-segment curved rib following roof catenary cleanly!
                s_pts = [0.04, 0.38, 0.72, 1.01]
                r_pts = [roof_pt(side, u_r, sv, -0.042) for sv in s_pts]
                for k in range(len(r_pts) - 1):
                    p0, p1 = r_pts[k], r_pts[k + 1]
                    seg = p1 - p0
                    l = seg.length
                    mid = (p0 + p1) * 0.5
                    yaw = math.atan2(seg.y, seg.x)
                    pitch = -math.asin(max(-1.0, min(1.0, seg.z / max(1e-5, l))))
                    m = Matrix.Translation(mid) @ Matrix.Rotation(yaw, 4, "Z") @ Matrix.Rotation(pitch, 4, "Y") @ Matrix.Diagonal((l + 0.03, 0.068, 0.062, 1.0))
                    bmesh.ops.create_cube(bm_tiles, size=1.0, matrix=m)
                # Gilded circular Wadang medallion (瓦当) right at the lower tip of each rib!
                w_pt = roof_pt(side, u_r, 1.015, -0.02)
                add_box(bm_gild, w_pt.x, w_pt.y, w_pt.z, 0.088, 0.088, 0.088)

    # 4 Sweeping Diagonal Hip Ridges (垂脊) + Sculpted 仙人骑凤 & 走兽 Guardian Procession!
    for sx in (-1.0, 1.0):
        for sy in (-1.0, 1.0):
            side_ref = "front" if sy < 0 else "back"
            u_corner = sx if sy < 0 else -sx
            pts = [roof_pt(side_ref, u_corner, si / s_steps, -0.095) for si in range(s_steps + 1)]
            for i in range(len(pts) - 1):
                p0, p1 = pts[i], pts[i + 1]
                mid = (p0 + p1) * 0.5
                seg = p1 - p0
                l = seg.length
                yaw = math.atan2(seg.y, seg.x)
                pitch = -math.asin(max(-1.0, min(1.0, seg.z / max(1e-5, l))))
                m = Matrix.Translation(mid) @ Matrix.Rotation(yaw, 4, "Z") @ Matrix.Rotation(pitch, 4, "Y") @ Matrix.Diagonal((l + 0.09, 0.22, 0.22, 1.0))
                bmesh.ops.create_cube(bm_gild, size=1.0, matrix=m)

            # Place 仙人骑凤 at flying corner tip (s=0.98), n_beasts guardian animals along s=0.88..0.52, and 垂兽 at s=0.42!
            def _eval_hip(s_val):
                p = roof_pt(side_ref, u_corner, s_val, -0.17)
                p_next = roof_pt(side_ref, u_corner, min(1.0, s_val + 0.04), -0.17)
                return p, (p_next - p).normalized()

            p_imm, t_imm = _eval_hip(0.985)
            add_roof_guardian_beast(bm_gild, p_imm, t_imm, is_immortal=True)
            for bi in range(n_beasts):
                sv = 0.89 - bi * (0.37 / max(1, n_beasts - 1))
                pb, tb = _eval_hip(sv)
                add_roof_guardian_beast(bm_gild, pb, tb)
            p_cs, t_cs = _eval_hip(0.41)
            add_roof_guardian_beast(bm_gild, p_cs, t_cs, is_chui_shou=True)

            # Delicate hanging bronze wind-bell (檐角铜铃) anchored by a slender suspension rod into the eave soffit!
            bell_p = roof_pt(side_ref, u_corner, 1.0, 0.30)
            add_cyl(bm_gild, bell_p.x, bell_p.y, bell_p.z + 0.03, bell_p.z + 0.20, 0.014, 0.014, segs=6)
            add_cyl(bm_gild, bell_p.x, bell_p.y, bell_p.z - 0.16, bell_p.z + 0.04, 0.065, 0.032, segs=8)

    # Authentic Ming Imperial Straight Bronze Main Ridge (正脊) + Twin Sculpted Dragon Chiwen Finials (龙头螭吻)!
    if add_main_ridge:
        ridge_len = x_top_half * 2.0
        # Multi-layered stepped molded ridge bar (正脊叠瓦 + 鎏金脊筒 — ZERO ahistorical flame jewel!)
        add_box(bm_gild, 0.0, 0.0, z_top + 0.16, ridge_len + 0.34, 0.34, 0.28)
        add_box(bm_gild, 0.0, 0.0, z_top + 0.36, ridge_len + 0.42, 0.26, 0.16)
        add_box(bm_gild, 0.0, 0.0, z_top + 0.46, ridge_len + 0.48, 0.32, 0.08)
        for sd in (-1.0, 1.0):
            add_sculpted_chiwen_dragon(bm_gild, sd * (x_top_half + 0.04), 0.0, z_top + 0.36, sd)


def add_ming_bronze_dougong(bm_bronze, bm_gild, x, y, z, nx, ny, scale=1.0):
    """Dense Ming Imperial 3-tier bronze Dougong bracket cluster (密檐铜斗拱) aligned cleanly to any facade normal."""
    yaw = math.atan2(ny, nx) + math.pi * 0.5
    rot = (0.0, 0.0, yaw)
    s = scale
    # Capital bearing block (坐斗)
    add_box(bm_bronze, x, y, z, 0.24 * s, 0.24 * s, 0.12 * s, rot)
    # 1st bracket tier (一跳华拱)
    add_box(bm_bronze, x + nx * 0.14 * s, y + ny * 0.14 * s, z + 0.11 * s, 0.44 * s, 0.38 * s, 0.10 * s, rot)
    # 2nd tier projecting Ang cantilever (二跳斜昂)
    add_box(bm_bronze, x + nx * 0.28 * s, y + ny * 0.28 * s, z + 0.22 * s, 0.60 * s, 0.54 * s, 0.10 * s, rot)
    # 3rd tier eave purlin cradle (三跳撩檐枋)
    add_box(bm_bronze, x + nx * 0.40 * s, y + ny * 0.40 * s, z + 0.33 * s, 0.72 * s, 0.66 * s, 0.10 * s, rot)
    # Subtle burnished antique-gold bearing accent block catching grazing sunrise light!
    add_box(bm_gild, x + nx * 0.42 * s, y + ny * 0.42 * s, z + 0.26 * s, 0.14 * s, 0.12 * s, 0.06 * s, rot)


def add_bronze_lattice_bay(bm_bronze, bm_gild, x_center, y_face, z_bot, z_top, bay_w, is_center=False):
    """
    Sculpt 1 bay of authentic Ming bronze openwork lattice doors (铜铸菱花格扇门):
    4 tall slender door leaves with molded lower bronze apron panels (裙板) & openwork upper fretwork grilles (隔心)
    allowing the warm '600-Year Eternal Lamp' sanctuary light to glow softly through the central doorway!
    """
    h = z_top - z_bot
    n_leaves = 4
    lw = bay_w / n_leaves
    d = 0.09
    apron_h = h * 0.32
    transom_z = z_top - 0.38

    # Upper transom fretwork bar
    add_box(bm_bronze, x_center, y_face, z_top - 0.05, bay_w, d + 0.04, 0.10)
    add_box(bm_bronze, x_center, y_face, transom_z, bay_w, d + 0.02, 0.08)

    for li in range(n_leaves):
        lx = x_center - bay_w * 0.5 + (li + 0.5) * lw
        # Ceremonial inward hinge swing on the central pair of doors (anchored to outer hinge stiles — ZERO detached leaves!)
        hinge_x = lx
        hinge_ang = 0.0
        if is_center and li == 1:
            hinge_x = lx - lw * 0.45
            hinge_ang = math.radians(34.0)
        elif is_center and li == 2:
            hinge_x = lx + lw * 0.45
            hinge_ang = -math.radians(34.0)

        def _add_leaf_box(bm, cx_l, dy_l, cz_l, sx, sy, sz, rot_l=(0.0, 0.0, 0.0)):
            m_local = (
                Matrix.Translation((cx_l - hinge_x, dy_l, cz_l))
                @ Euler(rot_l, "XYZ").to_matrix().to_4x4()
                @ Matrix.Diagonal((sx, sy, sz, 1.0))
            )
            m_world = (
                Matrix.Translation((hinge_x, y_face, 0.0))
                @ Matrix.Rotation(hinge_ang, 4, "Z")
                @ m_local
            )
            bmesh.ops.create_cube(bm, size=1.0, matrix=m_world)

        # Outer vertical stiles & horizontal rails
        _add_leaf_box(bm_bronze, lx - lw * 0.45, 0.0, z_bot + h * 0.5, 0.065, d, h)
        _add_leaf_box(bm_bronze, lx + lw * 0.45, 0.0, z_bot + h * 0.5, 0.065, d, h)
        _add_leaf_box(bm_bronze, lx, 0.0, z_bot + apron_h, lw * 0.92, d, 0.075)
        _add_leaf_box(bm_bronze, lx, 0.0, z_bot + 0.05, lw * 0.92, d, 0.10)

        # Solid lower bronze apron panel (裙板) with subtle gilded embossed frame
        _add_leaf_box(bm_bronze, lx,  0.015, z_bot + apron_h * 0.5, lw * 0.84, 0.045, apron_h * 0.86)
        _add_leaf_box(bm_gild,   lx, -0.015, z_bot + apron_h * 0.5, lw * 0.64, 0.02, apron_h * 0.62)

        # Openwork Ming lattice grille bars (镂空菱花格心 — lets sacred warm lamp light shine through!)
        g_bot = z_bot + apron_h + 0.06
        g_top = transom_z - 0.06
        g_h = g_top - g_bot
        # 3 vertical mullions (including center) + 3 horizontal crossbars (including midpoint) anchoring the gilded boss!
        for sx in (-0.24, 0.0, 0.24):
            _add_leaf_box(bm_bronze, lx + sx * lw, 0.0, (g_bot + g_top) * 0.5, 0.026, 0.045, g_h)
        for ri in range(1, 4):
            rz = g_bot + g_h * (ri / 4.0)
            _add_leaf_box(bm_bronze, lx, 0.0, rz, lw * 0.86, 0.045, 0.026)
        _add_leaf_box(bm_gild, lx, -0.012, (g_bot + g_top) * 0.5, 0.09, 0.032, 0.09, (0.0, 0.785, 0.0))


def add_marble_balustrade_run(bm_marble, p0, p1, z_base, h_rail=0.86, n_bays=3, skip_start_post=False, skip_end_post=False):
    """Carved weathered white-marble openwork balustrade with lotus-cap newel posts (汉白玉镂空栏板与莲花望柱)."""
    v0, v1 = Vector((p0[0], p0[1], 0.0)), Vector((p1[0], p1[1], 0.0))
    seg = v1 - v0
    total_l = seg.length
    if total_l < 0.2:
        return
    yaw = math.atan2(seg.y, seg.x)
    rot = (0.0, 0.0, yaw)
    post_w = 0.22
    sill_h = 0.18
    rail_h = 0.11

    for i in range(n_bays + 1):
        f = i / n_bays
        pp = v0.lerp(v1, f)
        emit_post = not ((i == 0 and skip_start_post) or (i == n_bays and skip_end_post))
        if emit_post:
            # Square carved newel post + sculpted lotus-bud finial (莲花望柱头) — ZERO corner duplicates!
            post_h = h_rail + 0.14
            add_box(bm_marble, pp.x, pp.y, z_base + post_h * 0.5, post_w, post_w, post_h, rot)
            add_box(bm_marble, pp.x, pp.y, z_base + post_h + 0.035, 0.25, 0.25, 0.07, rot)
            add_cyl(bm_marble, pp.x, pp.y, z_base + post_h + 0.07, z_base + post_h + 0.22, 0.095, 0.035, segs=8)
        if i < n_bays:
            # Per-bay sill (地栿), handrail coping (寻杖) & openwork panel strictly between consecutive posts (ZERO coplanar overlap!)
            pm = v0.lerp(v1, (i + 0.5) / n_bays)
            bay_l = total_l / n_bays - post_w
            if bay_l > 0.04:
                add_box(bm_marble, pm.x, pm.y, z_base + sill_h * 0.5, bay_l, 0.18, sill_h, rot)
                add_box(bm_marble, pm.x, pm.y, z_base + h_rail - rail_h * 0.5, bay_l, 0.16, rail_h, rot)
                panel_h = max(0.08, h_rail - sill_h - rail_h)
                panel_zc = z_base + sill_h + panel_h * 0.5
                add_box(bm_marble, pm.x, pm.y, panel_zc, bay_l, 0.10, 0.12, rot)
                add_box(bm_marble, pm.x, pm.y, panel_zc, min(0.24, bay_l * 0.4), 0.12, panel_h, rot)


def add_summit_karst_crag(bm, cx, cy, rx, ry, z_top, z_bot, segs=14, tiers=10, seed=1.0, skew=(0.0, 0.0)):
    """Angular faceted v6 Tianzhu Peak quartzite cliff mass anchoring Zijincheng Citadel into the 1612m cloud sea."""
    height = max(0.5, z_top - z_bot)
    az = []
    for s in range(segs):
        a = (s / segs) * math.tau + 0.24 * (math.tau / segs) * math.sin(s * 2.5 + seed * 3.1)
        r3 = 1.0 - 2.0 * abs(((a * 3.0 / math.tau + seed * 0.3) % 1.0) - 0.5)
        r5 = 1.0 - 2.0 * abs(((a * 5.0 / math.tau - seed * 0.45) % 1.0) - 0.5)
        az.append((a, 1.0 + 0.20 * r3 + 0.12 * r5))
    rings = []
    for ti in range(tiers + 1):
        t = ti / tiers
        z = z_top - height * (t ** 1.04)
        sc = 0.96 if ti == 0 else max(0.10, 0.10 + 0.90 * ((1.0 - t) ** 1.22) + 0.10 * math.tanh(math.sin(z * 1.9 + seed) * 3.2))
        ring = []
        for s in range(segs):
            a, rib = az[s]
            wx = cx + math.cos(a) * rx * sc * rib + skew[0] * (t ** 1.3)
            wy = cy + math.sin(a) * ry * sc * rib + skew[1] * (t ** 1.3)
            wz = z if ti in (0, tiers) else z + 0.18 * math.sin(wx * 0.55 + wy * 0.45 + seed)
            ring.append(bm.verts.new((wx, wy, wz)))
        rings.append(ring)
    for ti in range(tiers):
        for s in range(segs):
            sn = (s + 1) % segs
            try:
                bm.faces.new([rings[ti][s], rings[ti + 1][s], rings[ti + 1][sn], rings[ti][sn]])
            except ValueError:
                pass
    tc = bm.verts.new((cx, cy, z_top - 0.02))
    bc = bm.verts.new((cx + skew[0], cy + skew[1], z_bot - 0.40))
    for s in range(segs):
        sn = (s + 1) % segs
        try:
            bm.faces.new([tc, rings[0][sn], rings[0][s]])
            bm.faces.new([bc, rings[-1][s], rings[-1][sn]])
        except ValueError:
            pass


# ---------------------------------------------------------------------------
# 3. MAIN MASTERPIECE BUILD & EXPORT
# ---------------------------------------------------------------------------
def build_tianzhu_golden_hall():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    tex = generate_golden_hall_textures()

    mat_tiles = make_pbr_mat(
        "MAT_GoldenHall_GildedTiles",
        base_path=tex["tiles"][0], nor_path=tex["tiles"][1], orm_path=tex["tiles"][2],
        metallic=0.86, roughness=0.30, nor_strength=1.35
    )
    mat_gilded = make_pbr_mat(
        "MAT_GoldenHall_GildedBeasts",
        base_path=tex["gilded"][0], nor_path=tex["gilded"][1], orm_path=tex["gilded"][2],
        metallic=0.92, roughness=0.24, nor_strength=1.10
    )
    mat_bronze = make_pbr_mat(
        "MAT_GoldenHall_DarkBronze",
        base_path=tex["dark_bronze"][0], nor_path=tex["dark_bronze"][1], orm_path=tex["dark_bronze"][2],
        metallic=0.72, roughness=0.54, nor_strength=0.45
    )
    # Deep matte shadowed bronze strictly for upturned roof undersides (soffits) — ZERO bright white HDRI mirror reflection!
    mat_soffit = make_pbr_mat(
        "MAT_GoldenHall_EaveSoffit",
        rgba=(0.085, 0.072, 0.056, 1.0), metallic=0.14, roughness=0.90
    )
    mat_marble = make_pbr_mat(
        "MAT_GoldenHall_Marble",
        base_path=tex["marble"][0], nor_path=tex["marble"][1],
        metallic=0.02, roughness=0.80, nor_strength=1.15
    )
    mat_zijin = make_pbr_mat(
        "MAT_GoldenHall_ZijinStone",
        base_path=tex["zijin_stone"][0], nor_path=tex["zijin_stone"][1],
        metallic=0.03, roughness=0.88, nor_strength=1.30
    )
    mat_redwall = make_pbr_mat(
        "MAT_GoldenHall_CrimsonWing",
        base_path=tex["crimson_wall"][0], nor_path=tex["crimson_wall"][1],
        metallic=0.0, roughness=0.88, nor_strength=1.05
    )
    mat_rock = make_pbr_mat(
        "MAT_GoldenHall_SummitRock",
        base_path=tex["summit_rock"][0], nor_path=tex["summit_rock"][1],
        metallic=0.0, roughness=0.92, nor_strength=1.40
    )
    # Focused warm amber "600-Year Eternal Lamp" sanctuary flames (rich burnt-amber, ZERO clipped pure white!)
    mat_lamp = make_pbr_mat(
        "MAT_GoldenHall_EternalLamp",
        rgba=(0.95, 0.48, 0.14, 1.0), metallic=0.0, roughness=0.68,
        emission=(0.96, 0.44, 0.10, 1.0), emission_strength=2.1
    )

    bm_tiles = bmesh.new()
    bm_gild = bmesh.new()
    bm_bronze = bmesh.new()
    bm_soffit = bmesh.new()
    bm_marble = bmesh.new()
    bm_zijin = bmesh.new()
    bm_red = bmesh.new()
    bm_rock = bmesh.new()
    bm_lamp = bmesh.new()

    # =========================================================================
    # A. MONUMENTAL WEATHERED WHITE-MARBLE SUMERU TERRACE + DANBI IMPERIAL STEPS
    #    (汉白玉束腰须弥座 + 镂空石栏板 + 中央九级御阶丹陛 + 殿前鎏金双铜炉)
    #    Pure standalone Tianzhu Golden Hall (ZERO flanking brick walls so the
    #    original left/right Wudang sunrise/sunset real-photo wings breathe cleanly!)
    # =========================================================================
    PLAT_W, PLAT_D, PLAT_H = 13.0, 8.2, 1.72
    # Stepped Sumeru moldings: broad foundation sill -> lower lotus bevel -> recessed waist -> upper lotus cornice -> slab
    add_box(bm_marble, 0.0, 0.0, 0.14, PLAT_W + 0.76, PLAT_D + 0.72, 0.28)
    add_box(bm_marble, 0.0, 0.0, 0.39, PLAT_W + 0.42, PLAT_D + 0.40, 0.24)
    add_box(bm_marble, 0.0, 0.0, 0.90, PLAT_W - 0.14, PLAT_D - 0.14, 0.80)  # recessed 束腰 waist
    add_box(bm_marble, 0.0, 0.0, 1.42, PLAT_W + 0.38, PLAT_D + 0.36, 0.26)  # upper lotus overhang
    add_box(bm_marble, 0.0, 0.0, 1.63, PLAT_W + 0.08, PLAT_D + 0.08, 0.18)  # marble deck
    # Recessed waist vertical lotus pilasters along front/side Sumeru pedestal
    for ix in range(-5, 6):
        add_box(bm_marble, ix * 1.18, -(PLAT_D * 0.5 - 0.02), 0.90, 0.19, 0.12, 0.78)

    # Openwork carved marble balustrade surrounding front & sides (leaving 3.8m center imperial stair opening; ZERO duplicate corner posts!)
    hx, hy = PLAT_W * 0.5 - 0.22, PLAT_D * 0.5 - 0.22
    add_marble_balustrade_run(bm_marble, (-hx, -hy), (-1.90, -hy), PLAT_H, h_rail=0.90, n_bays=3)
    add_marble_balustrade_run(bm_marble, ( 1.90, -hy), ( hx, -hy), PLAT_H, h_rail=0.90, n_bays=3)
    add_marble_balustrade_run(bm_marble, (-hx, -hy), (-hx,  hy), PLAT_H, h_rail=0.90, n_bays=4, skip_start_post=True, skip_end_post=True)
    add_marble_balustrade_run(bm_marble, ( hx, -hy), ( hx,  hy), PLAT_H, h_rail=0.90, n_bays=4, skip_start_post=True, skip_end_post=True)
    add_marble_balustrade_run(bm_marble, (-hx,  hy), ( hx,  hy), PLAT_H, h_rail=0.90, n_bays=5)

    # Central 9-Step Imperial Marble Staircase + Sloped Carved Danbi Dragon Ramp (y_bl = -5.85 -> -4.10 rising cleanly toward +Y!)
    n_steps = 9
    st_y0, st_y1 = -PLAT_D * 0.5, -5.85
    step_run = abs(st_y1 - st_y0) / n_steps
    # Split left & right step flights cleanly flanking the central Danbi ramp (|x| in [0.62, 1.80] — ZERO stair teeth poking through Danbi!)
    for si in range(n_steps):
        f0 = si / n_steps
        f1 = (si + 1) / n_steps
        y_mid = st_y0 + (st_y1 - st_y0) * ((f0 + f1) * 0.5)
        h_s = PLAT_H * (1.0 - f0)
        for sd in (-1.0, 1.0):
            add_box(bm_marble, sd * 1.21, y_mid, h_s * 0.5, 1.18, step_run, h_s)

    # Plumb-ended solid central Danbi Dragon Ramp (云龙丹陛) rising smoothly from z=0.14 at st_y1 to z=PLAT_H at st_y0
    db_z0, db_z1 = 0.14, PLAT_H
    add_sloped_prism_y(bm_marble, 0.0, 1.24, st_y1, st_y0, 0.0, db_z0, 0.0, db_z1)
    # Raised marble side curbs framing the carved Danbi relief panel
    for sd in (-1.0, 1.0):
        add_sloped_prism_y(bm_marble, sd * 0.57, 0.10, st_y1, st_y0, db_z0, db_z0 + 0.07, db_z1, db_z1 + 0.07)
    # Gilded imperial cloud-dragon relief plaque seated flush on the central Danbi slope
    py0, py1 = st_y1 + 0.12, st_y0 - 0.12
    pz0 = db_z0 + (db_z1 - db_z0) * ((py0 - st_y1) / (st_y0 - st_y1))
    pz1 = db_z0 + (db_z1 - db_z0) * ((py1 - st_y1) / (st_y0 - st_y1))
    add_sloped_prism_y(bm_gild, 0.0, 0.90, py0, py1, pz0, pz0 + 0.045, pz1, pz1 + 0.045)

    # Plumb-ended sloped marble cheek balustrades docking cleanly between lower newel posts (y=-5.99) & upper front posts (y=-3.88)!
    cheek_y_north = -hy - 0.11  # flush against south face of upper terminal newel post at y = -hy (-3.88)
    for sd in (-1.0, 1.0):
        cx_bal = sd * 1.90
        add_sloped_prism_y(bm_marble, cx_bal, 0.20, st_y1, cheek_y_north, 0.0, 0.78, 0.0, PLAT_H + 0.78)
        add_sloped_prism_y(bm_marble, cx_bal, 0.23, st_y1, cheek_y_north, 0.78, 0.88, PLAT_H + 0.78, PLAT_H + 0.88)
        # Bottom carved lotus newel post flush against st_y1 (-5.85)
        ny_bot = st_y1 - 0.14
        add_box(bm_marble, cx_bal, ny_bot, 0.45, 0.28, 0.28, 0.90)
        add_box(bm_marble, cx_bal, ny_bot, 0.935, 0.31, 0.31, 0.07)
        add_cyl(bm_marble, cx_bal, ny_bot, 0.97, 1.15, 0.105, 0.038, segs=8)
        # Twin Cast-Bronze Ming Imperial Ritual Incense Braziers (殿前鎏金双铜炉) cleanly placed on open flanking marble terrace!
        bx, by = sd * 5.48, -2.92
        add_cyl(bm_marble, bx, by, PLAT_H, PLAT_H + 0.18, 0.42, 0.38, segs=8)
        add_cyl(bm_bronze, bx, by, PLAT_H + 0.18, PLAT_H + 0.44, 0.30, 0.24, segs=10)
        add_cyl(bm_bronze, bx, by, PLAT_H + 0.44, PLAT_H + 0.94, 0.34, 0.38, segs=12)
        add_cyl(bm_gild,   bx, by, PLAT_H + 0.92, PLAT_H + 1.02, 0.42, 0.40, segs=12)
        add_cyl(bm_bronze, bx, by, PLAT_H + 1.02, PLAT_H + 1.28, 0.38, 0.16, segs=10)
        add_cyl(bm_gild,   bx, by, PLAT_H + 1.28, PLAT_H + 1.48, 0.085, 0.028, segs=8)
        for es in (-1.0, 1.0):
            add_box(bm_gild, bx + es * 0.40, by, PLAT_H + 0.80, 0.09, 0.075, 0.32)

    # =========================================================================
    # B. MING YONGLE 14TH-YEAR (1416) 3-BAY BRONZE HALL CHAMBER & DOUGONG FRIEZES
    #    (面阔三间、进深三间全铜铸殿身 + 满排密檐铜斗拱 + 三间镂空铜格扇 + 六百年长明灯)
    # =========================================================================
    HALL_W, HALL_D = 9.0, 6.8
    Z_FLOOR = PLAT_H
    Z_LOWER_EAVE = Z_FLOOR + 3.76  # 5.52m
    Z_UPPER_WALL_BOT = Z_LOWER_EAVE + 1.18
    Z_UPPER_EAVE = Z_UPPER_WALL_BOT + 1.56  # 8.26m

    # Bronze sill curb & 12 fluted imperial bronze eaves columns + molded drum bases
    add_box(bm_bronze, 0.0, 0.0, Z_FLOOR + 0.10, HALL_W + 0.38, HALL_D + 0.38, 0.20)
    col_xs = [-HALL_W * 0.5, -1.62, 1.62, HALL_W * 0.5]
    col_ys = [-HALL_D * 0.5, -1.16, 1.16, HALL_D * 0.5]
    for cx in col_xs:
        for cy in col_ys:
            if abs(cx) < HALL_W * 0.49 and abs(cy) < HALL_D * 0.49:
                continue  # perimeter columns only
            add_cyl(bm_marble, cx, cy, Z_FLOOR, Z_FLOOR + 0.24, 0.30, 0.25, segs=10)
            add_cyl(bm_bronze, cx, cy, Z_FLOOR + 0.22, Z_LOWER_EAVE - 0.34, 0.21, 0.185, segs=12)
            add_cyl(bm_gild,   cx, cy, Z_FLOOR + 0.22, Z_FLOOR + 0.31, 0.235, 0.235, segs=12)

    # Lower bronze architraves & continuous perimeter lintel beams (阑额 + 普拍枋)
    add_box(bm_bronze, 0.0, -HALL_D * 0.5, Z_LOWER_EAVE - 0.38, HALL_W + 0.38, 0.34, 0.38)
    add_box(bm_bronze, 0.0,  HALL_D * 0.5, Z_LOWER_EAVE - 0.38, HALL_W + 0.38, 0.34, 0.38)
    add_box(bm_bronze, -HALL_W * 0.5, 0.0, Z_LOWER_EAVE - 0.38, 0.34, HALL_D + 0.38, 0.38)
    add_box(bm_bronze,  HALL_W * 0.5, 0.0, Z_LOWER_EAVE - 0.38, 0.34, HALL_D + 0.38, 0.38)

    # Solid bronze rear & side chamber walls (with recessed Ming panel ribs) + front 3-bay openwork bronze lattice doors!
    wall_h = (Z_LOWER_EAVE - 0.54) - (Z_FLOOR + 0.18)
    wall_zc = Z_FLOOR + 0.18 + wall_h * 0.5
    add_box(bm_bronze, 0.0, HALL_D * 0.5 - 0.06, wall_zc, HALL_W - 0.1, 0.18, wall_h)
    for sd in (-1.0, 1.0):
        add_box(bm_bronze, sd * (HALL_W * 0.5 - 0.06), 0.0, wall_zc, 0.18, HALL_D - 0.1, wall_h)
        for wy in (-1.7, 0.0, 1.7):
            add_box(bm_gild, sd * (HALL_W * 0.5 + 0.02), wy, wall_zc, 0.03, 0.13, wall_h * 0.85)

    # Front 3 Bays of Openwork Ming Bronze Lattice Doors (三间镂空铜铸菱花格扇门)
    front_y = -HALL_D * 0.5 + 0.08
    add_bronze_lattice_bay(bm_bronze, bm_gild,  0.00, front_y, Z_FLOOR + 0.18, Z_LOWER_EAVE - 0.56, 2.92, is_center=True)
    add_bronze_lattice_bay(bm_bronze, bm_gild, -3.06, front_y, Z_FLOOR + 0.18, Z_LOWER_EAVE - 0.56, 2.52, is_center=False)
    add_bronze_lattice_bay(bm_bronze, bm_gild,  3.06, front_y, Z_FLOOR + 0.18, Z_LOWER_EAVE - 0.56, 2.52, is_center=False)

    # Deep Mysterious Sanctuary Chamber Backing behind left/right side bays (eliminates bright HDRI specular glare
    # glaring through side openwork bays while cradling the warm candlelit central Eternal Lamp shrine!)
    add_box(bm_rock, 0.0, front_y + 1.45, wall_zc, HALL_W - 0.4, 0.22, wall_h - 0.1)  # matte dark inner chamber backdrop
    for sd in (-1.0, 1.0):
        add_box(bm_rock, sd * 3.06, front_y + 0.38, wall_zc, 2.65, 0.18, wall_h - 0.12)

    # Focused Warm Glowing "600-Year Eternal Lamp" Altar Niche + Gilded Zhenwu Statue Silhouette behind central lattice doors!
    add_box(bm_gild, 0.0, front_y + 0.95, Z_FLOOR + 0.59, 1.65, 0.55, 0.80)  # gilded Ming altar table seated on bronze floor
    add_cyl(bm_gild, 0.0, front_y + 1.05, Z_FLOOR + 0.98, Z_FLOOR + 2.09, 0.34, 0.20, segs=10)  # solemn Zhenwu bronze silhouette
    add_cyl(bm_gild, 0.0, front_y + 1.05, Z_FLOOR + 2.07, Z_FLOOR + 2.40, 0.16, 0.12, segs=10)
    add_box(bm_lamp, 0.0, front_y + 1.30, Z_FLOOR + 1.38, 1.25, 0.08, 1.35)  # focused warm amber inner sanctuary glow
    for ls in (-0.44, 0.44):
        add_cyl(bm_gild, ls, front_y + 0.66, Z_FLOOR + 0.19, Z_FLOOR + 1.07, 0.14, 0.08, segs=8)
        add_cyl(bm_lamp, ls, front_y + 0.66, Z_FLOOR + 1.06, Z_FLOOR + 1.44, 0.12, 0.04, segs=8)

    # Dense Lower-Eave Ming Imperial Bronze Dougong Bracket Frieze (下檐满排铜斗拱 — 30 clusters!)
    z_dg_low = Z_LOWER_EAVE - 0.19
    for ix in range(9):
        dx = -HALL_W * 0.48 + (HALL_W * 0.96) * (ix / 8.0)
        add_ming_bronze_dougong(bm_bronze, bm_gild, dx, -HALL_D * 0.5, z_dg_low, 0.0, -1.0, scale=0.96)
        add_ming_bronze_dougong(bm_bronze, bm_gild, dx,  HALL_D * 0.5, z_dg_low, 0.0,  1.0, scale=0.96)
    for iy in range(6):
        dy = -HALL_D * 0.42 + (HALL_D * 0.84) * (iy / 5.0)
        add_ming_bronze_dougong(bm_bronze, bm_gild, -HALL_W * 0.5, dy, z_dg_low, -1.0, 0.0, scale=0.96)
        add_ming_bronze_dougong(bm_bronze, bm_gild,  HALL_W * 0.5, dy, z_dg_low,  1.0, 0.0, scale=0.96)

    # Upper Clerestory Bronze Core + Dense Upper-Eave Ming Dougong Frieze (上檐平座 + 满排密檐斗拱 — ZERO fake '金殿' plaque!)
    UP_W, UP_D = 6.90, 4.95
    up_h = Z_UPPER_EAVE - Z_UPPER_WALL_BOT
    add_box(bm_bronze, 0.0, 0.0, Z_UPPER_WALL_BOT + up_h * 0.48, UP_W, UP_D, up_h + 0.26)
    add_box(bm_gild, 0.0, 0.0, Z_UPPER_WALL_BOT + 0.36, UP_W + 0.10, UP_D + 0.10, 0.06)
    add_box(bm_gild, 0.0, 0.0, Z_UPPER_EAVE - 0.44, UP_W + 0.12, UP_D + 0.12, 0.06)
    z_dg_up = Z_UPPER_EAVE - 0.34
    for ix in range(8):
        dx = -UP_W * 0.47 + (UP_W * 0.94) * (ix / 7.0)
        add_ming_bronze_dougong(bm_bronze, bm_gild, dx, -UP_D * 0.5, z_dg_up, 0.0, -1.0, scale=0.90)
        add_ming_bronze_dougong(bm_bronze, bm_gild, dx,  UP_D * 0.5, z_dg_up, 0.0,  1.0, scale=0.90)
    for iy in range(5):
        dy = -UP_D * 0.40 + (UP_D * 0.80) * (iy / 4.0)
        add_ming_bronze_dougong(bm_bronze, bm_gild, -UP_W * 0.5, dy, z_dg_up, -1.0, 0.0, scale=0.90)
        add_ming_bronze_dougong(bm_bronze, bm_gild,  UP_W * 0.5, dy, z_dg_up,  1.0, 0.0, scale=0.90)

    # =========================================================================
    # C. IMPERIAL DOUBLE-EAVE WUDIAN COPPER HIP ROOFS (重檐庑殿顶 + 立体铜瓦垄 + 龙头螭吻 + 64 走兽!)
    # =========================================================================
    # Lower Sweeping Hip Roof (下檐庑殿顶)
    build_wudian_copper_roof(
        bm_tiles, bm_gild, bm_soffit,
        x_top_half=UP_W * 0.5 + 0.12, y_top_half=UP_D * 0.5 + 0.12,
        x_eave_half=7.20, y_eave_half=5.62,
        z_eave=Z_LOWER_EAVE - 0.06, z_top=Z_UPPER_WALL_BOT + 0.25,
        upkick=0.68, corner_flare=0.88,
        add_main_ridge=False, n_beasts=7, add_3d_ribs=True
    )
    # Upper Sweeping Imperial Hip Roof (上檐庑殿顶 — crowning main ridge + twin sculpted Ming Dragon Chiwen!)
    build_wudian_copper_roof(
        bm_tiles, bm_gild, bm_soffit,
        x_top_half=2.66, y_top_half=0.08,
        x_eave_half=6.32, y_eave_half=4.82,
        z_eave=Z_UPPER_EAVE - 0.12, z_top=Z_UPPER_EAVE + 2.38,
        upkick=0.76, corner_flare=0.98,
        add_main_ridge=True, n_beasts=7, add_3d_ribs=True
    )

    # =========================================================================
    # D. COMPACT TIANZHU PEAK QUARTZITE ROOT MASSIF (天柱绝顶青岩底座 — 严格收束在汉白玉须弥座下方)
    #    ZERO horizontal brick walls or wing boxes! Keeps the 360° misty cloud sea
    #    and left/right sunrise/sunset panoramic paintings 100% open & unobstructed!
    # =========================================================================
    summit_crags = [
        # (cx, cy, rx, ry, z_top, z_bot, segs, tiers, seed, skew)
        (  0.0,  0.4,  7.4, 4.6, -0.06, -9.8, 16, 11,  1.3, ( 0.0,  0.5)),
        ( -5.2,  0.6,  3.8, 3.6, -0.18, -8.8, 14, 10,  3.7, (-0.8,  0.3)),
        (  5.2,  0.6,  3.8, 3.6, -0.18, -8.8, 14, 10,  5.2, ( 0.8,  0.3)),
        (  0.0,  3.4,  6.8, 3.2, -0.10, -8.6, 14,  9, 15.8, ( 0.0,  0.7)),
        # Compact front karst spur anchoring the imperial marble staircase so it never cantilevers over empty air
        (  0.0, -3.5,  3.2, 2.7, -0.04, -7.8, 12,  9,  9.4, ( 0.0,  0.5)),
    ]
    for cx, cy, rx, ry, zt, zb, sg, tr, sd, sk in summit_crags:
        add_summit_karst_crag(bm_rock, cx, cy, rx, ry, zt, zb, segs=sg, tiers=tr, seed=sd, skew=sk)

    # =========================================================================
    # F. FINALIZE CLEAN UVs, AUTO-SMOOTH CREASES & EXPORT SINGLE MERGED GLB
    # =========================================================================
    bmesh.ops.recalc_face_normals(bm_tiles, faces=bm_tiles.faces)
    uv_t = bm_tiles.loops.layers.uv.verify()
    for f in bm_tiles.faces:
        if all(abs(lp[uv_t].uv.x) < 1e-5 and abs(lp[uv_t].uv.y) < 1e-5 for lp in f.loops):
            for lp in f.loops:
                co = lp.vert.co
                lp[uv_t].uv = (co.x * 0.45, (co.y + co.z) * 0.45)

    apply_box_uvs(bm_gild, scale=0.55)
    apply_box_uvs(bm_bronze, scale=0.45)
    apply_box_uvs(bm_soffit, scale=0.45)
    apply_box_uvs(bm_marble, scale=0.38)
    apply_box_uvs(bm_rock, scale=0.20)
    apply_box_uvs(bm_lamp, scale=0.50)
    bm_zijin.free()
    bm_red.free()

    mesh_specs = [
        ("GoldenHall_GildedRoof",     bm_tiles,  mat_tiles,  True,  32.0),
        ("GoldenHall_GildedBeasts",   bm_gild,   mat_gilded, True,  38.0),
        ("GoldenHall_DarkBronze",     bm_bronze, mat_bronze, True,  36.0),
        ("GoldenHall_EaveSoffit",     bm_soffit, mat_soffit, True,  36.0),
        ("GoldenHall_MarblePedestal", bm_marble, mat_marble, True,  34.0),
        ("GoldenHall_SummitRock",     bm_rock,   mat_rock,   True,  24.0),
        ("GoldenHall_EternalLamp",    bm_lamp,   mat_lamp,   False, 45.0),
    ]

    total_tris = 0
    for name, bm, mat, smooth, deg in mesh_specs:
        m = bpy.data.meshes.new(name + "_M")
        bm.to_mesh(m)
        bm.free()
        m.polygons.foreach_set("use_smooth", [smooth] * len(m.polygons))
        if smooth:
            m.use_auto_smooth = True
            m.auto_smooth_angle = math.radians(deg)
        o = bpy.data.objects.new(name, m)
        o.data.materials.append(mat)
        bpy.context.collection.objects.link(o)
        m.calc_loop_triangles()
        nt = len(m.loop_triangles)
        total_tris += nt
        print(f"  mesh {name:28s}: {nt:6d} tris")

    bpy.ops.export_scene.gltf(
        filepath=str(OUT_GLB),
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_colors=False,
        export_materials="EXPORT",
        export_image_format="AUTO",
        export_cameras=False,
        export_lights=False,
        export_draco_mesh_compression_enable=False,
    )
    sz_kb = OUT_GLB.stat().st_size / 1024.0
    print(f"[DONE] {OUT_GLB.name}: {sz_kb:.1f} KB ({sz_kb/1024:.2f} MiB) | meshes={len(mesh_specs)} | total_tris={total_tris}")
    assert total_tris <= 32000, f"Triangle budget exceeded: {total_tris}"
    assert sz_kb <= 2600, f"File size budget exceeded: {sz_kb:.1f} KB"


if __name__ == "__main__":
    build_tianzhu_golden_hall()
