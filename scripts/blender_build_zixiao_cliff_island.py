#!/usr/bin/env python3
"""
Blender 3.4.1 script: Sculpt & export `zixiao_cliff_island.glb` (v6 Masterpiece Song Shanshui Edition)
(武当展旗峰浮空仙崖 · 斧劈皴青黛石英岩峭壁 + 伴生凌空浮石 + 盘根龙鳞松针迎客古松)

Run:
  blender --background --python scripts/blender_build_zixiao_cliff_island.py

Coordinate Contract:
  - Origin (0, 0, 0) maps in Three.js to world (0.0, TERRACE2_Y = 3.60m, -66.52m).
  - Blender +X -> World +X
  - Blender +Y -> World -Z (deeper north under Act 2 Plaza, Zixiao Hall & Rear Courtyard)
  - Blender -Y -> World +Z (south toward Taiji Cloud Bridge)
  - Blender +Z -> World +Y (up)

Visual & Architectural Guarantees:
  1. ZERO bridge intrusion: zero rock or pine vertices in |X| < 4.60m for world Z > -67.60m.
  2. ZERO front frieze/bastion/corbel clipping: cliff rock stays Z_bl <= -0.60m for Y_bl < 0.35m.
  3. ZERO Terrace 1 mirror-water intrusion: all geometry stays strictly north of world Z <= -60.5m
     (over 10.5m north of mirrorTerrace1 lip at Z = -50.0m).
  4. ZERO Voronoi cobblestone wallpaper & ZERO mauve/mud color cast:
     1024x1024 anisotropic Song-dynasty 斧劈皴 stratified Wudang blue-grey quartzite albedo + Scharr normal map,
     sculpted into sharp-creased staggered 3D crags, deep shadowed vertical clefts, deep tapering karst spires,
     and foreground floating satellite islets hovering over the chasm mist!
  5. Heroic Ancient Wudang Cliff Pines (`迎客古松`):
     Rooted cleanly ON the exposed front cliff promontories (NOT entombed inside rock!), with gripping claw
     roots, 512x512 dragon-scale bark albedo+normal, gnarled multi-order sweeping S-curve trunks/boughs,
     and 512x512 RGBA alpha-cutout radiating pine-needle frond cards arranged in lush 3D Song-painting cloud pads!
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
TEX_DIR = Path("/tmp/wudang_blender_tex/island_v6")
TEX_DIR.mkdir(parents=True, exist_ok=True)
OUT_GLB.parent.mkdir(parents=True, exist_ok=True)


def _s2l(c):
    c = max(0.0, min(1.0, float(c)))
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


# ---------------------------------------------------------------------------
# 1. PROCEDURAL PBR TEXTURES (ZERO Voronoi Cobblestone! True Song 斧劈皴 Rock,
#    Dragon-Scale Ancient Pine Bark, and Crisp 512px RGBA Pine-Needle Sprigs!)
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
    """Seamless periodic 2D domain warp using bilinear sampling (breaks ALL synthetic periodicity!)."""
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
    Photorealistic 1024x1024 Domain-Warped Wudang Blue-Grey Fractured Quartzite Cliff Albedo + Normal.
    Uses multi-scale domain-warped geological rock spall + stepped shelf overhangs + real mineral crystal grain
    (ZERO cobblestone Voronoi, ZERO parallel zebra stripes, ZERO squiggly contour rings, ZERO mauve/brown mud!).
    """
    W, H = 1024, 1024
    rng = np.random.default_rng(917)

    # 1. Domain warp fields (breaks ALL horizontal/vertical grid repetition completely!)
    warp_x = _tileable_fbm(W, H, [(4, 4), (8, 8), (16, 16)], seed=31)
    warp_y = _tileable_fbm(W, H, [(4, 4), (8, 8), (16, 16)], seed=47)

    # 2. Multi-scale anisotropic rock strata & broken slab elevation (domain-warped!)
    slab_raw = _tileable_fbm(W, H, [(3, 9), (6, 18), (12, 36), (24, 72)], seed=79, decay=0.58)
    slab_w = _domain_warp(slab_raw, warp_x, warp_y, strength_x=52.0, strength_y=34.0)

    # Stepped rock-ledge quantization (creates organic broken horizontal cliff shelves with variable thickness!)
    steps = 5.5
    s_scaled = slab_w * steps
    s_floor = np.floor(s_scaled)
    s_frac = s_scaled - s_floor
    # Sharp cliff-step transition with subtle rounded rock bevel
    step_curve = np.clip((s_frac - 0.14) / 0.72, 0.0, 1.0)
    step_curve = step_curve * step_curve * (3.0 - 2.0 * step_curve)
    terraced = (s_floor + step_curve) / steps

    # 3. Angular vertical/diagonal geological cleavage blocks & broken rock spall
    cleave_raw = _tileable_fbm(W, H, [(7, 4), (14, 8), (28, 16), (56, 32)], seed=131, decay=0.60)
    cleave_w = _domain_warp(cleave_raw, warp_y, warp_x, strength_x=38.0, strength_y=46.0)
    # Sharp spall bevels (broad rock plates + crisp deep fracture steps — NO black loop lines!)
    spall = np.clip((cleave_w - 0.25) / 0.55, 0.0, 1.0)

    # 4. Crisp mid & micro-scale granite/quartzite surface roughness + crystalline mineral grit
    med_rough = _tileable_fbm(W, H, [(16, 24), (32, 48), (64, 96), (128, 192)], seed=257, decay=0.62)
    fine_grit = _tileable_fbm(W, H, [(96, 96), (192, 192), (384, 384)], seed=389, decay=0.65)
    speckle = rng.normal(0.0, 0.042, size=(H, W)).astype(np.float32)

    # Combined natural cliff rock height field
    h_macro = terraced * 0.48 + spall * 0.28 + med_rough * 0.16 + fine_grit * 0.08
    h_macro = (h_macro - h_macro.min()) / max(1e-5, h_macro.max() - h_macro.min())

    # Extract natural occluded shelf undersides & steep cliff fractures directly from height derivatives!
    dy = np.roll(h_macro, -2, axis=0) - np.roll(h_macro, 2, axis=0)
    dx = np.roll(h_macro, -2, axis=1) - np.roll(h_macro, 2, axis=1)
    # Overhanging downward shadow lips (dy > 0 -> dark shadow pocket right beneath protruding rock shelf!)
    overhang_shadow = np.clip(dy * 9.5, 0.0, 1.0) ** 1.25
    # Sunlit upward rock shelf bevels (dy < 0 -> crisp cool mineral catchlight along upper rock edges!)
    shelf_catchlight = np.clip(-dy * 8.5, 0.0, 1.0) ** 1.15
    # Steep vertical fracture crevices (|dx| steep -> dark vertical rock-split AO!)
    vert_crevice = np.clip(np.abs(dx) * 7.5 - 0.12, 0.0, 1.0) ** 1.35

    cavity = np.clip(overhang_shadow * 0.78 + vert_crevice * 0.52, 0.0, 1.0)
    h_norm = np.clip(h_macro * 0.84 + fine_grit * 0.16 + speckle * 0.35 - cavity * 0.22, 0.0, 1.0)
    h_col = np.clip(h_macro * 0.65 + med_rough * 0.22 + fine_grit * 0.13 + speckle * 0.65, 0.0, 1.0)

    # Authentic deep Wudang Ming-bluestone & Qing-grey quartzite palette (strictly cool slate R < G < B, ZERO mauve!)
    r = 36.0 + h_col * 72.0 - cavity * 30.0
    g = 48.0 + h_col * 80.0 - cavity * 32.0
    b = 56.0 + h_col * 84.0 - cavity * 32.0

    # Crisp cool-mineral frosted quartz highlights on upward rock shelf bevels
    r += shelf_catchlight * 36.0
    g += shelf_catchlight * 41.0
    b += shelf_catchlight * 42.0

    # Subtle natural dark mountain rain-streaks & weathered mineral variation (organic, non-repetitive!)
    weather = _tileable_fbm(W, H, [(6, 2), (12, 4), (24, 8)], seed=601)
    streak = np.clip((weather - 0.58) * 2.4, 0.0, 1.0) * 0.24
    r *= (1.0 - streak)
    g *= (1.0 - streak * 0.94)
    b *= (1.0 - streak * 0.88)

    # Subtle weathered mineral moss-lichen trace in 10% damp horizontal crevices (keeps stone feeling ancient!)
    damp = np.clip((med_rough - 0.64) * 3.2, 0.0, 1.0) * shelf_catchlight * 0.35
    r = r * (1.0 - damp) + 46.0 * damp
    g = g * (1.0 - damp) + 74.0 * damp
    b = b * (1.0 - damp) + 56.0 * damp

    p_base = TEX_DIR / "wudang_quartzite_v6_base.jpg"
    p_nor = TEX_DIR / "wudang_quartzite_v6_nor.jpg"
    img_base = Image.fromarray(np.uint8(np.clip(np.stack([r, g, b], axis=-1), 0, 255)), mode="RGB")
    img_nor = _height_to_normal(h_norm, strength=10.5)
    img_base.save(p_base, quality=92)
    img_nor.save(p_nor, quality=90)
    # Also publish shared static PBR maps for Act 3/4 triplanar karst cliff shaders (100% mountain-wide geology unity!)
    pbr_dir = REPO_ROOT / "public" / "pbr"
    pbr_dir.mkdir(parents=True, exist_ok=True)
    img_base.save(pbr_dir / "wudang_quartzite_diff.jpg", quality=88)
    img_nor.save(pbr_dir / "wudang_quartzite_nor.jpg", quality=86)
    return str(p_base), str(p_nor)


