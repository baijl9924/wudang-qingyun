#!/usr/bin/env python3
"""
Render 360-Frame Clean 9-Shot 3-Chapter Mixed-Cut WebP Opening Sequence (f000.webp .. f359.webp)
for 《青云问道 · 武当》 V7 Opening (/v7-opening.html) — Genuine Wudang Photography & Ming/Qing Maps Edition

Upgrades:
- 9 clean long cinema segments across 360 frames (~34.5s @ 10.4fps, ~11.5s/ch)
- 100% genuine Wudang Mountain photography (Wikimedia Commons CC + Wudang Official Publicity) + Ming/Qing maps (PD)
  (0 AI images, 0 AI videos, 0 overseas / non-Wudang stock footage)
- Crisp 8-frame cross-dissolves (ZERO 3-way overlaps; 85%+ of every second shows ONE crystal-clear subject!)
- Baked subtle peripheral optical softness + tiny deterministic film micro-grain (±1.6/255) offline
  so runtime browser needs ZERO backdrop-filter blur or animated SVG grain!
- Cleanly wipes stale *.webp first, renders 1280x720 WebP targeting ~20-26 KB/frame (~7.5-9.0 MB total),
  and writes manifest.json (frameCount: 360). Optional contact sheet / preview MP4 written only when
  WUDANG_PREVIEW_DIR is set in the environment.
"""

import concurrent.futures
import glob
import json
import os
import subprocess
import time
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUB = os.path.join(REPO_ROOT, "public")
OUT_DIR = os.path.join(PUB, "real_v7", "prologue_mix")
PREVIEW_DIR = os.environ.get("WUDANG_PREVIEW_DIR", "").strip()
CONTACT_PATH = os.path.join(PREVIEW_DIR, "prologue_contact.jpg") if PREVIEW_DIR else ""
PREVIEW_MP4 = os.path.join(PREVIEW_DIR, "prologue_preview.mp4") if PREVIEW_DIR else ""
F359_PATH = os.path.join(PREVIEW_DIR, "prologue_f359.jpg") if PREVIEW_DIR else ""

W, H = 1280, 720
TOTAL_FRAMES = 360
WEBP_QUALITY = 75

# Precompute smooth vignette, subtle edge-softness mask & left-subtitle calm shading
_yy, _xx = np.mgrid[0:H, 0:W].astype(np.float32)
_nx = (_xx / (W - 1) - 0.5) * 2.0
_ny = (_yy / (H - 1) - 0.5) * 2.0
_r2 = _nx * _nx * 0.85 + _ny * _ny * 1.05
VIGNETTE_STD = np.clip(1.0 - 0.40 * np.power(np.clip(_r2, 0.0, 2.5), 1.25), 0.34, 1.0)[..., None]
VIGNETTE_MAP = np.clip(1.0 - 0.55 * np.power(np.clip(_r2, 0.0, 2.5), 1.15), 0.24, 1.0)[..., None]
EDGE_SOFT_MASK = np.clip((_r2 - 0.86) / 0.95, 0.0, 1.0)[..., None].astype(np.float32) * 0.48
LEFT_CALM = (0.86 + 0.14 * np.clip((_xx / W - 0.05) / 0.48, 0.0, 1.0))[..., None].astype(np.float32)
TOP_SKY_MASK = np.clip(1.0 - (_yy / H) / 0.52, 0.0, 1.0)[..., None].astype(np.float32)
INK_BG = np.array([20.0 / 255.0, 25.0 / 255.0, 32.0 / 255.0], dtype=np.float32)  # #141920 墨黛
# Exact 3D Terrace 1 Song-painting celadon-mist fog (FOG_ACT1 = 0xb6c8d6) + calm water reflection gradient!
CELADON_SKY = np.array([0.752, 0.808, 0.848], dtype=np.float32)    # luminous upper sky haze
CELADON_FOG = np.array([0.714, 0.784, 0.839], dtype=np.float32)    # exact #b6c8d6 FOG_ACT1 horizon
CELADON_WATER = np.array([0.628, 0.706, 0.768], dtype=np.float32)  # calm lower celadon mirror water
_y_norm = (_yy / (H - 1))[..., None].astype(np.float32)
_sky_to_hor = np.clip(_y_norm / 0.48, 0.0, 1.0)
_hor_to_wat = np.clip((_y_norm - 0.48) / 0.52, 0.0, 1.0)
CELADON_GRADIENT = np.where(
    _y_norm < 0.48,
    CELADON_SKY * (1.0 - _sky_to_hor) + CELADON_FOG * _sky_to_hor,
    CELADON_FOG * (1.0 - _hor_to_wat) + CELADON_WATER * _hor_to_wat,
).astype(np.float32)


