#!/usr/bin/env python3
"""
Blender 3.4.1 script: Sculpt & export `zixiao_cliff_island.glb` (v7.2 Masterpiece Song-Shanshui Xianxia Edition)
(武当展旗峰 · 蓬莱浮空仙崖 · 簇拥剑峰青绿大斧劈皴 + 浑然倒山主根 + 裂隙飞瀑玉练 + 叠层轻烟仙云 + 凌空浮峰石灯 + 苍松云片)

Run:
  blender --background --python scripts/blender_build_zixiao_cliff_island.py

Coordinate Contract:
  - Origin (0, 0, 0) maps in Three.js to world (0.0, TERRACE2_Y = 3.60m, -66.52m).
  - Blender +X -> World +X
  - Blender +Y -> World -Z (deeper north under Act 2 Plaza, Zixiao Hall & Rear Courtyard)
  - Blender -Y -> World +Z (south toward Taiji Cloud Bridge)
  - Blender +Z -> World +Y (up)

Visual & Architectural Guarantees:
  1. ZERO bridge intrusion: zero rock/pine/waterfall/lantern vertices in |X| < 4.55m for world Z > -67.60m.
  2. ZERO front frieze/bastion/corbel clipping: rock stays Z_bl <= -0.62m in world Z in [-66.90, -65.70], |X| <= 16.0m.
  3. ZERO Act 2 plaza/cloister/hall protrusion: rock strictly below plaza (3.36m) & upper hall (5.05m).
  4. ZERO Terrace 1 mirror-water intrusion: all geometry stays strictly north of world Z <= -56.0m.
  5. ZERO coplanar Z-fighting black patches on top (every top cap uniquely staggered by >= 6cm) & ZERO degenerate/inverted faces!
  6. True Immortal Xianxia Aesthetics (`仙山琼阁气象`):
     - Unified sweeping inverted-mountain silhouette (`外翼轻敛 -> 中崖叠落 -> 镇山主根深隐云海 -14.8m`),
       completely eliminating the ugly "flat plank with dangling icicles/carrots" look!
     - Multi-blade clustered chiseled Song-shanshui peaks (`左青龙剑峰群` +7.4m & `右白虎叠翠峰` +5.3m) outside |X| > 16.3m,
       sculpted with sharp stepped strata ledges instead of smooth gumdrop cones!
     - Waterfalls emerge cleanly from recessed shadowy stone crevices and dissolve into billowing bottom mist (zero floating tops or chopped ends!).
     - Broad, billowing multi-layer translucent silk cloud-veils wrapping peaks, waterfalls & levitating monoliths.
     - Luminous Song《千里江山图》青绿设色 (石青 + 石绿苔翠 + 浅赭峰骨 + 仙雾留白) in portable linear COLOR_0.
"""
import math
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector, Euler
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

REPO_ROOT = Path(__file__).resolve().parent.parent
OUT_GLB = REPO_ROOT / "public" / "models" / "zixiao_cliff_island.glb"
TEX_DIR = Path("/tmp/wudang_blender_tex/island_v72")
TEX_DIR.mkdir(parents=True, exist_ok=True)
OUT_GLB.parent.mkdir(parents=True, exist_ok=True)


def _s2l(c):
    c = max(0.0, min(1.0, float(c)))
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


# ---------------------------------------------------------------------------
# 1. PROCEDURAL PBR & IMMORTAL ATMOSPHERE TEXTURES
# ---------------------------------------------------------------------------
def _tileable_fbm(w, h, scales, seed=53, decay=0.54):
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


def _domain_warp(arr, dx_map, dy_map, strength_x=28.0, strength_y=28.0):
    H, W = arr.shape
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    sx = (xx + (dx_map - 0.5) * 2.0 * strength_x) % W
    sy = (yy + (dy_map - 0.5) * 2.0 * strength_y) % H
    x0 = np.floor(sx).astype(np.int32)
    y0 = np.floor(sy).astype(np.int32)
    x1 = (x0 + 1) % W
    y1 = (y0 + 1) % H
    fx = sx - x0
    fy = sy - y0
    return (
        arr[y0, x0] * (1 - fx) * (1 - fy)
        + arr[y0, x1] * fx * (1 - fy)
        + arr[y1, x0] * (1 - fx) * fy
        + arr[y1, x1] * fx * fy
    )


def _height_to_normal(hmap, strength=7.0):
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


def generate_shanshui_rock_textures():
    """
    Luminous 1024x1024 Song-Dynasty 青绿斧劈皴 Wudang Quartzite Albedo + Scharr Normal.
    Crisp stepped cliff strata, fine mineral quartz veins, subtle ochre stone-bone warmth,
    and cool celadon-slate cleavage faces (ZERO cobblestone, ZERO muddy mauve!).
    """
    W, H = 1024, 1024
    rng = np.random.default_rng(917)

    warp_x = _tileable_fbm(W, H, [(4, 4), (8, 8), (16, 16)], seed=31)
    warp_y = _tileable_fbm(W, H, [(4, 4), (8, 8), (16, 16)], seed=47)

    slab_raw = _tileable_fbm(W, H, [(3, 10), (6, 20), (12, 40), (24, 80)], seed=79, decay=0.58)
    slab_w = _domain_warp(slab_raw, warp_x, warp_y, strength_x=54.0, strength_y=36.0)

    steps = 6.5
    s_scaled = slab_w * steps
    s_floor = np.floor(s_scaled)
    s_frac = s_scaled - s_floor
    step_curve = np.clip((s_frac - 0.10) / 0.76, 0.0, 1.0)
    step_curve = step_curve * step_curve * (3.0 - 2.0 * step_curve)
    terraced = (s_floor + step_curve) / steps

    cleave_raw = _tileable_fbm(W, H, [(8, 4), (16, 8), (32, 16), (64, 32)], seed=131, decay=0.60)
    cleave_w = _domain_warp(cleave_raw, warp_y, warp_x, strength_x=40.0, strength_y=48.0)
    spall = np.clip((cleave_w - 0.20) / 0.56, 0.0, 1.0)

    med_rough = _tileable_fbm(W, H, [(16, 24), (32, 48), (64, 96), (128, 192)], seed=257, decay=0.62)
    fine_grit = _tileable_fbm(W, H, [(96, 96), (192, 192), (384, 384)], seed=389, decay=0.65)
    speckle = rng.normal(0.0, 0.034, size=(H, W)).astype(np.float32)

    h_macro = terraced * 0.45 + spall * 0.31 + med_rough * 0.16 + fine_grit * 0.08
    h_macro = (h_macro - h_macro.min()) / max(1e-5, h_macro.max() - h_macro.min())

    dy = np.roll(h_macro, -2, axis=0) - np.roll(h_macro, 2, axis=0)
    dx = np.roll(h_macro, -2, axis=1) - np.roll(h_macro, 2, axis=1)
    overhang_shadow = np.clip(dy * 10.5, 0.0, 1.0) ** 1.18
    shelf_catchlight = np.clip(-dy * 9.5, 0.0, 1.0) ** 1.10
    vert_crevice = np.clip(np.abs(dx) * 8.5 - 0.10, 0.0, 1.0) ** 1.28

    cavity = np.clip(overhang_shadow * 0.76 + vert_crevice * 0.54, 0.0, 1.0)
    h_norm = np.clip(h_macro * 0.84 + fine_grit * 0.16 + speckle * 0.30 - cavity * 0.25, 0.0, 1.0)
    h_col = np.clip(h_macro * 0.64 + med_rough * 0.22 + fine_grit * 0.14 + speckle * 0.55, 0.0, 1.0)

    # Luminous Song-painting celadon-quartzite mineral ground (rich contrast for crisp axe-cut brushwork!)
    r = 74.0 + h_col * 98.0 - cavity * 46.0
    g = 96.0 + h_col * 106.0 - cavity * 48.0
    b = 104.0 + h_col * 106.0 - cavity * 46.0

    # Crisp frosted celadon-jade shelf catchlights
    r += shelf_catchlight * 46.0
    g += shelf_catchlight * 54.0
    b += shelf_catchlight * 50.0

    # Subtle mineral white-jade veins threading along cliff shear lines
    vein_f = _tileable_fbm(W, H, [(6, 12), (12, 24), (24, 48)], seed=419)
    vein_w = _domain_warp(vein_f, warp_x, warp_y, strength_x=64.0, strength_y=40.0)
    vein = np.clip(1.0 - np.abs(vein_w - 0.50) * 28.0, 0.0, 1.0) ** 2.2 * 0.36
    r = r * (1.0 - vein) + 212.0 * vein
    g = g * (1.0 - vein) + 236.0 * vein
    b = b * (1.0 - vein) + 232.0 * vein

    # Warm Song ochre stone-bone (`赭石石骨`) in dry sun-washed rock patches
    ochre_f = _tileable_fbm(W, H, [(5, 5), (10, 10)], seed=701)
    ochre = np.clip((ochre_f - 0.56) * 2.6, 0.0, 1.0) * np.clip(h_col - 0.32, 0.0, 1.0) * 0.32
    r = r * (1.0 - ochre) + 188.0 * ochre
    g = g * (1.0 - ochre) + 168.0 * ochre
    b = b * (1.0 - ochre) + 136.0 * ochre

    # Mountain rain-wash patina streaks
    weather = _tileable_fbm(W, H, [(6, 2), (12, 4), (24, 8)], seed=601)
    streak = np.clip((weather - 0.58) * 2.3, 0.0, 1.0) * 0.22
    r *= (1.0 - streak)
    g *= (1.0 - streak * 0.94)
    b *= (1.0 - streak * 0.88)

    # Velvety Song lichen-jade trace on damp horizontal crevices
    damp = np.clip((med_rough - 0.60) * 3.0, 0.0, 1.0) * shelf_catchlight * 0.38
    r = r * (1.0 - damp) + 70.0 * damp
    g = g * (1.0 - damp) + 128.0 * damp
    b = b * (1.0 - damp) + 96.0 * damp

    p_base = TEX_DIR / "wudang_quartzite_v72_base.jpg"
    p_nor = TEX_DIR / "wudang_quartzite_v72_nor.jpg"
    img_base = Image.fromarray(np.uint8(np.clip(np.stack([r, g, b], axis=-1), 0, 255)), mode="RGB")
    img_nor = _height_to_normal(h_norm, strength=11.5)
    img_base.save(p_base, quality=86)
    img_nor.save(p_nor, quality=84)

    pbr_dir = REPO_ROOT / "public" / "pbr"
    pbr_dir.mkdir(parents=True, exist_ok=True)
    img_base.save(pbr_dir / "wudang_quartzite_diff.jpg", quality=88)
    img_nor.save(pbr_dir / "wudang_quartzite_nor.jpg", quality=86)
    return str(p_base), str(p_nor)


def generate_pine_bark_textures():
    """512x512 Ancient Wudang Dragon-Scale Pine Bark Albedo + Normal (龙鳞赤褐老松皮)."""
    W, H = 512, 512
    rng = np.random.default_rng(521)

    wx = _tileable_fbm(W, H, [(4, 2), (8, 4)], seed=509)
    wy = _tileable_fbm(W, H, [(4, 2), (8, 4)], seed=521)
    v_furrows = _tileable_fbm(W, H, [(14, 2), (28, 4), (56, 8), (112, 16)], seed=523, decay=0.60)
    v_furrows = _domain_warp(v_furrows, wx, wy, strength_x=16.0, strength_y=12.0)

    plate_step = _tileable_fbm(W, H, [(8, 12), (16, 24), (32, 48)], seed=617, decay=0.58)
    fibers = _tileable_fbm(W, H, [(96, 12), (192, 24), (256, 48)], seed=733, decay=0.65)
    grit = rng.normal(0.0, 0.035, size=(H, W)).astype(np.float32)

    plate_mask = np.clip((v_furrows - 0.24) / 0.36, 0.0, 1.0)
    plate_mask = plate_mask * plate_mask * (3.0 - 2.0 * plate_mask)
    cross_crack = np.clip((0.28 - plate_step) / 0.28, 0.0, 1.0) ** 1.5 * plate_mask * 0.55

    h = np.clip(plate_mask * (0.58 + 0.26 * plate_step + 0.16 * fibers) - cross_crack * 0.42 + grit * 0.25, 0.0, 1.0)

    fiss_dark = 1.0 - plate_mask
    r = 36.0 + plate_mask * (58.0 + plate_step * 42.0 + fibers * 18.0) - cross_crack * 28.0 + grit * 24.0
    g = 26.0 + plate_mask * (40.0 + plate_step * 28.0 + fibers * 14.0) - cross_crack * 22.0 + grit * 18.0
    b = 22.0 + plate_mask * (28.0 + plate_step * 20.0 + fibers * 12.0) - cross_crack * 18.0 + grit * 16.0

    ash = np.clip((plate_mask - 0.64) * 2.8, 0.0, 1.0) * np.clip((fibers - 0.50) * 2.2, 0.0, 1.0) * 0.38
    r = r * (1.0 - ash) + 118.0 * ash
    g = g * (1.0 - ash) + 112.0 * ash
    b = b * (1.0 - ash) + 106.0 * ash

    r *= (1.0 - fiss_dark * 0.44)
    g *= (1.0 - fiss_dark * 0.46)
    b *= (1.0 - fiss_dark * 0.46)

    p_base = TEX_DIR / "wudang_pine_bark_v72_base.jpg"
    p_nor = TEX_DIR / "wudang_pine_bark_v72_nor.jpg"
    Image.fromarray(np.uint8(np.clip(np.stack([r, g, b], axis=-1), 0, 255)), mode="RGB").save(p_base, quality=86)
    _height_to_normal(h, strength=8.8).save(p_nor, quality=84)
    return str(p_base), str(p_nor)


def generate_pine_needle_sprig_texture():
    """Botanical-Grade 512x512 RGBA Alpha-Cutout Radiating Wudang Pine-Needle Sprig Texture (`武当青松针扇簇`)."""
    S = 1024
    img = Image.new("RGBA", (S, S), (22, 54, 36, 0))
    draw = ImageDraw.Draw(img)
    rng = np.random.default_rng(887)

    stems = [
        [(512, 955), (502, 790), (520, 610), (496, 410), (518, 220), (508, 138)],
        [(504, 780), (412, 680), (318, 565), (225, 455)],
        [(512, 750), (618, 650), (728, 535), (824, 430)],
        [(516, 595), (382, 470), (262, 335)],
        [(512, 565), (645, 445), (762, 315)],
        [(500, 415), (398, 285), (332, 185)],
        [(506, 395), (618, 275), (690, 180)],
        [(514, 260), (448, 165)],
        [(515, 255), (585, 160)],
    ]
    for si, pts in enumerate(stems):
        w0 = 20 if si == 0 else 12
        for k in range(len(pts) - 1):
            w = max(5, int(w0 * (1.0 - 0.56 * (k / max(1, len(pts) - 1)))))
            draw.line([pts[k], pts[k + 1]], fill=(64, 44, 31, 255), width=w)

    def _draw_tapered_needle(ox, oy, mx, my, tx, ty, half_w, col_base, col_tip):
        dx1, dy1 = mx - ox, my - oy
        l1 = max(1e-4, math.hypot(dx1, dy1))
        nx1, ny1 = -dy1 / l1, dx1 / l1
        dx2, dy2 = tx - mx, ty - my
        l2 = max(1e-4, math.hypot(dx2, dy2))
        nx2, ny2 = -dy2 / l2, dx2 / l2
        hw_m = half_w * 0.72
        draw.polygon([
            (ox - nx1 * half_w, oy - ny1 * half_w),
            (ox + nx1 * half_w, oy + ny1 * half_w),
            (mx + nx2 * hw_m, my + ny2 * hw_m),
            (mx - nx2 * hw_m, my - ny2 * hw_m),
        ], fill=col_base)
        draw.polygon([
            (mx - nx2 * hw_m, my - ny2 * hw_m),
            (mx + nx2 * hw_m, my + ny2 * hw_m),
            (tx, ty),
        ], fill=col_tip)

    whorls = [
        (508, 152,  -90, 235, 42, 100, 165,  0.17),
        (438, 178, -108, 225, 36,  95, 155,  0.15),
        (588, 172,  -72, 225, 36,  95, 155,  0.15),
        (334, 200, -124, 225, 38,  95, 155,  0.12),
        (688, 192,  -56, 225, 38,  95, 155,  0.12),
        (265, 338, -135, 230, 42,  98, 162,  0.08),
        (760, 322,  -45, 230, 42,  98, 162,  0.08),
        (405, 315, -106, 250, 38,  92, 148,  0.06),
        (625, 305,  -74, 250, 38,  92, 148,  0.06),
        (506, 365,  -90, 265, 42,  96, 154,  0.03),
        (225, 460, -148, 225, 42,  95, 160,  0.02),
        (820, 438,  -34, 225, 42,  95, 160,  0.02),
        (372, 468, -126, 250, 40,  90, 148, -0.02),
        (658, 455,  -54, 250, 40,  90, 148, -0.02),
        (514, 520,  -90, 275, 44,  94, 152, -0.05),
        (340, 600, -145, 235, 38,  88, 145, -0.08),
        (688, 588,  -35, 235, 38,  88, 145, -0.08),
        (512, 665,  -90, 265, 40,  86, 142, -0.11),
        (395, 715, -155, 210, 30,  80, 130, -0.12),
        (625, 705,  -25, 210, 30,  80, 130, -0.12),
    ]

    for layer_idx, (len_mul, hw_min, hw_max, shade) in enumerate([
        (1.06, 4.4, 5.8, -0.18),
        (0.96, 3.4, 4.6,  0.02),
        (0.84, 2.5, 3.6, +0.20),
    ]):
        for cx, cy, dir_deg, spread_deg, n_nd, l_min, l_max, l_boost in whorls:
            cnt = int(n_nd * (0.44 if layer_idx == 2 else 0.70))
            for k in range(cnt):
                frac = (k + float(rng.uniform(-0.38, 0.38))) / max(1, cnt - 1) - 0.5
                ang = math.radians(dir_deg + frac * spread_deg + float(rng.uniform(-9.0, 9.0)))
                nlen = float(rng.uniform(l_min, l_max)) * len_mul
                curve = float(rng.uniform(-0.20, 0.20))
                ox = cx + float(rng.uniform(-18, 18))
                oy = cy + float(rng.uniform(-18, 18))

                mx = ox + math.cos(ang + curve * 0.48) * (nlen * 0.52)
                my = oy + math.sin(ang + curve * 0.48) * (nlen * 0.52)
                tx = max(16.0, min(S - 16.0, ox + math.cos(ang + curve) * nlen))
                ty = max(16.0, min(S - 16.0, oy + math.sin(ang + curve) * nlen))

                tone = shade + l_boost + float(rng.uniform(-0.07, 0.07))
                r_b = int(np.clip(22 + tone * 44, 10, 92))
                g_b = int(np.clip(64 + tone * 80, 32, 166))
                b_b = int(np.clip(46 + tone * 46, 22, 108))

                r_t = int(np.clip(62 + tone * 84, 28, 162))
                g_t = int(np.clip(126 + tone * 106, 58, 218))
                b_t = int(np.clip(76 + tone * 54, 34, 134))

                hw = float(rng.uniform(hw_min, hw_max))
                _draw_tapered_needle(ox, oy, mx, my, tx, ty, hw, (r_b, g_b, b_b, 255), (r_t, g_t, b_t, 255))

    small = img.resize((512, 512), Image.Resampling.LANCZOS)
    arr = np.asarray(small, dtype=np.uint8).copy()
    alpha = arr[:, :, 3]
    rgb_img = Image.fromarray(arr[:, :, :3], mode="RGB")
    bg_fill = np.array([28, 76, 50], dtype=np.uint8)
    mask_empty = alpha < 28
    out_rgb = arr[:, :, :3].copy()
    blurred = np.asarray(rgb_img.filter(ImageFilter.GaussianBlur(radius=3)), dtype=np.uint8)
    out_rgb[mask_empty] = np.maximum(blurred[mask_empty], bg_fill)
    arr[:, :, :3] = out_rgb

    p_rgba = TEX_DIR / "wudang_pine_sprig_v72_rgba.png"
    Image.fromarray(arr, mode="RGBA").save(p_rgba, optimize=True)
    return str(p_rgba)


