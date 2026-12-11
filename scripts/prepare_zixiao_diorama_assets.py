#!/usr/bin/env python3
"""
Generate pixel-clean 2.5D diorama RGBA WebP layers for Act 2 (紫霄宫 · 皇家崇台):
  1. zixiao_hall_cutout.webp   — Frontal double-eave 紫霄大殿 extracted from zixiao_lattice.jpg
  2. zixiao_zhanqi_peak.webp   — Towering 展旗峰 ridge behind Zixiao Palace (unstretched real mountain slope)
  3. zixiao_cypress_l.webp & zixiao_cypress_r.webp — Real Wudang ancient cypresses framing the plaza
"""
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "real_v7" / "zixiao_diorama"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def build_hall_cutout():
    src = ROOT / "public" / "real_v7" / "photos" / "zixiao_lattice.jpg"
    bgr = cv2.imread(str(src), cv2.IMREAD_COLOR)
    assert bgr is not None, f"Missing {src}"
    h, w = bgr.shape[:2]

    # 1. Cleanly remove the small visitor standing inside the central dark doorway
    retouched = bgr.copy()
    door_mask = np.zeros((h, w), dtype=np.uint8)
    cv2.rectangle(door_mask, (782, 800), (868, 992), 255, -1)
    left_strip = bgr[800:992, 725:782].astype(np.float32)
    right_strip = bgr[800:992, 868:892].astype(np.float32)
    fill_patch = cv2.resize(left_strip, (86, 192), interpolation=cv2.INTER_LINEAR)
    ramp = np.linspace(0.0, 1.0, 86, dtype=np.float32)[None, :, None]
    right_resized = cv2.resize(right_strip, (86, 192), interpolation=cv2.INTER_LINEAR)
    fill_patch = fill_patch * (1.0 - 0.35 * ramp) + right_resized * (0.35 * ramp)
    retouched[800:992, 782:868] = np.clip(fill_patch, 0, 255).astype(np.uint8)
    feathered_mask = cv2.GaussianBlur(door_mask.astype(np.float32) / 255.0, (9, 9), 2.2)[..., None]
    bgr = np.clip(
        bgr.astype(np.float32) * (1.0 - feathered_mask) + retouched.astype(np.float32) * feathered_mask,
        0, 255
    ).astype(np.uint8)

    crop = bgr[32:1088, 0:1600].copy()
    ch, cw = crop.shape[:2]

    hsv = cv2.cvtColor(crop, cv2.COLOR_BGR2HSV)
    H, S, V = hsv[:, :, 0], hsv[:, :, 1], hsv[:, :, 2]
    B, G, R = crop[:, :, 0].astype(np.int16), crop[:, :, 1].astype(np.int16), crop[:, :, 2].astype(np.int16)

    sky_cand = (
        (H >= 94) & (H <= 126) &
        (S >= 70) & (V >= 115) &
        ((B - R) >= 42) & ((B - G) >= 14)
    ).astype(np.uint8)
    sky_soft = (
        (H >= 92) & (H <= 128) &
        (S >= 42) & (V >= 135) &
        ((B - R) >= 28)
    ).astype(np.uint8)
    sky_soft[int(ch * 0.56):, :] = 0
    sky_union = np.maximum(sky_cand, sky_soft)

    _, labels = cv2.connectedComponents(sky_union, connectivity=8)
    border_labels = set()
    border_labels.update(labels[0, :].tolist())
    border_labels.update(labels[0:int(ch * 0.34), 0].tolist())
    border_labels.update(labels[0:int(ch * 0.25), cw - 1].tolist())
    border_labels.discard(0)
    is_sky = np.isin(labels, list(border_labels)).astype(np.uint8)

    # Remove wispy background tree foliage behind the upper-right eave so BOTH left & right eaves
    # soar cleanly against misty Zhanqi Peak (zero flat vertical green tree wedge on upper-right!)
    yy_px, xx_px = np.mgrid[0:ch, 0:cw]
    above_right_eave = (
        (xx_px > 1200) & (yy_px < 215) &
        (yy_px < (218 - (xx_px - 1280) * 0.42))
    )
    # Green foliage pocket tucked between upper eave & lower eave on far right (x > 1230, y < 385):
    # detect green leaves (G > R + 6 and G > B + 12, dark olive/green) right behind the right roof corner
    green_foliage = (
        (xx_px > 1230) & (yy_px < 385) &
        ((G - B) > 14) & ((G - R) > 4) & (V < 145)
    )
    right_bg_tree = (
        ((xx_px > 1488) & (yy_px < 375)) |
        ((xx_px > 1400) & (yy_px < 130)) |
        above_right_eave |
        green_foliage
    )
    is_sky[right_bg_tree] = 1
    # Clean bright blue sky pinholes in upper-right foliage pocket
    tree_sky_holes = np.zeros_like(is_sky)
    tree_sky_holes[0:430, 1180:cw] = sky_cand[0:430, 1180:cw]
    is_sky = np.maximum(is_sky, tree_sky_holes)

    fg = (1 - is_sky).astype(np.uint8)
    fg_n, fg_lbl, fg_stats, _ = cv2.connectedComponentsWithStats(fg, connectivity=8)
    for lid in range(1, fg_n):
        if fg_stats[lid, cv2.CC_STAT_AREA] < 48:
            fg[fg_lbl == lid] = 0

    fg_eroded = cv2.erode(fg, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)), iterations=1)
    alpha = cv2.GaussianBlur(fg_eroded.astype(np.float32), (3, 3), 0.9)
    interior_solid = cv2.erode(fg, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)), iterations=1)
    alpha = np.where(interior_solid > 0, 1.0, alpha)

    # Decontaminate blue sky fringe along semi-transparent edges
    edge_band = (alpha > 0.02) & (alpha < 0.98)
    rgb = cv2.cvtColor(crop, cv2.COLOR_BGR2RGB).astype(np.float32)
    b_excess = np.clip(rgb[:, :, 2] - np.maximum(rgb[:, :, 0], rgb[:, :, 1]), 0.0, 255.0)
    rgb[:, :, 2] = np.where(edge_band, rgb[:, :, 2] - b_excess * 0.78, rgb[:, :, 2])

    # Gentle bottom stone-step feather so steps grow cleanly out of the 3D Sumeru terrace
    yy = np.linspace(0.0, 1.0, ch, dtype=np.float32)[:, None]
    xx = np.linspace(0.0, 1.0, cw, dtype=np.float32)[None, :]
    bot_fade = np.clip((1.0 - yy) / 0.13, 0.0, 1.0)
    bot_fade = bot_fade * bot_fade * (3.0 - 2.0 * bot_fade)
    side_fade = np.clip(np.minimum(xx, 1.0 - xx) / 0.045, 0.0, 1.0)
    side_fade = side_fade * side_fade * (3.0 - 2.0 * side_fade)
    side_weight = np.clip((yy - 0.24) / 0.14, 0.0, 1.0)
    side_mask = 1.0 - side_weight * (1.0 - side_fade)
    alpha = np.clip(alpha * bot_fade * side_mask, 0.0, 1.0)

    rgb[:, :, 0] = np.clip(rgb[:, :, 0] * 1.02, 0, 255)
    rgb[:, :, 1] = np.clip(rgb[:, :, 1] * 1.01, 0, 255)
    rgb[:, :, 2] = np.clip(rgb[:, :, 2] * 0.96, 0, 255)

    rgba = np.dstack([rgb.astype(np.uint8), np.round(alpha * 255.0).astype(np.uint8)])
    img = Image.fromarray(rgba, mode="RGBA").resize((1440, 950), Image.Resampling.LANCZOS)
    out_path = OUT_DIR / "zixiao_hall_cutout.webp"
    img.save(out_path, format="WEBP", quality=90, method=6)
    print(f"Wrote {out_path} ({out_path.stat().st_size // 1024} KB)")
    return img