def smoothstep(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return t * t * (3.0 - 2.0 * t)


def kb_ease(t: float) -> float:
    """Gentle blended linear-cubic easing so Ken Burns never stalls at dissolve seams."""
    t = max(0.0, min(1.0, t))
    return 0.45 * t + 0.55 * smoothstep(t)


def load_rgb_image(rel_path: str) -> np.ndarray:
    full = os.path.join(PUB, rel_path)
    if not os.path.isfile(full):
        raise FileNotFoundError(f"Cannot read image: {full}")
    raw = np.fromfile(full, dtype=np.uint8)
    bgr = cv2.imdecode(raw, cv2.IMREAD_COLOR)
    if bgr is None:
        raise FileNotFoundError(f"Cannot decode image: {full}")
    return cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)


def load_video_frames(rel_path: str) -> list:
    full = os.path.join(PUB, rel_path)
    cap = cv2.VideoCapture(full)
    if not cap.isOpened():
        raise FileNotFoundError(f"Cannot open video: {full}")
    frames = []
    while True:
        ok, bgr = cap.read()
        if not ok:
            break
        if bgr.shape[1] != W or bgr.shape[0] != H:
            bgr = cv2.resize(bgr, (W, H), interpolation=cv2.INTER_AREA)
        frames.append(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB))
    cap.release()
    if not frames:
        raise RuntimeError(f"Zero frames decoded from {full}")
    return frames


def ken_burns_crop(img_rgb: np.ndarray, cx: float, cy: float, span_w: float) -> np.ndarray:
    """Sub-pixel accurate 16:9 crop centered at normalized (cx, cy) with width = span_w * img_w."""
    ih, iw = img_rgb.shape[:2]
    target_ar = W / H

    crop_w = min(float(iw), max(320.0, span_w * iw))
    crop_h = crop_w / target_ar
    if crop_h > ih:
        crop_h = float(ih)
        crop_w = crop_h * target_ar

    x0 = max(0.0, min(iw - crop_w, cx * iw - crop_w * 0.5))
    y0 = max(0.0, min(ih - crop_h, cy * ih - crop_h * 0.5))

    sx = W / crop_w
    sy = H / crop_h
    M = np.array([[sx, 0.0, -x0 * sx], [0.0, sy, -y0 * sy]], dtype=np.float32)
    return cv2.warpAffine(
        img_rgb, M, (W, H),
        flags=cv2.INTER_CUBIC,
        borderMode=cv2.BORDER_REFLECT_101
    )


