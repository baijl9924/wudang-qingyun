#!/usr/bin/env python3
"""Build the Ming Song Xu 《武当山图》 breathing-plate negatives & depth/mist fields
for the 「古图破云 · 一息入山」 prologue.

Usage:
  python3 scripts/prepare_scroll_plate.py
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'public/opening_candidates/ancient_maps/map_01_songxu_ming_wudang.webp'
DEST = ROOT / 'public/real_v7/prologue_mix'


def sat(v):
    return np.clip(v, 0.0, 1.0)


def ramp(a, b, v):
    t = sat((v - a) / (b - a))
    return t * t * (3.0 - 2.0 * t)


def rgb(hexcode):
    return np.frombuffer(bytes.fromhex(hexcode), dtype=np.uint8).astype('f') / 255.0


def luma(img):
    return img[..., 0] * 0.25 + img[..., 1] * 0.63 + img[..., 2] * 0.12


def mix(a, b, t):
    if isinstance(a, str):
        a = rgb(a)
    if isinstance(b, str):
        b = rgb(b)
    return a + (b - a) * t[..., None]


def light(c, t):
    return rgb(c) * t[..., None]


def blur(plane, radius):
    im = Image.fromarray(np.round(sat(plane) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(radius))
    return np.asarray(im, dtype='f') / 255.0


def curve(v, knots):
    return np.interp(v, *zip(*knots)).astype('f')


def dye(v, knots):
    stops = [(x, rgb(col)) for x, col in knots]
    return np.stack([curve(v, [(x, col[i]) for x, col in stops]) for i in range(3)], axis=-1)


def grid(size):
    w, h = size
    return (np.arange(w, dtype='f')[None, :] + 0.5) / w, (np.arange(h, dtype='f')[:, None] + 0.5) / h


def fractal(size, seed, octaves, base=(6, 4)):
    rng = np.random.default_rng(seed)
    w, h = size
    field = np.zeros((h, w), dtype='f')
    for i in range(octaves):
        tile = rng.standard_normal((base[1] * 2**i, base[0] * 2**i), dtype='f')
        pad = Image.fromarray(np.pad(tile, 2, mode='wrap'))
        field += np.array(pad.resize(size, Image.Resampling.BICUBIC, box=(2, 2, pad.width - 2, pad.height - 2))) * (0.63**i)
    return (field - field.mean()) / (field.std() + 1e-6)


def write_webp(name, arr, quality=86, half=False):
    im = Image.fromarray(np.round(sat(arr) * 255).astype('uint8'), mode='RGB')
    if half:
        im = im.resize((im.width // 2, im.height // 2), Image.Resampling.LANCZOS)
    target = DEST / f'{name}.webp'
    im.save(target, format='WEBP', quality=quality, method=6)
    print(f'{name}: {im.size} -> {target.stat().st_size} bytes')


def grade_scroll(raw_rgb, x, y, tall=False):
    """Museum Song-ink & warm antique-gold xuan-paper grade harmonized with Tianzhu & Zixiao."""
    lum = luma(raw_rgb)
    # Stretch local contrast cleanly around authentic aged silk range (~0.12..0.64)
    norm_lum = sat((lum - 0.11) / 0.53)
    # Subtle micro-contrast enhancement so Ming brush lines sing crisply on dark screens
    detail = norm_lum - blur(norm_lum, 6.0)
    graded_l = sat(norm_lum + detail * 0.42)

    # Rich antique-ink-to-warm-gilt-xuan palette matching site Song color system
    out = dye(graded_l, [
        (0.00, '07141d'),
        (0.16, '142630'),
        (0.34, '34474b'),
        (0.56, '7b7a68'),
        (0.76, 'b8a987'),
        (0.92, 'dfd0ad'),
        (1.00, 'f4e7c8'),
    ])

    # Preserve authentic cinnabar seal stamps (「武当」 & colophon seals)
    seal_red = ramp(0.055, 0.17, raw_rgb[..., 0] - raw_rgb[..., 1]) * ramp(0.04, 0.15, raw_rgb[..., 0] - raw_rgb[..., 2])
    out = mix(out, dye(graded_l, [(0.0, '381410'), (0.45, '993424'), (1.0, 'd65c3c')]), seal_red * 0.85)

    # Soft dawn-gold halo grazing the upper-right peaks (continuous with Tianzhu sunrise)
    sx, sy = (0.62, 0.24) if tall else (0.74, 0.24)
    sun = np.exp(-((x - sx) / 0.42)**2 - ((y - sy) / 0.36)**2)
    mist_tex = fractal((raw_rgb.shape[1], raw_rgb.shape[0]), 1412, 7, (6, 4))
    out += light('f8be72', sun * (0.11 + 0.18 * graded_l + 0.03 * mist_tex))

    # Subtle drifting valley cyan-silver veil along lower mist edges
    if tall:
        shade = 0.72 * ramp(0.62, 0.98, y + 0.02 * mist_tex) + 0.46 * (1.0 - ramp(-0.08, 0.20, y))
    else:
        # Left editorial quiet space melts Ming cursive colophon softly into dark ink mist
        shade = (0.74 - 0.16 * y) * (1.0 - ramp(0.14, 0.56, x + 0.022 * mist_tex))
        shade += 0.58 * ramp(0.66, 0.99, y + 0.018 * mist_tex)
        shade += 0.42 * (1.0 - ramp(-0.06, 0.16, y))
        shade += 0.22 * ramp(0.46, 0.82, np.hypot(x - 0.62, y - 0.46))

    out = mix(out, '071622', sat(shade) * 0.88)
    # Soft misty silver-blue breath in the dark margins so edges never feel flat black
    out += light('6ea2ae', sat(0.024 * mist_tex + 0.018) * (1.0 - graded_l) * (0.35 + 0.45 * sat(shade)))
    return sat(out), graded_l, mist_tex


def build_landscape(src_im):
    W, H = 1920, 1080
    # Clean crops strictly excluding the white gutter (x=896..974) and top margin (y=0..36)
    colophon = src_im.crop((14, 18, 888, 926))    # Ming Yang Wencong calligraphy
    painting = src_im.crop((978, 40, 1912, 932))  # Ming Song Xu Wudang ink painting (934 x 892)

    # Scale painting cleanly to full height H=1080 -> width ~1131px occupying right ~59%
    paint_w = round(H * (painting.width / painting.height))
    paint_rs = np.asarray(painting.resize((paint_w, H), Image.Resampling.LANCZOS), dtype=np.float32) / 255.0
    # Sample authentic warm silk tone between colophon & painting for a clean breathing margin (protects 「武当」 seal!)
    silk_tone = paint_rs[:140, :60, :].mean(axis=(0, 1))

    # Left sheet scaled cleanly, stopping ~60px left of painting so 「三十六峰」 never collides with 「武当」 seal
    split_x = W - paint_w  # ~789px
    col_w = split_x - 36
    col_crop_w = min(colophon.width, round(colophon.height * (col_w / H)))
    col_sub = colophon.crop((colophon.width - col_crop_w, 0, colophon.width, colophon.height))
    col_rs = np.asarray(col_sub.resize((col_w, H), Image.Resampling.LANCZOS), dtype=np.float32) / 255.0
    # Gently mute calligraphy contrast on the left so it whispers behind mist without fighting foreground subtitles
    col_rs = col_rs * 0.62 + silk_tone[None, None, :] * 0.38

    canvas = np.broadcast_to(silk_tone[None, None, :], (H, W, 3)).copy()
    canvas[:, :col_w, :] = col_rs
    # Softly fade colophon right edge into blank antique silk
    fade_c = ramp(0.0, 1.0, np.linspace(1.0, 0.0, 120, dtype=np.float32))[None, :, None]
    canvas[:, col_w - 120:col_w, :] = silk_tone[None, None, :] * (1.0 - fade_c) + canvas[:, col_w - 120:col_w, :] * fade_c
    # Softly fade painting left edge from blank antique silk (keeping 「武当」 signature & seal 100% clear!)
    canvas[:, split_x:, :] = paint_rs
    fade_p = ramp(0.0, 1.0, np.linspace(0.0, 1.0, 34, dtype=np.float32))[None, :, None]
    canvas[:, split_x:split_x + 34, :] = silk_tone[None, None, :] * (1.0 - fade_p) + paint_rs[:, :34, :] * fade_p

    x, y = grid((W, H))
    out, graded_l, mist_tex = grade_scroll(canvas, x, y, tall=False)

    # Build authentic multi-plane scroll depth/mist/edge field
    in_paint = ramp(0.38, 0.48, x)
    ink_mass = 1.0 - ramp(0.28, 0.72, graded_l)
    fg_pines = in_paint * ramp(0.56, 0.86, y) * (0.45 + 0.55 * ink_mass)
    mid_peaks = in_paint * ramp(0.18, 0.58, y) * ink_mass
    depth = blur(sat(0.14 + 0.34 * mid_peaks + 0.48 * fg_pines + 0.14 * ramp(0.50, 0.95, y)), 7.0)

    silk_open = ramp(0.34, 0.78, graded_l)
    seam_mist = np.exp(-((x - 0.39) / 0.13)**2) * 0.46
    mist = blur(sat(0.16 + 0.62 * silk_open * (0.45 + 0.55 * in_paint) + seam_mist + 0.18 * (1.0 - in_paint)), 4.5)
    edge = sat((blur(graded_l, 2.8) - graded_l) * 6.0)

    write_webp('scroll', out, quality=80, half=False)
    write_webp('scroll-field', np.stack([depth, mist, edge], axis=-1), quality=74, half=True)


def build_portrait(src_im):
    W, H = 960, 1706
    painting = src_im.crop((978, 40, 1912, 932))
    paint_h = round(W * (painting.height / painting.width))
    paint_rs = np.asarray(painting.resize((W, paint_h), Image.Resampling.LANCZOS), dtype=np.float32) / 255.0

    top_strip = paint_rs[:60, :, :].mean(axis=(0, 1))
    bot_strip = paint_rs[-60:, :, :].mean(axis=(0, 1))
    canvas = np.zeros((H, W, 3), dtype=np.float32)
    y0 = 250
    y1 = y0 + paint_h
    canvas[:y0, :, :] = top_strip[None, None, :]
    canvas[y0:y1, :, :] = paint_rs
    canvas[y1:, :, :] = bot_strip[None, None, :]

    # Generous feathered blend into extended aged silk (zero top/bottom border seam!)
    f_top = ramp(0.0, 1.0, np.linspace(0.0, 1.0, 165, dtype=np.float32))[:, None, None]
    canvas[y0:y0 + 165] = top_strip[None, None, :] * (1.0 - f_top) + canvas[y0:y0 + 165] * f_top
    f_bot = ramp(0.0, 1.0, np.linspace(1.0, 0.0, 165, dtype=np.float32))[:, None, None]
    canvas[y1 - 165:y1] = bot_strip[None, None, :] * (1.0 - f_bot) + canvas[y1 - 165:y1] * f_bot

    grain = fractal((W, H), 1612, 6, (8, 12)) * 0.016
    canvas = sat(canvas + grain[..., None])

    x, y = grid((W, H))
    out, graded_l, _ = grade_scroll(canvas, x, y, tall=True)

    ink_mass = 1.0 - ramp(0.28, 0.72, graded_l)
    depth = blur(sat(0.14 + 0.36 * ramp(0.22, 0.62, y) * ink_mass + 0.44 * ramp(0.52, 0.78, y) * ink_mass), 7.0)
    mist = blur(sat(0.20 + 0.66 * ramp(0.36, 0.78, graded_l) + 0.24 * (1.0 - ramp(0.16, 0.32, y))), 4.5)
    edge = sat((blur(graded_l, 2.8) - graded_l) * 6.0)

    write_webp('scroll-tall', out, quality=80, half=False)
    write_webp('scroll-tall-field', np.stack([depth, mist, edge], axis=-1), quality=74, half=True)


if __name__ == '__main__':
    src_im = Image.open(SRC).convert('RGB')
    DEST.mkdir(parents=True, exist_ok=True)
    build_landscape(src_im)
    build_portrait(src_im)