def build_zhanqi_peak():
    """Extract crisp, unstretched 展旗峰 ridge from zixiao_taichi_dawn.jpg with natural mountain slope continuation."""
    src = ROOT / "public" / "real_v7" / "official" / "zixiao_taichi_dawn.jpg"
    bgr = cv2.imread(str(src), cv2.IMREAD_COLOR)
    assert bgr is not None, f"Missing {src}"
    h, w = bgr.shape[:2]  # 1037 x 1920

    # Rows 0..228 have 100% pure 展旗峰 cliff + pine ridge with ZERO roofs!
    # Below row 212, seamlessly composite a shifted/mirrored copy of the natural upper forest slope (rows 115..220)
    # with Gaussian seam blending — ZERO vertical stretching!
    pure_top = bgr[0:228, 0:w].copy()
    slope_tile = bgr[118:224, ::-1, :].copy()  # horizontally flipped real pine slope for organic non-repeating continuation
    slope_tile2 = np.roll(bgr[125:226, :, :].copy(), 380, axis=1)

    ch = 410
    canvas = np.zeros((ch, w, 3), dtype=np.float32)
    canvas[0:228] = pure_top.astype(np.float32)
    # Fill 200..306 with slope_tile (blended smoothly over 200..228)
    s1_h = slope_tile.shape[0]  # 106
    blend1 = np.linspace(0.0, 1.0, 28, dtype=np.float32)[:, None, None]
    canvas[200:228] = canvas[200:228] * (1.0 - blend1) + slope_tile[0:28].astype(np.float32) * blend1
    canvas[228:200 + s1_h] = slope_tile[28:].astype(np.float32)
    # Fill 282..410 with slope_tile2 (slightly darker forest base)
    s2_need = ch - 282
    s2_resized = cv2.resize(slope_tile2, (w, s2_need), interpolation=cv2.INTER_LINEAR).astype(np.float32) * 0.86
    blend2 = np.linspace(0.0, 1.0, 24, dtype=np.float32)[:, None, None]
    canvas[282:306] = canvas[282:306] * (1.0 - blend2) + s2_resized[0:24] * blend2
    canvas[306:ch] = s2_resized[24:]

    # Sky mask strictly on pure_top (y < 228)
    hsv = cv2.cvtColor(pure_top, cv2.COLOR_BGR2HSV)
    H, S, V = hsv[:, :, 0], hsv[:, :, 1], hsv[:, :, 2]
    B, G, R = pure_top[:, :, 0].astype(np.int16), pure_top[:, :, 1].astype(np.int16), pure_top[:, :, 2].astype(np.int16)
    sky_cand = (
        (H >= 94) & (H <= 128) &
        (S >= 60) & (V >= 68) &
        ((B - R) >= 24) & ((B - G) >= 8)
    ).astype(np.uint8)
    _, labels = cv2.connectedComponents(sky_cand, connectivity=8)
    top_labels = set(labels[0, :].tolist())
    top_labels.discard(0)
    is_sky_top = np.isin(labels, list(top_labels)).astype(np.uint8)

    fg = np.ones((ch, w), dtype=np.uint8)
    fg[0:228] = 1 - is_sky_top
    fg_eroded = cv2.erode(fg, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)), iterations=1)
    alpha = cv2.GaussianBlur(fg_eroded.astype(np.float32), (5, 5), 1.3)

    # Convert BGR -> RGB & apply serene Song celadon aerial-perspective grading
    rgb = canvas[:, :, ::-1].copy()
    # Decontaminate blue sky fringe along mountain ridge line
    ridge_band = (alpha > 0.02) & (alpha < 0.98)
    b_ex = np.clip(rgb[:, :, 2] - np.maximum(rgb[:, :, 0], rgb[:, :, 1]), 0.0, 255.0)
    rgb[:, :, 2] = np.where(ridge_band, rgb[:, :, 2] - b_ex * 0.7, rgb[:, :, 2])

    lum = (rgb[:, :, 0] * 0.299 + rgb[:, :, 1] * 0.587 + rgb[:, :, 2] * 0.114)[..., None]
    rgb = rgb * 0.68 + lum * 0.32
    aerial_tint = np.array([0.76, 0.89, 1.02], dtype=np.float32)[None, None, :]
    rgb = rgb * aerial_tint + np.array([36.0, 50.0, 64.0], dtype=np.float32)[None, None, :] * 0.44
    # Lift lower valley slope softly into celadon morning mist
    yy = np.linspace(0.0, 1.0, ch, dtype=np.float32)[:, None]
    xx = np.linspace(0.0, 1.0, w, dtype=np.float32)[None, :]
    mist_lift = np.clip((yy - 0.50) / 0.48, 0.0, 1.0)[..., None]
    mist_col = np.array([194.0, 212.0, 224.0], dtype=np.float32)[None, None, :]
    rgb = rgb * (1.0 - mist_lift * 0.65) + mist_col * (mist_lift * 0.65)
    rgb = np.clip(rgb, 0, 255)

    bot_fade = np.clip((1.0 - yy) / 0.34, 0.0, 1.0)
    bot_fade = bot_fade * bot_fade * (3.0 - 2.0 * bot_fade)
    side_fade = np.clip(np.minimum(xx, 1.0 - xx) / 0.09, 0.0, 1.0)
    side_fade = side_fade * side_fade * (3.0 - 2.0 * side_fade)
    alpha = np.clip(alpha * bot_fade * side_fade, 0.0, 1.0)

    rgba = np.dstack([rgb.astype(np.uint8), np.round(alpha * 255.0).astype(np.uint8)])
    img = Image.fromarray(rgba, mode="RGBA").resize((1536, 460), Image.Resampling.LANCZOS)
    out_path = OUT_DIR / "zixiao_zhanqi_peak.webp"
    img.save(out_path, format="WEBP", quality=88, method=6)
    print(f"Wrote {out_path} ({out_path.stat().st_size // 1024} KB)")
    return img