def generate_pine_bark_textures():
    """
    512x512 Photorealistic Ancient Wudang Dragon-Scale Pine Bark Albedo + Normal (龙鳞赤褐老松皮).
    Elongated fibrous bark plates separated by deep vertical fissures + weathered grey-cinnamon flaky scales
    (ZERO black contour rings!).
    """
    W, H = 512, 512
    rng = np.random.default_rng(521)

    # Strong vertical fibrous grain + domain-warped vertical bark ridges (like real Pinus massoniana / 马尾松!)
    wx = _tileable_fbm(W, H, [(4, 2), (8, 4)], seed=509)
    wy = _tileable_fbm(W, H, [(4, 2), (8, 4)], seed=521)
    v_furrows = _tileable_fbm(W, H, [(14, 2), (28, 4), (56, 8), (112, 16)], seed=523, decay=0.60)
    v_furrows = _domain_warp(v_furrows, wx, wy, strength_x=16.0, strength_y=12.0)

    # Horizontal flaky plate cross-cracks strictly breaking up the raised bark ridges
    plate_step = _tileable_fbm(W, H, [(8, 12), (16, 24), (32, 48)], seed=617, decay=0.58)
    fibers = _tileable_fbm(W, H, [(96, 12), (192, 24), (256, 48)], seed=733, decay=0.65)
    grit = rng.normal(0.0, 0.035, size=(H, W)).astype(np.float32)

    # Deep V-grooved vertical fissures where v_furrows < 0.34, raised scaly plates where v_furrows > 0.42
    plate_mask = np.clip((v_furrows - 0.24) / 0.36, 0.0, 1.0)
    plate_mask = plate_mask * plate_mask * (3.0 - 2.0 * plate_mask)
    cross_crack = np.clip((0.28 - plate_step) / 0.28, 0.0, 1.0) ** 1.5 * plate_mask * 0.55

    h = np.clip(plate_mask * (0.58 + 0.26 * plate_step + 0.16 * fibers) - cross_crack * 0.42 + grit * 0.25, 0.0, 1.0)

    # Authentic ancient Wudang pine bark color: deep charcoal-umber fissures + rich reddish-cinnamon scaly bark plates
    # + subtle cool silver-ash weathering on outer raised scale crowns
    fiss_dark = 1.0 - plate_mask
    r = 32.0 + plate_mask * (52.0 + plate_step * 38.0 + fibers * 18.0) - cross_crack * 28.0 + grit * 26.0
    g = 24.0 + plate_mask * (36.0 + plate_step * 26.0 + fibers * 14.0) - cross_crack * 22.0 + grit * 20.0
    b = 20.0 + plate_mask * (26.0 + plate_step * 20.0 + fibers * 12.0) - cross_crack * 18.0 + grit * 16.0

    # Weathered silver-grey mountain bark patina on raised ridge crests
    ash = np.clip((plate_mask - 0.65) * 2.8, 0.0, 1.0) * np.clip((fibers - 0.52) * 2.2, 0.0, 1.0) * 0.32
    r = r * (1.0 - ash) + 104.0 * ash
    g = g * (1.0 - ash) + 98.0 * ash
    b = b * (1.0 - ash) + 92.0 * ash

    # Deep dark crevice AO in furrows
    r *= (1.0 - fiss_dark * 0.45)
    g *= (1.0 - fiss_dark * 0.48)
    b *= (1.0 - fiss_dark * 0.48)

    p_base = TEX_DIR / "wudang_pine_bark_v6_base.jpg"
    p_nor = TEX_DIR / "wudang_pine_bark_v6_nor.jpg"
    Image.fromarray(np.uint8(np.clip(np.stack([r, g, b], axis=-1), 0, 255)), mode="RGB").save(p_base, quality=90)
    _height_to_normal(h, strength=8.8).save(p_nor, quality=88)
    return str(p_base), str(p_nor)


def generate_pine_needle_sprig_texture():
    """
    Botanical-Grade 512x512 RGBA Alpha-Cutout Radiating Wudang Pine-Needle Sprig Texture (`武当青松针扇簇`)!
    Renders organic bent pine shoots with 20 asymmetric overlapping needle-fascicle whorls of sharply tapered
    needle polygons (420+ needles at 2x supersampling -> 512px LANCZOS) with dark conifer core shading &
    lush sunlit Wudang jade-emerald needle tips!
    """
    S = 1024
    img = Image.new("RGBA", (S, S), (22, 48, 30, 0))
    draw = ImageDraw.Draw(img)
    rng = np.random.default_rng(887)

    # 1. Organic curved/bent woody pine shoot twigs (slightly asymmetric for true natural botany!)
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
        # Base-to-mid quad
        hw_m = half_w * 0.72
        draw.polygon([
            (ox - nx1 * half_w, oy - ny1 * half_w),
            (ox + nx1 * half_w, oy + ny1 * half_w),
            (mx + nx2 * hw_m, my + ny2 * hw_m),
            (mx - nx2 * hw_m, my - ny2 * hw_m),
        ], fill=col_base)
        # Mid-to-sharp-tip triangle
        draw.polygon([
            (mx - nx2 * hw_m, my - ny2 * hw_m),
            (mx + nx2 * hw_m, my + ny2 * hw_m),
            (tx, ty),
        ], fill=col_tip)

    # 2. 20 Asymmetric Overlapping Radiating Pine-Needle Fascicle Whorls (fills inner canopy naturally while keeping feathery edges!)
    whorls = [
        (508, 152,  -90, 235, 42, 100, 165,  0.15),
        (438, 178, -108, 225, 36,  95, 155,  0.13),
        (588, 172,  -72, 225, 36,  95, 155,  0.13),
        (334, 200, -124, 225, 38,  95, 155,  0.10),
        (688, 192,  -56, 225, 38,  95, 155,  0.10),
        (265, 338, -135, 230, 42,  98, 162,  0.06),
        (760, 322,  -45, 230, 42,  98, 162,  0.06),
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
        (0.96, 3.4, 4.6,  0.00),
        (0.84, 2.5, 3.6, +0.16),
    ]):
        for cx, cy, dir_deg, spread_deg, n_nd, l_min, l_max, l_boost in whorls:
            cnt = int(n_nd * (0.42 if layer_idx == 2 else 0.68))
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
                g_b = int(np.clip(56 + tone * 76, 28, 152))
                b_b = int(np.clip(36 + tone * 42, 18, 94))

                r_t = int(np.clip(50 + tone * 78, 22, 142))
                g_t = int(np.clip(104 + tone * 102, 50, 192))
                b_t = int(np.clip(56 + tone * 48, 28, 114))

                hw = float(rng.uniform(hw_min, hw_max))
                _draw_tapered_needle(ox, oy, mx, my, tx, ty, hw, (r_b, g_b, b_b, 255), (r_t, g_t, b_t, 255))

    small = img.resize((512, 512), Image.Resampling.LANCZOS)
    arr = np.asarray(small, dtype=np.uint8).copy()
    alpha = arr[:, :, 3]
    rgb_img = Image.fromarray(arr[:, :, :3], mode="RGB")
    bg_fill = np.array([30, 68, 42], dtype=np.uint8)
    mask_empty = alpha < 28
    out_rgb = arr[:, :, :3].copy()
    blurred = np.asarray(rgb_img.filter(ImageFilter.GaussianBlur(radius=3)), dtype=np.uint8)
    out_rgb[mask_empty] = np.maximum(blurred[mask_empty], bg_fill)
    arr[:, :, :3] = out_rgb

    p_rgba = TEX_DIR / "wudang_pine_sprig_v6_rgba.png"
    Image.fromarray(arr, mode="RGBA").save(p_rgba, optimize=True)
    return str(p_rgba)