def apply_cinema_grade(rgb_u8: np.ndarray, grade: str, progress_in_shot: float = 0.5) -> np.ndarray:
    """Unified V7 Oriental Dark-Gold / Ink-Slate film color grading (float32 0..1)."""
    x = rgb_u8.astype(np.float32) * (1.0 / 255.0)
    luma = (0.299 * x[..., 0] + 0.587 * x[..., 1] + 0.114 * x[..., 2])[..., None]

    if grade in ("map", "map_gold"):
        x = np.clip((x - 0.5) * 1.16 + 0.5, 0.0, 1.0)
        x = np.power(np.clip(x, 1e-4, 1.0), 1.32)
        sat = 0.68 if grade == "map" else 0.76
        luma2 = (0.299 * x[..., 0] + 0.587 * x[..., 1] + 0.114 * x[..., 2])[..., None]
        x = luma2 + (x - luma2) * sat
        tint = np.array([0.82, 0.74, 0.61], dtype=np.float32) if grade == "map" else np.array([0.88, 0.77, 0.58], dtype=np.float32)
        x = x * tint * 0.90 + INK_BG * 0.24
        return np.clip(x * VIGNETTE_MAP * LEFT_CALM, 0.0, 0.92)

    # Soft highlight rolloff & subtle S-curve film contrast
    x = x / (1.0 + 0.16 * np.maximum(0.0, luma - 0.65))
    x = np.clip(x * 0.96 + 0.02, 0.0, 1.0)
    x = x * x * (3.0 - 2.0 * x) * 0.22 + x * 0.78

    if grade == "cool_ink":
        sat = 0.74
        gain = np.array([0.84, 0.89, 0.94], dtype=np.float32)
        shadow_lift = INK_BG * 0.28
        hi_tint = np.array([0.04, 0.05, 0.06], dtype=np.float32)
    elif grade == "redwall":
        sat = 0.86
        gain = np.array([0.92, 0.85, 0.80], dtype=np.float32)
        shadow_lift = INK_BG * 0.24
        hi_tint = np.array([0.04, 0.02, 0.00], dtype=np.float32)
    elif grade == "dawn_gold":
        sat = 0.90
        gain = np.array([0.98, 0.90, 0.78], dtype=np.float32)
        shadow_lift = INK_BG * 0.20
        hi_tint = np.array([0.08, 0.055, 0.015], dtype=np.float32)
    elif grade == "summit_gold":
        sat = 0.88
        gain = np.array([0.97, 0.90, 0.78], dtype=np.float32)
        shadow_lift = INK_BG * 0.20
        hi_tint = np.array([0.07, 0.05, 0.015], dtype=np.float32)
    elif grade == "mirror_handoff":
        # Seamless 「破晓融天青」 transition (f325..f359): lift from warm dawn gold-mist directly into
        # exact 3D Terrace 1 Song-painting celadon-mist sky/water (FOG_ACT1 = #b6c8d6) so 3D emerges from same light!
        t_lift = smoothstep(progress_in_shot)
        t_bloom = smoothstep(max(0.0, (progress_in_shot - 0.12) / 0.88))
        # Preserve subtle real drifting mist & water reflection ripples inside the brightening celadon haze
        sat = 0.65 * (1.0 - 0.55 * t_lift)
        luma_m = (0.299 * x[..., 0] + 0.587 * x[..., 1] + 0.114 * x[..., 2])[..., None]
        x = luma_m + (x - luma_m) * sat
        # Gently lift dark lake/treeline into soft atmospheric celadon-slate silhouette
        x = np.power(np.clip(x, 1e-4, 1.0), 1.0 - 0.42 * t_lift)
        # Warm dawn gold hint at start (t=0) smoothly melting into pure #b6c8d6 celadon mist at t=1
        warm_veil = np.array([0.84, 0.78, 0.70], dtype=np.float32)
        target_haze = warm_veil * (1.0 - t_lift) * 0.25 + CELADON_GRADIENT * (0.75 + 0.25 * t_lift)
        x = x * (1.0 - 0.76 * t_bloom) + target_haze * (0.76 * t_bloom)
        # Relax vignette & left shadow smoothly to 1.0 so edges match 3D Terrace 1 sky/water seamlessly!
        vig_relax = VIGNETTE_STD * (1.0 - t_lift) + 1.0 * t_lift
        left_relax = LEFT_CALM * (1.0 - t_lift) + 1.0 * t_lift
        return np.clip(x * vig_relax * left_relax, 0.0, 0.96)
    else:
        sat = 0.82
        gain = np.array([0.90, 0.90, 0.90], dtype=np.float32)
        shadow_lift = INK_BG * 0.22
        hi_tint = np.array([0.03, 0.025, 0.015], dtype=np.float32)

    luma_m = (0.299 * x[..., 0] + 0.587 * x[..., 1] + 0.114 * x[..., 2])[..., None]
    x = luma_m + (x - luma_m) * sat
    x = x * gain + shadow_lift * (1.0 - luma_m) + hi_tint * np.power(luma_m, 2.0)

    if grade in ("cool_ink", "redwall"):
        over = np.clip((luma_m - 0.72) / 0.28, 0.0, 1.0) * TOP_SKY_MASK
        x = x * (1.0 - over * 0.28) + INK_BG * (over * 0.28)

    return np.clip(x * VIGNETTE_STD * LEFT_CALM, 0.0, 0.93)


