#!/usr/bin/env python3
"""
Generate cinema-grade, architecturally COMPLETE 2.5D diorama RGBA WebP layers + POM depth map
for Act 2 (紫霄宫 · 皇家崇台):
  1. zixiao_hall_cutout.webp  — Orthographically rectified, 0.0-deg level, railing-free 紫霄大殿
                                with COMPLETE double-eave upturned flying corners (BOTH upper & lower
                                eaves soar naturally with ZERO cropped photo edges!), clean cable-free
                                symmetrical outer bays + Ming corner columns, and a REAL alpha=0 open
                                central doorway portal for true 3D sanctuary walk-through (ZERO clipping!).
  2. zixiao_hall_depth.webp   — Pixel-aligned 2.5D architectural depth map for GPU POM.
  3. zixiao_zhanqi_peak.webp  — Seamless 2048x560 panoramic 展旗峰 ridge for 110° curved arc.
  4. zixiao_cypress_l.webp & zixiao_cypress_r.webp — Distinct non-mirrored pure Wudang cypresses.
"""
import argparse
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "real_v7" / "zixiao_diorama"

# Diagnostic previews are opt-in (--diagnostics-dir) and best-effort: they
# must never abort asset generation. The previous hard-coded
# /root/.gemini/... scratch path crashed with PermissionError for every
# non-root user, after the hall/depth assets were already overwritten but
# before the cypress cutouts were regenerated (half-updated asset set).
DIAGNOSTICS_DIR = None


def save_diagnostic(name, image):
    if DIAGNOSTICS_DIR is None:
        return False
    try:
        DIAGNOSTICS_DIR.mkdir(parents=True, exist_ok=True)
        image.save(DIAGNOSTICS_DIR / name, quality=92)
    except OSError as exc:
        print(f"Warning: skipping diagnostic preview {name}: {exc}")
        return False
    return True