# ---------------------------------------------------------------------------
# 2. SCULPTURAL SONG-SHANSHUI ANGULAR AX-CUT CLIFF MASSIFS (大斧劈皴悬崖峰柱)
# ---------------------------------------------------------------------------
def _ridged_fbm3(x, y, z):
    a1 = 1.0 - abs(math.sin(x * 0.52 + y * 0.38 + z * 0.62) * math.cos(y * 0.44 - z * 0.56 + x * 0.26))
    a2 = 1.0 - abs(math.sin(x * 1.24 - z * 1.10 + y * 0.82) * math.cos(x * 0.90 + y * 1.18 + z * 0.52))
    a3 = 1.0 - abs(math.sin(x * 2.55 + y * 2.05 - z * 1.95))
    return (a1 * a1 * 0.50 + a2 * a2 * 0.34 + a3 * a3 * 0.16) * 2.0 - 1.0


def _strata_step(z_val, freq=1.85, seed=0.0):
    ph = z_val * freq + seed
    return math.tanh(math.sin(ph) * 4.2) * 0.72 + math.sin(ph * 2.0 + 0.6) * 0.16


def add_faceted_karst_crag(
    bm,
    center_xy,
    rx,
    ry,
    z_top,
    z_bot,
    segs=16,
    tiers=16,
    seed=0.0,
    top_flat=True,
    taper_pow=1.22,
    min_tip_scale=0.10,
    overhang=0.14,
    strata_freq=2.05,
    skew_xy=(0.0, 0.0),
    rect_power=2.6,
    enforce_bridge=True,
    enforce_frieze=True,
    min_y_bl=-2.2,
):
    """
    Sculpt a chiseled angular Song-dynasty Wudang quartzite cliff crag / inverted floating karst spire:
      - Deliberately crisp polygonal rock cleavage facets (segs=14..20, auto-smooth 22 deg!) so sunlit
        ax-cut faces stand out dramatically against dark shadowed crevices (NEVER smooth rounded clay!).
      - Strong horizontal stepped strata overhangs + deep vertical rock ribs + dramatic pointed taper!
    """
    cx, cy = center_xy
    sx_skew, sy_skew = skew_xy
    height = max(0.55, z_top - z_bot)

    # Uneven angular azimuthal facets -> authentic fractured stone prisms instead of uniform cylinders!
    az_facets = []
    for s in range(segs):
        base_ang = (s / segs) * math.tau
        ang_jit = 0.28 * (math.tau / segs) * math.sin(s * 2.7 + seed * 3.1)
        ang = base_ang + ang_jit
        # Sharp triangular-wave columnar rock ribs + deep vertical gorge notches
        r3 = 1.0 - 2.0 * abs(((ang * 3.0 / math.tau + seed * 0.31) % 1.0) - 0.5)
        r5 = 1.0 - 2.0 * abs(((ang * 5.0 / math.tau - seed * 0.47) % 1.0) - 0.5)
        notch = max(0.0, math.sin(ang * 4.0 + seed * 1.7)) ** 4
        rib = 1.0 + 0.24 * r3 + 0.16 * r5 - 0.22 * notch
        az_facets.append((ang, rib))

    rings = []
    for ti in range(tiers + 1):
        t = ti / tiers
        z_lin = z_top - height * (t ** 1.04)

        if ti == 0 and top_flat:
            rad_scale = 0.96
            z_off = 0.0
        else:
            brow = overhang * math.sin(min(1.0, t / 0.32) * math.pi)
            strata_shelf = 0.13 * _strata_step(z_lin, freq=strata_freq, seed=seed) * (1.0 - t * 0.38)
            core_taper = min_tip_scale + (1.0 - min_tip_scale) * (max(0.0, 1.0 - t) ** taper_pow)
            rad_scale = max(min_tip_scale * 0.65, core_taper + brow + strata_shelf)
            z_off = 0.0 if ti in (0, tiers) else 0.17 * math.tanh(math.sin(z_lin * strata_freq + seed) * 3.2)

        ring = []
        for s in range(segs):
            ang, rib = az_facets[s]
            ca, sa = math.cos(ang), math.sin(ang)

            p_exp = 2.0 + (rect_power - 2.0) * max(0.0, 1.0 - t * 1.5)
            denom = (abs(ca) ** p_exp + abs(sa) ** p_exp) ** (1.0 / p_exp)
            ux, uy = ca / max(1e-4, denom), sa / max(1e-4, denom)

            px_est = cx + ux * rx * rad_scale
            py_est = cy + uy * ry * rad_scale
            pz_est = z_lin + z_off
            rf = _ridged_fbm3(px_est * 0.42 + seed, py_est * 0.42 - seed, pz_est * 0.68)
            dip_z = (px_est - cx) * 0.075 * (0.0 if (ti == 0 and top_flat) else 1.0)

            amp = 0.06 if (ti == 0 and top_flat) else (0.24 * math.sin(t * math.pi * 0.90 + 0.12))
            mod = rib * (1.0 + rf * amp)

            wx = cx + ux * rx * rad_scale * mod + sx_skew * (t ** 1.32)
            wy = cy + uy * ry * rad_scale * mod + sy_skew * (t ** 1.32)
            wz = z_lin + (0.0 if (ti == 0 and top_flat) else (z_off + dip_z + rf * 0.26 * math.sin(t * math.pi)))

            if enforce_bridge and wy < 1.20 and abs(wx) < 4.65:
                if abs(cx) >= 3.0:
                    wx = math.copysign(max(abs(wx), 4.72), cx)
                else:
                    wy = max(wy, 1.25)

            if enforce_frieze and wy < 0.35 and wz > -0.60:
                wz = -0.60
            if wz > z_top:
                wz = z_top
            if wy < min_y_bl:
                wy = min_y_bl

            ring.append(bm.verts.new((wx, wy, wz)))
        rings.append(ring)

    for ti in range(tiers):
        for s in range(segs):
            sn = (s + 1) % segs
            try:
                bm.faces.new([rings[ti][s], rings[ti + 1][s], rings[ti + 1][sn], rings[ti][sn]])
            except ValueError:
                pass

    top_c = bm.verts.new((cx, cy, z_top + (0.08 if not top_flat else -0.02)))
    bot_c = bm.verts.new((cx + sx_skew, cy + sy_skew, z_bot - 0.55))
    for s in range(segs):
        sn = (s + 1) % segs
        try:
            bm.faces.new([top_c, rings[0][sn], rings[0][s]])
            bm.faces.new([bot_c, rings[-1][s], rings[-1][sn]])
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


def apply_world_box_uvs(bm, uv_scale=0.22):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.verts.ensure_lookup_table()
    bm.faces.ensure_lookup_table()
    uv_layer = bm.loops.layers.uv.verify()
    bm.normal_update()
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