def build_cypress_cutouts():
    """Extract tall ancient Wudang cypress clusters from zixiao_2025_b.jpg to frame left/right plaza."""
    src = ROOT / "public" / "gallery_real" / "zixiao_2025_b.jpg"
    bgr = cv2.imread(str(src), cv2.IMREAD_COLOR)
    assert bgr is not None, f"Missing {src}"
    # Right side of zixiao_2025_b.jpg (x: 1120..1600, y: 0..1080) has pure ancient Wudang cypresses & garden terrace
    # (completely clear of the stone lion and center stairs!)
    crop_r = bgr[0:1080, 1130:1600].copy()
    ch, cw = crop_r.shape[:2]

    hsv = cv2.cvtColor(crop_r, cv2.COLOR_BGR2HSV)
    B, G, R = crop_r[:, :, 0].astype(np.int16), crop_r[:, :, 1].astype(np.int16), crop_r[:, :, 2].astype(np.int16)
    lum = (0.114 * B + 0.587 * G + 0.299 * R)
    sat = hsv[:, :, 1]
    is_sky = ((lum > 180) & (sat < 44)).astype(np.uint8)
    # Remove lower-left pale walkway/lion pedestal sliver (x < 95, y > 620)
    yy_px, xx_px = np.mgrid[0:ch, 0:cw]
    is_sky[(xx_px < 95) & (yy_px > 620)] = 1

    fg = (1 - is_sky).astype(np.uint8)
    alpha = cv2.GaussianBlur(fg.astype(np.float32), (5, 5), 1.5)
    yy = np.linspace(0.0, 1.0, ch, dtype=np.float32)[:, None]
    xx = np.linspace(0.0, 1.0, cw, dtype=np.float32)[None, :]
    # Soft organic crown taper at top + feather inner (left), outer (right), and ground (bottom) edges
    left_fade = np.clip((xx - 0.04) / 0.28, 0.0, 1.0)
    left_fade = left_fade * left_fade * (3.0 - 2.0 * left_fade)
    right_fade = np.clip((1.0 - xx) / 0.14, 0.0, 1.0)
    bot_fade = np.clip((1.0 - yy) / 0.18, 0.0, 1.0)
    top_arch = 0.06 + 0.14 * np.abs(xx - 0.58)
    top_fade = np.clip((yy - top_arch) / 0.16, 0.0, 1.0)
    top_fade = top_fade * top_fade * (3.0 - 2.0 * top_fade)
    alpha = np.clip(alpha * left_fade * right_fade * bot_fade * top_fade, 0.0, 1.0)

    # Song-ink deep verdant cypress tone (slightly cool & rich so it anchors foreground depth cleanly)
    rgb = cv2.cvtColor(crop_r, cv2.COLOR_BGR2RGB).astype(np.float32)
    rgb[:, :, 0] *= 0.78
    rgb[:, :, 1] *= 0.86
    rgb[:, :, 2] *= 0.84
    rgb = np.clip(rgb, 0, 255)

    rgba_r = np.dstack([rgb.astype(np.uint8), np.round(alpha * 255.0).astype(np.uint8)])
    img_r = Image.fromarray(rgba_r, mode="RGBA").resize((520, 920), Image.Resampling.LANCZOS)
    img_l = img_r.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    out_r = OUT_DIR / "zixiao_cypress_r.webp"
    out_l = OUT_DIR / "zixiao_cypress_l.webp"
    img_r.save(out_r, format="WEBP", quality=86, method=6)
    img_l.save(out_l, format="WEBP", quality=86, method=6)
    print(f"Wrote {out_l} ({out_l.stat().st_size // 1024} KB) & {out_r} ({out_r.stat().st_size // 1024} KB)")
    return img_l, img_r