def smoothstep_np(edge0, edge1, x):
    e0 = np.asarray(edge0, dtype=np.float32)
    e1 = np.asarray(edge1, dtype=np.float32)
    xv = np.asarray(x, dtype=np.float32)
    denom = e1 - e0
    safe_denom = np.where(np.abs(denom) < 1e-6, 1e-6, denom)
    t = np.clip((xv - e0) / safe_denom, 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def build_hall_cutout_and_depth():
    src = ROOT / "public" / "real_v7" / "photos" / "zixiao_lattice.jpg"
    bgr = cv2.imread(str(src), cv2.IMREAD_COLOR)
    assert bgr is not None, f"Missing {src}"
    h, w = bgr.shape[:2]

    # 1. Cleanly patch the tourist's legs over the lower granite sill (the upper doorway body becomes real alpha=0!)
    #    and darken the narrow side-door shadow on left bay.
    retouched = bgr.copy()
    sill_mask = np.zeros((h, w), dtype=np.uint8)
    cv2.rectangle(sill_mask, (788, 922), (866, 976), 255, -1)
    retouched[922:976, 788:866] = bgr[922:976, 710:788]
    side_mask = np.zeros((h, w), dtype=np.uint8)
    cv2.rectangle(side_mask, (284, 822), (358, 952), 255, -1)
    retouched[822:952, 284:358] = (retouched[822:952, 284:358].astype(np.float32) * 0.22).astype(np.uint8)
    comb_mask = np.maximum(sill_mask, side_mask)
    fmask = cv2.GaussianBlur(comb_mask.astype(np.float32) / 255.0, (9, 9), 2.0)[..., None]
    bgr = np.clip(bgr.astype(np.float32) * (1.0 - fmask) + retouched.astype(np.float32) * fmask, 0, 255).astype(np.uint8)

    # 2. Architectural Homography Rectification into a WIDER 1960 x 1046 canvas (+100px left & right headroom
    #    so BOTH upper and lower eaves have complete soaring upturned flying corners with ZERO edge clipping!)
    PAD_X = 100
    CW, CH = 1760 + PAD_X * 2, 1046  # 1960 x 1046
    src_pts = np.float32([
        [506, 614],
        [1078, 598],
        [1125, 906],
        [490, 926]
    ])
    dst_pts = np.float32([
        [575 + PAD_X, 668],
        [1185 + PAD_X, 668],
        [1185 + PAD_X, 984],
        [575 + PAD_X, 984]
    ])
    M = cv2.getPerspectiveTransform(src_pts, dst_pts)
    rect = cv2.warpPerspective(
        bgr, M, (CW, CH),
        flags=cv2.INTER_LANCZOS4,
        borderMode=cv2.BORDER_CONSTANT,
        borderValue=(220, 140, 40)
    )
    ones_mask = np.full((h, w), 255, dtype=np.uint8)
    valid_warp = cv2.warpPerspective(
        ones_mask, M, (CW, CH),
        flags=cv2.INTER_LINEAR,
        borderMode=cv2.BORDER_CONSTANT,
        borderValue=0
    )

    # Coordinate reference on CW=1960 canvas (all x shifted by +100 vs 1760 grid!):
    #   Center axis:               x = 980
    #   Main doorway open hole:    x = 904..1064, y = 732..978
    #   Pure cable-free red door:  x = 1074..1168 (94px wide, ZERO white rope!), y = 720..1046
    #   Clean outer wall bounds:   x = 248..1712 (recessed nicely inside overhanging flying eaves!)
    #   Intrusive stone railings:  left x < 484, right x > 1446 (strictly for y >= 714)
    #   Clipped bronze lanterns:   left x = 180..325, right x = 1630..1780 (y = 632..724)
    work = rect.astype(np.float32)
    yy_px, xx_px = np.mgrid[0:CH, 0:CW]

    # 3A. Cleanly remove BOTH clipped floating bronze-lantern tops (y = 632..724) using adjacent real blue-gold frieze!
    frieze_l_src = rect[632:724, 492:606].astype(np.float32)  # 92 x 114
    frieze_r_src = rect[632:724, 1344:1458].astype(np.float32)
    # Tile frieze across left (x=242..486) and right (x=1448..1718) strictly below plaques (plaques end cleanly at x=300..595 & 1355..1690)
    # Specifically patch ONLY the clipped lantern & stone-post finial pockets (never touching any plaque characters!):
    # Left lantern top: x=178..332, y=634..724 (to the left of 协赞中天 which starts at x=282 -> blend smoothly at x=270..300)
    for (tx0, tx1, ty0, ty1, donor) in [
        (178, 326, 636, 724, frieze_l_src),
        (382, 484, 680, 724, rect[680:724, 492:594].astype(np.float32)),
        (1446, 1550, 680, 724, rect[680:724, 1340:1444].astype(np.float32)),
        (1624, 1780, 636, 724, frieze_r_src)
    ]:
        tw, th = tx1 - tx0, ty1 - ty0
        patch = cv2.resize(donor, (tw, th), interpolation=cv2.INTER_LINEAR)
        pm = np.ones((th, tw), dtype=np.float32)
        pm[0:8, :] *= np.linspace(0.0, 1.0, 8)[:, None]
        pm[:, 0:10] *= np.linspace(0.0, 1.0, 10)[None, :]
        pm[:, -10:] *= np.linspace(1.0, 0.0, 10)[None, :]
        work[ty0:ty1, tx0:tx1] = work[ty0:ty1, tx0:tx1] * (1.0 - pm[..., None]) + patch * pm[..., None]

    # 3B. Reconstruct Clean, Cable-Free Outer Cinnabar Lattice Bays + Authentic Ming Outer Corner Columns!
    #     Sample ONLY pure carved lattice door panel x=1074..1168 (94px, ZERO white cable, ZERO plaque!)
    Y_DOOR0, Y_DOOR1 = 716, 1046
    door_h = Y_DOOR1 - Y_DOOR0
    pure_panel = rect[Y_DOOR0:Y_DOOR1, 1074:1168].astype(np.float32)  # (330, 94, 3)
    # Build a clean 2-leaf Ming lattice bay (188px) with natural dark stile gap — ZERO mirrored V-cables!
    bay_2leaf = np.concatenate([pure_panel, pure_panel], axis=1)  # 188px wide
    # Grab authentic pure cable-free Ming cinnabar palace timber pillar (x=1314..1342 -> pure solid red wood, ZERO cable/text!)
    col_timber = cv2.resize(rect[Y_DOOR0:Y_DOOR1, 1314:1342].astype(np.float32), (36, door_h), interpolation=cv2.INTER_LINEAR)

    # Left outer wall bay: x = 248..484 (236px -> 36px red corner column + 200px clean lattice doors)
    left_span = 484 - 248  # 236
    left_bay = np.zeros((door_h, left_span, 3), dtype=np.float32)
    left_bay[:, 0:36] = col_timber * 0.72
    left_bay[:, 36:224] = bay_2leaf
    left_bay[:, 224:236] = pure_panel[:, 0:12]
    lx_sh = np.linspace(0.76, 1.0, left_span, dtype=np.float32)[None, :, None]
    left_bay *= lx_sh

    # Right outer wall bay: x = 1444..1712 (268px -> 232px clean lattice doors + 36px red corner column)
    right_span = 1712 - 1444  # 268
    right_bay = np.zeros((door_h, right_span, 3), dtype=np.float32)
    right_bay[:, 0:188] = bay_2leaf
    right_bay[:, 188:232] = pure_panel[:, 0:44]
    right_bay[:, 232:268] = col_timber * 0.70
    rx_sh = np.linspace(1.0, 0.74, right_span, dtype=np.float32)[None, :, None]
    right_bay *= rx_sh

    # Blend reconstructed outer bays smoothly into work (strictly within clean rectangular outer wall x=248..1712!)
    l_blend = np.zeros((CH, CW), dtype=np.float32)
    l_blend[720:CH, 248:476] = 1.0
    l_blend = cv2.GaussianBlur(l_blend, (13, 13), 3.0) * smoothstep_np(714.0, 728.0, yy_px)
    work[Y_DOOR0:CH, 248:484] = (
        work[Y_DOOR0:CH, 248:484] * (1.0 - l_blend[Y_DOOR0:CH, 248:484, None])
        + left_bay * l_blend[Y_DOOR0:CH, 248:484, None]
    )

    r_blend = np.zeros((CH, CW), dtype=np.float32)
    r_blend[720:CH, 1452:1712] = 1.0
    r_blend = cv2.GaussianBlur(r_blend, (13, 13), 3.0) * smoothstep_np(714.0, 728.0, yy_px)
    work[Y_DOOR0:CH, 1444:1712] = (
        work[Y_DOOR0:CH, 1444:1712] * (1.0 - r_blend[Y_DOOR0:CH, 1444:1712, None])
        + right_bay * r_blend[Y_DOOR0:CH, 1444:1712, None]
    )

    # Pure plaque-free blue-gold frieze & shadowed eave band sampled cleanly from x=626..668 (strictly between plaques!)
    pure_frieze_band = rect[510:724, 626:668].astype(np.float32)
    fl_clean = cv2.resize(pure_frieze_band, (54, 214), interpolation=cv2.INTER_LINEAR) * 0.78
    fr_clean = cv2.resize(pure_frieze_band[:, ::-1, :], (52, 214), interpolation=cv2.INTER_LINEAR) * 0.76
    # Fill strictly OUTSIDE left plaque (x=248..296) and OUTSIDE right plaque (x=1664..1712)
    work[510:724, 248:302] = np.where(
        (valid_warp[510:724, 248:302] < 128)[..., None] | ((xx_px[510:724, 248:302] < 284) & (yy_px[510:724, 248:302] > 550))[..., None],
        fl_clean,
        work[510:724, 248:302]
    )
    work[510:724, 1660:1712] = np.where(
        (valid_warp[510:724, 1660:1712] < 128)[..., None] | ((xx_px[510:724, 1660:1712] > 1674) & (yy_px[510:724, 1660:1712] > 550))[..., None],
        fr_clean,
        work[510:724, 1660:1712]
    )

    # 3C. COMPLETE THE LOWER EAVE WITH REAL UPTURNED MING FLYING CORNERS (下檐左右完整飞檐翘角 — ZERO CHOPPED EDGE!!)
    #     Extract the real, razor-sharp left & right upturned flying corners from the UPPER eave of this exact photo,
    #     scale gently & graft seamlessly onto the left & right ends of the LOWER eave so BOTH tiers soar like real 紫霄大殿!
    crop_bgr_pre = np.clip(work, 0, 255).astype(np.uint8)
    hsv_pre = cv2.cvtColor(crop_bgr_pre, cv2.COLOR_BGR2HSV)
    H0, S0, V0 = hsv_pre[:, :, 0], hsv_pre[:, :, 1], hsv_pre[:, :, 2]
    B0, G0, R0 = crop_bgr_pre[:, :, 0].astype(np.int16), crop_bgr_pre[:, :, 1].astype(np.int16), crop_bgr_pre[:, :, 2].astype(np.int16)
    sky_pre = ((H0 >= 92) & (H0 <= 128) & (S0 >= 62) & (V0 >= 108) & ((B0 - R0) >= 34) & ((B0 - G0) >= 10)).astype(np.uint8)
    sky_pre[valid_warp < 128] = 1

    # Full spotless left upper flying corner + corner dougong + red upper-story corner pier (x=96..480, y=68..372)!
    up_full_l_bgr = crop_bgr_pre[68:372, 96:480].copy()
    up_full_l_fg = (1 - sky_pre[68:372, 96:480]).astype(np.uint8)
    # Also remove tiny far-left distant hill sliver tucked right under left upper corner pier (x<270 in local 0..384, y>200)
    ly_u, lx_u = np.mgrid[0:304, 0:384]
    bg_hill_l = (lx_u < 225) & (ly_u > 195) & ((up_full_l_bgr[:, :, 1].astype(np.int16) - up_full_l_bgr[:, :, 2].astype(np.int16)) > 2) & (up_full_l_bgr[:, :, 2] < 110)
    up_full_l_fg[bg_hill_l] = 0
    up_full_l_fg = cv2.morphologyEx(up_full_l_fg, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)))
    up_full_l_a = cv2.GaussianBlur(up_full_l_fg.astype(np.float32), (3, 3), 0.8)

    # Pure eave tip crop (x=96..385, y=68..272) for lower flying corner grafts
    up_l_bgr = up_full_l_bgr[0:204, 0:289].copy()
    up_l_alpha = up_full_l_a[0:204, 0:289].copy()
    up_r_bgr = up_l_bgr[:, ::-1, :].copy()
    up_r_alpha = up_l_alpha[:, ::-1].copy()

    # Resize gently for authentic lower-eave proportion (270w x 186h) & graft onto left & right lower eaves
    ew, eh = 270, 186
    lo_l_bgr = cv2.resize(up_l_bgr, (ew, eh), interpolation=cv2.INTER_LANCZOS4).astype(np.float32)
    lo_l_a = cv2.resize(up_l_alpha, (ew, eh), interpolation=cv2.INTER_LINEAR)
    join_l = smoothstep_np(ew, ew - 52, np.arange(ew, dtype=np.float32))[None, :]
    lo_l_blend = lo_l_a * join_l

    lo_r_bgr = cv2.resize(up_r_bgr, (ew, eh), interpolation=cv2.INTER_LANCZOS4).astype(np.float32)
    lo_r_a = cv2.resize(up_r_alpha, (ew, eh), interpolation=cv2.INTER_LINEAR)
    join_r = smoothstep_np(0, 52, np.arange(ew, dtype=np.float32))[None, :]
    lo_r_blend = lo_r_a * join_r

    valid_arch = np.zeros((CH, CW), dtype=np.uint8)
    valid_arch[0:520, :] = valid_warp[0:520, :]
    valid_arch[320:525, 0:210] = 0
    valid_arch[320:525, 1750:CW] = 0
    valid_arch[500:CH, 248:1712] = 255

    Y_LE0, Y_LE1 = 316, 316 + eh  # 316..502
    XL0, XL1 = 16, 16 + ew        # 16..286
    XR0, XR1 = CW - 16 - ew, CW - 16  # 1674..1944

    # Replace the entire twig-and-bush-obstructed upper-right wing (x=1480..1864, y=68..372) cleanly with mirrored spotless upper-left wing!
    URX0, URX1 = CW - 480, CW - 96  # 1480..1864
    up_full_r_bgr = up_full_l_bgr[:, ::-1, :].astype(np.float32)
    up_full_r_a = up_full_l_a[:, ::-1].copy()
    ur_w = URX1 - URX0
    ur_join = smoothstep_np(0, 44, np.arange(ur_w, dtype=np.float32))[None, :]
    ur_own = (xx_px[68:372, URX0:URX1] > 1525).astype(np.float32)
    ur_m = np.maximum(up_full_r_a * ur_join, up_full_r_a * ur_own)
    work[68:372, URX0:URX1] = work[68:372, URX0:URX1] * (1.0 - ur_m[..., None]) + up_full_r_bgr * ur_m[..., None]
    valid_arch[68:372, 1525:CW] = 0
    valid_arch[68:372, URX0:URX1] = np.where(up_full_r_a > 0.35, 255, valid_arch[68:372, URX0:URX1])

    # Apply BOTH lower flying corner grafts AFTER upper-right replacement!
    own_l = (xx_px[Y_LE0:Y_LE1, XL0:XL1] < 216).astype(np.float32)
    m_l = np.maximum(lo_l_blend, lo_l_a * own_l)
    work[Y_LE0:Y_LE1, XL0:XL1] = work[Y_LE0:Y_LE1, XL0:XL1] * (1.0 - m_l[..., None]) + lo_l_bgr * m_l[..., None]
    valid_arch[Y_LE0:Y_LE1, XL0:XL1] = np.where(lo_l_a > 0.35, 255, valid_arch[Y_LE0:Y_LE1, XL0:XL1])

    own_r = (xx_px[Y_LE0:Y_LE1, XR0:XR1] > (CW - 216)).astype(np.float32)
    m_r = np.maximum(lo_r_blend, lo_r_a * own_r)
    work[Y_LE0:Y_LE1, XR0:XR1] = work[Y_LE0:Y_LE1, XR0:XR1] * (1.0 - m_r[..., None]) + lo_r_bgr * m_r[..., None]
    valid_arch[Y_LE0:Y_LE1, XR0:XR1] = np.where(lo_r_a > 0.35, 255, valid_arch[Y_LE0:Y_LE1, XR0:XR1])

    # 4. Precision Blue-Sky & Background Tree Removal
    crop_bgr = np.clip(work, 0, 255).astype(np.uint8)
    hsv = cv2.cvtColor(crop_bgr, cv2.COLOR_BGR2HSV)
    H, S, V = hsv[:, :, 0], hsv[:, :, 1], hsv[:, :, 2]
    B = crop_bgr[:, :, 0].astype(np.int16)
    G = crop_bgr[:, :, 1].astype(np.int16)
    R = crop_bgr[:, :, 2].astype(np.int16)

    sky_cand = (
        (H >= 92) & (H <= 128) &
        (S >= 64) & (V >= 108) &
        ((B - R) >= 36) & ((B - G) >= 12)
    ).astype(np.uint8)
    sky_soft = (
        (H >= 90) & (H <= 130) &
        (S >= 40) & (V >= 132) &
        ((B - R) >= 24)
    ).astype(np.uint8)
    sky_soft[int(CH * 0.48):, :] = 0
    sky_union = np.maximum(sky_cand, sky_soft)
    sky_union[valid_arch < 128] = 1

    _, labels = cv2.connectedComponents(sky_union, connectivity=8)
    border_labels = set()
    border_labels.update(labels[0, :].tolist())
    border_labels.update(labels[:, 0].tolist())
    border_labels.update(labels[:, CW - 1].tolist())
    border_labels.discard(0)
    is_sky = np.isin(labels, list(border_labels)).astype(np.uint8)

    # Clean upper-right background tree & twigs behind the soaring right upper flying eave
    yy_c, xx_c = np.mgrid[0:CH, 0:CW]
    above_right_eave = (
        (xx_c > 1400) & (yy_c < 236) &
        (yy_c < (234 - (xx_c - 1400) * 0.34))
    )
    # Clear any remaining tiny bright-green bush strip tucked between right upper & lower eaves (x=1520..1760, y=325..412)
    right_foliage = (
        (xx_c > 1515) & (xx_c < 1785) & (yy_c > 315) & (yy_c < 414) &
        ((G - B) > 10) & ((G - R) > -4) & (V < 195)
    )
    right_twigs = (
        (xx_c > 1575) & (yy_c < 190) &
        (yy_c < (186 - (xx_c - 1575) * 0.35))
    )
    is_sky[above_right_eave | right_foliage | right_twigs] = 1
    tree_holes = np.zeros_like(is_sky)
    tree_holes[0:415, 1420:CW] = sky_cand[0:415, 1420:CW]
    is_sky = np.maximum(is_sky, tree_holes)

    # Left hillside pocket between upper & lower eaves
    left_hill_pocket = (
        (xx_c < 375) & (yy_c < 395) & (yy_c > 240) &
        ((G - R) > 4) & (V < 168) & (xx_c < 365 - (yy_c - 240) * 0.45)
    )
    is_sky[left_hill_pocket] = 1

    fg = (1 - is_sky).astype(np.uint8)
    fg[valid_arch < 128] = 0
    fg_n, fg_lbl, fg_stats, _ = cv2.connectedComponentsWithStats(fg, connectivity=8)
    for lid in range(1, fg_n):
        area = fg_stats[lid, cv2.CC_STAT_AREA]
        cx_cc = fg_stats[lid, cv2.CC_STAT_LEFT]
        cy_cc = fg_stats[lid, cv2.CC_STAT_TOP]
        if area < 95 or (cx_cc > 1360 and cy_cc < 400 and area < 750):
            fg[fg_lbl == lid] = 0

    fg_eroded = cv2.erode(fg, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)), iterations=1)
    alpha = cv2.GaussianBlur(fg_eroded.astype(np.float32), (3, 3), 0.85)
    interior_solid = cv2.erode(fg, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)), iterations=1)
    alpha = np.where(interior_solid > 0, 1.0, alpha)

    # Restore silky soft alpha on outer grafted flying corners (both lower + spotless upper-right!)
    alpha[68:372, URX0:URX1] = np.where(ur_own > 0.5, up_full_r_a, alpha[68:372, URX0:URX1])
    alpha[Y_LE0:Y_LE1, XL0:XL1] = np.where(own_l > 0.5, lo_l_a, alpha[Y_LE0:Y_LE1, XL0:XL1])
    alpha[Y_LE0:Y_LE1, XR0:XR1] = np.where(own_r > 0.5, lo_r_a, alpha[Y_LE0:Y_LE1, XR0:XR1])

    # 5. PUNCH REAL ARCHITECTURAL ALPHA=0 CENTRAL DOORWAY PORTAL (真·穿殿入口，零穿模!)
    #    Exact open doorway interior from lintel bottom (y=732) straight down to top of red wooden threshold (y=994)!
    door_open = (
        smoothstep_np(901.0, 907.0, xx_c) * smoothstep_np(1067.0, 1061.0, xx_c) *
        smoothstep_np(729.0, 735.0, yy_c) * smoothstep_np(996.0, 990.0, yy_c)
    )
    alpha = np.clip(alpha * (1.0 - door_open), 0.0, 1.0)

    rgb = cv2.cvtColor(crop_bgr, cv2.COLOR_BGR2RGB).astype(np.float32)
    edge_band = (alpha > 0.02) & (alpha < 0.98)
    b_excess = np.clip(rgb[:, :, 2] - np.maximum(rgb[:, :, 0], rgb[:, :, 1]), 0.0, 255.0)
    rgb[:, :, 2] = np.where(edge_band, rgb[:, :, 2] - b_excess * 0.85, rgb[:, :, 2])
    rgb = np.where(edge_band[..., None], rgb * 0.91, rgb)
    raw_lum = rgb[:, :, 0] * 0.299 + rgb[:, :, 1] * 0.587 + rgb[:, :, 2] * 0.114

    # 6. Ground Contact Shadow + Soft 4px Anti-Aliasing on Outer Vertical Ming Corner Columns
    yy_n = np.linspace(0.0, 1.0, CH, dtype=np.float32)[:, None]
    bot_fade = smoothstep_np(1.0, 0.978, yy_n)
    base_ao = 0.72 + 0.28 * smoothstep_np(1.0, 0.945, yy_n)
    rgb *= base_ao[..., None]
    # Crisp 4px anti-aliased edge on the Ming outer corner columns (x = 248 & x = 1712, y > 505)
    col_aa_l = smoothstep_np(246.0, 251.0, xx_c)
    col_aa_r = smoothstep_np(1714.0, 1709.0, xx_c)
    below_eave = smoothstep_np(500.0, 514.0, yy_c)
    alpha = np.clip(alpha * bot_fade * (1.0 - below_eave * (1.0 - col_aa_l * col_aa_r)), 0.0, 1.0)

    # Harmonized Song-Celadon Morning Color Grade
    lum3 = raw_lum[..., None]
    rgb = rgb * 0.93 + lum3 * 0.07
    rgb[:, :, 0] = np.clip(rgb[:, :, 0] * 0.985 + 2.0, 0, 255)
    rgb[:, :, 1] = np.clip(rgb[:, :, 1] * 1.005 + 1.5, 0, 255)
    rgb[:, :, 2] = np.clip(rgb[:, :, 2] * 0.980 + 2.5, 0, 255)

    rgba = np.dstack([rgb.astype(np.uint8), np.round(alpha * 255.0).astype(np.uint8)])
    out_w, out_h = 1720, 918  # exact 1960:1046 aspect = 1.8738:1
    img = Image.fromarray(rgba, mode="RGBA").resize((out_w, out_h), Image.Resampling.LANCZOS)
    out_path = OUT_DIR / "zixiao_hall_cutout.webp"
    img.save(out_path, format="WEBP", quality=92, method=6)
    print(f"Wrote {out_path} ({out_path.stat().st_size // 1024} KB)")

    # 7. Pixel-Aligned 2.5D Architectural Depth Map (shifted by PAD_X = 100!)
    depth = np.full((CH, CW), 0.42, dtype=np.float32)

    # Protruding timber doorway columns (x ≈ 675, 1285) & outer corner columns (x ≈ 266, 1694)
    for col_x in [266.0, 675.0, 1285.0, 1694.0]:
        col_m = np.exp(-((xx_c - col_x) / 24.0) ** 2) * smoothstep_np(675.0, 715.0, yy_c)
        depth = np.maximum(depth, 0.42 + 0.14 * col_m)

    # Three hanging imperial plaques protruding forward (shifted +100 X!)
    for px0, px1, py0, py1 in [(280, 605, 570, 672), (805, 1155, 554, 668), (1355, 1695, 568, 670)]:
        pm = (
            smoothstep_np(px0 - 12.0, px0 + 12.0, xx_c) * smoothstep_np(px1 + 12.0, px1 - 12.0, xx_c) *
            smoothstep_np(py0 - 12.0, py0 + 12.0, yy_c) * smoothstep_np(py1 + 12.0, py1 - 12.0, yy_c)
        )
        depth = np.maximum(depth, 0.42 + 0.24 * pm)

    # Lower overhanging glazed eave (y = 330..556)
    lower_eave = smoothstep_np(562.0, 495.0, yy_c) * smoothstep_np(325.0, 395.0, yy_c)
    depth = np.maximum(depth, 0.42 + 0.44 * lower_eave)

    # Upper story red wall & dougong (y = 225..415)
    upper_story = smoothstep_np(420.0, 375.0, yy_c) * smoothstep_np(215.0, 265.0, yy_c)
    depth = np.maximum(depth, 0.42 + 0.36 * upper_story)

    # Proud overhanging blue vertical '紫霄殿' plaque (x = 942..1030, y = 248..455)
    vplaque = (
        smoothstep_np(928.0, 948.0, xx_c) * smoothstep_np(1046.0, 1024.0, xx_c) *
        smoothstep_np(235.0, 260.0, yy_c) * smoothstep_np(465.0, 442.0, yy_c)
    )
    depth = np.maximum(depth, 0.42 + 0.50 * vplaque)

    # Upper soaring double-eave roof (y = 0..255)
    upper_eave = smoothstep_np(275.0, 200.0, yy_c)
    depth = np.maximum(depth, 0.42 + 0.56 * upper_eave)

    # Anchor doorway frame cleanly at wall plane (0.42) so the real 3D portal behind it never drifts!
    depth = cv2.GaussianBlur(depth, (29, 29), 8.5)
    depth = np.clip(depth, 0.0, 1.0)
    depth_u8 = np.round(depth * 255.0).astype(np.uint8)
    depth_img = Image.fromarray(depth_u8, mode="L").resize((512, 274), Image.Resampling.BILINEAR)
    depth_path = OUT_DIR / "zixiao_hall_depth.webp"
    depth_img.save(depth_path, format="WEBP", quality=90, method=6)
    print(f"Wrote {depth_path} ({depth_path.stat().st_size} bytes)")

    if DIAGNOSTICS_DIR is not None:
        bg_check = Image.new("RGBA", (out_w, out_h), (138, 166, 184, 255))
        bg_check.alpha_composite(img)
        save_diagnostic("v3_hall_full.jpg", bg_check.convert("RGB"))
        save_diagnostic("v3_hall_left_zoom.jpg", bg_check.crop((0, 180, 640, out_h)).convert("RGB"))
        save_diagnostic("v3_hall_right_zoom.jpg", bg_check.crop((out_w - 640, 180, out_w, out_h)).convert("RGB"))
        save_diagnostic("v3_hall_door_zoom.jpg", bg_check.crop((540, 560, 1180, out_h)).convert("RGB"))
    return img, depth_img