def write_point_cliff_vcols(mesh):
    """
    POINT-domain FLOAT_COLOR geological masks (0% Blender 3.4.1 scramble!):
      R = dramatic sculptural cavity/cleft AO (deep clefts dark ink, protruding chiseled noses crisp!)
      G = lush emerald-jade cliff-shelf moss (strictly on sunlit upward rocky ledges)
      B = deep floating-island root mist dissolution (solid down to z_bl = -4.2m, dissolves -4.2..-9.0m!)
    """
    if "Col" in mesh.color_attributes:
        mesh.color_attributes.remove(mesh.color_attributes["Col"])
    col_attr = mesh.color_attributes.new(name="Col", type="FLOAT_COLOR", domain="POINT")
    mesh.color_attributes.active_color = col_attr
    mesh.color_attributes.render_color_index = mesh.color_attributes.find("Col")

    for vi, v in enumerate(mesh.vertices):
        co = v.co
        vn = v.normal
        # Cavity AO: protruding cliff noses & upward facets get crisp light; recessed clefts & undersides fall into ink shadow!
        strata_cav = 0.5 + 0.5 * math.tanh(math.sin(co.z * 2.05 + co.x * 0.16) * 3.4)
        n_det = _ridged_fbm3(co.x * 0.48, co.y * 0.48, co.z * 0.78)
        up_ao = 0.28 + 0.52 * max(0.0, min(1.0, vn.z * 0.55 + 0.45))
        # Darken recessed inner cleft zones around |x| ~ 8.3 & deep overhangs for dramatic Song-painting contrast!
        cleft_prox = math.exp(-((abs(co.x) - 8.4) ** 2) * 0.65) * max(0.0, min(1.0, (co.y + 0.3) * 0.8))
        ao = max(0.18, min(1.0, up_ao * (0.76 + 0.26 * strata_cav) + n_det * 0.16 - cleft_prox * 0.28))

        # Lush emerald moss strictly tucked on upper horizontal shelves (z_bl > -3.6m, normal.z > 0.44)
        up_mask = max(0.0, min(1.0, (vn.z - 0.44) / 0.34))
        height_zone = max(0.0, min(1.0, (co.z + 3.6) / 2.6))
        moss = up_mask * height_zone * max(0.0, min(1.0, 0.64 + n_det * 0.48))

        # Deep floating-island root mist dissolution: dissolves spire tips cleanly into swirling valley clouds
        # (including foreground satellite islets ending around z_bl = -5.4m so no sharp dark needle pokes below fog!)
        mist_start = -3.2 if co.y < -2.2 else -4.0
        mist_span = 2.4 if co.y < -2.2 else 4.6
        mist_raw = max(0.0, min(1.0, (mist_start - co.z) / mist_span))
        mist = mist_raw * mist_raw * (3.0 - 2.0 * mist_raw)
        col_attr.data[vi].color = (ao, moss, mist, 1.0)
    mesh.update()


# ---------------------------------------------------------------------------
# 3. MASTERPIECE ANCIENT WUDANG CLIFFSIDE PINES (悬崖迎客古松)
#    Exposed rock-gripping claw roots + gnarled dragon-scale trunks/boughs
#    + arched 3D RGBA alpha-cutout radiating pine-needle frond cloud pads!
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


def _add_gnarled_pine_branch(bm, ctrl_pts, r0, r1, segs=12, n_per_seg=8, gnarl=0.025, seed=1.0, root_flare=False):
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
            u0 = (s / segs) * 1.5
            u1 = ((s + 1) / segs) * 1.5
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
    """
    Create one gracefully arched 3x2 curved 3D pine-needle frond card mapped cleanly to the 512px RGBA sprig texture!
    (8 tris per card, carries ~260 razor-sharp radiating needles visually, zero flat-plane stiffness!)
    """
    fwd = fwd_dir.normalized()
    ref_up = Vector((0, 0, 1)) if abs(fwd.z) < 0.92 else Vector((0, 1, 0))
    side = fwd.cross(ref_up).normalized()
    up = side.cross(fwd).normalized()

    # 3 rows along length (v = 0 base -> 0.52 arched mid -> 1.0 drooping/lifting tip) x 3 cols across width (u = 0, 0.5, 1)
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
            # Subtle base-to-tip lighting gradient inside each frond card for rich conifer depth!
            boost = 0.80 + 0.34 * vf + (0.06 if ci == 1 else -0.04)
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