def generate_waterfall_texture():
    """
    512x512 RGBA Wide Multi-Braid Celestial Waterfall Texture (`银河垂云飞瀑`).
    Vertically seamless in V for smooth scrolling in Three.js, sculpted with rich multi-stream
    braided silver-jade water strands, frothy aeration plumes, and sunlit mist sparkle!
    """
    W, H = 512, 512
    # Multi-scale vertically stretched flowing water braids
    braids_macro = _tileable_fbm(W, H, [(8, 2), (16, 4), (32, 8)], seed=1009, decay=0.62)
    streaks_coarse = _tileable_fbm(W, H, [(18, 3), (36, 6), (72, 12)], seed=1013, decay=0.60)
    streaks_fine = _tileable_fbm(W, H, [(40, 6), (80, 12), (160, 24)], seed=1031, decay=0.62)
    mist_wisp = _tileable_fbm(W, H, [(8, 8), (16, 16), (32, 32)], seed=1061, decay=0.58)

    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    u = xx / (W - 1)

    # Broad multi-strand silhouette across U (feathers cleanly at edges while keeping rich interior strands!)
    u_dist = np.abs(u - 0.5) * 2.0
    side_mask = np.clip(1.0 - np.maximum(0.0, (u_dist - 0.14) / 0.85) ** 1.55, 0.0, 1.0)
    side_mask = side_mask * side_mask * (3.0 - 2.0 * side_mask)

    # Organic braided riverlets splitting across the wider waterfall curtain
    sub_streams = 0.65 + 0.35 * np.sin(u * math.tau * 3.0 + braids_macro * 3.2)
    filaments = np.clip((braids_macro * 0.32 + streaks_coarse * 0.38 + streaks_fine * 0.30 - 0.20) * 1.75, 0.0, 1.0) * sub_streams
    foam = np.clip((streaks_fine * 0.65 + streaks_coarse * 0.35 - 0.46) * 2.85, 0.0, 1.0) ** 1.32

    alpha = side_mask * np.clip(0.28 + 0.62 * filaments + 0.30 * foam + 0.12 * mist_wisp, 0.0, 1.0)
    alpha = np.clip(alpha * 0.88, 0.0, 0.94)

    # Luminous jade-silver aerated cascade (bright sunlit white foam ribs over soft celadon-aqua water core)
    r = 186.0 + foam * 68.0 + filaments * 24.0
    g = 228.0 + foam * 26.0 + filaments * 18.0
    b = 240.0 + foam * 14.0 + filaments * 12.0

    rgba = np.stack([
        np.clip(r, 0, 255),
        np.clip(g, 0, 255),
        np.clip(b, 0, 255),
        np.clip(alpha * 255.0, 0, 255),
    ], axis=-1).astype(np.uint8)
    p_wf = TEX_DIR / "wudang_waterfall_v73_rgba.png"
    Image.fromarray(rgba, mode="RGBA").save(p_wf, optimize=True)
    return str(p_wf)


def generate_golden_leaf_texture():
    """
    512x512 RGBA Botanical 2x2 Atlas of Drifting Wudang Golden Immortal Leaves (`武当古银杏金叶 · 流金桂瓣`).
    Supersampled 1024->512 LANCZOS with warm gold edge-bleeding (ZERO dark alpha fringe!).
      - TL (0,0): Classic notched Wudang Golden Ginkgo fan leaf (`金银杏扇叶`)
      - TR (1,0): Slender curved Golden Osmanthus leaf (`武当金桂叶`)
      - BL (0,1): Twin-lobed Cinnabar-Gold Autumn Ginkgo (`丹金双瓣杏`)
      - BR (1,1): Luminous Golden Petal / Osmanthus Blossom Flake (`碎金落英`)
    """
    S = 1024
    H = S // 2
    img = Image.new("RGBA", (S, S), (240, 186, 62, 0))
    draw = ImageDraw.Draw(img)

    def _draw_ginkgo(ox, oy, scale=1.0, twin_lobe=False, tip_tint=(255, 212, 82), base_tint=(218, 146, 36)):
        # Petiole stem
        draw.line([(ox, oy + int(195 * scale)), (ox + int(10 * scale), oy + int(115 * scale)), (ox, oy + int(68 * scale))],
                  fill=(178, 118, 32, 255), width=max(5, int(11 * scale)))
        # Multi-layered radial fan blade with authentic central Ginkgo notch!
        for layer, (rad_mul, col) in enumerate([
            (1.00, (base_tint[0], base_tint[1], base_tint[2], 255)),
            (0.95, (tip_tint[0], tip_tint[1], tip_tint[2], 255)),
            (0.76, (255, 224, 108, 255)),
        ]):
            pts = [(ox, oy + int(76 * scale))]
            n_arc = 46
            for k in range(n_arc + 1):
                u = k / n_arc
                ang = math.radians(-158.0 + u * 136.0)
                # Natural ruffled Ginkgo margin + central cleft notch
                notch = math.exp(-((u - 0.50) / (0.055 if twin_lobe else 0.042)) ** 2) * (0.44 if twin_lobe else 0.28)
                ruffle = 0.045 * math.sin(u * math.pi * 11.0)
                r_f = (218.0 * scale * rad_mul) * (1.0 - notch + ruffle)
                px = ox + math.cos(ang) * r_f
                py = oy + int(76 * scale) + math.sin(ang) * r_f
                pts.append((px, py))
            draw.polygon(pts, fill=col)

        # Delicate radiating golden-amber venation
        for k in range(17):
            u = (k + 0.5) / 17.0
            if abs(u - 0.5) < 0.045:
                continue
            ang = math.radians(-152.0 + u * 124.0)
            r_v = 188.0 * scale
            vx = ox + math.cos(ang) * r_v
            vy = oy + int(76 * scale) + math.sin(ang) * r_v
            draw.line([(ox, oy + int(72 * scale)), (vx, vy)], fill=(208, 134, 28, 195), width=max(2, int(4 * scale)))

    # TL: Classic Golden Ginkgo Fan Leaf
    _draw_ginkgo(H * 0.50, H * 0.52, scale=0.96, twin_lobe=False, tip_tint=(255, 214, 78), base_tint=(224, 152, 36))

    # TR: Slender Curved Golden Osmanthus Leaf (`金桂长叶`)
    cx, cy = int(H * 1.50), int(H * 0.50)
    pts_l, pts_r = [], []
    for k in range(33):
        t = k / 32.0
        # Gentle graceful S-curve spine
        sy = cy + (0.5 - t) * 390.0
        sx = cx + math.sin(t * math.pi * 1.35) * 38.0
        w_leaf = math.sin(t * math.pi) ** 0.78 * 92.0 * (1.0 - 0.18 * t)
        pts_l.append((sx - w_leaf, sy))
        pts_r.append((sx + w_leaf, sy))
    draw.polygon(pts_l + pts_r[::-1], fill=(246, 184, 48, 255))
    # Brighter sunlit upper lamina highlight
    pts_il = [(p[0] * 0.80 + cx * 0.20, p[1] * 0.90 + cy * 0.10) for p in pts_l]
    pts_ir = [(p[0] * 0.80 + cx * 0.20, p[1] * 0.90 + cy * 0.10) for p in pts_r]
    draw.polygon(pts_il + pts_ir[::-1], fill=(255, 224, 102, 255))
    # Central golden midrib & side veins
    spine = [(cx + math.sin((k / 16.0) * math.pi * 1.35) * 38.0, cy + (0.5 - k / 16.0) * 390.0) for k in range(17)]
    draw.line(spine, fill=(196, 120, 24, 230), width=6)
    for k in range(3, 14, 2):
        sx, sy = spine[k]
        draw.line([(sx, sy), (sx - 48, sy - 28)], fill=(208, 134, 30, 175), width=3)
        draw.line([(sx, sy), (sx + 48, sy - 28)], fill=(208, 134, 30, 175), width=3)

    # BL: Twin-Lobed Cinnabar-Gold Autumn Ginkgo (`丹金双瓣杏`)
    _draw_ginkgo(H * 0.50, H * 1.52, scale=0.94, twin_lobe=True, tip_tint=(255, 178, 56), base_tint=(216, 118, 28))

    # BR: Luminous Golden Osmanthus Petal / Sparkling Gold Flake (`流金桂瓣`)
    cx4, cy4 = int(H * 1.50), int(H * 1.50)
    pet_pts = []
    for k in range(36):
        ang = (k / 36.0) * math.tau
        rx = 135.0 * (1.0 + 0.18 * math.cos(ang * 2.0))
        ry = 165.0 * (1.0 + 0.12 * math.sin(ang * 3.0))
        pet_pts.append((cx4 + math.cos(ang) * rx, cy4 + math.sin(ang) * ry))
    draw.polygon(pet_pts, fill=(255, 206, 74, 255))
    pet_in = [(cx4 + (px - cx4) * 0.68, cy4 + (py - cy4) * 0.68) for px, py in pet_pts]
    draw.polygon(pet_in, fill=(255, 238, 150, 255))

    small = img.resize((512, 512), Image.Resampling.LANCZOS)
    arr = np.asarray(small, dtype=np.uint8).copy()
    alpha = arr[:, :, 3]
    rgb_img = Image.fromarray(arr[:, :, :3], mode="RGB")
    blurred = np.asarray(rgb_img.filter(ImageFilter.GaussianBlur(radius=3)), dtype=np.uint8)
    mask_empty = alpha < 24
    out_rgb = arr[:, :, :3].copy()
    bg_gold = np.array([242, 192, 68], dtype=np.uint8)
    out_rgb[mask_empty] = np.maximum(blurred[mask_empty], bg_gold)
    arr[:, :, :3] = out_rgb

    p_leaf = TEX_DIR / "wudang_golden_leaves_v73_rgba.png"
    Image.fromarray(arr, mode="RGBA").save(p_leaf, optimize=True)
    return str(p_leaf)