# ============================================================================
# CLEAN 9-SHOT 360-FRAME EDIT SHEET (100% GENUINE WUDANG PHOTOS + MING/QING MAPS)
# ============================================================================
SHOTS = [
    # --- Ch1 壹 · 敕建 (f000 - f119, ~11.5s — Ming Wudang map + Wudang mountain mist) ---
    {
        "id": "ch1_01_songxu_map", "chapter": "ch1", "kind": "img", "grade": "map",
        "src": "opening_candidates/ancient_maps/map_01_songxu_ming_wudang.jpg",
        "start": 0, "end": 62,
        "kb0": (0.43, 0.48, 0.60), "kb1": (0.71, 0.45, 0.50),
    },
    {
        "id": "ch1_02_wudang_xianshan_panorama", "chapter": "ch1", "kind": "img", "grade": "cool_ink",
        "src": "real_v7/official/wudang_xianshan_panorama.jpg",
        "start": 55, "end": 122,
        # Ultra-wide 2.68:1 panorama: sweep smoothly across left cloud sea toward cliffside Ming palaces
        "kb0": (0.46, 0.48, 0.62), "kb1": (0.60, 0.44, 0.56),
    },

    # --- Ch2 贰 · 太极 (f120 - f239, ~11.5s — Zixiao Taiji dawn + Wudang Kungfu incense + Taizipo red wall) ---
    {
        "id": "ch2_01_zixiao_taichi", "chapter": "ch2", "kind": "img", "grade": "cool_ink",
        "src": "real_v7/official/zixiao_taichi_dawn.jpg",
        "start": 115, "end": 164,
        "kb0": (0.50, 0.54, 0.96), "kb1": (0.50, 0.47, 0.78),
    },
    {
        "id": "ch2_02_wudang_kungfu", "chapter": "ch2", "kind": "img", "grade": "cool_ink",
        "src": "real_v7/official/wudang_kungfu_fuchen.jpg",
        "start": 157, "end": 202,
        "kb0": (0.52, 0.52, 0.95), "kb1": (0.48, 0.48, 0.76),
    },
    {
        "id": "ch2_03_taizipo_wall", "chapter": "ch2", "kind": "img", "grade": "redwall",
        "src": "real_v7/photos/taizipo_a.jpg",
        "start": 195, "end": 242,
        "kb0": (0.46, 0.56, 0.95), "kb1": (0.53, 0.49, 0.78),
    },

    # --- Ch3 叁 · 启程 (f240 - f359, ~11.5s — Qing Jinding map + Wudang sunrise + Golden Hall + celadon handoff) ---
    {
        "id": "ch3_01_jinding_map", "chapter": "ch3", "kind": "img", "grade": "map_gold",
        "src": "opening_candidates/ancient_maps/map_06_jilue_tianzhu_jinding.jpg",
        "start": 235, "end": 278,
        "kb0": (0.48, 0.52, 0.88), "kb1": (0.37, 0.37, 0.56),
    },
    {
        "id": "ch3_02_wudang_sunrise", "chapter": "ch3", "kind": "img", "grade": "dawn_gold",
        "src": "real_v7/photos/sunrise_wudang.jpg",
        "start": 271, "end": 316,
        "kb0": (0.44, 0.46, 0.94), "kb1": (0.52, 0.38, 0.76),
    },
    {
        "id": "ch3_03_jindian_real", "chapter": "ch3", "kind": "img", "grade": "summit_gold",
        "src": "gallery_real/jindian_2025_a.jpg",
        "start": 308, "end": 334,
        # Frame upper gilded copper eaves cleanly (cropping out lower rail plaque!)
        "kb0": (0.49, 0.44, 0.88), "kb1": (0.49, 0.39, 0.74),
    },
    {
        "id": "ch3_04_celadon_mirror_handoff", "chapter": "ch3", "kind": "img", "grade": "mirror_handoff",
        "src": "real_v7/official/yunwai_qingdu_cloudsea.jpg",
        "start": 325, "end": 359,
        # Endless dawn sea of clouds melting directly into 3D Terrace 1 celadon mist
        "kb0": (0.42, 0.50, 0.72), "kb1": (0.58, 0.46, 0.64),
    },
]


def render_shot_frame(shot: dict, media_cache: dict, f_idx: int) -> np.ndarray:
    span = max(1, shot["end"] - shot["start"])
    local_t = (f_idx - shot["start"]) / span

    if shot["kind"] == "img":
        img_rgb = media_cache[shot["src"]]
        e = kb_ease(local_t)
        cx0, cy0, sw0 = shot["kb0"]
        cx1, cy1, sw1 = shot["kb1"]
        frame_u8 = ken_burns_crop(
            img_rgb,
            cx0 + (cx1 - cx0) * e,
            cy0 + (cy1 - cy0) * e,
            sw0 + (sw1 - sw0) * e
        )
    else:
        vframes = media_cache[shot["src"]]
        v0, v1 = shot.get("v_range", (0.0, 1.0))
        u = v0 + (v1 - v0) * local_t
        v_idx = max(0, min(len(vframes) - 1, int(round(u * (len(vframes) - 1)))))
        frame_u8 = vframes[v_idx]

    return apply_cinema_grade(frame_u8, shot["grade"], local_t)