def _extract_organic_cypress(bgr_crop, side="right", seed=7):
    """Extract 100% pure organic ancient Wudang cypress foliage with ZERO rectangular seams or holes."""
    ch, cw = bgr_crop.shape[:2]
    hsv = cv2.cvtColor(bgr_crop, cv2.COLOR_BGR2HSV)
    _, S, _ = hsv[:, :, 0], hsv[:, :, 1], hsv[:, :, 2]
    B = bgr_crop[:, :, 0].astype(np.float32)
    G = bgr_crop[:, :, 1].astype(np.float32)
    R = bgr_crop[:, :, 2].astype(np.float32)
    lum = 0.114 * B + 0.587 * G + 0.299 * R

    # Soft continuous sky probability (smoothly removes bright sky gaps through branches without harsh holes!)
    sky_bright = smoothstep_np(156.0, 206.0, lum) * smoothstep_np(56.0, 22.0, S.astype(np.float32))
    sky_blue = smoothstep_np(12.0, 32.0, B - R) * smoothstep_np(122.0, 168.0, lum)
    sky_prob = np.clip(np.maximum(sky_bright, sky_blue), 0.0, 1.0)
    raw_fg = 1.0 - sky_prob
    raw_fg = cv2.GaussianBlur(raw_fg.astype(np.float32), (3, 3), 0.75)

    # Multi-frequency organic noise to break up ALL outer vignette edges (ZERO straight vertical/horizontal seams!)
    rng = np.random.default_rng(seed)
    n1 = cv2.resize(rng.random((14, 10), dtype=np.float32), (cw, ch), interpolation=cv2.INTER_CUBIC)
    n2 = cv2.resize(rng.random((34, 24), dtype=np.float32), (cw, ch), interpolation=cv2.INTER_CUBIC)
    org_noise = (n1 * 0.65 + n2 * 0.35 - 0.5) * 0.14

    yy = np.linspace(0.0, 1.0, ch, dtype=np.float32)[:, None]
    xx = np.linspace(0.0, 1.0, cw, dtype=np.float32)[None, :]

    # Smooth organic oval canopy envelope (generous feathered edges, NEVER touches image border!)
    if side == "left":
        cx = 0.44
        inner_fade = smoothstep_np(0.96, 0.56, xx + org_noise)
        outer_fade = smoothstep_np(0.04, 0.26, xx + org_noise)
    else:
        cx = 0.56
        inner_fade = smoothstep_np(0.04, 0.44, xx + org_noise)
        outer_fade = smoothstep_np(0.96, 0.74, xx + org_noise)

    top_arch = 0.06 + 0.22 * np.power(np.abs(xx - cx), 1.35) + org_noise * 0.65
    top_fade = smoothstep_np(top_arch, top_arch + 0.22, yy)
    bot_fade = smoothstep_np(0.97, 0.72, yy + org_noise * 0.7)

    envelope = np.clip(inner_fade * outer_fade * top_fade * bot_fade, 0.0, 1.0)
    alpha = np.clip(raw_fg * envelope, 0.0, 1.0)

    rgb = cv2.cvtColor(bgr_crop, cv2.COLOR_BGR2RGB).astype(np.float32)
    # Defringe ONLY actual sky-adjacent foliage pixels smoothly (NEVER hard-step the vignette envelope!)
    sky_fringe = np.clip((1.0 - raw_fg) * 2.2, 0.0, 1.0) * (raw_fg > 0.02)
    rgb *= (1.0 - 0.22 * sky_fringe)[..., None]

    # Harmonize to Song-Celadon morning mountain evergreen tone
    lum3 = (rgb[:, :, 0] * 0.299 + rgb[:, :, 1] * 0.587 + rgb[:, :, 2] * 0.114)[..., None]
    rgb = rgb * 0.86 + lum3 * 0.14
    rgb[:, :, 0] *= 0.80
    rgb[:, :, 1] *= 0.91
    rgb[:, :, 2] *= 0.88
    rgb = np.clip(rgb, 0, 255)

    rgba = np.dstack([rgb.astype(np.uint8), np.round(alpha * 255.0).astype(np.uint8)])
    return Image.fromarray(rgba, mode="RGBA").resize((560, 820), Image.Resampling.LANCZOS)