def build_preview_sheet(hall_img, peak_img, cyp_l, cyp_r):
    scratch = Path("/root/.gemini/antigravity/brain/d50d3be7-04dc-46e8-a2b3-e7a4a8222942/scratch")
    scratch.mkdir(parents=True, exist_ok=True)
    W, H = 1440, 900
    bg = Image.new("RGBA", (W, H), (198, 216, 228, 255))
    p_res = peak_img.resize((W, 430), Image.Resampling.LANCZOS)
    bg.alpha_composite(p_res, (0, 25))
    mist = np.zeros((H, W, 4), dtype=np.uint8)
    yy = np.linspace(0, 1, H)[:, None]
    m_alpha = np.exp(-((yy - 0.36) / 0.14) ** 2) * 110
    mist[:, :, 0] = 216
    mist[:, :, 1] = 228
    mist[:, :, 2] = 236
    mist[:, :, 3] = m_alpha.astype(np.uint8)
    bg.alpha_composite(Image.fromarray(mist, "RGBA"))
    h_res = hall_img.resize((1040, 686), Image.Resampling.LANCZOS)
    bg.alpha_composite(h_res, ((W - 1040) // 2, 200))
    cl_res = cyp_l.resize((360, 660), Image.Resampling.LANCZOS)
    cr_res = cyp_r.resize((360, 660), Image.Resampling.LANCZOS)
    bg.alpha_composite(cl_res, (-25, 220))
    bg.alpha_composite(cr_res, (W - 335, 220))
    out = scratch / "zixiao_layers_preview.jpg"
    bg.convert("RGB").save(out, quality=88)
    print(f"Wrote preview {out}")


if __name__ == "__main__":
    hall = build_hall_cutout()
    peak = build_zhanqi_peak()
    cyp_l, cyp_r = build_cypress_cutouts()
    build_preview_sheet(hall, peak, cyp_l, cyp_r)