def bake_optical_finish(comp_f32: np.ndarray, f_idx: int) -> np.ndarray:
    """Bake subtle peripheral lens softness + deterministic micro-grain (±1.6/255) offline."""
    # Peripheral optical softness (keeps center 75% razor sharp, zero runtime backdrop-filter needed)
    soft = cv2.GaussianBlur(comp_f32, (0, 0), sigmaX=2.2, sigmaY=2.2)
    out = comp_f32 * (1.0 - EDGE_SOFT_MASK) + soft * EDGE_SOFT_MASK

    # Subtle deterministic monochromatic film micro-grain (±1.6/255)
    rng = np.random.default_rng(1412 + f_idx * 97)
    grain = rng.uniform(-1.6 / 255.0, 1.6 / 255.0, size=(H, W, 1)).astype(np.float32)
    out = np.clip(out + grain, 0.0, 1.0)
    return (out * 255.0 + 0.5).astype(np.uint8)


def encode_webp_frame(args):
    f_idx, out_u8, out_path = args
    pil_im = Image.fromarray(out_u8, mode="RGB")
    pil_im.save(out_path, format="WEBP", quality=WEBP_QUALITY, method=4)
    sz = os.path.getsize(out_path)
    # Rate-control cleanly toward ~20-26 KB/frame (~7.5-8.5 MB total across 360 frames)
    if sz > 28 * 1024:
        for q, blur in [(60, 0.0), (50, 0.0), (42, 0.35)]:
            im_enc = pil_im.filter(ImageFilter.GaussianBlur(radius=blur)) if blur > 0 else pil_im
            im_enc.save(out_path, format="WEBP", quality=q, method=4)
            sz = os.path.getsize(out_path)
            if sz <= 28 * 1024:
                break
    return f_idx, sz