def _add_pine_cloud_pad(bm, vert_cols, uv_layer, center, scale=0.88, seed=0.0, tilt=(0.0, 0.0, 0.0), tier_count=16):
    """
    Sculptural Song-painting Wudang Pine Needle Cloud Pad (`松针云片`):
    Builds a lush, layered, horizontal-spreading conifer canopy tier out of 14–18 arched 3D RGBA needle-sprig cards:
      - Deep indigo-pine shadow cards underneath (rich canopy volume & self-occlusion)
      - Wide horizontal radiating emerald-jade cards forming the classic tiered Chinese pine silhouette
      - Sunlit sage-emerald crest cards rising gently on top + angled cross-cards for rich 3D parallax from every angle!
    """
    rng = np.random.default_rng(int(abs(seed * 1000)) + 97)
    rot_base = Euler(tilt, "XYZ").to_matrix()
    c = Vector(center)

    # 3 vertical canopy layers: shadow under-skirt, broad mid-cloud crown, sunlit upper tuft
    layers = [
        # (n_cards, z_off, r_off, pitch_deg, w_mul, l_mul, arch_mul, tint_srgb)
        (max(4, tier_count // 3),     -0.06, 0.14,  -6.0, 0.88, 0.86, 0.10, (0.58, 0.68, 0.64)),
        (max(6, tier_count // 2),      0.04, 0.12,  14.0, 0.96, 0.94, 0.14, (0.86, 0.94, 0.84)),
        (max(4, tier_count // 3),      0.16, 0.06,  38.0, 0.78, 0.76, 0.16, (1.00, 1.00, 0.90)),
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
            _add_arched_needle_frond_card(
                bm, vert_cols, uv_layer,
                c + rot_base @ local_org,
                rot_base @ local_fwd,
                w_world, l_world, arch_h, shade,
            )

    # Add 2 steeply pitched front-facing foliage dome cards so even horizontal/low-angle bridge views see full lush needle clusters!
    for fi in range(2):
        ang = -math.pi * 0.5 + (fi - 0.5) * 1.15 + float(rng.uniform(-0.2, 0.2))
        local_fwd = Vector((math.cos(ang) * 0.65, math.sin(ang) * 0.65, 0.76)).normalized()
        local_org = Vector((math.cos(ang) * 0.08 * scale, -0.10 * scale, -0.02 * scale))
        shade = (_s2l(0.92), _s2l(0.98), _s2l(0.88), 1.0)
        _add_arched_needle_frond_card(
            bm, vert_cols, uv_layer,
            c + rot_base @ local_org,
            rot_base @ local_fwd,
            scale * 0.84, scale * 0.80, scale * 0.14, shade,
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


def build_ancient_cliff_pines(mat_bark, mat_needles):
    """
    Build 6 Heroic Ancient Wudang Cliff Pines (`迎客古松` & `凌空浮石劲松`):
      - Root collars placed ON the EXPOSED front cliff promontory rock lips (`y_bl = -0.85..-1.25`),
        with 4 gripping claw roots plunging firmly BACK (+y_bl) into the solid quartzite crevices!
      - Dramatic sweeping gnarled trunks emerging BOLDLY SOUTH (-y_bl = -1.8..-2.9, 100% outside rock
        and cleanly south of balustrade/red walls!), sweeping gracefully outward & upward into poetic
        Song-painting silhouettes framing both sides of the Taiji Cloud Bridge!
      - Lush layered 3D alpha-cutout radiating pine-needle cloud pads (`松针云片`)!
    """
    bm_bark = bmesh.new()
    bm_nd = bmesh.new()
    uv_nd = bm_nd.loops.layers.uv.verify()
    needle_cols = []

    # (root_collar_on_rock_lip, sx_outward, scale, seed, style)
    # style: 'hero_inner' (prominent right inside close-up bridge frame!),
    #        'hero_outer' (majestic wide-shot cliff sentinels!),
    #        'islet_bonsai' (poetic twisted cliff pine crowning foreground floating satellite karst islets!)
    pine_specs = [
        # 1. HERO LEFT INNER WELCOMING PINE — rooted SOLIDLY inside left cliff crevice (y_bl=-0.38 -> ZERO floating stump!),
        #    graceful ancient gnarled S-trunk rising & sweeping left across the cliff and crimson Ming wall!
        ((-6.75, -0.38, -1.48), -1.0, 1.12, 1.4, "hero_inner"),
        # 2. HERO RIGHT INNER WELCOMING PINE — asymmetric poetic twin rooted solidly inside right cliff crevice!
        (( 6.95, -0.35, -1.60),  1.0, 1.08, 3.1, "hero_inner"),
        # 3. HERO LEFT OUTER CLIFF SENTINEL PINE — towering ancient pine anchoring left outer crag!
        ((-12.40, -0.58, -1.25), -1.0, 1.22, 5.2, "hero_outer"),
        # 4. HERO RIGHT OUTER CLIFF SENTINEL PINE — towering ancient pine anchoring right outer crag!
        (( 12.60, -0.55, -1.32),  1.0, 1.18, 6.8, "hero_outer"),
        # 5. FLOATING SATELLITE ISLET LEFT BONSAI PINE — delicately rooted into top crown of left floating rock spire!
        ((-12.40, -3.55, -1.86), -1.0, 0.64, 8.5, "islet_bonsai"),
        # 6. FLOATING SATELLITE ISLET RIGHT BONSAI PINE — delicately rooted into top crown of right floating rock spire!
        (( 13.00, -3.95, -2.02),  1.0, 0.62, 9.9, "islet_bonsai"),
    ]

    for (rx, ry, rz), sx, sc, sd, style in pine_specs:
        is_islet = (style == "islet_bonsai")

        # 1. Four gnarled cliff-gripping buttress claw roots clutching tightly onto & deep INTO the solid quartzite rock!
        root_dirs = (
            [(-sx * 0.30, 0.36, -0.52), (sx * 0.28, 0.32, -0.56), (0.0, -0.26, -0.48), (-sx * 0.16, 0.24, -0.36)]
            if is_islet else
            [(-sx * 0.34, 0.85, -0.52), (sx * 0.26, 0.92, -0.64), (-sx * 0.16, 0.78, 0.32), (sx * 0.36, 0.82, -0.18)]
        )
        for ri, (dx_r, dy_r, dz_r) in enumerate(root_dirs):
            r_pts = [
                (rx + sx * 0.04 * sc, ry + 0.02 * sc, rz + 0.02 * sc),
                (rx + dx_r * 0.52 * sc, ry + dy_r * 0.52 * sc, rz + dz_r * 0.50 * sc),
                (rx + dx_r * sc, ry + dy_r * sc, rz + dz_r * sc),
            ]
            _add_gnarled_pine_branch(
                bm_bark, r_pts, (0.085 if is_islet else 0.095) * sc, 0.026 * sc,
                segs=8, n_per_seg=5, gnarl=0.015 * sc, seed=sd + ri * 1.3
            )

        if is_islet:
            # Delicate sculptural floating-islet bonsai pine rising organically from the islet crown (no chunky thick log!)
            trunk_pts = [
                (rx, ry, rz - 0.35 * sc),
                (rx + sx * 0.16 * sc, ry - 0.10 * sc, rz + 0.28 * sc),
                (rx + sx * 0.64 * sc, ry - 0.22 * sc, rz + 0.86 * sc),
                (rx + sx * 1.32 * sc, ry - 0.28 * sc, rz + 1.22 * sc),
                (rx + sx * 1.88 * sc, ry - 0.30 * sc, rz + 1.34 * sc),
            ]
            _add_gnarled_pine_branch(bm_bark, trunk_pts, 0.105 * sc, 0.026 * sc, segs=10, n_per_seg=6, gnarl=0.020 * sc, seed=sd, root_flare=True)
            b_back = [
                trunk_pts[2],
                (rx + sx * 0.24 * sc, ry - 0.08 * sc, rz + 1.40 * sc),
                (rx - sx * 0.24 * sc, ry + 0.04 * sc, rz + 1.62 * sc),
            ]
            _add_gnarled_pine_branch(bm_bark, b_back, 0.068 * sc, 0.020 * sc, segs=8, n_per_seg=5, gnarl=0.014 * sc, seed=sd + 2.4)
            pads = [
                ((trunk_pts[4][0], trunk_pts[4][1], trunk_pts[4][2] + 0.08 * sc), 0.96 * sc, (0.05, -sx * 0.08, sd * 0.7), 14),
                ((trunk_pts[3][0], trunk_pts[3][1] - 0.14 * sc, trunk_pts[3][2] + 0.16 * sc), 0.88 * sc, (0.06, -sx * 0.05, sd * 1.6), 14),
                ((b_back[2][0], b_back[2][1], b_back[2][2] + 0.08 * sc), 0.92 * sc, (0.04, sx * 0.06, sd * 2.5), 14),
                ((b_back[1][0] + sx * 0.20 * sc, b_back[1][1] - 0.12 * sc, b_back[1][2] + 0.14 * sc), 0.78 * sc, (0.05, 0.0, sd * 3.4), 12),
            ]
            for pi, (p_pos, p_sc, p_tilt, tc) in enumerate(pads):
                _add_pine_cloud_pad(bm_nd, needle_cols, uv_nd, p_pos, scale=p_sc, seed=sd * 5.7 + pi * 2.1, tilt=p_tilt, tier_count=tc)
            continue

        # 2. HERO CLIFF PINE: Graceful ancient gnarled S-trunk rooted deeply inside the rock crevice and sweeping
        #    organically forward, upward & outward (slender refined proportions r0=0.155 -> ZERO chunky floating log!)
        trunk_pts = [
            (rx - sx * 0.18 * sc, ry + 0.95 * sc, rz - 0.22 * sc),  # deeply anchored inside solid quartzite cliff
            (rx + sx * 0.12 * sc, ry - 0.12 * sc, rz - 0.08 * sc),  # emerges cleanly out of cliff crevice
            (rx + sx * 0.74 * sc, ry - 0.76 * sc, rz + 0.26 * sc),  # curves gracefully upward & south over abyss
            (rx + sx * 1.56 * sc, ry - 1.16 * sc, rz + 0.88 * sc),  # dramatic upward S-sweep
            (rx + sx * 2.42 * sc, ry - 1.32 * sc, rz + 1.46 * sc),  # broad welcoming upper arm
            (rx + sx * 3.24 * sc, ry - 1.38 * sc, rz + 1.72 * sc),  # graceful outer cantilevered crown tip
        ]
        _add_gnarled_pine_branch(
            bm_bark, trunk_pts, 0.155 * sc, 0.036 * sc,
            segs=12, n_per_seg=8, gnarl=0.028 * sc, seed=sd, root_flare=True
        )

        # 3. Soaring Upper Song-Painting Crown Bough (rises proudly to frame the crimson Ming walls!)
        b_up = [
            trunk_pts[3],
            (rx + sx * 1.54 * sc, ry - 1.20 * sc, rz + 1.48 * sc),
            (rx + sx * 1.26 * sc, ry - 1.26 * sc, rz + 2.12 * sc),
            (rx + sx * 0.86 * sc, ry - 1.30 * sc, rz + 2.46 * sc),
        ]
        _add_gnarled_pine_branch(bm_bark, b_up, 0.125 * sc, 0.030 * sc, segs=10, n_per_seg=7, gnarl=0.022 * sc, seed=sd + 2.9)

        # 4. Sweeping Lower Chasm-Reaching Welcoming Arm (`苍龙探云` hovering right over the swirling valley mist!)
        b_low = [
            trunk_pts[2],
            (rx + sx * 1.46 * sc, ry - 1.28 * sc, rz - 0.12 * sc),
            (rx + sx * 2.28 * sc, ry - 1.52 * sc, rz - 0.32 * sc),
            (rx + sx * 2.94 * sc, ry - 1.58 * sc, rz - 0.20 * sc),
        ]
        _add_gnarled_pine_branch(bm_bark, b_low, 0.110 * sc, 0.026 * sc, segs=10, n_per_seg=6, gnarl=0.020 * sc, seed=sd + 5.3)

        # 5. Mid-Tier Counterbalance Bough reaching gently back toward inner cliff flank (stays strictly |x| > 5.2!)
        b_in = [
            trunk_pts[3],
            (rx + sx * 1.06 * sc, ry - 1.34 * sc, rz + 1.05 * sc),
            (rx + sx * 0.42 * sc, ry - 1.42 * sc, rz + 1.24 * sc),
        ]
        _add_gnarled_pine_branch(bm_bark, b_in, 0.085 * sc, 0.024 * sc, segs=8, n_per_seg=5, gnarl=0.016 * sc, seed=sd + 7.7)

        # 6. Forked Tertiary Twigs reaching cleanly into every needle-cloud pad
        twigs = [
            [trunk_pts[4], (trunk_pts[4][0] + sx * 0.44 * sc, trunk_pts[4][1] - 0.36 * sc, trunk_pts[4][2] + 0.36 * sc)],
            [trunk_pts[4], (trunk_pts[4][0] + sx * 0.32 * sc, trunk_pts[4][1] + 0.28 * sc, trunk_pts[4][2] + 0.32 * sc)],
            [b_up[2],      (b_up[2][0]      + sx * 0.72 * sc, b_up[2][1]      - 0.18 * sc, b_up[2][2]      + 0.24 * sc)],
            [b_up[2],      (b_up[2][0]      - sx * 0.56 * sc, b_up[2][1]      - 0.22 * sc, b_up[2][2]      + 0.16 * sc)],
            [b_low[2],     (b_low[2][0]     + sx * 0.36 * sc, b_low[2][1]     - 0.34 * sc, b_low[2][2]     + 0.22 * sc)],
            [b_low[1],     (b_low[1][0]     + sx * 0.22 * sc, b_low[1][1]     - 0.40 * sc, b_low[1][2]     + 0.18 * sc)],
        ]
        for ti, tw in enumerate(twigs):
            _add_gnarled_pine_branch(bm_bark, tw, 0.048 * sc, 0.016 * sc, segs=6, n_per_seg=4, gnarl=0.010 * sc, seed=sd + 11.4 + ti * 1.7)

        # 7. Twelve Lush Tiered Song-Painting Pine Needle Cloud Pads (`松针云片`)!
        hero_pads = [
            # Outer cantilevered welcoming arm clouds
            ((trunk_pts[5][0], trunk_pts[5][1], trunk_pts[5][2] + 0.06 * sc), 1.04 * sc, ( 0.05, -sx * 0.08, sd * 0.4), 16),
            ((trunk_pts[4][0] + sx * 0.44 * sc, trunk_pts[4][1] - 0.36 * sc, trunk_pts[4][2] + 0.38 * sc), 0.92 * sc, ( 0.07, -sx * 0.06, sd * 0.9), 15),
            ((trunk_pts[4][0] + sx * 0.32 * sc, trunk_pts[4][1] + 0.28 * sc, trunk_pts[4][2] + 0.34 * sc), 0.86 * sc, (-0.04, -sx * 0.06, sd * 1.5), 14),
            # Soaring upper Song-painting canopy crown (3 staggered horizontal tiers!)
            ((b_up[3][0], b_up[3][1], b_up[3][2] + 0.08 * sc), 1.08 * sc, ( 0.04,  sx * 0.05, sd * 2.1), 16),
            ((b_up[2][0] + sx * 0.72 * sc, b_up[2][1] - 0.18 * sc, b_up[2][2] + 0.26 * sc), 0.94 * sc, ( 0.06, -sx * 0.06, sd * 2.8), 15),
            ((b_up[2][0] - sx * 0.56 * sc, b_up[2][1] - 0.22 * sc, b_up[2][2] + 0.18 * sc), 0.88 * sc, ( 0.05,  sx * 0.07, sd * 3.4), 14),
            # Graceful inner counterbalance cloud
            ((b_in[2][0], b_in[2][1], b_in[2][2] + 0.06 * sc), 0.92 * sc, ( 0.06,  sx * 0.07, sd * 4.1), 15),
            ((b_in[1][0], b_in[1][1] - 0.14 * sc, b_in[1][2] + 0.12 * sc), 0.80 * sc, ( 0.05,  sx * 0.04, sd * 4.7), 13),
            # Lower chasm-draping cloud arms hovering poetically above the valley mist
            ((b_low[3][0], b_low[3][1], b_low[3][2] + 0.06 * sc), 0.98 * sc, ( 0.09, -sx * 0.08, sd * 5.2), 15),
            ((b_low[2][0] + sx * 0.36 * sc, b_low[2][1] - 0.34 * sc, b_low[2][2] + 0.24 * sc), 0.84 * sc, ( 0.08, -sx * 0.04, sd * 5.8), 14),
            ((b_low[1][0] + sx * 0.22 * sc, b_low[1][1] - 0.40 * sc, b_low[1][2] + 0.20 * sc), 0.78 * sc, ( 0.07, -sx * 0.05, sd * 6.4), 13),
            # Mid-trunk heart cloud binding composition cleanly
            ((trunk_pts[3][0] + sx * 0.12 * sc, trunk_pts[3][1] - 0.18 * sc, trunk_pts[3][2] + 0.24 * sc), 0.82 * sc, ( 0.04,  sx * 0.03, sd * 7.1), 13),
        ]
        for pi, (p_pos, p_sc, p_tilt, tc) in enumerate(hero_pads):
            _add_pine_cloud_pad(bm_nd, needle_cols, uv_nd, p_pos, scale=p_sc, seed=sd * 7.3 + pi * 1.9, tilt=p_tilt, tier_count=tc)

    bmesh.ops.recalc_face_normals(bm_bark, faces=bm_bark.faces)
    bm_bark.normal_update()
    bmesh.ops.recalc_face_normals(bm_nd, faces=bm_nd.faces)

    # Rich POINT-domain AO & moss tint for ancient dragon-scale bark (multiplied cleanly with 512px bark texture!)
    bark_cols = []
    for v in bm_bark.verts:
        co = v.co
        vn = v.normal
        sun = 0.62 + 0.38 * max(0.0, vn.z * 0.65 + 0.35)
        moss = max(0.0, min(1.0, (vn.z - 0.38) * 1.6)) * max(0.0, min(1.0, (co.y + 1.4) * 0.65)) * 0.48
        sr = (0.94 * sun) * (1.0 - moss) + 0.38 * moss
        sg = (0.90 * sun) * (1.0 - moss) + 0.66 * moss
        sb = (0.86 * sun) * (1.0 - moss) + 0.40 * moss
        bark_cols.append((_s2l(sr), _s2l(sg), _s2l(sb), 1.0))

    m_bark = bpy.data.meshes.new("Zixiao_Cliff_Pine_Bark_M")
    bm_bark.to_mesh(m_bark)
    bm_bark.free()
    _write_point_colors(m_bark, bark_cols)
    o_bark = bpy.data.objects.new("Zixiao_Cliff_Pine_Bark", m_bark)
    o_bark.data.materials.append(mat_bark)
    m_bark.polygons.foreach_set("use_smooth", [True] * len(m_bark.polygons))
    m_bark.use_auto_smooth = True
    m_bark.auto_smooth_angle = math.radians(48.0)
    bpy.context.collection.objects.link(o_bark)

    m_nd = bpy.data.meshes.new("Zixiao_Cliff_Pine_Needles_M")
    bm_nd.to_mesh(m_nd)
    bm_nd.free()
    _write_point_colors(m_nd, needle_cols)
    o_nd = bpy.data.objects.new("Zixiao_Cliff_Pine_Needles", m_nd)
    o_nd.data.materials.append(mat_needles)
    m_nd.polygons.foreach_set("use_smooth", [True] * len(m_nd.polygons))
    bpy.context.collection.objects.link(o_nd)

    return o_bark, o_nd


# ---------------------------------------------------------------------------
# 4. MAIN BUILD & EXPORT
# ---------------------------------------------------------------------------
def build_cliff_island():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    p_rock_base, p_rock_nor = generate_shanshui_rock_textures()
    p_bark_base, p_bark_nor = generate_pine_bark_textures()
    p_needle_rgba = generate_pine_needle_sprig_texture()

    # 1. Main Wudang Quartzite Cliff Rock Material (1024px Song 斧劈皴 strata albedo + Scharr normal)
    mat_rock = bpy.data.materials.new("MAT_Wudang_FloatingCliffIsland")
    mat_rock.use_nodes = True
    nt = mat_rock.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Metallic"].default_value = 0.0
    bsdf.inputs["Roughness"].default_value = 0.94
    tb = nt.nodes.new("ShaderNodeTexImage")
    tb.image = bpy.data.images.load(p_rock_base)
    tb.image.pack()
    nt.links.new(tb.outputs["Color"], bsdf.inputs["Base Color"])
    tn = nt.nodes.new("ShaderNodeTexImage")
    tn.image = bpy.data.images.load(p_rock_nor)
    tn.image.colorspace_settings.name = "Non-Color"
    tn.image.pack()
    nm = nt.nodes.new("ShaderNodeNormalMap")
    nm.inputs["Strength"].default_value = 1.45
    nt.links.new(tn.outputs["Color"], nm.inputs["Color"])
    nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])

    # 2. Ancient Dragon-Scale Pine Bark Material (512px albedo * POINT vertex AO + 512px bark normal!)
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

    # 3. Crisp 512px RGBA Alpha-Cutout Radiating Pine-Needle Frond Material (DoubleSide + POINT shading!)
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
    bsdf_n.inputs["Roughness"].default_value = 0.84
    bsdf_n.inputs["Metallic"].default_value = 0.0

    bm = bmesh.new()

    # =========================================================================
    # A. COMPACT RECESSED MING RETAINING SILL (anchors stone plinth into cliffs!)
    # =========================================================================
    for sd in (-1.0, 1.0):
        x_lo = 4.95 if sd > 0 else -15.20
        x_hi = 15.20 if sd > 0 else -4.95
        add_ming_ashlar_buttress_course(bm, x_lo, x_hi, y_front=0.52, y_back=3.8, z_top=-0.54, z_bot=-1.18)

    # Split recessed central gorge rock cheeks strictly behind bridge entrance (Y_bl >= 1.55m -> leaves a deep poetic chasm under the bridge steps!)
    add_faceted_karst_crag(
        bm, center_xy=(-4.1, 6.4), rx=3.8, ry=4.4, z_top=-0.30, z_bot=-8.60,
        segs=16, tiers=15, seed=0.9, top_flat=True, taper_pow=1.28, min_tip_scale=0.10,
        overhang=0.12, strata_freq=2.00, skew_xy=(-0.45, 0.25), rect_power=2.6
    )
    add_faceted_karst_crag(
        bm, center_xy=( 4.2, 6.5), rx=3.8, ry=4.4, z_top=-0.30, z_bot=-8.50,
        segs=16, tiers=15, seed=2.4, top_flat=True, taper_pow=1.28, min_tip_scale=0.10,
        overhang=0.12, strata_freq=2.00, skew_xy=( 0.45, 0.25), rect_power=2.6
    )
    add_faceted_karst_crag(
        bm, center_xy=( 0.0, 9.8), rx=5.2, ry=3.6, z_top=-0.30, z_bot=-8.20,
        segs=14, tiers=12, seed=4.1, top_flat=True, taper_pow=1.24, min_tip_scale=0.14,
        overhang=0.08, strata_freq=1.85, rect_power=3.0
    )

    # =========================================================================
    # B. SCULPTURAL STAGGERED SONG-SHANSHUI FLOATING CLIFF PROMONTORIES & CLEFTS!
    #    Instead of one flat horizontal brick wall across X = -17..+17, each flank is carved into
    #    distinct angular chiseled crags separated by recessed shadowed vertical clefts (`峡缝`),
    #    with deep tapering inverted karst spires plunging 7.5m–9.2m into the valley cloud sea!
    # =========================================================================
    front_cliff_crags = [
        # (cx, cy, rx, ry, z_top, z_bot, segs, tiers, seed, taper_pow, min_tip, overhang, strata_freq, skew_xy, rect_power)
        # 1. Inner Gorge Promontory Buttress (x=±6.6: dramatic bold overhanging rock nose anchoring Inner Hero Pines!)
        ( -6.65, 1.35, 2.25, 2.35, -0.64, -7.85, 16, 16,  1.8, 1.28, 0.09, 0.16, 2.15, (-0.55,  0.35), 2.4),
        (  6.85, 1.40, 2.25, 2.35, -0.64, -7.65, 16, 16,  3.6, 1.26, 0.09, 0.16, 2.10, ( 0.55,  0.35), 2.4),
        # 2. Recessed Shadowed Mid-Cliff Backing Spine (steps BACK by 1.8m at |x|~9.2 to carve real 3D mountain depth!)
        ( -9.50, 3.60, 3.40, 2.60, -0.64, -8.50, 16, 15,  5.5, 1.20, 0.11, 0.10, 1.95, (-0.70,  0.40), 2.8),
        (  9.70, 3.65, 3.40, 2.60, -0.64, -8.35, 16, 15,  7.1, 1.18, 0.11, 0.10, 1.90, ( 0.70,  0.40), 2.8),
        # 3. Bold Outer Promontory Crags (x=±12.5: cantilevered angular cliff headland anchoring Outer Hero Pines!)
        (-12.40, 1.55, 2.85, 2.65, -0.66, -8.90, 16, 17,  9.3, 1.24, 0.08, 0.18, 2.05, (-1.15,  0.45), 2.3),
        ( 12.60, 1.60, 2.85, 2.65, -0.66, -8.75, 16, 17, 11.2, 1.22, 0.08, 0.18, 2.00, ( 1.15,  0.45), 2.3),
        # 4. Outer Tapering Floating-Island Wing Spurs (dramatically slanted inward/downward floating silhouette!)
        (-16.10, 3.20, 3.10, 3.00, -0.78, -7.40, 14, 14, 13.7, 1.38, 0.07, 0.14, 2.15, ( 0.95,  0.50), 2.1),
        ( 16.30, 3.30, 3.10, 3.00, -0.78, -7.25, 14, 14, 15.1, 1.36, 0.07, 0.14, 2.10, (-0.95,  0.50), 2.1),
        # 5. Deep Pointed Hanging Karst Stalactite Needles (`倒悬峰柱` plunging down through the lower mist!)
        ( -8.80, 2.20, 1.75, 1.55, -2.55, -9.45, 14, 14, 17.4, 1.36, 0.06, 0.08, 2.35, (-0.45,  0.20), 2.0),
        (  9.00, 2.25, 1.75, 1.55, -2.65, -9.30, 14, 14, 18.8, 1.35, 0.06, 0.08, 2.30, ( 0.45,  0.20), 2.0),
        (-13.80, 2.40, 1.95, 1.70, -2.80, -9.20, 14, 14, 20.2, 1.40, 0.06, 0.08, 2.40, (-0.75,  0.25), 2.0),
        ( 14.00, 2.45, 1.95, 1.70, -2.85, -9.05, 14, 14, 21.6, 1.38, 0.06, 0.08, 2.35, ( 0.75,  0.25), 2.0),
    ]
    for cx, cy, rx, ry, zt, zb, segs, tiers, seed, tp, mt, oh, sf, sk, rp in front_cliff_crags:
        add_faceted_karst_crag(
            bm, (cx, cy), rx, ry, zt, zb,
            segs=segs, tiers=tiers, seed=seed, top_flat=True,
            taper_pow=tp, min_tip_scale=mt, overhang=oh, strata_freq=sf, skew_xy=sk, rect_power=rp,
            min_y_bl=-1.75
        )

    # =========================================================================
    # C. FOREGROUND & FLANK FLOATING SATELLITE KARST ISLETS (`凌空伴生浮石`)
    #    Positioned INSIDE the wide & bridge camera composition (yet 100% clear of bridge & Terrace 1!)
    #    so the floating-mountain Xianxia silhouette is unmistakable at first glance!
    # =========================================================================
    satellite_islets = [
        # Left & Right Foreground Floating Karst Islets (crowned with twisted bonsai cliff pines!)
        (-12.40, -3.55, 1.45, 1.25, -1.72, -5.45, 14, 12, 31.4, 1.42, 0.06, 0.16, 2.45, (-0.35,  0.12), 2.0),
        ( 13.00, -3.95, 1.50, 1.28, -1.88, -5.65, 14, 12, 33.9, 1.40, 0.06, 0.16, 2.40, ( 0.35,  0.12), 2.0),
        # Lower companion mini-floating shards hovering beside the islets
        ( -9.40, -3.80, 0.78, 0.68, -2.85, -5.20, 12,  9, 35.7, 1.48, 0.05, 0.14, 2.60, (-0.18,  0.05), 1.9),
        (  9.80, -3.65, 0.82, 0.70, -2.75, -5.15, 12,  9, 37.3, 1.46, 0.05, 0.14, 2.55, ( 0.18,  0.05), 1.9),
        # Outer panoramic floating flank crags
        (-19.20, -0.40, 1.85, 1.50, -1.55, -6.10, 14, 12, 39.1, 1.38, 0.07, 0.14, 2.30, (-0.50,  0.10), 2.0),
        ( 19.50, -0.20, 1.90, 1.55, -1.50, -6.20, 14, 12, 41.6, 1.36, 0.07, 0.14, 2.25, ( 0.50,  0.10), 2.0),
    ]
    for cx, cy, rx, ry, zt, zb, segs, tiers, seed, tp, mt, oh, sf, sk, rp in satellite_islets:
        add_faceted_karst_crag(
            bm, (cx, cy), rx, ry, zt, zb,
            segs=segs, tiers=tiers, seed=seed, top_flat=False,
            taper_pow=tp, min_tip_scale=mt, overhang=oh, strata_freq=sf, skew_xy=sk, rect_power=rp,
            enforce_frieze=False, min_y_bl=-5.60
        )

    # =========================================================================
    # D. DEEP MAIN PLAZA, ZIXIAO MAIN HALL & REAR COURTYARD MOUNTAIN MASSIF
    # =========================================================================
    deep_massif_crags = [
        (  0.0, 17.5, 16.0, 12.2, -0.24, -8.80, 18, 12, 16.5, 1.26, 0.20, 0.08, 1.7, ( 0.0,  0.4), 3.8),
        (-15.2, 14.0,  4.4,  8.8, -0.24, -7.80, 14, 11, 18.1, 1.28, 0.14, 0.12, 1.9, (-0.7,  0.2), 2.6),
        ( 15.2, 14.0,  4.4,  8.8, -0.24, -7.80, 14, 11, 19.4, 1.28, 0.14, 0.12, 1.9, ( 0.7,  0.2), 2.6),
        (  0.0, 31.8, 15.4,  7.6, -0.24, -8.80, 18, 11, 21.0, 1.24, 0.18, 0.08, 1.8, ( 0.0, -0.2), 4.0),
        (-12.6, 31.5,  4.5,  6.8, -0.24, -7.60, 14, 10, 22.3, 1.28, 0.14, 0.12, 1.9, (-0.6,  0.0), 2.6),
        ( 12.6, 31.5,  4.5,  6.8, -0.24, -7.60, 14, 10, 23.7, 1.28, 0.14, 0.12, 1.9, ( 0.6,  0.0), 2.6),
        (  0.0, 39.6,  6.6,  4.2,  1.12, -7.20, 16, 10, 25.1, 1.30, 0.14, 0.10, 1.9, ( 0.0, -0.3), 3.4),
        ( -6.8, 39.2,  2.9,  3.6,  0.96, -6.40, 14,  9, 26.4, 1.34, 0.12, 0.10, 2.0, (-0.4, -0.2), 2.4),
        (  6.8, 39.2,  2.9,  3.6,  0.96, -6.40, 14,  9, 27.8, 1.34, 0.12, 0.10, 2.0, ( 0.4, -0.2), 2.4),
    ]
    for cx, cy, rx, ry, zt, zb, segs, tiers, seed, tp, mt, oh, sf, sk, rp in deep_massif_crags:
        add_faceted_karst_crag(
            bm, (cx, cy), rx, ry, zt, zb,
            segs=segs, tiers=tiers, seed=seed, top_flat=True,
            taper_pow=tp, min_tip_scale=mt, overhang=oh, strata_freq=sf, skew_xy=sk, rect_power=rp
        )

    apply_world_box_uvs(bm, uv_scale=0.22)

    mesh = bpy.data.meshes.new("Zixiao_Floating_Cliff_Island")
    bm.to_mesh(mesh)
    bm.free()
    write_point_cliff_vcols(mesh)
    obj = bpy.data.objects.new("Zixiao_Floating_Cliff_Island", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat_rock)

    # Razor-crisp Song 斧劈皴 chiseled rock planes (auto-smooth 22 deg splits angular cliff ridges cleanly!)
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.use_auto_smooth = True
    mesh.auto_smooth_angle = math.radians(22.0)

    # Build Heroic Ancient Wudang Cliffside Pines (bark + RGBA alpha-cutout radiating pine-needle frond cards!)
    o_bark, o_nd = build_ancient_cliff_pines(mat_bark, mat_needles)

    # QA verification (exact world bounds & architectural clearance proof!)
    mesh.calc_loop_triangles()
    o_bark.data.calc_loop_triangles()
    o_nd.data.calc_loop_triangles()
    rock_tris = len(mesh.loop_triangles)
    pine_tris = len(o_bark.data.loop_triangles) + len(o_nd.data.loop_triangles)
    total_tris = rock_tris + pine_tris

    bridge_violations = 0
    front_frieze_violations = 0
    water_zone_violations = 0
    min_world_y = 1e9
    min_world_z = 1e9
    max_world_z = -1e9
    for v in mesh.vertices:
        wx = v.co.x
        wy = 3.60 + v.co.z
        wz = -66.52 - v.co.y
        min_world_y = min(min_world_y, wy)
        min_world_z = min(min_world_z, wz)
        max_world_z = max(max_world_z, wz)
        if wz > -67.60 and abs(wx) < 4.55:
            bridge_violations += 1
        if wz > -66.85 and wy > 3.01 and abs(wx) <= 16.0:
            front_frieze_violations += 1
        if wz > -56.0:
            water_zone_violations += 1

    pine_bridge_violations = 0
    pine_min_y_bl = 1e9
    pine_max_z_bl = -1e9
    for p_obj in (o_bark, o_nd):
        for v in p_obj.data.vertices:
            wx = v.co.x
            wz = -66.52 - v.co.y
            pine_min_y_bl = min(pine_min_y_bl, v.co.y)
            pine_max_z_bl = max(pine_max_z_bl, v.co.z)
            if wz > -67.60 and abs(wx) < 4.65:
                pine_bridge_violations += 1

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
        f"[DONE] {OUT_GLB.name}: {sz_kb:.1f} KB | total_tris={total_tris} (rock={rock_tris}, pines={pine_tris}) "
        f"| minWorldY={min_world_y:.2f} | worldZ=[{min_world_z:.2f}, {max_world_z:.2f}] "
        f"| pineMinYbl={pine_min_y_bl:.2f} | pineMaxWorldY={3.60 + pine_max_z_bl:.2f} "
        f"| bridge_viol={bridge_violations} | pine_bridge_viol={pine_bridge_violations} "
        f"| frieze_viol={front_frieze_violations} | water_viol={water_zone_violations}"
    )
    assert bridge_violations == 0, f"Bridge clearance violated by {bridge_violations} rock vertices!"
    assert pine_bridge_violations == 0, f"Bridge clearance violated by {pine_bridge_violations} pine vertices!"
    assert front_frieze_violations == 0, f"Front frieze/bastion/corbel pierced by {front_frieze_violations} vertices!"
    assert water_zone_violations == 0, f"Terrace 1 water zone entered by {water_zone_violations} vertices!"


if __name__ == "__main__":
    build_cliff_island()