def build_cypress_cutouts():
    """Rebuild distinct, 100% pure organic Wudang cypress cutouts (zero seams, zero stone holes)."""
    src_b = ROOT / "public" / "gallery_real" / "zixiao_2025_b.jpg"
    bgr_b = cv2.imread(str(src_b), cv2.IMREAD_COLOR)
    assert bgr_b is not None, f"Missing {src_b}"

    # Pure evergreen canopy & trunks cleanly clear of red hall eaves (x<315), stone lions (y>590), and stairs!
    crop_l = bgr_b[0:565, 325:715].copy()
    crop_r = bgr_b[0:570, 965:1455].copy()

    img_l = _extract_organic_cypress(crop_l, side="left", seed=17)
    img_r = _extract_organic_cypress(crop_r, side="right", seed=31)

    out_l = OUT_DIR / "zixiao_cypress_l.webp"
    out_r = OUT_DIR / "zixiao_cypress_r.webp"
    img_l.save(out_l, format="WEBP", quality=88, method=6)
    img_r.save(out_r, format="WEBP", quality=88, method=6)
    print(f"Wrote {out_l} ({out_l.stat().st_size // 1024} KB) & {out_r} ({out_r.stat().st_size // 1024} KB)")

    if DIAGNOSTICS_DIR is not None:
        sheet = Image.new("RGBA", (1160, 840), (146, 174, 190, 255))
        sheet.alpha_composite(img_l, (10, 10))
        sheet.alpha_composite(img_r, (590, 10))
        save_diagnostic("v4_cypress_check.jpg", sheet.convert("RGB"))
    return img_l, img_r


def main():
    global DIAGNOSTICS_DIR
    parser = argparse.ArgumentParser(
        description="Regenerate Act 2 Zixiao diorama WebP layers into public/real_v7/zixiao_diorama/."
    )
    parser.add_argument(
        "--diagnostics-dir",
        type=Path,
        default=None,
        help="Also write diagnostic preview JPGs to this directory (best-effort; "
        "failures warn instead of aborting asset generation).",
    )
    args = parser.parse_args()
    DIAGNOSTICS_DIR = args.diagnostics_dir
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    build_hall_cutout_and_depth()
    build_cypress_cutouts()


if __name__ == "__main__":
    main()