def main():
    t0 = time.time()
    os.makedirs(OUT_DIR, exist_ok=True)

    # 1. Clean stale *.webp files before rendering
    stale = glob.glob(os.path.join(OUT_DIR, "*.webp"))
    for p in stale:
        os.remove(p)
    print(f"Cleaned {len(stale)} stale WebP frames.")

    # Verify ZERO 3-way overlaps in SHOTS
    for f in range(TOTAL_FRAMES):
        act = [s for s in SHOTS if s["start"] <= f <= s["end"]]
        if len(act) == 0 or len(act) > 2:
            raise RuntimeError(f"Frame {f} has {len(act)} active shots (must be 1 or 2!)")

    # 2. Preload all 9 unique verified non-AI media assets
    print("Loading 9 verified non-AI sources...")
    media_cache = {}
    for s in SHOTS:
        src = s["src"]
        if src in media_cache:
            continue
        media_cache[src] = load_rgb_image(src) if s["kind"] == "img" else load_video_frames(src)
    print(f"Loaded {len(media_cache)} sources in {time.time() - t0:.1f}s")

    # 3. Composite all 360 frames & encode WebP in parallel
    encode_jobs = []
    sizes = [0] * TOTAL_FRAMES
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        for f in range(TOTAL_FRAMES):
            active = [s for s in SHOTS if s["start"] <= f <= s["end"]]
            if len(active) == 1:
                comp = render_shot_frame(active[0], media_cache, f)
            else:
                s_prev, s_next = active[0], active[-1]
                ov_start = s_next["start"]
                ov_end = s_prev["end"]
                alpha = smoothstep((f - ov_start) / max(1, ov_end - ov_start))
                comp = (
                    render_shot_frame(s_prev, media_cache, f) * (1.0 - alpha)
                    + render_shot_frame(s_next, media_cache, f) * alpha
                )

            if f < 4:
                fade = smoothstep((f + 1) / 4.0)
                comp = INK_BG * (1.0 - fade) + comp * fade

            out_u8 = bake_optical_finish(comp, f)
            out_path = os.path.join(OUT_DIR, f"f{f:03d}.webp")
            encode_jobs.append(pool.submit(encode_webp_frame, (f, out_u8, out_path)))

            if (f + 1) % 60 == 0:
                print(f"  Composited {f + 1}/{TOTAL_FRAMES} frames ({time.time() - t0:.1f}s)")

        for fut in concurrent.futures.as_completed(encode_jobs):
            f_idx, sz = fut.result()
            sizes[f_idx] = sz

    total_bytes = sum(sizes)
    total_mb = total_bytes / (1024.0 * 1024.0)
    avg_kb = (total_bytes / TOTAL_FRAMES) / 1024.0
    min_kb = min(sizes) / 1024.0
    max_kb = max(sizes) / 1024.0

    # 4. Optional 4x3 Contact Sheet + f359 (only when WUDANG_PREVIEW_DIR is set)
    if CONTACT_PATH and F359_PATH:
        sample_indices = [i * 30 for i in range(12)]
        sheet = Image.new("RGB", (4 * 480, 3 * 270), (20, 25, 32))
        draw = ImageDraw.Draw(sheet)
        for idx, f in enumerate(sample_indices):
            r, c = divmod(idx, 4)
            tile = Image.open(os.path.join(OUT_DIR, f"f{f:03d}.webp")).convert("RGB").resize((480, 270), Image.Resampling.LANCZOS)
            sheet.paste(tile, (c * 480, r * 270))
            draw.rectangle([c * 480 + 8, r * 270 + 8, c * 480 + 114, r * 270 + 32], fill=(20, 25, 32))
            ch = "Ch1" if f < 120 else ("Ch2" if f < 240 else "Ch3")
            draw.text((c * 480 + 14, r * 270 + 13), f"f{f:03d} ({ch})", fill=(212, 175, 106))
        os.makedirs(os.path.dirname(CONTACT_PATH), exist_ok=True)
        sheet.save(CONTACT_PATH, format="JPEG", quality=88)
        Image.open(os.path.join(OUT_DIR, "f359.webp")).convert("RGB").save(F359_PATH, quality=88)

    # 5. Write manifest.json (frameCount: 360)
    manifest = {
        "title": "青云问道 · 武当 — 开篇三幕纯武当实拍与明清古图混剪序列帧 V4（零 AI · 零异地空镜 · 360 帧）",
        "frameCount": TOTAL_FRAMES,
        "width": W,
        "height": H,
        "format": "webp",
        "quality": "adaptive(42-75)",
        "pattern": "/real_v7/prologue_mix/f{index:03d}.webp",
        "totalBytes": total_bytes,
        "totalMB": round(total_mb, 2),
        "avgKB": round(avg_kb, 1),
        "minKB": round(min_kb, 1),
        "maxKB": round(max_kb, 1),
        "bakedEffects": ["peripheral_optical_softness", "deterministic_micro_grain", "asymmetric_vignette"],
        "palette": {
            "ink": "#141920",
            "xuan": "#F6F1E7",
            "redwall": "#8C2D23",
            "gold": "#D4AF6A"
        },
        "chapters": [
            {"id": "ch1", "num": "壹", "title": "壹 · 敕建", "era": "1412 → 1424 年", "startFrame": 0, "endFrame": 119},
            {"id": "ch2", "num": "贰", "title": "贰 · 太极", "era": "600M → 1050M", "startFrame": 120, "endFrame": 239},
            {"id": "ch3", "num": "叁", "title": "叁 · 启程", "era": "1412 → 2026 年", "startFrame": 240, "endFrame": 359}
        ],
        "shots": [
            {
                "id": s["id"],
                "chapter": s["chapter"],
                "kind": s["kind"],
                "src": "/" + s["src"],
                "startFrame": s["start"],
                "endFrame": s["end"],
                "grade": s["grade"]
            }
            for s in SHOTS
        ]
    }
    manifest_path = os.path.join(OUT_DIR, "manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as mf:
        json.dump(manifest, mf, ensure_ascii=False, indent=2)

    # 6. Optional preview MP4 (only when WUDANG_PREVIEW_DIR is set)
    mp4_note = ""
    if PREVIEW_MP4:
        os.makedirs(os.path.dirname(PREVIEW_MP4), exist_ok=True)
        subprocess.run([
            "ffmpeg", "-y",
            "-framerate", "10.4",
            "-i", os.path.join(OUT_DIR, "f%03d.webp"),
            "-c:v", "libx264",
            "-pix_fmt", "yuv420p",
            "-vf", "scale=960:-2",
            "-crf", "24",
            "-movflags", "+faststart",
            PREVIEW_MP4
        ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)
        mp4_mb = os.path.getsize(PREVIEW_MP4) / (1024.0 * 1024.0)
        mp4_note = f" | Preview MP4: {mp4_mb:.2f} MB"

    print(
        f"DONE! 360 frames in {time.time() - t0:.1f}s | "
        f"Total: {total_mb:.2f} MB | Avg: {avg_kb:.1f} KB/f (min {min_kb:.1f}, max {max_kb:.1f}){mp4_note}"
    )


if __name__ == "__main__":
    main()