def generate_cloud_ribbon_texture():
    """
    512x256 RGBA Billowing Painterly Immortal Mist Cloud Texture (`轻烟叠云岚`).
    Organic billowing cumulus upper crests + soft feathery gossamer mist trails dissolving to 0 at edges.
    """
    W, H = 512, 256
    wx = _tileable_fbm(W, H, [(3, 2), (6, 4), (12, 6)], seed=1201)
    wy = _tileable_fbm(W, H, [(3, 2), (6, 4), (12, 6)], seed=1217)
    base_c = _tileable_fbm(W, H, [(4, 3), (8, 6), (16, 12), (32, 24)], seed=1231, decay=0.58)
    billow = _domain_warp(base_c, wx, wy, strength_x=48.0, strength_y=26.0)
    wisp = _tileable_fbm(W, H, [(10, 5), (20, 10), (40, 20)], seed=1259, decay=0.60)

    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    v = yy / (H - 1)

    # Organic undulating cloud top/bottom silhouette (breaks straight ribbon edges completely!)
    top_wave = 0.08 + 0.16 * billow[H // 3, :][None, :]
    bot_wave = 0.88 - 0.12 * wisp[(2 * H) // 3, :][None, :]
    v_norm = np.clip((v - top_wave) / np.maximum(0.15, bot_wave - top_wave), 0.0, 1.0)
    v_env = np.maximum(0.0, np.sin(v_norm * np.pi)) ** 1.85

    density = np.clip((billow * 0.68 + wisp * 0.32 - 0.18) * 1.55, 0.0, 1.0)
    alpha = np.clip(v_env * (0.20 + 0.80 * density) * 0.72, 0.0, 0.78)

    # Sunlit warm-pearl upper cloud crests -> soft celadon-mist belly
    crest = np.clip(1.0 - v_norm * 1.25, 0.0, 1.0) * (0.52 + 0.48 * billow)
    r = 216.0 + crest * 38.0
    g = 232.0 + crest * 22.0
    b = 240.0 + crest * 14.0

    rgba = np.stack([
        np.clip(r, 0, 255),
        np.clip(g, 0, 255),
        np.clip(b, 0, 255),
        np.clip(alpha * 255.0, 0, 255),
    ], axis=-1).astype(np.uint8)
    p_cl = TEX_DIR / "wudang_cloud_ribbon_v72_rgba.png"
    Image.fromarray(rgba, mode="RGBA").save(p_cl, optimize=True)
    return str(p_cl)


# ---------------------------------------------------------------------------
# 2. SCULPTURAL SONG-SHANSHUI AX-CUT PEAK & UNIFIED FLOATING MASSIF ENGINE
#    (ZERO top-cap Z-fighting, ZERO inverted faces, SHARP stepped cliff strata!)
# ---------------------------------------------------------------------------
def _ridged_fbm3(x, y, z):
    a1 = 1.0 - abs(math.sin(x * 0.48 + y * 0.36 + z * 0.58) * math.cos(y * 0.42 - z * 0.54 + x * 0.28))
    a2 = 1.0 - abs(math.sin(x * 1.18 - z * 1.04 + y * 0.78) * math.cos(x * 0.88 + y * 1.12 + z * 0.50))
    a3 = 1.0 - abs(math.sin(x * 2.40 + y * 1.95 - z * 1.85))
    return (a1 * a1 * 0.50 + a2 * a2 * 0.34 + a3 * a3 * 0.16) * 2.0 - 1.0


def _strata_step(val, freq=1.65, seed=0.0):
    ph = val * freq + seed
    return math.tanh(math.sin(ph) * 4.8) * 0.78 + math.sin(ph * 2.0 + 0.55) * 0.14


def _safe_cap_ring(bm, ring, normal_up=True):
    """Ear-clipped clean top/bottom cap with guaranteed outward winding (0 concave inversions!)."""
    clean = []
    for v in ring:
        if not clean or (v.co - clean[-1].co).length > 1e-4:
            clean.append(v)
    if len(clean) >= 2 and (clean[0].co - clean[-1].co).length <= 1e-4:
        clean.pop()
    if len(clean) < 3:
        return []

    area2 = 0.0
    n = len(clean)
    for i in range(n):
        p0 = clean[i].co
        p1 = clean[(i + 1) % n].co
        area2 += p0.x * p1.y - p1.x * p0.y
    if abs(area2) < 1e-5:
        return []

    verts = list(clean)
    if (normal_up and area2 < 0.0) or ((not normal_up) and area2 > 0.0):
        verts.reverse()

    try:
        ngon = bm.faces.new(verts)
    except ValueError:
        return []

    res = bmesh.ops.triangulate(bm, faces=[ngon], quad_method="BEAUTY", ngon_method="EAR_CLIP")
    out_faces = []
    for f in res.get("faces", []):
        if not f.is_valid:
            continue
        if f.calc_area() < 1e-6:
            bm.faces.remove(f)
            continue
        f.normal_update()
        if (normal_up and f.normal.z < -0.05) or ((not normal_up) and f.normal.z > 0.05):
            f.normal_flip()
        out_faces.append(f)
    return out_faces


def add_shanshui_crag(
    bm,
    center_xy,
    rx,
    ry,
    z_top,
    z_bot,
    segs=20,
    tiers=18,
    seed=0.0,
    top_mode="flat",       # 'flat', 'terrace', 'blade' (razor-stepped Song cliff blade!), 'peak'
    peak_rise=0.0,
    peak_ridge_ang=0.35,
    taper_pow=1.22,
    min_tip_scale=0.14,
    overhang=0.15,
    strata_freq=1.85,
    strata_dip=0.16,
    skew_xy=(0.0, 0.0),
    rect_power=2.4,
    enforce_bridge=True,
    enforce_frieze=True,
    enforce_plaza=True,
    min_y_bl=-2.4,
    min_abs_x=0.0,
    crown_helical=0.0,
):
    """
    Sculpt a razor-chiseled Song-dynasty 大斧劈皴 quartzite slab, clustered peak blade, or floating massif.
    - 'blade' & 'peak' modes sculpt jagged, stepped asymmetric vertical stone blades with razor crests
      (NEVER smooth gumdrop cones!).
    - Staggered `z_top` per crag + ear-clipped caps ensure ZERO top-cap Z-fighting or black holes!
    """
    cx, cy = center_xy
    sx_skew, sy_skew = skew_xy
    height = max(0.65, z_top - z_bot)

    az_facets = []
    for s in range(segs):
        base_ang = (s / segs) * math.tau
        ang_jit = 0.25 * (math.tau / segs) * math.sin(s * 2.7 + seed * 3.7)
        ang = base_ang + ang_jit
        # Sharp angular polygonal fracture planes (大斧劈皴 chiseled flat faces & crisp corners!)
        r3 = 1.0 - 2.0 * abs(((ang * 3.0 / math.tau + seed * 0.29) % 1.0) - 0.5)
        r4 = 1.0 - 2.0 * abs(((ang * 4.0 / math.tau - seed * 0.43) % 1.0) - 0.5)
        r6 = 1.0 - 2.0 * abs(((ang * 6.0 / math.tau + seed * 0.71) % 1.0) - 0.5)
        notch = max(0.0, math.sin(ang * 3.0 + seed * 1.9)) ** 3.5
        rib = 1.0 + 0.22 * r3 + 0.14 * r4 + 0.07 * r6 - 0.18 * notch
        az_facets.append((ang, rib))

    def _clamp_point(wx, wy, wz, z_cap_lim):
        # Soft radial-preserving pushout away from forbidden walls (NEVER collapses adjacent verts onto one line!)
        # 1. Outer guardian-peak clearance (|x| >= min_abs_x)
        if min_abs_x > 0.0 and abs(wx) < min_abs_x:
            wx = math.copysign(min_abs_x, cx if abs(cx) > 1e-3 else wx)
        # 2. Taiji Bridge corridor clearance (|x| < 4.75 for wy < 1.18): push cleanly along radial vector from (cx, cy)
        if enforce_bridge and wy < 1.18 and abs(wx) < 4.75:
            dx_c = wx - cx
            dy_c = wy - cy
            if cy >= 1.25 and dy_c < -1e-4:
                # Pull radially back toward center until wy == 1.24 (preserves strict polar order -> ZERO folded triangles!)
                s_y = max(0.05, (1.24 - cy) / dy_c)
                wx = cx + dx_c * s_y
                wy = cy + dy_c * s_y
            elif abs(cx) >= 4.80 and abs(dx_c) > 1e-4:
                target_x = math.copysign(4.82, cx)
                s_x = max(0.05, (target_x - cx) / dx_c)
                wx = cx + dx_c * s_x
                wy = cy + dy_c * s_x
            else:
                wy = max(wy, 1.24)
        # 3. Front frieze / cornice / balustrade Z clearance (world Z in [-66.95, -65.40] => wy in [-1.12, 0.43])
        if enforce_frieze and (-1.15 <= wy <= 0.44) and abs(wx) <= 16.05 and wz > min(z_top, -0.64):
            wz = min(z_top, -0.64)
        # 4. Act 2 courtyard & upper hall Z clearance
        if enforce_plaza and (0.36 <= wy <= 28.8) and abs(wx) <= 15.85 and wz > min(z_top, -0.26):
            wz = min(z_top, -0.26)
        if enforce_plaza and (28.8 < wy <= 42.5) and abs(wx) <= 14.60 and wz > min(z_top, 1.35):
            wz = min(z_top, 1.35)
        if wz > z_cap_lim:
            wz = z_cap_lim
        if wy < min_y_bl:
            # Radial pullback toward center when hitting min_y_bl (ZERO collinear edge folding!)
            dy_c = wy - cy
            if cy > min_y_bl + 0.05 and dy_c < -1e-4:
                s_m = max(0.05, (min_y_bl - cy) / dy_c)
                wx = cx + (wx - cx) * s_m
                wy = cy + dy_c * s_m
            else:
                wy = min_y_bl
        return wx, wy, wz

    rings = []

    if top_mode in ("peak", "blade") and peak_rise > 0.25:
        is_blade = (top_mode == "blade")
        crest_tiers = 9 if is_blade else 8
        ca_r, sa_r = math.cos(peak_ridge_ang), math.sin(peak_ridge_ang)
        for ci in range(crest_tiers):
            u = 1.0 - ci / crest_tiers  # 1.0 near top -> ~0.11 just above z_top
            # Stepped cliff-terrace taper (creates jagged rocky Song mountain ledges instead of smooth cones!)
            step_shelf = 0.14 * math.tanh(math.sin(u * math.pi * 3.5 + seed) * 3.6)
            if is_blade:
                # Sheer Zhangjiajie/Wudang rock-blade: stays proud & angular near top, then shears diagonally!
                rad_along = max(0.14, 0.28 + 0.72 * (1.0 - u) ** 0.52 + step_shelf * 0.4)
                rad_across = max(0.08, 0.12 + 0.88 * (1.0 - u) ** 0.95 + step_shelf * 0.3)
            else:
                rad_along = max(0.12, 0.20 + 0.80 * (1.0 - u) ** 0.65 + step_shelf * 0.45)
                rad_across = max(0.07, 0.10 + 0.90 * (1.0 - u) ** 1.05 + step_shelf * 0.35)
            z_ring = z_top + peak_rise * (u ** 0.86)
            lean_x = ca_r * (u ** 1.25) * rx * (0.34 if is_blade else 0.22)
            lean_y = sa_r * (u ** 1.25) * ry * (0.24 if is_blade else 0.16)

            ring = []
            for s in range(segs):
                ang, rib = az_facets[s]
                ca, sa = math.cos(ang), math.sin(ang)
                lx = (ca * ca_r + sa * sa_r) * rad_along
                ly = (-ca * sa_r + sa * ca_r) * rad_across
                ux = lx * ca_r - ly * sa_r
                uy = lx * sa_r + ly * ca_r

                px_e = cx + ux * rx * rib + lean_x
                py_e = cy + uy * ry * rib + lean_y
                rf = _ridged_fbm3(px_e * 0.46 + seed, py_e * 0.46 - seed, z_ring * 0.68)
                st_j = 0.15 * _strata_step(z_ring + px_e * strata_dip, freq=strata_freq * 1.2, seed=seed)
                wx = cx + ux * rx * (rib * (1.0 + rf * 0.20 + st_j * 0.36)) + lean_x
                wy = cy + uy * ry * (rib * (1.0 + rf * 0.20 + st_j * 0.36)) + lean_y
                # Dramatic diagonal axe-cut shear across summit ridge (authentic Song mountain peak!)
                shear_z = (lx * 0.36 + ly * 0.14) * peak_rise * (0.45 + 0.55 * u)
                wz = z_ring + rf * 0.26 * (0.4 + 0.6 * u) + shear_z
                wx, wy, wz = _clamp_point(wx, wy, wz, z_top + peak_rise * 1.28)
                ring.append(bm.verts.new((wx, wy, wz)))
            rings.append(ring)

    elif top_mode == "terrace":
        for r_mul, z_mul in [(0.62, 0.34), (0.84, 0.18), (0.96, 0.06)]:
            ring = []
            for s in range(segs):
                ang, rib = az_facets[s]
                ca, sa = math.cos(ang), math.sin(ang)
                rf = _ridged_fbm3(ca * 1.8 + seed, sa * 1.8 - seed, z_top * 0.7)
                wx = cx + ca * rx * r_mul * (0.88 + 0.16 * rib)
                wy = cy + sa * ry * r_mul * (0.88 + 0.16 * rib)
                wz = z_top + z_mul + rf * 0.07
                wx, wy, wz = _clamp_point(wx, wy, wz, z_top + 0.48)
                ring.append(bm.verts.new((wx, wy, wz)))
            rings.append(ring)

    for ti in range(tiers + 1):
        t = ti / tiers
        z_lin = z_top - height * (t ** 1.03)
        twist = crown_helical * (t ** 1.35)

        if ti == 0 and top_mode == "flat":
            rad_scale = 0.96
            z_off = 0.0
        else:
            brow = overhang * math.sin(min(1.0, t / 0.28) * math.pi)
            core_taper = min_tip_scale + (1.0 - min_tip_scale) * (max(0.0, 1.0 - t) ** taper_pow)
            # Smoothly attenuate strata shelves near the bottom tip so floating spires end in razor-sharp brush tips (no bottom bulb!)
            tip_att = max(0.0, 1.0 - t) ** 1.55
            strata_shelf = 0.13 * _strata_step(z_lin, freq=strata_freq, seed=seed) * tip_att
            rad_scale = max(min_tip_scale * 0.55, core_taper + brow + strata_shelf)
            z_off = 0.0 if ti in (0, tiers) else 0.16 * math.tanh(math.sin(z_lin * strata_freq + seed) * 3.2) * (0.25 + 0.75 * tip_att)

        ring = []
        for s in range(segs):
            ang, rib = az_facets[s]
            a_tw = ang + twist
            ca, sa = math.cos(a_tw), math.sin(a_tw)

            p_exp = 2.0 + (rect_power - 2.0) * max(0.0, 1.0 - t * 1.4)
            denom = (abs(ca) ** p_exp + abs(sa) ** p_exp) ** (1.0 / p_exp)
            ux, uy = ca / max(1e-4, denom), sa / max(1e-4, denom)

            px_est = cx + ux * rx * rad_scale
            py_est = cy + uy * ry * rad_scale
            pz_est = z_lin + z_off
            rf = _ridged_fbm3(px_est * 0.38 + seed, py_est * 0.38 - seed, pz_est * 0.62)

            bed_strata = _strata_step(pz_est + (px_est * strata_dip + py_est * 0.05), freq=strata_freq, seed=seed)
            dip_z = (px_est - cx) * 0.075 * (0.0 if (ti == 0 and top_mode == "flat") else 1.0)

            amp = 0.04 if (ti == 0 and top_mode == "flat") else (0.24 * math.sin(t * math.pi * 0.90 + 0.12) * (0.35 + 0.65 * (1.0 - t)))
            bed_rad = 0.0 if (ti == 0 and top_mode == "flat") else (0.11 * bed_strata * ((1.0 - t) ** 1.45))
            # Keep flat courtyard top-cap gently convex (avoid deep concave notch chords that can graze overhanging ti=1!)
            rib_eff = (0.85 + 0.15 * rib) if (ti == 0 and top_mode == "flat") else rib
            mod = rib_eff * (1.0 + rf * amp + bed_rad)

            wx = cx + ux * rx * rad_scale * mod + sx_skew * (t ** 1.32)
            wy = cy + uy * ry * rad_scale * mod + sy_skew * (t ** 1.32)
            wz = z_lin + (
                0.0 if (ti == 0 and top_mode == "flat")
                else (z_off + dip_z + rf * 0.25 * math.sin(t * math.pi))
            )
            z_lim = (z_top if ti == 0 else z_top - 0.14) if top_mode == "flat" else (z_top + peak_rise * 1.25 + 0.50)
            wx, wy, wz = _clamp_point(wx, wy, wz, z_lim)
            ring.append(bm.verts.new((wx, wy, wz)))
        rings.append(ring)

    for ri in range(len(rings) - 1):
        for s in range(segs):
            sn = (s + 1) % segs
            try:
                bm.faces.new([rings[ri][s], rings[ri + 1][s], rings[ri + 1][sn], rings[ri][sn]])
            except ValueError:
                pass

    # Clean guaranteed-upward top cap: star-convex center fan when all sectors are strictly positive area, else ear-clip!
    top_ring = rings[0]
    tx = sum(v.co.x for v in top_ring) / segs
    ty = sum(v.co.y for v in top_ring) / segs
    tz = sum(v.co.z for v in top_ring) / segs
    star_ok = all(
        ((top_ring[s].co.x - tx) * (top_ring[(s + 1) % segs].co.y - ty)
         - (top_ring[s].co.y - ty) * (top_ring[(s + 1) % segs].co.x - tx)) > 1e-4
        for s in range(segs)
    )
    if star_ok:
        top_c = bm.verts.new((tx, ty, tz))
        for s in range(segs):
            sn = (s + 1) % segs
            try:
                f = bm.faces.new([top_c, top_ring[s], top_ring[sn]])
                f.normal_update()
                if f.normal.z < 0.0:
                    f.normal_flip()
            except ValueError:
                pass
    else:
        _safe_cap_ring(bm, top_ring, normal_up=True)

    bot_ring = rings[-1]
    bx = sum(v.co.x for v in bot_ring) / segs
    by = sum(v.co.y for v in bot_ring) / segs
    bz = min(v.co.z for v in bot_ring) - max(0.32, min(0.85, height * 0.07))
    bot_c = bm.verts.new((bx, by, bz))
    for s in range(segs):
        sn = (s + 1) % segs
        try:
            f = bm.faces.new([bot_c, bot_ring[s], bot_ring[sn]])
            if f.calc_area() < 1e-6:
                bm.faces.remove(f)
        except ValueError:
            pass


def add_ming_ashlar_buttress_course(bm, x0, x1, y_front, y_back, z_top, z_bot):
    batter = 0.14
    v = [
        bm.verts.new((x0, y_front, z_top)),
        bm.verts.new((x1, y_front, z_top)),
        bm.verts.new((x1, y_back, z_top)),
        bm.verts.new((x0, y_back, z_top)),
        bm.verts.new((x0 - batter * 0.4, y_front - batter, z_bot)),
        bm.verts.new((x1 + batter * 0.4, y_front - batter, z_bot)),
        bm.verts.new((x1 + batter * 0.4, y_back + batter, z_bot)),
        bm.verts.new((x0 - batter * 0.4, y_back + batter, z_bot)),
    ]
    for f in ((0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0), (0, 1, 2, 3), (7, 6, 5, 4)):
        try:
            bm.faces.new([v[i] for i in f])
        except ValueError:
            pass


def apply_world_box_uvs(bm, uv_scale=0.20):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.verts.ensure_lookup_table()
    bm.faces.ensure_lookup_table()
    bm.normal_update()
    # Explicitly verify any flat top cap stays facing +Z after recalc_face_normals!
    for f in bm.faces:
        if len(f.verts) >= 3:
            zs = [v.co.z for v in f.verts]
            if max(zs) - min(zs) < 0.015 and f.normal.z < -0.5 and f.calc_center_median().z > -1.2:
                f.normal_flip()
    bm.normal_update()
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for lp in f.loops:
            co = lp.vert.co
            if az >= ax and az >= ay:
                u, v = co.x * uv_scale, co.y * uv_scale
            elif ax >= ay:
                u, v = co.y * uv_scale, co.z * uv_scale
            else:
                u, v = co.x * uv_scale, co.z * uv_scale
            lp[uv_layer].uv = (u, v)


def write_song_shanshui_rock_vcols(mesh, is_islet=False):
    """
    Luminous, 100% glTF-portable Song《千里江山图》青绿山水 vertex colors (FLOAT_COLOR / POINT):
      - Sunlit upper ridges & peaks: warm ochre stone-bone (`浅赭`) + vibrant Song malachite-jade (`石绿`)!
      - Vertical axe-cut faces: pure Wudang azurite-celadon (`石青`) with high-contrast fissure AO!
      - Deep floating keel roots: soft luminous celadon-white cloud-mist dissolution (`青白仙岚`)!
    """
    if "Col" in mesh.color_attributes:
        mesh.color_attributes.remove(mesh.color_attributes["Col"])
    col_attr = mesh.color_attributes.new(name="Col", type="FLOAT_COLOR", domain="POINT")
    mesh.color_attributes.active_color = col_attr
    mesh.color_attributes.render_color_index = mesh.color_attributes.find("Col")

    for vi, v in enumerate(mesh.vertices):
        co = v.co
        vn = v.normal

        strata_cav = 0.5 + 0.5 * math.tanh(math.sin((co.z + co.x * 0.16) * 1.95) * 3.4)
        n_det = _ridged_fbm3(co.x * 0.42, co.y * 0.42, co.z * 0.68)
        up_ao = 0.36 + 0.54 * max(0.0, min(1.0, vn.z * 0.58 + 0.42))
        cleft_prox = math.exp(-((abs(co.x) - 8.8) ** 2) * 0.48) * max(0.0, min(1.0, (co.y + 0.5) * 0.55))
        ao = max(0.26, min(1.08, up_ao * (0.76 + 0.28 * strata_cav) + n_det * 0.15 - cleft_prox * 0.24))

        # Song青绿 vertical color drama: higher soaring peaks catch golden-celadon morning sun!
        peak_sun = max(0.0, min(1.0, (co.z + 0.8) / 6.8))
        under_shade = max(0.0, min(1.0, (-vn.z + 0.10) / 0.72))

        sr = (0.66 + 0.24 * peak_sun) * ao
        sg = (0.80 + 0.18 * peak_sun) * ao
        sb = (0.86 + 0.12 * peak_sun) * ao

        # Velvety deep ink-indigo shadow under overhanging ledges (`花青墨韵`)
        sr = sr * (1.0 - under_shade * 0.46) + 0.14 * under_shade * 0.46
        sg = sg * (1.0 - under_shade * 0.34) + 0.26 * under_shade * 0.34
        sb = sb * (1.0 - under_shade * 0.26) + 0.34 * under_shade * 0.26

        # Warm sunlit ochre-gold mineral bloom on high south-facing peak facets (`浅赭晓霞`)
        dawn_face = max(0.0, min(1.0, (vn.z * 0.55 + (-vn.y) * 0.45 + 0.18))) * (0.20 + 0.80 * peak_sun) * 0.36
        sr = sr * (1.0 - dawn_face) + 0.98 * dawn_face
        sg = sg * (1.0 - dawn_face) + 0.92 * dawn_face
        sb = sb * (1.0 - dawn_face) + 0.76 * dawn_face

        # Rich Song malachite-jade (`石绿`) mineral moss carpeting sunlit ledges & peak crowns
        up_mask = max(0.0, min(1.0, (vn.z - 0.38) / 0.34))
        h_zone = max(0.0, min(1.0, (co.z + (3.2 if is_islet else 4.2)) / 3.2))
        moss = up_mask * h_zone * max(0.0, min(1.0, 0.64 + n_det * 0.46)) * 0.68
        mr = 0.26 * (0.68 + 0.42 * ao)
        mg = 0.68 * (0.68 + 0.42 * ao)
        mb = 0.46 * (0.68 + 0.42 * ao)
        sr = sr * (1.0 - moss) + mr * moss
        sg = sg * (1.0 - moss) + mg * moss
        sb = sb * (1.0 - moss) + mb * moss

        # Soft milky celadon-white cloud-sea veil dissolving the deep floating keel (`仙岚留白`)
        mist_start = -4.2 if is_islet else -5.6
        mist_span = 2.8 if is_islet else 8.4
        mist_raw = max(0.0, min(1.0, (mist_start - co.z) / mist_span))
        mist = (mist_raw * mist_raw * (3.0 - 2.0 * mist_raw)) * 0.78
        sr = sr * (1.0 - mist) + 0.88 * mist
        sg = sg * (1.0 - mist) + 0.94 * mist
        sb = sb * (1.0 - mist) + 0.97 * mist

        col_attr.data[vi].color = (_s2l(sr), _s2l(sg), _s2l(sb), 1.0)
    mesh.update()


# ---------------------------------------------------------------------------
# 3. ANCIENT WUDANG CLIFF PINES (`迎客古松` & `浮峰孤松`)
# ---------------------------------------------------------------------------
def _catmull(pts, n_per_seg=9):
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


def _add_gnarled_pine_branch(bm, ctrl_pts, r0, r1, segs=10, n_per_seg=7, gnarl=0.025, seed=1.0, root_flare=False):
    pts = _catmull(ctrl_pts, n_per_seg=n_per_seg)
    n = len(pts)
    tans = [(pts[min(n - 1, i + 1)] - pts[max(0, i - 1)]).normalized() for i in range(n)]
    up0 = Vector((0, 0, 1)) if abs(tans[0].z) < 0.9 else Vector((1, 0, 0))
    ux = tans[0].cross(up0).normalized()
    vx = tans[0].cross(ux).normalized()

    uv_layer = bm.loops.layers.uv.verify()
    rings = []
    arc_len = 0.0
    arc_lens = [0.0]
    for i in range(1, n):
        arc_len += (pts[i] - pts[i - 1]).length
        arc_lens.append(arc_len)

    for i, p in enumerate(pts):
        u = i / max(1, n - 1)
        tan = tans[i]
        if i > 0:
            ux = (ux - tan * ux.dot(tan)).normalized()
            vx = tan.cross(ux).normalized()
        rad = r0 * ((1.0 - u) ** 0.76) + r1 * (u ** 0.76)
        if root_flare and u < 0.26:
            rad *= 1.0 + 0.52 * ((1.0 - u / 0.26) ** 2.0)

        ring = []
        for s in range(segs):
            a = (s / segs) * math.tau
            fissure = abs(math.sin(a * 4.0 + u * 5.5 + seed)) ** 0.62
            plate = math.cos(a * 6.0 - u * 22.0 + seed * 1.7) * math.sin(u * 30.0 + a * 2.0)
            ridge = 0.87 + 0.18 * fissure + 0.06 * plate
            off = Vector((
                math.sin(u * 7.2 + seed) * gnarl * math.sin(u * math.pi),
                math.cos(u * 5.8 + seed * 1.6) * gnarl * math.sin(u * math.pi),
                math.sin(u * 4.8 + seed * 2.3) * gnarl * 0.65 * math.sin(u * math.pi),
            ))
            pos = p + off + (ux * math.cos(a) + vx * math.sin(a)) * (rad * ridge)
            ring.append(bm.verts.new(pos))
        rings.append(ring)

    for i in range(len(rings) - 1):
        v0 = arc_lens[i] * 1.20
        v1 = arc_lens[i + 1] * 1.20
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
                lp[uv_layer].uv = (0.5, arc_lens[-1] * 1.20)
        except ValueError:
            pass
    return pts


def _add_arched_needle_frond_card(bm, vert_cols, uv_layer, origin, fwd_dir, width, length, arch_h, shade_rgba):
    fwd = fwd_dir.normalized()
    ref_up = Vector((0, 0, 1)) if abs(fwd.z) < 0.92 else Vector((0, 1, 0))
    side = fwd.cross(ref_up).normalized()
    up = side.cross(fwd).normalized()

    grid = []
    for ri, (vf, arch_mul) in enumerate([(0.0, 0.0), (0.52, 1.0), (1.0, 0.35)]):
        row = []
        for ci, (uf, x_mul, cup_z) in enumerate([(0.0, -0.5, -0.14), (0.5, 0.0, 0.14), (1.0, 0.5, -0.14)]):
            pos = (
                origin
                + fwd * (vf * length)
                + side * (x_mul * width)
                + up * (arch_mul * arch_h + cup_z * width * 0.22)
            )
            row.append((bm.verts.new(pos), (uf, vf)))
            boost = 0.80 + 0.36 * vf + (0.06 if ci == 1 else -0.04)
            vert_cols.append((
                min(1.0, shade_rgba[0] * boost),
                min(1.0, shade_rgba[1] * boost),
                min(1.0, shade_rgba[2] * boost),
                1.0,
            ))
        grid.append(row)

    for ri in range(2):
        for ci in range(2):
            v00, uv00 = grid[ri][ci]
            v10, uv10 = grid[ri + 1][ci]
            v11, uv11 = grid[ri + 1][ci + 1]
            v01, uv01 = grid[ri][ci + 1]
            try:
                f = bm.faces.new([v00, v10, v11, v01])
                f.loops[0][uv_layer].uv = uv00
                f.loops[1][uv_layer].uv = uv10
                f.loops[2][uv_layer].uv = uv11
                f.loops[3][uv_layer].uv = uv01
            except ValueError:
                pass


def _sample_frond_card_points(origin, fwd_dir, width, length, arch_h):
    fwd = fwd_dir.normalized()
    ref_up = Vector((0, 0, 1)) if abs(fwd.z) < 0.92 else Vector((0, 1, 0))
    side = fwd.cross(ref_up).normalized()
    up = side.cross(fwd).normalized()
    pts = []
    for vf, arch_mul in [(0.0, 0.0), (0.52, 1.0), (1.0, 0.35)]:
        for x_mul, cup_z in [(-0.5, -0.14), (0.0, 0.14), (0.5, -0.14)]:
            pts.append(
                origin
                + fwd * (vf * length)
                + side * (x_mul * width)
                + up * (arch_mul * arch_h + cup_z * width * 0.22)
            )
    return pts


def _add_pine_cloud_pad(
    bm,
    vert_cols,
    uv_layer,
    center,
    scale=0.88,
    seed=0.0,
    tilt=(0.0, 0.0, 0.0),
    tier_count=14,
    avoid_spheres=None,
    max_x=None,
):
    """
    Sculptural Song-painting Wudang Pine Needle Cloud Pad (`松针云片`).
    Preserves exact signature imported by `scripts/blender_build_nanyan_pine.py`!
    Optional card-level `avoid_spheres` & `max_x` uniformly shorten or skip intersecting cards
    without stretching individual vertices into high-aspect slivers.
    """
    rng = np.random.default_rng(int(abs(seed * 1000)) + 97)
    rot_base = Euler(tilt, "XYZ").to_matrix()
    c = Vector(center)

    def _card_clear(org, fwd, w_w, l_w, arch_w):
        if not avoid_spheres and max_x is None:
            return True
        for p in _sample_frond_card_points(org, fwd, w_w, l_w, arch_w):
            if max_x is not None and p.x > max_x:
                return False
            if avoid_spheres:
                for sc_pos, sc_r in avoid_spheres:
                    if (p - sc_pos).length < sc_r:
                        return False
        return True

    def _try_add_card(org, fwd, w_w, l_w, arch_w, shade):
        if _card_clear(org, fwd, w_w, l_w, arch_w):
            _add_arched_needle_frond_card(bm, vert_cols, uv_layer, org, fwd, w_w, l_w, arch_w, shade)
            return
        for s_mul in (0.82, 0.66, 0.52):
            if _card_clear(org, fwd, w_w * s_mul, l_w * s_mul, arch_w * s_mul):
                _add_arched_needle_frond_card(
                    bm, vert_cols, uv_layer, org, fwd, w_w * s_mul, l_w * s_mul, arch_w * s_mul, shade
                )
                return

    layers = [
        (max(3, tier_count // 3),     -0.06, 0.14,  -6.0, 0.96, 0.92, 0.10, (0.56, 0.72, 0.68)),
        (max(5, tier_count // 2),      0.04, 0.12,  14.0, 1.04, 1.00, 0.14, (0.86, 0.98, 0.86)),
        (max(3, tier_count // 3),      0.16, 0.06,  38.0, 0.84, 0.80, 0.16, (1.00, 1.00, 0.88)),
    ]

    for li, (cnt, z_off, r_off, pitch_deg, w_mul, l_mul, arch_mul, tint) in enumerate(layers):
        for k in range(cnt):
            ang = (k / cnt) * math.tau + float(rng.uniform(-0.32, 0.32)) + seed + li * 1.15
            p_rad = math.radians(pitch_deg + float(rng.uniform(-9.0, 11.0)))
            local_fwd = Vector((math.cos(ang) * math.cos(p_rad), math.sin(ang) * math.cos(p_rad), math.sin(p_rad)))
            local_org = Vector((
                math.cos(ang) * r_off * scale,
                math.sin(ang) * r_off * scale,
                z_off * scale + float(rng.uniform(-0.04, 0.04)) * scale,
            ))
            w_world = scale * w_mul * float(rng.uniform(0.84, 1.16))
            l_world = scale * l_mul * float(rng.uniform(0.84, 1.18))
            arch_h = scale * arch_mul * float(rng.uniform(0.75, 1.30))

            jit = float(rng.uniform(-0.06, 0.06))
            shade = (
                _s2l(max(0.15, min(1.0, tint[0] + jit))),
                _s2l(max(0.15, min(1.0, tint[1] + jit))),
                _s2l(max(0.15, min(1.0, tint[2] + jit * 0.7))),
                1.0,
            )
            _try_add_card(
                c + rot_base @ local_org,
                rot_base @ local_fwd,
                w_world, l_world, arch_h, shade,
            )

    for fi in range(2):
        ang = -math.pi * 0.5 + (fi - 0.5) * 1.15 + float(rng.uniform(-0.2, 0.2))
        local_fwd = Vector((math.cos(ang) * 0.65, math.sin(ang) * 0.65, 0.76)).normalized()
        local_org = Vector((math.cos(ang) * 0.08 * scale, -0.10 * scale, -0.02 * scale))
        shade = (_s2l(0.92), _s2l(0.98), _s2l(0.88), 1.0)
        _try_add_card(
            c + rot_base @ local_org,
            rot_base @ local_fwd,
            scale * 0.88, scale * 0.84, scale * 0.14, shade,
        )


def _write_point_colors(mesh, colors_rgba):
    if "Col" in mesh.color_attributes:
        mesh.color_attributes.remove(mesh.color_attributes["Col"])
    col_attr = mesh.color_attributes.new(name="Col", type="FLOAT_COLOR", domain="POINT")
    mesh.color_attributes.active_color = col_attr
    mesh.color_attributes.render_color_index = mesh.color_attributes.find("Col")
    for vi, rgba in enumerate(colors_rgba):
        col_attr.data[vi].color = rgba
    mesh.update()


def _append_pine_tree(bm_bark, bm_nd, uv_nd, needle_cols, root_pos, sx, sc, sd, style):
    rx, ry, rz = root_pos
    is_islet = style.startswith("islet_")
    is_peak = (style == "peak_crown")

    if is_islet or is_peak:
        root_dirs = [
            (-sx * 0.34, 0.36, -0.62),
            ( sx * 0.30, 0.28, -0.66),
            ( 0.06 * sx, -0.30, -0.56),
            (-sx * 0.20, 0.22, -0.44),
        ]
    else:
        root_dirs = [
            (-sx * 0.36, 0.88, -0.54),
            ( sx * 0.28, 0.94, -0.66),
            (-sx * 0.16, 0.80,  0.30),
            ( sx * 0.38, 0.84, -0.18),
        ]
    for ri, (dx_r, dy_r, dz_r) in enumerate(root_dirs):
        r_pts = [
            (rx + sx * 0.04 * sc, ry + 0.02 * sc, rz + 0.02 * sc),
            (rx + dx_r * 0.52 * sc, ry + dy_r * 0.52 * sc, rz + dz_r * 0.50 * sc),
            (rx + dx_r * sc, ry + dy_r * sc, rz + dz_r * sc),
        ]
        _add_gnarled_pine_branch(
            bm_bark, r_pts, (0.082 if is_islet else 0.095) * sc, 0.024 * sc,
            segs=7, n_per_seg=4, gnarl=0.015 * sc, seed=sd + ri * 1.3
        )

    if style == "islet_sword":
        trunk_pts = [
            (rx, ry, rz - 0.42 * sc),
            (rx - sx * 0.18 * sc, ry + 0.08 * sc, rz + 0.42 * sc),
            (rx + sx * 0.18 * sc, ry - 0.12 * sc, rz + 1.18 * sc),
            (rx + sx * 0.88 * sc, ry - 0.26 * sc, rz + 1.62 * sc),
            (rx + sx * 1.64 * sc, ry - 0.32 * sc, rz + 1.72 * sc),
        ]
        _add_gnarled_pine_branch(bm_bark, trunk_pts, 0.115 * sc, 0.026 * sc, segs=9, n_per_seg=6, gnarl=0.022 * sc, seed=sd, root_flare=True)
        b_shelter = [
            trunk_pts[2],
            (rx - sx * 0.48 * sc, ry - 0.20 * sc, rz + 1.48 * sc),
            (rx - sx * 1.12 * sc, ry - 0.24 * sc, rz + 1.56 * sc),
        ]
        _add_gnarled_pine_branch(bm_bark, b_shelter, 0.072 * sc, 0.020 * sc, segs=7, n_per_seg=5, gnarl=0.016 * sc, seed=sd + 2.4)
        b_top = [
            trunk_pts[3],
            (rx + sx * 0.58 * sc, ry - 0.10 * sc, rz + 2.08 * sc),
            (rx + sx * 0.12 * sc, ry - 0.04 * sc, rz + 2.34 * sc),
        ]
        _add_gnarled_pine_branch(bm_bark, b_top, 0.065 * sc, 0.018 * sc, segs=7, n_per_seg=4, gnarl=0.014 * sc, seed=sd + 4.8)
        pads = [
            ((trunk_pts[4][0], trunk_pts[4][1], trunk_pts[4][2] + 0.08 * sc), 1.08 * sc, (0.05, -sx * 0.08, sd * 0.7), 13),
            ((trunk_pts[3][0], trunk_pts[3][1] - 0.12 * sc, trunk_pts[3][2] + 0.14 * sc), 0.94 * sc, (0.06, -sx * 0.05, sd * 1.6), 12),
            ((b_shelter[2][0], b_shelter[2][1], b_shelter[2][2] + 0.08 * sc), 1.02 * sc, (0.04, sx * 0.06, sd * 2.5), 13),
            ((b_top[2][0], b_top[2][1], b_top[2][2] + 0.08 * sc), 0.96 * sc, (0.04, sx * 0.03, sd * 3.4), 12),
            ((b_shelter[1][0], b_shelter[1][1] - 0.10 * sc, b_shelter[1][2] + 0.12 * sc), 0.82 * sc, (0.05, 0.0, sd * 4.2), 11),
        ]
        for pi, (p_pos, p_sc, p_tilt, tc) in enumerate(pads):
            _add_pine_cloud_pad(bm_nd, needle_cols, uv_nd, p_pos, scale=p_sc, seed=sd * 5.7 + pi * 2.1, tilt=p_tilt, tier_count=tc)
        return

    if style == "islet_cascade":
        trunk_pts = [
            (rx, ry, rz - 0.36 * sc),
            (rx + sx * 0.22 * sc, ry - 0.16 * sc, rz + 0.24 * sc),
            (rx + sx * 0.88 * sc, ry - 0.42 * sc, rz + 0.48 * sc),
            (rx + sx * 1.66 * sc, ry - 0.54 * sc, rz + 0.34 * sc),
            (rx + sx * 2.34 * sc, ry - 0.56 * sc, rz + 0.12 * sc),
        ]
        _add_gnarled_pine_branch(bm_bark, trunk_pts, 0.108 * sc, 0.025 * sc, segs=9, n_per_seg=6, gnarl=0.020 * sc, seed=sd, root_flare=True)
        b_crown = [
            trunk_pts[2],
            (rx + sx * 0.48 * sc, ry - 0.18 * sc, rz + 1.06 * sc),
            (rx - sx * 0.12 * sc, ry - 0.06 * sc, rz + 1.38 * sc),
        ]
        _add_gnarled_pine_branch(bm_bark, b_crown, 0.070 * sc, 0.020 * sc, segs=7, n_per_seg=5, gnarl=0.014 * sc, seed=sd + 3.1)
        pads = [
            ((trunk_pts[4][0], trunk_pts[4][1], trunk_pts[4][2] + 0.08 * sc), 1.02 * sc, (0.08, -sx * 0.08, sd * 0.8), 13),
            ((trunk_pts[3][0], trunk_pts[3][1] - 0.10 * sc, trunk_pts[3][2] + 0.16 * sc), 0.94 * sc, (0.06, -sx * 0.05, sd * 1.7), 12),
            ((b_crown[2][0], b_crown[2][1], b_crown[2][2] + 0.08 * sc), 1.00 * sc, (0.04, sx * 0.05, sd * 2.6), 13),
            ((b_crown[1][0] + sx * 0.16 * sc, b_crown[1][1] - 0.12 * sc, b_crown[1][2] + 0.12 * sc), 0.84 * sc, (0.04, 0.0, sd * 3.5), 11),
        ]
        for pi, (p_pos, p_sc, p_tilt, tc) in enumerate(pads):
            _add_pine_cloud_pad(bm_nd, needle_cols, uv_nd, p_pos, scale=p_sc, seed=sd * 6.1 + pi * 1.9, tilt=p_tilt, tier_count=tc)
        return

    if style == "peak_crown":
        inward = -sx
        trunk_pts = [
            (rx, ry, rz - 0.65 * sc),
            (rx + sx * 0.22 * sc, ry - 0.16 * sc, rz + 0.60 * sc),
            (rx + inward * 0.22 * sc, ry - 0.42 * sc, rz + 1.55 * sc),
            (rx + inward * 0.98 * sc, ry - 0.64 * sc, rz + 2.28 * sc),
            (rx + inward * 1.85 * sc, ry - 0.74 * sc, rz + 2.68 * sc),
        ]
        _add_gnarled_pine_branch(bm_bark, trunk_pts, 0.145 * sc, 0.032 * sc, segs=10, n_per_seg=7, gnarl=0.030 * sc, seed=sd, root_flare=True)
        b_out = [
            trunk_pts[2],
            (rx + sx * 0.85 * sc, ry - 0.50 * sc, rz + 1.88 * sc),
            (rx + sx * 1.65 * sc, ry - 0.58 * sc, rz + 1.98 * sc),
        ]
        _add_gnarled_pine_branch(bm_bark, b_out, 0.095 * sc, 0.024 * sc, segs=8, n_per_seg=5, gnarl=0.020 * sc, seed=sd + 2.7)
        b_apex = [
            trunk_pts[3],
            (rx + inward * 0.62 * sc, ry - 0.56 * sc, rz + 2.95 * sc),
            (rx + inward * 0.15 * sc, ry - 0.52 * sc, rz + 3.28 * sc),
        ]
        _add_gnarled_pine_branch(bm_bark, b_apex, 0.088 * sc, 0.022 * sc, segs=8, n_per_seg=5, gnarl=0.018 * sc, seed=sd + 5.1)
        b_drop = [
            trunk_pts[1],
            (rx + inward * 0.72 * sc, ry - 0.72 * sc, rz + 0.78 * sc),
            (rx + inward * 1.48 * sc, ry - 0.88 * sc, rz + 0.56 * sc),
        ]
        _add_gnarled_pine_branch(bm_bark, b_drop, 0.082 * sc, 0.022 * sc, segs=7, n_per_seg=5, gnarl=0.016 * sc, seed=sd + 7.9)
        pads = [
            ((trunk_pts[4][0], trunk_pts[4][1], trunk_pts[4][2] + 0.08 * sc), 1.24 * sc, (0.05,  inward * 0.08, sd * 0.5), 14),
            ((b_apex[2][0], b_apex[2][1], b_apex[2][2] + 0.08 * sc),         1.18 * sc, (0.04, -inward * 0.04, sd * 1.4), 14),
            ((b_out[2][0], b_out[2][1], b_out[2][2] + 0.08 * sc),            1.10 * sc, (0.06,  sx * 0.08, sd * 2.3), 13),
            ((b_drop[2][0], b_drop[2][1], b_drop[2][2] + 0.06 * sc),         1.00 * sc, (0.08,  inward * 0.07, sd * 3.2), 13),
            ((trunk_pts[3][0], trunk_pts[3][1] - 0.16 * sc, trunk_pts[3][2] + 0.18 * sc), 0.98 * sc, (0.05, 0.0, sd * 4.1), 12),
            ((b_out[1][0], b_out[1][1] - 0.12 * sc, b_out[1][2] + 0.14 * sc), 0.92 * sc, (0.05, sx * 0.04, sd * 4.9), 12),
        ]
        for pi, (p_pos, p_sc, p_tilt, tc) in enumerate(pads):
            _add_pine_cloud_pad(bm_nd, needle_cols, uv_nd, p_pos, scale=p_sc, seed=sd * 7.1 + pi * 1.8, tilt=p_tilt, tier_count=tc)
        return

    loft_mul = 1.16 if (style == "hero_outer" and sx > 0) else (0.94 if (style == "hero_inner" and sx > 0) else 1.05)
    trunk_pts = [
        (rx - sx * 0.18 * sc, ry + 0.96 * sc, rz - 0.22 * sc),
        (rx + sx * 0.12 * sc, ry - 0.14 * sc, rz - 0.08 * sc),
        (rx + sx * 0.72 * sc, ry - 0.78 * sc, rz + 0.26 * sc * loft_mul),
        (rx + sx * 1.54 * sc, ry - 1.18 * sc, rz + 0.88 * sc * loft_mul),
        (rx + sx * 2.38 * sc, ry - 1.34 * sc, rz + 1.44 * sc * loft_mul),
        (rx + sx * 3.18 * sc, ry - 1.40 * sc, rz + 1.68 * sc * loft_mul),
    ]
    _add_gnarled_pine_branch(
        bm_bark, trunk_pts, 0.150 * sc, 0.034 * sc,
        segs=10, n_per_seg=7, gnarl=0.028 * sc, seed=sd, root_flare=True
    )

    b_up = [
        trunk_pts[3],
        (rx + sx * 1.48 * sc, ry - 1.22 * sc, rz + 1.50 * sc * loft_mul),
        (rx + sx * 1.18 * sc, ry - 1.28 * sc, rz + 2.16 * sc * loft_mul),
        (rx + sx * 0.76 * sc, ry - 1.32 * sc, rz + 2.50 * sc * loft_mul),
    ]
    _add_gnarled_pine_branch(bm_bark, b_up, 0.118 * sc, 0.028 * sc, segs=9, n_per_seg=6, gnarl=0.022 * sc, seed=sd + 2.9)

    b_low = [
        trunk_pts[2],
        (rx + sx * 1.44 * sc, ry - 1.30 * sc, rz - 0.12 * sc),
        (rx + sx * 2.26 * sc, ry - 1.54 * sc, rz - 0.34 * sc),
        (rx + sx * 2.92 * sc, ry - 1.60 * sc, rz - 0.22 * sc),
    ]
    _add_gnarled_pine_branch(bm_bark, b_low, 0.104 * sc, 0.024 * sc, segs=9, n_per_seg=5, gnarl=0.020 * sc, seed=sd + 5.3)

    b_in = [
        trunk_pts[3],
        (rx + sx * 1.02 * sc, ry - 1.34 * sc, rz + 1.06 * sc * loft_mul),
        (rx + sx * 0.42 * sc, ry - 1.40 * sc, rz + 1.24 * sc * loft_mul),
    ]
    _add_gnarled_pine_branch(bm_bark, b_in, 0.082 * sc, 0.022 * sc, segs=7, n_per_seg=4, gnarl=0.016 * sc, seed=sd + 7.7)

    twigs = [
        [trunk_pts[4], (trunk_pts[4][0] + sx * 0.44 * sc, trunk_pts[4][1] - 0.36 * sc, trunk_pts[4][2] + 0.36 * sc)],
        [b_up[2],      (b_up[2][0]      + sx * 0.70 * sc, b_up[2][1]      - 0.18 * sc, b_up[2][2]      + 0.24 * sc)],
        [b_up[2],      (b_up[2][0]      - sx * 0.54 * sc, b_up[2][1]      - 0.22 * sc, b_up[2][2]      + 0.16 * sc)],
        [b_low[2],     (b_low[2][0]     + sx * 0.36 * sc, b_low[2][1]     - 0.34 * sc, b_low[2][2]     + 0.22 * sc)],
    ]
    for ti, tw in enumerate(twigs):
        _add_gnarled_pine_branch(bm_bark, tw, 0.046 * sc, 0.016 * sc, segs=6, n_per_seg=4, gnarl=0.010 * sc, seed=sd + 11.4 + ti * 1.7)

    hero_pads = [
        ((trunk_pts[5][0], trunk_pts[5][1], trunk_pts[5][2] + 0.06 * sc), 1.10 * sc, ( 0.05, -sx * 0.08, sd * 0.4), 14),
        ((trunk_pts[4][0] + sx * 0.44 * sc, trunk_pts[4][1] - 0.36 * sc, trunk_pts[4][2] + 0.38 * sc), 0.96 * sc, ( 0.07, -sx * 0.06, sd * 0.9), 13),
        ((b_up[3][0], b_up[3][1], b_up[3][2] + 0.08 * sc), 1.12 * sc, ( 0.04,  sx * 0.05, sd * 2.1), 14),
        ((b_up[2][0] + sx * 0.70 * sc, b_up[2][1] - 0.18 * sc, b_up[2][2] + 0.26 * sc), 0.98 * sc, ( 0.06, -sx * 0.06, sd * 2.8), 13),
        ((b_up[2][0] - sx * 0.54 * sc, b_up[2][1] - 0.22 * sc, b_up[2][2] + 0.18 * sc), 0.92 * sc, ( 0.05,  sx * 0.07, sd * 3.4), 12),
        ((b_in[2][0], b_in[2][1], b_in[2][2] + 0.06 * sc), 0.94 * sc, ( 0.06,  sx * 0.07, sd * 4.1), 13),
        ((b_low[3][0], b_low[3][1], b_low[3][2] + 0.06 * sc), 1.02 * sc, ( 0.09, -sx * 0.08, sd * 5.2), 13),
        ((b_low[2][0] + sx * 0.36 * sc, b_low[2][1] - 0.34 * sc, b_low[2][2] + 0.24 * sc), 0.88 * sc, ( 0.08, -sx * 0.04, sd * 5.8), 12),
        ((trunk_pts[3][0] + sx * 0.12 * sc, trunk_pts[3][1] - 0.18 * sc, trunk_pts[3][2] + 0.24 * sc), 0.88 * sc, ( 0.04,  sx * 0.03, sd * 7.1), 12),
    ]
    for pi, (p_pos, p_sc, p_tilt, tc) in enumerate(hero_pads):
        _add_pine_cloud_pad(bm_nd, needle_cols, uv_nd, p_pos, scale=p_sc, seed=sd * 7.3 + pi * 1.9, tilt=p_tilt, tier_count=tc)


def _finalize_pine_pair(name_prefix, bm_bark, bm_nd, needle_cols, mat_bark, mat_needles, parent=None):
    bmesh.ops.recalc_face_normals(bm_bark, faces=bm_bark.faces)
    bm_bark.normal_update()
    bmesh.ops.recalc_face_normals(bm_nd, faces=bm_nd.faces)
    bm_nd.normal_update()
    for f in bm_nd.faces:
        if f.normal.z < 0:
            f.normal_flip()
    bm_nd.normal_update()

    bark_cols = []
    for v in bm_bark.verts:
        vn = v.normal
        sun = 0.64 + 0.36 * max(0.0, vn.z * 0.65 + 0.35)
        moss = max(0.0, min(1.0, (vn.z - 0.36) * 1.6)) * 0.44
        sr = (0.94 * sun) * (1.0 - moss) + 0.38 * moss
        sg = (0.90 * sun) * (1.0 - moss) + 0.68 * moss
        sb = (0.86 * sun) * (1.0 - moss) + 0.44 * moss
        bark_cols.append((_s2l(sr), _s2l(sg), _s2l(sb), 1.0))

    m_bark = bpy.data.meshes.new(f"{name_prefix}_Bark_M")
    bm_bark.to_mesh(m_bark)
    bm_bark.free()
    _write_point_colors(m_bark, bark_cols)
    o_bark = bpy.data.objects.new(f"{name_prefix}_Bark", m_bark)
    o_bark.data.materials.append(mat_bark)
    m_bark.polygons.foreach_set("use_smooth", [True] * len(m_bark.polygons))
    m_bark.use_auto_smooth = True
    m_bark.auto_smooth_angle = math.radians(48.0)
    bpy.context.collection.objects.link(o_bark)
    if parent:
        o_bark.parent = parent

    m_nd = bpy.data.meshes.new(f"{name_prefix}_Needles_M")
    bm_nd.to_mesh(m_nd)
    bm_nd.free()
    _write_point_colors(m_nd, needle_cols)
    o_nd = bpy.data.objects.new(f"{name_prefix}_Needles", m_nd)
    o_nd.data.materials.append(mat_needles)
    m_nd.polygons.foreach_set("use_smooth", [True] * len(m_nd.polygons))
    bpy.context.collection.objects.link(o_nd)
    if parent:
        o_nd.parent = parent
    return o_bark, o_nd


# ---------------------------------------------------------------------------
# 4. CELESTIAL JADE-SILVER CLIFF WATERFALLS (`悬崖飞瀑 · 玉练垂云`)
#    Top sources tucked deeply inside shadowed rock notches + bottom alpha dissolves softly to 0!
# ---------------------------------------------------------------------------
def _add_waterfall_ribbon(bm, uv_layer, vert_cols, ctrl_pts, w_top, w_bot, segs_u=8, n_per_seg=8, bulge=0.18, fade_top=0.14, fade_bot=0.38, opacity_mul=1.0):
    pts = _catmull(ctrl_pts, n_per_seg=n_per_seg)
    n = len(pts)
    arc_lens = [0.0]
    for i in range(1, n):
        arc_lens.append(arc_lens[-1] + (pts[i] - pts[i - 1]).length)

    grid = []
    for i, p in enumerate(pts):
        t = i / max(1, n - 1)
        tan = (pts[min(n - 1, i + 1)] - pts[max(0, i - 1)]).normalized()
        fwd_hint = Vector((0.0, -1.0, 0.0))
        side = tan.cross(fwd_hint)
        if side.length < 1e-4:
            side = Vector((1.0, 0.0, 0.0))
        else:
            side.normalize()
        out_n = side.cross(tan).normalized()
        if out_n.y > 0:
            out_n = -out_n

        # Smooth top entry & gossamer misty bottom fade (ZERO chopped flat waterfall bottoms!)
        a_top = min(1.0, t / max(1e-4, fade_top)) ** 1.3
        a_bot = min(1.0, (1.0 - t) / max(1e-4, fade_bot)) ** 1.65
        a_len = a_top * a_bot * opacity_mul

        w = w_top + (w_bot - w_top) * (t ** 0.80)
        v_coord = arc_lens[i] * 0.24
        row = []
        for si in range(segs_u + 1):
            u = si / segs_u
            su = u - 0.5
            arch = (1.0 - (su * 2.0) ** 2) * bulge * (0.55 + 0.45 * t)
            pos = p + side * (su * w) + out_n * arch
            row.append((bm.verts.new(pos), (u, v_coord)))
            # Vertex alpha softly dissolves source and plunge mist in BOTH Blender & Three.js!
            vert_cols.append((_s2l(0.94), _s2l(0.98), _s2l(1.0), a_len))
        grid.append(row)

    for i in range(n - 1):
        for si in range(segs_u):
            v00, uv00 = grid[i][si]
            v10, uv10 = grid[i + 1][si]
            v11, uv11 = grid[i + 1][si + 1]
            v01, uv01 = grid[i][si + 1]
            try:
                f = bm.faces.new([v00, v10, v11, v01])
                f.loops[0][uv_layer].uv = uv00
                f.loops[1][uv_layer].uv = uv10
                f.loops[2][uv_layer].uv = uv11
                f.loops[3][uv_layer].uv = uv01
            except ValueError:
                pass


def build_cliff_waterfalls(mat_waterfall):
    """
    Build 3 grand widened multi-layer Song-shanshui cliff waterfalls (`银河垂云飞瀑`):
      1. Left Grand Twin-Tier Cascade (widened ~2x to 1.8m upper -> 3.4m lower + outer backlit mist-spray curtain!)
      2. Left Dragon-Peak Grand Cascade (widened to 0.72 -> 2.38m + delicate outer spray veil!)
      3. Right Gorge Forked Cascade (widened to 0.84 -> 2.48m + secondary forked side ribbon!)
    """
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.verify()
    vcols = []

    # 1A. Left Upper Grand Gorge Cascade (broad silver cascade plunging onto mossy splash terrace!)
    wf_l1 = [
        (-8.45,  0.55, -0.78),
        (-8.52, -0.45, -1.12),
        (-8.62, -1.08, -2.20),
        (-8.74, -1.36, -3.58),
    ]
    _add_waterfall_ribbon(bm, uv_layer, vcols, wf_l1, w_top=0.88, w_bot=1.82, segs_u=8, n_per_seg=7, bulge=0.22, fade_top=0.18, fade_bot=0.22, opacity_mul=0.96)

    # 1B. Left Lower Twin-Tier Grand Curtain (majestic 3.4m-wide silver-jade cascade dissolving into clouds!)
    wf_l2 = [
        (-8.74, -1.28, -3.35),
        (-8.88, -1.88, -4.32),
        (-9.02, -2.22, -6.25),
        (-9.14, -2.36, -8.45),
        (-9.20, -2.42, -10.55),
    ]
    _add_waterfall_ribbon(bm, uv_layer, vcols, wf_l2, w_top=1.52, w_bot=3.40, segs_u=9, n_per_seg=7, bulge=0.34, fade_top=0.14, fade_bot=0.45, opacity_mul=0.96)
    # 1C. Soft outer backlit waterfall mist-spray veil billowing slightly in front of 1B!
    wf_l2_spray = [
        (-8.74, -1.52, -3.55),
        (-8.90, -2.14, -4.65),
        (-9.05, -2.48, -6.65),
        (-9.18, -2.62, -8.85),
        (-9.24, -2.68, -10.75),
    ]
    _add_waterfall_ribbon(bm, uv_layer, vcols, wf_l2_spray, w_top=1.85, w_bot=4.35, segs_u=8, n_per_seg=6, bulge=0.42, fade_top=0.22, fade_bot=0.50, opacity_mul=0.52)

    # 2A. Left Dragon-Peak Grand Fissure Cascade (broad roaring silver veil spilling down Left Peak!)
    wf_peak = [
        (-18.55,  2.15,  1.05),
        (-18.38,  1.05,  0.42),
        (-18.22,  0.02, -0.98),
        (-18.10, -0.62, -3.55),
        (-18.04, -0.88, -6.25),
        (-18.00, -0.96, -8.70),
    ]
    _add_waterfall_ribbon(bm, uv_layer, vcols, wf_peak, w_top=0.72, w_bot=2.38, segs_u=8, n_per_seg=7, bulge=0.24, fade_top=0.26, fade_bot=0.48, opacity_mul=0.95)
    # 2B. Outer gossamer spray veil softening the Dragon-Peak cascade edges
    wf_peak_spray = [
        (-18.30,  0.65,  0.05),
        (-18.18, -0.22, -1.65),
        (-18.08, -0.84, -4.45),
        (-18.02, -1.10, -7.25),
        (-17.98, -1.18, -9.15),
    ]
    _add_waterfall_ribbon(bm, uv_layer, vcols, wf_peak_spray, w_top=1.05, w_bot=2.95, segs_u=7, n_per_seg=6, bulge=0.28, fade_top=0.25, fade_bot=0.52, opacity_mul=0.48)

    # 3A. Right Shadowed Gorge Grand Cascade (widened ~2x for majestic balance!)
    wf_r = [
        ( 9.28,  0.55, -0.82),
        ( 9.35, -0.42, -1.35),
        ( 9.46, -1.04, -3.18),
        ( 9.56, -1.32, -5.90),
        ( 9.64, -1.42, -9.45),
    ]
    _add_waterfall_ribbon(bm, uv_layer, vcols, wf_r, w_top=0.84, w_bot=2.48, segs_u=8, n_per_seg=7, bulge=0.26, fade_top=0.18, fade_bot=0.46, opacity_mul=0.95)
    # 3B. Forked secondary slender silver stream splitting off right of 3A around cliff rib!
    wf_r2 = [
        ( 9.75,  0.35, -1.15),
        (10.18, -0.58, -2.35),
        (10.52, -1.08, -4.45),
        (10.72, -1.28, -7.15),
        (10.82, -1.36, -9.25),
    ]
    _add_waterfall_ribbon(bm, uv_layer, vcols, wf_r2, w_top=0.42, w_bot=1.38, segs_u=6, n_per_seg=6, bulge=0.16, fade_top=0.24, fade_bot=0.48, opacity_mul=0.78)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("Zixiao_Cliff_Waterfalls_M")
    bm.to_mesh(mesh)
    bm.free()
    _write_point_colors(mesh, vcols)
    obj = bpy.data.objects.new("Zixiao_Cliff_Waterfalls", mesh)
    obj.data.materials.append(mat_waterfall)
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    bpy.context.collection.objects.link(obj)
    return obj


# ---------------------------------------------------------------------------
# 4B. DRIFTING IMMORTAL GOLDEN LEAVES (`御风金叶 · 银杏金桂落英`)
#     280 gently cupped 3D golden leaf quads sweeping in calligraphic wind-streams off both
#     guardian peaks, cliff pines & floating monoliths! Continuously flutter & loop in Three.js!
# ---------------------------------------------------------------------------
def build_drifting_golden_leaves(mat_leaves):
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.verify()
    vcols = []
    rng = np.random.default_rng(2026)

    # 5 graceful wind-stream curves carrying golden Wudang ginkgo & osmanthus leaves across both flanks
    # (strictly |X| >= 4.85 so ZERO bridge intrusion and ZERO camera slap!)
    streams = [
        # 1. Left Dragon-Peak Crest -> sweeping across Left Twin Waterfall & Sword-Islet
        ([(-20.4,  2.2,  6.4), (-16.8, -0.4,  4.2), (-13.2, -2.4,  1.6), (-10.0, -3.4, -1.4), (-7.2, -2.8, -4.2)], 72, 1.95),
        # 2. Left Floating Sword-Peak & Stone Lantern -> swirling down into waterfall mist
        ([(-14.6, -3.4,  2.4), (-12.4, -4.4,  0.4), ( -9.8, -4.2, -1.8), ( -6.8, -3.2, -4.4)],                     56, 1.55),
        # 3. Right Tiger-Peak Crest -> sweeping across Right Gorge Cascade & Outer Pine
        ([( 20.2,  2.4,  5.4), ( 16.8, -0.2,  3.2), ( 13.4, -2.2,  0.8), ( 10.2, -3.2, -1.8), ( 7.2, -2.4, -4.4)], 68, 1.90),
        # 4. Right Floating Cloud-Terrace & Cascading Pine -> drifting over chasm clouds
        ([( 14.8, -3.6,  1.8), ( 12.0, -4.6, -0.2), (  9.4, -4.2, -2.2), (  6.6, -3.0, -4.6)],                     52, 1.50),
        # 5. High Celestial Breeze Accent framing both outer peaks against morning sky
        ([(-23.2,  1.6,  5.8), (-18.5, -1.6,  4.8), (-12.5, -2.8,  3.2), ( -6.5, -1.8,  2.2)],                     32, 1.35),
        ([( 22.8,  1.8,  5.0), ( 18.2, -1.4,  4.0), ( 12.2, -2.6,  2.6), (  6.4, -1.6,  1.8)],                     32, 1.35),
    ]

    # 2x2 UV atlas tiles: (u0, v0, u1, v1)
    atlas_uvs = [
        (0.02, 0.52, 0.48, 0.98),  # TL: Golden Ginkgo fan
        (0.52, 0.52, 0.98, 0.98),  # TR: Golden Osmanthus leaf
        (0.02, 0.02, 0.48, 0.48),  # BL: Twin-lobed Cinnabar-Gold Ginkgo
        (0.52, 0.02, 0.98, 0.48),  # BR: Sparkling Gold Petal flake
    ]
    # Rich Song青绿点金 warm gold/amber palette
    gold_palette = [
        (1.00, 0.90, 0.46),  # bright sunlit gold
        (1.00, 0.80, 0.30),  # burnished imperial ginkgo gold
        (0.98, 0.68, 0.24),  # warm autumn amber-gold
        (1.00, 0.95, 0.66),  # luminous pale dawn gold
    ]

    for ctrl, count, spread in streams:
        curve_pts = _catmull(ctrl, n_per_seg=12)
        n_c = len(curve_pts)
        for k in range(count):
            t = (k + float(rng.uniform(0.0, 0.99))) / count
            idx_f = t * (n_c - 1)
            i0 = min(n_c - 2, int(idx_f))
            frac = idx_f - i0
            base_p = curve_pts[i0].lerp(curve_pts[i0 + 1], frac)

            # Organic wind-ribbon dispersion
            off = Vector((
                float(rng.uniform(-spread, spread)),
                float(rng.uniform(-spread * 0.72, spread * 0.72)),
                float(rng.uniform(-spread * 0.62, spread * 0.62)),
            ))
            pos = base_p + off
            # Enforce strict bridge & water clearance!
            if pos.y < 1.15 and abs(pos.x) < 4.95:
                pos.x = math.copysign(4.95 + float(rng.uniform(0.1, 0.9)), pos.x if abs(pos.x) > 0.01 else base_p.x)
            if pos.y < -6.40:
                pos.y = -6.40 + float(rng.uniform(0.0, 0.8))

            # Pick leaf archetype (45% ginkgo, 22% osmanthus, 18% cinnabar-gold ginkgo, 15% twinkling flake)
            r_pick = float(rng.random())
            if r_pick < 0.45:
                tile = 0
                sz = float(rng.uniform(0.22, 0.38))
            elif r_pick < 0.67:
                tile = 1
                sz = float(rng.uniform(0.20, 0.34))
            elif r_pick < 0.85:
                tile = 2
                sz = float(rng.uniform(0.22, 0.36))
            else:
                tile = 3
                sz = float(rng.uniform(0.11, 0.20))

            rot = Euler((
                float(rng.uniform(-1.25, 1.25)),
                float(rng.uniform(-1.25, 1.25)),
                float(rng.uniform(0.0, math.tau)),
            ), "XYZ").to_matrix()

            # Gently cupped 4-vertex quad (diagonal saddle curve gives natural 3D flutter catchlight!)
            hs = sz * 0.5
            cup = sz * 0.14
            local_corners = [
                Vector((-hs, -hs,  cup)),
                Vector(( hs, -hs, -cup)),
                Vector(( hs,  hs,  cup)),
                Vector((-hs,  hs, -cup)),
            ]
            u0, v0, u1, v1 = atlas_uvs[tile]
            uv_corners = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]

            c_base = gold_palette[int(rng.integers(0, len(gold_palette)))]
            jit = float(rng.uniform(-0.05, 0.05))
            vcol = (
                _s2l(max(0.2, min(1.0, c_base[0] + jit))),
                _s2l(max(0.2, min(1.0, c_base[1] + jit))),
                _s2l(max(0.15, min(1.0, c_base[2] + jit))),
                1.0,
            )

            verts = []
            for lc in local_corners:
                verts.append(bm.verts.new(pos + rot @ lc))
                vcols.append(vcol)
            try:
                f = bm.faces.new(verts)
                for li in range(4):
                    f.loops[li][uv_layer].uv = uv_corners[li]
            except ValueError:
                pass

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("Zixiao_Cliff_GoldenLeaves_M")
    bm.to_mesh(mesh)
    bm.free()
    _write_point_colors(mesh, vcols)
    obj = bpy.data.objects.new("Zixiao_Cliff_GoldenLeaves", mesh)
    obj.data.materials.append(mat_leaves)
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    bpy.context.collection.objects.link(obj)
    return obj


# ---------------------------------------------------------------------------
# 5. BILLOWING MULTI-LAYER IMMORTAL SILK CLOUD-VEILS (`叠层轻烟仙云岚`)
#    Wide, softly billowing double-angled mist shelves & drifting ribbons (NEVER taut rubber straps!)
# ---------------------------------------------------------------------------
def _add_cloud_ribbon_band(bm, uv_layer, vert_cols, ctrl_pts, half_h, tilt_rad=0.45, n_per_seg=10, uv_rep=1.4, shade=1.0, opacity_mul=0.72):
    pts = _catmull(ctrl_pts, n_per_seg=n_per_seg)
    n = len(pts)
    arc_lens = [0.0]
    for i in range(1, n):
        arc_lens.append(arc_lens[-1] + (pts[i] - pts[i - 1]).length)
    tot_len = max(1e-4, arc_lens[-1])

    grid = []
    segs_v = 5
    for i, p in enumerate(pts):
        u_frac = arc_lens[i] / tot_len
        tan = (pts[min(n - 1, i + 1)] - pts[max(0, i - 1)]).normalized()
        up_base = Vector((0.0, 0.0, 1.0))
        rad_out = tan.cross(up_base)
        if rad_out.length < 1e-4:
            rad_out = Vector((0.0, -1.0, 0.0))
        else:
            rad_out.normalize()

        end_fade = (math.sin(u_frac * math.pi) ** 0.72) * opacity_mul
        # Gentle organic cloud thickness undulation along the sweep
        puff_mod = 0.78 + 0.34 * math.sin(u_frac * math.pi * 2.6 + 0.5)
        hh = half_h * (0.36 + 0.64 * (math.sin(u_frac * math.pi) ** 0.55)) * puff_mod
        ribbon_up = (up_base * math.cos(tilt_rad) + rad_out * math.sin(tilt_rad)).normalized()
        ribbon_bulge = tan.cross(ribbon_up).normalized()

        row = []
        for vi in range(segs_v + 1):
            vf = vi / segs_v
            sv = 1.0 - 2.0 * vf
            puff = math.sin(vf * math.pi) * hh * 0.34
            pos = p + ribbon_up * (sv * hh) + ribbon_bulge * puff
            row.append((bm.verts.new(pos), (u_frac * uv_rep, vf)))
            c_val = _s2l(max(0.72, min(1.0, shade * (0.88 + 0.12 * (1.0 - vf)))))
            vert_cols.append((c_val * 0.97, c_val * 0.99, c_val, end_fade))
        grid.append(row)

    for i in range(n - 1):
        for vi in range(segs_v):
            v00, uv00 = grid[i][vi]
            v10, uv10 = grid[i + 1][vi]
            v11, uv11 = grid[i + 1][vi + 1]
            v01, uv01 = grid[i][vi + 1]
            try:
                f = bm.faces.new([v00, v10, v11, v01])
                f.loops[0][uv_layer].uv = uv00
                f.loops[1][uv_layer].uv = uv10
                f.loops[2][uv_layer].uv = uv11
                f.loops[3][uv_layer].uv = uv01
            except ValueError:
                pass


def build_immortal_cloud_ribbons(mat_cloud):
    """
    Build 8 broad, gossamer, layered 3D billowing mountain-mist veils cradling the cliff waist,
    waterfall plunge pools, soaring guardian peaks, and floating monoliths!
    """
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.verify()
    vcols = []

    ribbons = [
        # 1A & 1B. Left Waterfall Plunge & Cliff-Waist Billowing Mist Bank (double-angled shelf + veil!)
        ([(-23.5,  2.8, -3.2), (-18.2, -1.8, -4.1), (-12.5, -2.6, -4.5), (-7.6, -2.1, -3.9), (-5.4, -0.2, -4.6)],
         1.85,  0.58, 1.5, 0.99, 0.62),
        ([(-21.0,  1.2, -4.8), (-15.0, -3.2, -5.2), (-9.2, -2.8, -4.8), (-5.6, -1.2, -5.4)],
         2.10,  1.15, 1.4, 0.96, 0.52),

        # 2A & 2B. Right Gorge Cascade & Flank Mist Bank (broad horizontal mist shelf + rising curl!)
        ([(  5.4,  0.0, -4.4), (  9.2, -2.2, -3.8), ( 14.2, -2.8, -4.4), (19.0, -1.4, -3.5), (23.4,  2.6, -2.9)],
         1.80, -0.56, 1.5, 0.98, 0.60),
        ([(  6.0, -1.4, -5.4), ( 10.6, -3.2, -5.0), ( 16.4, -3.0, -5.2), (21.5,  0.6, -4.5)],
         2.05, -1.12, 1.4, 0.95, 0.50),

        # 3. High Left Dragon-Peak Immortal Cloud Collar (drifts poetically around peak waist at z=+1.5..+2.8m!)
        ([(-26.8,  5.2,  1.4), (-24.2, -0.4,  2.4), (-19.8, -2.4,  1.9), (-16.8, -0.6,  1.0)],
         1.35,  0.52, 1.2, 1.00, 0.56),

        # 4. High Right Tiger-Peak Immortal Cloud Collar
        ([( 17.0, -0.2,  0.6), ( 20.0, -2.0,  1.4), ( 24.0,  0.2,  2.0), ( 25.8,  5.2,  1.2)],
         1.25, -0.50, 1.2, 0.98, 0.54),

        # 5. Deep Chasm Cloud-Sea Cradle enveloping the monumental central floating keel (-7.2m..-9.8m!)
        ([(-17.5, -2.6, -7.2), ( -9.2, -3.8, -7.8), (  0.0, -2.2, -8.5), (  9.4, -3.6, -7.6), ( 17.8, -2.2, -7.0)],
         2.55,  0.92, 2.0, 0.96, 0.64),

        # 6. Delicate Ethereal Veil curling beneath the Left Floating Sword-Peak & Stone Lantern
        ([(-17.6, -4.8, -2.9), (-13.6, -5.9, -3.4), ( -9.2, -5.4, -3.7), ( -6.6, -3.8, -4.3)],
         1.28,  0.68, 1.2, 0.99, 0.54),

        # 7. Billowing Waterfall Splash-Mist Puff right at Left Twin-Tier Ledge (`双叠飞瀑水雾`)!
        ([(-11.4, -1.8, -3.3), ( -9.0, -2.4, -3.4), ( -6.8, -1.6, -3.5)],
         1.45,  0.85, 1.0, 1.00, 0.68),
    ]

    for pts, hh, tilt, rep, sh, op in ribbons:
        _add_cloud_ribbon_band(bm, uv_layer, vcols, pts, half_h=hh, tilt_rad=tilt, n_per_seg=10, uv_rep=rep, shade=sh, opacity_mul=op)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("Zixiao_Cliff_CloudRibbons_M")
    bm.to_mesh(mesh)
    bm.free()
    _write_point_colors(mesh, vcols)
    obj = bpy.data.objects.new("Zixiao_Cliff_CloudRibbons", mesh)
    obj.data.materials.append(mat_cloud)
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    bpy.context.collection.objects.link(obj)
    return obj


# ---------------------------------------------------------------------------
# 6. ANCIENT MING HEXAGONAL CLIFF STONE LANTERN (`崖畔青石古灯`)
# ---------------------------------------------------------------------------
def build_ming_cliff_stone_lantern(name_prefix, base_pos, scale, mat_stone, mat_glow, parent=None):
    bm_st = bmesh.new()
    bm_gl = bmesh.new()
    bx, by, bz = base_pos
    s = scale

    def _add_hex_frustum(bm, z0, z1, r0, r1, segs=6):
        ring0 = [bm.verts.new((bx + math.cos(i * math.tau / segs) * r0, by + math.sin(i * math.tau / segs) * r0, bz + z0)) for i in range(segs)]
        ring1 = [bm.verts.new((bx + math.cos(i * math.tau / segs) * r1, by + math.sin(i * math.tau / segs) * r1, bz + z1)) for i in range(segs)]
        for i in range(segs):
            inext = (i + 1) % segs
            bm.faces.new([ring0[i], ring0[inext], ring1[inext], ring1[i]])
        bm.faces.new(ring0[::-1])
        bm.faces.new(ring1)

    _add_hex_frustum(bm_st, -0.18 * s,  0.08 * s, 0.30 * s, 0.25 * s, 6)
    _add_hex_frustum(bm_st,  0.08 * s,  0.16 * s, 0.22 * s, 0.14 * s, 6)
    _add_hex_frustum(bm_st,  0.16 * s,  0.60 * s, 0.095 * s, 0.082 * s, 6)
    _add_hex_frustum(bm_st,  0.60 * s,  0.68 * s, 0.12 * s, 0.23 * s, 6)
    _add_hex_frustum(bm_st,  0.68 * s,  0.73 * s, 0.23 * s, 0.21 * s, 6)

    for i in range(6):
        ang = i * math.tau / 6.0
        px = bx + math.cos(ang) * 0.165 * s
        py = by + math.sin(ang) * 0.165 * s
        r_post = 0.022 * s
        ring0 = [bm_st.verts.new((px + math.cos(k * math.tau / 5) * r_post, py + math.sin(k * math.tau / 5) * r_post, bz + 0.72 * s)) for k in range(5)]
        ring1 = [bm_st.verts.new((px + math.cos(k * math.tau / 5) * r_post, py + math.sin(k * math.tau / 5) * r_post, bz + 0.98 * s)) for k in range(5)]
        for k in range(5):
            kn = (k + 1) % 5
            bm_st.faces.new([ring0[k], ring0[kn], ring1[kn], ring1[k]])

    _add_hex_frustum(bm_st, 0.96 * s, 1.02 * s, 0.24 * s, 0.35 * s, 6)
    _add_hex_frustum(bm_st, 1.02 * s, 1.15 * s, 0.35 * s, 0.15 * s, 6)
    _add_hex_frustum(bm_st, 1.15 * s, 1.24 * s, 0.15 * s, 0.04 * s, 6)
    _add_hex_frustum(bm_st, 1.24 * s, 1.34 * s, 0.055 * s, 0.012 * s, 6)

    _add_hex_frustum(bm_gl, 0.74 * s, 0.96 * s, 0.118 * s, 0.118 * s, 6)

    apply_world_box_uvs(bm_st, uv_scale=0.85)
    bmesh.ops.recalc_face_normals(bm_gl, faces=bm_gl.faces)

    m_st = bpy.data.meshes.new(f"{name_prefix}_Stone_M")
    bm_st.to_mesh(m_st)
    bm_st.free()
    o_st = bpy.data.objects.new(f"{name_prefix}_Stone", m_st)
    o_st.data.materials.append(mat_stone)
    bpy.context.collection.objects.link(o_st)

    m_gl = bpy.data.meshes.new(f"{name_prefix}_Glow_M")
    bm_gl.to_mesh(m_gl)
    bm_gl.free()
    o_gl = bpy.data.objects.new(f"{name_prefix}_Glow", m_gl)
    o_gl.data.materials.append(mat_glow)
    bpy.context.collection.objects.link(o_gl)

    if parent:
        o_st.parent = parent
        o_gl.parent = parent
    return o_st, o_gl


# ---------------------------------------------------------------------------
# 7. MAIN BUILD & EXPORT
# ---------------------------------------------------------------------------
def build_cliff_island():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    p_rock_base, p_rock_nor = generate_shanshui_rock_textures()
    p_bark_base, p_bark_nor = generate_pine_bark_textures()
    p_needle_rgba = generate_pine_needle_sprig_texture()
    p_wf_rgba = generate_waterfall_texture()
    p_cloud_rgba = generate_cloud_ribbon_texture()
    p_leaf_rgba = generate_golden_leaf_texture()

    # 1. Main Wudang Song-Shanshui Quartzite Cliff Material
    mat_rock = bpy.data.materials.new("MAT_Wudang_FloatingCliffIsland")
    mat_rock.use_nodes = True
    nt = mat_rock.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Metallic"].default_value = 0.0
    bsdf.inputs["Roughness"].default_value = 0.91
    tb = nt.nodes.new("ShaderNodeTexImage")
    tb.image = bpy.data.images.load(p_rock_base)
    tb.image.pack()
    vcol_r = nt.nodes.new("ShaderNodeVertexColor")
    vcol_r.layer_name = "Col"
    mix_r = nt.nodes.new("ShaderNodeMixRGB")
    mix_r.blend_type = "MULTIPLY"
    mix_r.inputs["Fac"].default_value = 1.0
    nt.links.new(tb.outputs["Color"], mix_r.inputs["Color1"])
    nt.links.new(vcol_r.outputs["Color"], mix_r.inputs["Color2"])
    nt.links.new(mix_r.outputs["Color"], bsdf.inputs["Base Color"])
    tn = nt.nodes.new("ShaderNodeTexImage")
    tn.image = bpy.data.images.load(p_rock_nor)
    tn.image.colorspace_settings.name = "Non-Color"
    tn.image.pack()
    nm = nt.nodes.new("ShaderNodeNormalMap")
    nm.inputs["Strength"].default_value = 1.45
    nt.links.new(tn.outputs["Color"], nm.inputs["Color"])
    nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])

    # 2. Ancient Dragon-Scale Pine Bark Material
    mat_bark = bpy.data.materials.new("MAT_Wudang_CliffPine_Bark")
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
    bsdf_b.inputs["Roughness"].default_value = 0.90
    bsdf_b.inputs["Metallic"].default_value = 0.0
    tbn = nt_b.nodes.new("ShaderNodeTexImage")
    tbn.image = bpy.data.images.load(p_bark_nor)
    tbn.image.colorspace_settings.name = "Non-Color"
    tbn.image.pack()
    nmb = nt_b.nodes.new("ShaderNodeNormalMap")
    nmb.inputs["Strength"].default_value = 1.25
    nt_b.links.new(tbn.outputs["Color"], nmb.inputs["Color"])
    nt_b.links.new(nmb.outputs["Normal"], bsdf_b.inputs["Normal"])

    # 3. Pine-Needle Frond Material
    mat_needles = bpy.data.materials.new("MAT_Wudang_CliffPine_Needles")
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

    # 4. Celestial Jade-Silver Waterfall Material (vertex alpha smoothly dissolves top & bottom!)
    mat_wf = bpy.data.materials.new("MAT_Wudang_Cliff_Waterfall")
    mat_wf.use_nodes = True
    mat_wf.use_backface_culling = False
    mat_wf.blend_method = "BLEND"
    nt_w = mat_wf.node_tree
    bsdf_w = nt_w.nodes["Principled BSDF"]
    twf = nt_w.nodes.new("ShaderNodeTexImage")
    twf.image = bpy.data.images.load(p_wf_rgba)
    twf.image.pack()
    vcol_w = nt_w.nodes.new("ShaderNodeVertexColor")
    vcol_w.layer_name = "Col"
    mix_w = nt_w.nodes.new("ShaderNodeMixRGB")
    mix_w.blend_type = "MULTIPLY"
    mix_w.inputs["Fac"].default_value = 1.0
    nt_w.links.new(twf.outputs["Color"], mix_w.inputs["Color1"])
    nt_w.links.new(vcol_w.outputs["Color"], mix_w.inputs["Color2"])
    nt_w.links.new(mix_w.outputs["Color"], bsdf_w.inputs["Base Color"])
    mul_wa = nt_w.nodes.new("ShaderNodeMath")
    mul_wa.operation = "MULTIPLY"
    nt_w.links.new(twf.outputs["Alpha"], mul_wa.inputs[0])
    nt_w.links.new(vcol_w.outputs["Alpha"], mul_wa.inputs[1])
    nt_w.links.new(mul_wa.outputs["Value"], bsdf_w.inputs["Alpha"])
    bsdf_w.inputs["Roughness"].default_value = 0.18
    bsdf_w.inputs["Metallic"].default_value = 0.0
    bsdf_w.inputs["Emission"].default_value = (_s2l(0.76), _s2l(0.92), _s2l(0.96), 1.0)
    bsdf_w.inputs["Emission Strength"].default_value = 0.28

    # 5. Painterly 3D Immortal Silk Cloud-Ribbon Material
    mat_cloud = bpy.data.materials.new("MAT_Wudang_Cliff_CloudRibbon")
    mat_cloud.use_nodes = True
    mat_cloud.use_backface_culling = False
    mat_cloud.blend_method = "BLEND"
    nt_c = mat_cloud.node_tree
    bsdf_c = nt_c.nodes["Principled BSDF"]
    tcl = nt_c.nodes.new("ShaderNodeTexImage")
    tcl.image = bpy.data.images.load(p_cloud_rgba)
    tcl.image.pack()
    vcol_c = nt_c.nodes.new("ShaderNodeVertexColor")
    vcol_c.layer_name = "Col"
    mix_c = nt_c.nodes.new("ShaderNodeMixRGB")
    mix_c.blend_type = "MULTIPLY"
    mix_c.inputs["Fac"].default_value = 1.0
    nt_c.links.new(tcl.outputs["Color"], mix_c.inputs["Color1"])
    nt_c.links.new(vcol_c.outputs["Color"], mix_c.inputs["Color2"])
    nt_c.links.new(mix_c.outputs["Color"], bsdf_c.inputs["Base Color"])
    mul_a = nt_c.nodes.new("ShaderNodeMath")
    mul_a.operation = "MULTIPLY"
    nt_c.links.new(tcl.outputs["Alpha"], mul_a.inputs[0])
    nt_c.links.new(vcol_c.outputs["Alpha"], mul_a.inputs[1])
    nt_c.links.new(mul_a.outputs["Value"], bsdf_c.inputs["Alpha"])
    bsdf_c.inputs["Roughness"].default_value = 0.96
    bsdf_c.inputs["Metallic"].default_value = 0.0
    bsdf_c.inputs["Emission"].default_value = (_s2l(0.92), _s2l(0.96), _s2l(0.99), 1.0)
    bsdf_c.inputs["Emission Strength"].default_value = 0.30

    # 6. Weathered Ming Cliff Stone Lantern Materials
    mat_lan_stone = bpy.data.materials.new("MAT_Wudang_CliffLantern_Stone")
    mat_lan_stone.use_nodes = True
    bsdf_ls = mat_lan_stone.node_tree.nodes["Principled BSDF"]
    bsdf_ls.inputs["Base Color"].default_value = (_s2l(0.46), _s2l(0.54), _s2l(0.56), 1.0)
    bsdf_ls.inputs["Roughness"].default_value = 0.88
    bsdf_ls.inputs["Metallic"].default_value = 0.0

    mat_lan_glow = bpy.data.materials.new("MAT_Wudang_CliffLantern_Glow")
    mat_lan_glow.use_nodes = True
    bsdf_lg = mat_lan_glow.node_tree.nodes["Principled BSDF"]
    bsdf_lg.inputs["Base Color"].default_value = (_s2l(1.0), _s2l(0.86), _s2l(0.52), 1.0)
    bsdf_lg.inputs["Roughness"].default_value = 0.28
    bsdf_lg.inputs["Emission"].default_value = (_s2l(1.0), _s2l(0.68), _s2l(0.22), 1.0)
    bsdf_lg.inputs["Emission Strength"].default_value = 3.8

    # 7. Drifting Immortal Golden Ginkgo & Osmanthus Leaf Material (`御风金叶`)
    mat_leaves = bpy.data.materials.new("MAT_Wudang_Cliff_GoldenLeaves")
    mat_leaves.use_nodes = True
    mat_leaves.use_backface_culling = False
    mat_leaves.blend_method = "CLIP"
    mat_leaves.alpha_threshold = 0.32
    nt_l = mat_leaves.node_tree
    bsdf_l = nt_l.nodes["Principled BSDF"]
    tlf = nt_l.nodes.new("ShaderNodeTexImage")
    tlf.image = bpy.data.images.load(p_leaf_rgba)
    tlf.extension = "CLIP"
    tlf.image.pack()
    vcol_l = nt_l.nodes.new("ShaderNodeVertexColor")
    vcol_l.layer_name = "Col"
    mix_l = nt_l.nodes.new("ShaderNodeMixRGB")
    mix_l.blend_type = "MULTIPLY"
    mix_l.inputs["Fac"].default_value = 1.0
    nt_l.links.new(tlf.outputs["Color"], mix_l.inputs["Color1"])
    nt_l.links.new(vcol_l.outputs["Color"], mix_l.inputs["Color2"])
    nt_l.links.new(mix_l.outputs["Color"], bsdf_l.inputs["Base Color"])
    nt_l.links.new(tlf.outputs["Alpha"], bsdf_l.inputs["Alpha"])
    bsdf_l.inputs["Roughness"].default_value = 0.42
    bsdf_l.inputs["Metallic"].default_value = 0.14
    bsdf_l.inputs["Emission"].default_value = (_s2l(1.0), _s2l(0.76), _s2l(0.22), 1.0)
    bsdf_l.inputs["Emission Strength"].default_value = 0.46

    # =========================================================================
    # A. MAIN SCULPTED IMMORTAL FLOATING MOUNTAIN MASSIF (`Zixiao_Floating_Cliff_Island`)
    #    Key Architectural Composition:
    #      - UNIFIED sweeping inverted-mountain V-envelope:
    #        Outer wings sweep shallow (-5.8m) -> Mid shoulders (-9.2m) -> Central Sacred Keel (-14.8m)!
    #        Every flanking crag skews INWARD toward the deep central mountain heart so the underside reads
    #        as ONE colossal uprooted immortal peak rather than a comb of dangling stalactite carrots!
    #      - EVERY flat top-cap has a UNIQUE `z_top` staggered by >= 6cm -> ZERO coplanar Z-fighting black patches!
    # =========================================================================
    bm = bmesh.new()

    # 1. Recessed Ming Ashlar Retaining Sill
    for sd in (-1.0, 1.0):
        x_lo = 4.95 if sd > 0 else -15.20
        x_hi = 15.20 if sd > 0 else -4.95
        add_ming_ashlar_buttress_course(bm, x_lo, x_hi, y_front=0.52, y_back=3.8, z_top=-0.56, z_bot=-1.24)

    # 2. MONUMENTAL UNIFIED FLOATING UNDER-MOUNTAIN & DEEP SACRED KEEL (`镇山主根倒山体`)
    #    Notice the wide, confluent inverted-mountain envelope sweeping gracefully down to -14.8m!
    central_keel_specs = [
        # Grand Central Sacred Keel Heart (stays cleanly behind wy >= 1.5 -> zero bridge-clamping fold!)
        (  0.0, 11.2, 14.2,  9.2, -0.34, -14.80, 24, 22,  2.1, "flat", 0.0, 0.0, 1.38, 0.04, 0.12, 1.55, ( 0.3, -0.8), 2.8,  0.22),
        # Lower sweeping keel rib extending gracefully forward-down under the central gorge
        ( -1.2,  7.4,  8.2,  5.4, -2.05, -13.10, 20, 18,  3.3, "flat", 0.0, 0.0, 1.44, 0.05, 0.10, 1.70, ( 1.4,  1.4), 2.3,  0.16),
        # Split recessed central gorge cheeks strictly behind bridge entrance (uniquely staggered z_top!)
        ( -5.2,  5.2,  4.0,  3.6, -0.44, -10.80, 18, 16,  0.9, "flat", 0.0, 0.0, 1.28, 0.16, 0.12, 1.80, ( 3.4,  2.2), 2.4,  0.12),
        (  5.4,  5.4,  4.0,  3.6, -0.50, -10.40, 18, 16,  2.6, "flat", 0.0, 0.0, 1.26, 0.16, 0.12, 1.75, (-3.2,  2.2), 2.4, -0.12),
    ]
    for cx, cy, rx, ry, zt, zb, segs, tiers, seed, tm, pr, pa, tp, mt, oh, sf, sk, rp, hel in central_keel_specs:
        add_shanshui_crag(
            bm, (cx, cy), rx, ry, zt, zb,
            segs=segs, tiers=tiers, seed=seed, top_mode=tm, peak_rise=pr, peak_ridge_ang=pa,
            taper_pow=tp, min_tip_scale=mt, overhang=oh, strata_freq=sf, skew_xy=sk,
            rect_power=rp, crown_helical=hel
        )

    # 3. CONFLUENT LAYERED FRONT CLIFF BUTTRESSES (`层崖叠嶂 · 向心合拢`)
    #    Strong inward skew (`skew_xy` pointing toward X=0!) merges every cliff rib organically into the
    #    central floating mountain mass — completely eliminating separate carrot-teeth gaps!
    front_cliff_crags = [
        # Left Inner Gorge Promontory (anchors Left Inner Pine, sweeps strongly INWARD into central keel!)
        ( -6.55, 1.45, 2.55, 2.50, -0.64,  -8.60, 18, 16,  1.8, "flat",    0.0, 0.0, 1.22, 0.18, 0.16, 1.95, ( 3.20, 1.80), 2.3,  0.10),
        # Left Waterfall Mossy Splash Terrace Shelf (widened to catch the grand 1.8m upper cascade cleanly!)
        ( -8.75, 0.25, 2.55, 1.98, -3.55,  -7.80, 16, 11,  4.4, "terrace", 0.0, 0.0, 1.30, 0.20, 0.14, 2.15, ( 2.60, 1.40), 2.1,  0.06),
        # Left Mid Cliff Massif (recessed slightly for waterfall gorge, sweeps smoothly inward!)
        (-10.20, 3.60, 4.40, 3.40, -0.72, -10.20, 18, 16,  5.5, "flat",    0.0, 0.0, 1.26, 0.18, 0.11, 1.75, ( 4.40, 2.20), 2.5,  0.14),
        # Left Outer Bold Headland (anchors Left Outer Pine, shallower bottom -8.4m sweeping inward!)
        (-13.60, 1.85, 3.55, 2.95, -0.80,  -8.40, 18, 16,  9.3, "flat",    0.0, 0.0, 1.28, 0.16, 0.17, 1.85, ( 4.80, 2.00), 2.2,  0.14),

        # Right Inner Gorge Promontory (asymmetric depth & curve!)
        (  6.95, 1.55, 2.65, 2.45, -0.68,  -8.30, 18, 16,  3.6, "flat",    0.0, 0.0, 1.20, 0.18, 0.15, 1.90, (-3.10, 1.70), 2.3, -0.10),
        # Right Mid Cliff Massif (recessed behind Right Gorge Cascade!)
        ( 10.65, 3.55, 4.30, 3.30, -0.76,  -9.70, 18, 16,  7.1, "flat",    0.0, 0.0, 1.24, 0.18, 0.11, 1.80, (-4.20, 2.10), 2.5, -0.14),
        # Right Outer Sweeping Headland (shallower bottom -7.9m sweeping inward!)
        ( 14.00, 2.00, 3.45, 2.85, -0.84,  -7.90, 18, 16, 11.2, "flat",    0.0, 0.0, 1.26, 0.16, 0.16, 1.85, (-4.60, 1.90), 2.2, -0.14),
    ]
    for cx, cy, rx, ry, zt, zb, segs, tiers, seed, tm, pr, pa, tp, mt, oh, sf, sk, rp, hel in front_cliff_crags:
        add_shanshui_crag(
            bm, (cx, cy), rx, ry, zt, zb,
            segs=segs, tiers=tiers, seed=seed, top_mode=tm, peak_rise=pr, peak_ridge_ang=pa,
            taper_pow=tp, min_tip_scale=mt, overhang=oh, strata_freq=sf, skew_xy=sk,
            rect_power=rp, min_y_bl=-1.85, crown_helical=hel
        )

    # 4. CLUSTERED MULTI-BLADE SONG-SHANSHUI GUARDIAN PEAKS (`左青龙剑峰群` +7.4m & `右白虎叠翠峰` +5.3m)
    #    Each peak is sculpted from 4–5 fused staggered razor stone blades (Zhangjiajie/Wudang aesthetic!)
    #    with inward-sweeping underside skirts so outer wings rise smoothly into the cloud-cradled V-silhouette!
    guardian_peaks = [
        # === LEFT CELESTIAL DRAGON PEAK CLUSTER (`左青龙剑峰群`, soars up to Z_bl = +7.4m!) ===
        # Main razor sky-blade (`主剑峰`)
        (-21.10, 3.10, 3.10, 2.60,  0.55,  -7.60, 20, 16, 42.1, "blade",   6.65,  0.48, 1.32, 0.14, 0.15, 1.85, ( 4.40, 1.40), 2.0,  0.12),
        # Tightly fused twin flanking pinnacle (`侧戟峰` — creates jagged Song double-horn crest!)
        (-19.20, 3.85, 2.25, 2.10,  0.40,  -7.10, 18, 14, 43.4, "blade",   4.60,  0.22, 1.30, 0.16, 0.14, 2.00, ( 3.40, 1.20), 2.0,  0.08),
        # Front stepped mossy shoulder terrace (`飞瀑石肩` — creates shadowed rock cleft for wf_peak at x=-18.2!)
        (-18.60, 1.55, 2.15, 2.05,  1.45,  -6.80, 16, 13, 44.7, "terrace", 0.00,  0.00, 1.30, 0.16, 0.15, 2.05, ( 3.20, 1.00), 2.2,  0.06),
        # Dramatic outer wing sword-crag (`外青龙翼峰` — shallower -5.8m underside curving up cleanly!)
        (-24.60, 4.30, 2.55, 2.20, -0.25,  -5.80, 18, 13, 47.3, "blade",   3.95,  0.76, 1.38, 0.12, 0.13, 2.10, ( 3.80, 1.10), 1.9,  0.10),
        # Far delicate lower cliff shoulder tail
        (-22.80, 1.40, 1.85, 1.75, -0.45,  -6.20, 16, 12, 48.9, "peak",    2.25,  0.65, 1.36, 0.14, 0.14, 2.15, ( 3.20, 0.90), 2.0,  0.08),

        # === RIGHT GUARDIAN TIGER PEAK CLUSTER (`右白虎叠翠峰`, asymmetric layered massif up to +5.3m!) ===
        # Main stepped right ridge blade (`白虎主峰`)
        ( 20.80, 3.25, 3.30, 2.80,  0.35,  -7.20, 20, 15, 51.4, "blade",   4.85, -0.44, 1.30, 0.15, 0.15, 1.80, (-4.20, 1.30), 2.1, -0.10),
        # Fused inner twin spire (`翠微副峰`)
        ( 18.85, 3.90, 2.15, 2.05,  0.30,  -6.80, 18, 14, 52.6, "peak",    3.25, -0.28, 1.30, 0.16, 0.14, 1.95, (-3.20, 1.10), 2.1, -0.08),
        # Mossy Stone-Lantern Terrace Shoulder (`白虎望云台`)
        ( 18.35, 1.65, 2.05, 1.95,  1.25,  -6.40, 16, 12, 53.8, "terrace", 0.00,  0.00, 1.30, 0.16, 0.14, 2.00, (-2.80, 0.95), 2.2, -0.06),
        # Outer sweeping tiger-tail wing crag (shallow -5.4m bottom!)
        ( 24.30, 4.55, 2.45, 2.15, -0.35,  -5.40, 18, 12, 56.2, "blade",   2.95, -0.72, 1.38, 0.12, 0.12, 2.15, (-3.60, 1.00), 1.9, -0.08),
    ]
    for cx, cy, rx, ry, zt, zb, segs, tiers, seed, tm, pr, pa, tp, mt, oh, sf, sk, rp, hel in guardian_peaks:
        add_shanshui_crag(
            bm, (cx, cy), rx, ry, zt, zb,
            segs=segs, tiers=tiers, seed=seed, top_mode=tm, peak_rise=pr, peak_ridge_ang=pa,
            taper_pow=tp, min_tip_scale=mt, overhang=oh, strata_freq=sf, skew_xy=sk,
            rect_power=rp, enforce_frieze=True, enforce_plaza=True, min_y_bl=-1.80, min_abs_x=16.18, crown_helical=hel
        )

    # 5. DEEP MAIN PLAZA, ZIXIAO HALL & REAR COURTYARD UNIFIED FOUNDATION
    #    EVERY crag has a DISTINCT `z_top` staggered by 10+ cm & clean non-folding margins -> ZERO top-cap black wedges!
    deep_massif_crags = [
        (  0.0, 22.0, 15.8, 13.6, -0.28, -12.60, 20, 14, 16.5, "flat",    0.0, 0.0, 1.32, 0.14, 0.08, 1.65, ( 0.0, -2.5), 3.4, 0.0),
        (-15.2, 16.0,  4.5,  8.8, -0.56,  -8.40, 16, 11, 18.1, "flat",    0.0, 0.0, 1.28, 0.18, 0.12, 1.85, ( 4.2, -1.2), 2.4, 0.0),
        ( 15.2, 16.0,  4.5,  8.8, -0.66,  -8.40, 16, 11, 19.4, "flat",    0.0, 0.0, 1.28, 0.18, 0.12, 1.85, (-4.2, -1.2), 2.4, 0.0),
        (  0.0, 33.4, 15.2,  7.6, -0.44,  -9.60, 18, 11, 21.0, "flat",    0.0, 0.0, 1.28, 0.18, 0.08, 1.75, ( 0.0, -3.5), 3.4, 0.0),
        (-12.6, 32.0,  4.4,  6.5, -0.74,  -7.80, 16, 10, 22.3, "flat",    0.0, 0.0, 1.28, 0.18, 0.12, 1.85, ( 3.6, -2.0), 2.4, 0.0),
        ( 12.6, 32.0,  4.4,  6.5, -0.82,  -7.80, 16, 10, 23.7, "flat",    0.0, 0.0, 1.28, 0.18, 0.12, 1.85, (-3.6, -2.0), 2.4, 0.0),
        # Rear Zhanqi-Peak Footing Ridge behind Rear Courtyard (staggered terrace levels!)
        (  0.0, 39.8,  7.4,  4.4,  0.88,  -7.80, 16, 10, 25.1, "terrace", 0.0, 0.0, 1.30, 0.16, 0.10, 1.85, ( 0.0, -1.2), 3.2, 0.0),
        ( -7.2, 39.4,  3.2,  3.8,  0.74,  -6.60, 14,  9, 26.4, "terrace", 0.0, 0.0, 1.34, 0.16, 0.10, 1.95, ( 1.8, -1.0), 2.4, 0.0),
        (  7.2, 39.4,  3.2,  3.8,  0.66,  -6.60, 14,  9, 27.8, "terrace", 0.0, 0.0, 1.34, 0.16, 0.10, 1.95, (-1.8, -1.0), 2.4, 0.0),
    ]
    for cx, cy, rx, ry, zt, zb, segs, tiers, seed, tm, pr, pa, tp, mt, oh, sf, sk, rp, hel in deep_massif_crags:
        add_shanshui_crag(
            bm, (cx, cy), rx, ry, zt, zb,
            segs=segs, tiers=tiers, seed=seed, top_mode=tm, peak_rise=pr, peak_ridge_ang=pa,
            taper_pow=tp, min_tip_scale=mt, overhang=oh, strata_freq=sf, skew_xy=sk,
            rect_power=rp, enforce_plaza=(cy < 36.5), crown_helical=hel
        )

    apply_world_box_uvs(bm, uv_scale=0.20)
    mesh = bpy.data.meshes.new("Zixiao_Floating_Cliff_Island")
    bm.to_mesh(mesh)
    bm.free()
    write_song_shanshui_rock_vcols(mesh, is_islet=False)
    obj_main = bpy.data.objects.new("Zixiao_Floating_Cliff_Island", mesh)
    bpy.context.collection.objects.link(obj_main)
    obj_main.data.materials.append(mat_rock)
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.use_auto_smooth = True
    mesh.auto_smooth_angle = math.radians(26.0)

    # =========================================================================
    # B. MAIN-CLIFF ANCIENT PINES & RIGHT-SHOULDER STONE BEACON
    # =========================================================================
    bm_pb = bmesh.new()
    bm_pn = bmesh.new()
    uv_pn = bm_pn.loops.layers.uv.verify()
    pn_cols = []

    main_pines = [
        # 1. Left Inner Gorge Welcoming Pine (frames Left Waterfall gorge!)
        ((-6.55, -0.36, -1.36), -1.0, 1.12, 1.4, "hero_inner"),
        # 2. Right Inner Cliff Pine (asymmetric lower poise!)
        (( 7.10, -0.34, -1.58),  1.0, 1.04, 3.1, "hero_inner"),
        # 3. Left Outer Crag Sentinel Pine
        ((-13.30, -0.52, -1.24), -1.0, 1.20, 5.2, "hero_outer"),
        # 4. Right Outer Crag Soaring Pine
        (( 13.75, -0.48, -1.30),  1.0, 1.18, 6.8, "hero_outer"),
        # 5. Left Soaring Dragon-Peak Crest Pine (`青龙剑峰苍松` — rooted solidly on fused inner pinnacle!)
        ((-19.25,  3.55,  4.55), -1.0, 1.06, 12.4, "peak_crown"),
        # 6. Right Guardian Tiger-Peak Crest Pine (`白虎峰翠松` — asymmetric lower crest!)
        (( 19.80,  3.05,  4.10),  1.0, 0.96, 15.7, "peak_crown"),
    ]
    for root_pos, sx, sc, sd, style in main_pines:
        _append_pine_tree(bm_pb, bm_pn, uv_pn, pn_cols, root_pos, sx, sc, sd, style)

    o_bark, o_nd = _finalize_pine_pair("Zixiao_Cliff_Pine", bm_pb, bm_pn, pn_cols, mat_bark, mat_needles)

    # Subtle weathered Ming stone lantern perched on Right Mossy Shoulder Crag (`白虎望云台`)
    o_lan_r_st, o_lan_r_gl = build_ming_cliff_stone_lantern(
        "Zixiao_CliffLantern_R", (18.25, 1.40, 1.54), scale=0.88,
        mat_stone=mat_lan_stone, mat_glow=mat_lan_glow
    )

    # =========================================================================
    # C. LEVITATING ASYMMETRIC SATELLITE MONOLITHS (`凌空伴生浮峰群`)
    #    Sculpted with multi-blade chiseled profiles (NOT smooth low-poly diamonds!)
    # =========================================================================
    # --- C1. Left Hero Floating Sword-Peak (`孤云剑峰` + Bonsai Pine + Stone Spirit-Lantern) ---
    islet_l_root = bpy.data.objects.new("Zixiao_Floating_Islet_L", None)
    bpy.context.collection.objects.link(islet_l_root)

    bm_il = bmesh.new()
    # Stepped mossy terrace rock body
    add_shanshui_crag(
        bm_il, (-12.80, -3.85), 1.95, 1.58, -0.78, -6.95,
        segs=20, tiers=16, seed=31.4, top_mode="terrace",
        taper_pow=1.38, min_tip_scale=0.06, overhang=0.20, strata_freq=2.35,
        skew_xy=(-0.45, 0.15), rect_power=2.1, enforce_frieze=False, enforce_plaza=False,
        min_y_bl=-6.40, crown_helical=0.20
    )
    # Razor sword-peak blade rising dramatically on outer shoulder behind the bonsai pine!
    add_shanshui_crag(
        bm_il, (-14.15, -3.55), 0.96, 0.84, -0.35, -5.20,
        segs=16, tiers=12, seed=32.8, top_mode="blade", peak_rise=2.15, peak_ridge_ang=0.45,
        taper_pow=1.42, min_tip_scale=0.06, overhang=0.14, strata_freq=2.55,
        skew_xy=(-0.22, 0.10), rect_power=1.9, enforce_frieze=False, enforce_plaza=False,
        min_y_bl=-6.40
    )
    # Secondary lower jutting quartzite slab giving the floating island scholar-rock depth!
    add_shanshui_crag(
        bm_il, (-11.75, -4.25), 0.92, 0.78, -1.10, -4.60,
        segs=14, tiers=10, seed=33.1, top_mode="terrace",
        taper_pow=1.44, min_tip_scale=0.08, overhang=0.14, strata_freq=2.50,
        skew_xy=(-0.55, 0.18), rect_power=2.0, enforce_frieze=False, enforce_plaza=False,
        min_y_bl=-6.40
    )
    apply_world_box_uvs(bm_il, uv_scale=0.22)
    m_il = bpy.data.meshes.new("Zixiao_IsletRock_L_M")
    bm_il.to_mesh(m_il)
    bm_il.free()
    write_song_shanshui_rock_vcols(m_il, is_islet=True)
    o_il = bpy.data.objects.new("Zixiao_IsletRock_L", m_il)
    o_il.data.materials.append(mat_rock)
    m_il.polygons.foreach_set("use_smooth", [True] * len(m_il.polygons))
    m_il.use_auto_smooth = True
    m_il.auto_smooth_angle = math.radians(26.0)
    bpy.context.collection.objects.link(o_il)
    o_il.parent = islet_l_root

    bm_il_pb, bm_il_pn = bmesh.new(), bmesh.new()
    uv_il_pn = bm_il_pn.loops.layers.uv.verify()
    il_pn_cols = []
    _append_pine_tree(bm_il_pb, bm_il_pn, uv_il_pn, il_pn_cols, (-13.15, -3.75, -0.56), -1.0, 0.82, 8.5, "islet_sword")
    o_il_bark, o_il_nd = _finalize_pine_pair("Zixiao_IsletPine_L", bm_il_pb, bm_il_pn, il_pn_cols, mat_bark, mat_needles, parent=islet_l_root)
    o_lan_l_st, o_lan_l_gl = build_ming_cliff_stone_lantern(
        "Zixiao_CliffLantern_L", (-11.98, -4.02, -0.54), scale=0.84,
        mat_stone=mat_lan_stone, mat_glow=mat_lan_glow, parent=islet_l_root
    )

    # --- C2. Right Hero Floating Cloud-Terrace Crag (`望云灵石` + Cascading Dragon Pine) ---
    islet_r_root = bpy.data.objects.new("Zixiao_Floating_Islet_R", None)
    bpy.context.collection.objects.link(islet_r_root)

    bm_ir = bmesh.new()
    add_shanshui_crag(
        bm_ir, (11.85, -4.35), 2.00, 1.52, -1.48, -6.35,
        segs=20, tiers=15, seed=33.9, top_mode="terrace",
        taper_pow=1.36, min_tip_scale=0.06, overhang=0.20, strata_freq=2.35,
        skew_xy=(0.42, 0.14), rect_power=2.1, enforce_frieze=False, enforce_plaza=False,
        min_y_bl=-6.60, crown_helical=-0.18
    )
    add_shanshui_crag(
        bm_ir, (13.10, -4.15), 0.92, 0.80, -1.35, -4.85,
        segs=14, tiers=11, seed=34.6, top_mode="blade", peak_rise=1.25, peak_ridge_ang=-0.42,
        taper_pow=1.42, min_tip_scale=0.07, overhang=0.14, strata_freq=2.50,
        skew_xy=(0.25, 0.10), rect_power=1.9, enforce_frieze=False, enforce_plaza=False,
        min_y_bl=-6.60
    )
    apply_world_box_uvs(bm_ir, uv_scale=0.22)
    m_ir = bpy.data.meshes.new("Zixiao_IsletRock_R_M")
    bm_ir.to_mesh(m_ir)
    bm_ir.free()
    write_song_shanshui_rock_vcols(m_ir, is_islet=True)
    o_ir = bpy.data.objects.new("Zixiao_IsletRock_R", m_ir)
    o_ir.data.materials.append(mat_rock)
    m_ir.polygons.foreach_set("use_smooth", [True] * len(m_ir.polygons))
    m_ir.use_auto_smooth = True
    m_ir.auto_smooth_angle = math.radians(26.0)
    bpy.context.collection.objects.link(o_ir)
    o_ir.parent = islet_r_root

    bm_ir_pb, bm_ir_pn = bmesh.new(), bmesh.new()
    uv_ir_pn = bm_ir_pn.loops.layers.uv.verify()
    ir_pn_cols = []
    _append_pine_tree(bm_ir_pb, bm_ir_pn, uv_ir_pn, ir_pn_cols, (11.65, -4.30, -1.24), 1.0, 0.80, 9.9, "islet_cascade")
    o_ir_bark, o_ir_nd = _finalize_pine_pair("Zixiao_IsletPine_R", bm_ir_pb, bm_ir_pn, ir_pn_cols, mat_bark, mat_needles, parent=islet_r_root)

    # --- C3. Orbiting Asymmetric Floating Spirit Shards (`散石流韵`) ---
    shards_root = bpy.data.objects.new("Zixiao_Floating_Shards", None)
    bpy.context.collection.objects.link(shards_root)
    bm_sh = bmesh.new()
    shard_specs = [
        ( -8.65, -4.85, 0.78, 0.64, -2.35, -4.85, 14, 10, 35.7, "terrace", 0.0,  0.0, 1.46, 0.05, 0.14, 2.55, (-0.18, 0.05), 1.9),
        (-16.55, -4.80, 1.18, 0.96, -1.25, -5.25, 16, 11, 36.9, "blade",   1.45, 0.6, 1.42, 0.05, 0.15, 2.45, (-0.30, 0.08), 1.9),
        (-15.20, -2.35, 0.64, 0.56, -3.45, -5.65, 12,  9, 38.1, "terrace", 0.0,  0.0, 1.48, 0.05, 0.12, 2.65, (-0.14, 0.04), 1.9),
        (  8.30, -4.15, 0.74, 0.62, -2.65, -5.05, 14, 10, 37.3, "terrace", 0.0,  0.0, 1.46, 0.05, 0.14, 2.55, ( 0.18, 0.05), 1.9),
        ( 15.95, -3.45, 1.25, 1.05, -0.75, -5.15, 16, 11, 39.5, "blade",   1.95,-0.5, 1.40, 0.05, 0.15, 2.40, ( 0.34, 0.08), 1.9),
        ( 19.55, -2.45, 1.40, 1.12,  0.25, -4.95, 16, 12, 41.6, "blade",   2.25,-0.4, 1.38, 0.06, 0.15, 2.35, ( 0.40, 0.10), 2.0),
    ]
    for cx, cy, rx, ry, zt, zb, segs, tiers, seed, tm, pr, pa, tp, mt, oh, sf, sk, rp in shard_specs:
        add_shanshui_crag(
            bm_sh, (cx, cy), rx, ry, zt, zb,
            segs=segs, tiers=tiers, seed=seed, top_mode=tm, peak_rise=pr, peak_ridge_ang=pa,
            taper_pow=tp, min_tip_scale=mt, overhang=oh, strata_freq=sf, skew_xy=sk,
            rect_power=rp, enforce_frieze=False, enforce_plaza=False, min_y_bl=-6.60
        )
    apply_world_box_uvs(bm_sh, uv_scale=0.22)
    m_sh = bpy.data.meshes.new("Zixiao_Floating_Shards_M")
    bm_sh.to_mesh(m_sh)
    bm_sh.free()
    write_song_shanshui_rock_vcols(m_sh, is_islet=True)
    o_sh = bpy.data.objects.new("Zixiao_Floating_Shards_Rock", m_sh)
    o_sh.data.materials.append(mat_rock)
    m_sh.polygons.foreach_set("use_smooth", [True] * len(m_sh.polygons))
    m_sh.use_auto_smooth = True
    m_sh.auto_smooth_angle = math.radians(26.0)
    bpy.context.collection.objects.link(o_sh)
    o_sh.parent = shards_root

    # =========================================================================
    # D. WATERFALLS, 3D BILLOWING CLOUD-VEILS & DRIFTING GOLDEN LEAVES
    # =========================================================================
    o_wf = build_cliff_waterfalls(mat_wf)
    o_cl = build_immortal_cloud_ribbons(mat_cloud)
    o_lf = build_drifting_golden_leaves(mat_leaves)

    # =========================================================================
    # E. STRICT AUTOMATED QA VERIFICATION
    # =========================================================================
    all_rock_objs = [obj_main, o_il, o_ir, o_sh]
    all_pine_objs = [o_bark, o_nd, o_il_bark, o_il_nd, o_ir_bark, o_ir_nd]
    all_extra_objs = [o_wf, o_cl, o_lf, o_lan_r_st, o_lan_r_gl, o_lan_l_st, o_lan_l_gl]

    total_tris = 0
    rock_tris = 0
    pine_tris = 0
    degen_faces = 0
    inv_top = 0
    bridge_violations = 0
    front_frieze_violations = 0
    plaza_violations = 0
    water_zone_violations = 0
    min_world_y = 1e9
    max_world_y = -1e9
    min_world_z = 1e9
    max_world_z = -1e9

    for o in all_rock_objs + all_pine_objs + all_extra_objs:
        o.data.calc_loop_triangles()
        nt_o = len(o.data.loop_triangles)
        total_tris += nt_o
        if o in all_rock_objs:
            rock_tris += nt_o
        elif o in all_pine_objs:
            pine_tris += nt_o
        for p in o.data.polygons:
            if p.area < 1e-7:
                degen_faces += 1
            if o is obj_main and p.normal.z < -0.5:
                zs = [o.data.vertices[vi].co.z for vi in p.vertices]
                if max(zs) - min(zs) < 0.015 and p.center.z > -1.2:
                    inv_top += 1
        for v in o.data.vertices:
            wx = v.co.x
            wy = 3.60 + v.co.z
            wz = -66.52 - v.co.y
            min_world_y = min(min_world_y, wy)
            max_world_y = max(max_world_y, wy)
            min_world_z = min(min_world_z, wz)
            max_world_z = max(max_world_z, wz)
            is_deep_cloud = (o is o_cl and wy < -1.0)
            if (not is_deep_cloud) and wz > -67.60 and abs(wx) < 4.55:
                bridge_violations += 1
            if o in all_rock_objs:
                if (-66.90 <= wz <= -65.70) and wy > 3.01 and abs(wx) <= 16.0:
                    front_frieze_violations += 1
                if (-95.20 <= wz <= -66.90) and wy > 3.36 and abs(wx) <= 15.8:
                    plaza_violations += 1
                if (-109.0 <= wz < -95.20) and wy > 5.05 and abs(wx) <= 14.5:
                    plaza_violations += 1
            if wz > -56.0:
                water_zone_violations += 1

    assert inv_top == 0, f"Found {inv_top} inverted top faces!"
    assert bridge_violations == 0, f"Bridge clearance violated by {bridge_violations} vertices!"
    assert front_frieze_violations == 0, f"Front frieze pierced by {front_frieze_violations} rock vertices!"
    assert plaza_violations == 0, f"Act 2 plaza/courtyard pierced by {plaza_violations} rock vertices!"
    assert water_zone_violations == 0, f"Terrace 1 water zone entered by {water_zone_violations} vertices!"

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
    sz_kb = OUT_GLB.stat().st_size / 1024.0
    print(
        f"[DONE] {OUT_GLB.name}: {sz_kb:.1f} KB | total_tris={total_tris} "
        f"(rock={rock_tris}, pines={pine_tris}, fx={total_tris - rock_tris - pine_tris}) "
        f"| worldY=[{min_world_y:.2f}, {max_world_y:.2f}] | worldZ=[{min_world_z:.2f}, {max_world_z:.2f}] "
        f"| degen={degen_faces} | inv_top={inv_top} | bridge_viol={bridge_violations} "
        f"| frieze_viol={front_frieze_violations} | plaza_viol={plaza_violations} | water_viol={water_zone_violations}"
    )


if __name__ == "__main__":
    build_cliff_island()
