#!/usr/bin/env python3
"""
Generate cinema-grade, perspective-rectified 2.5D diorama RGBA WebP layers + POM depth map
for Act 2 (紫霄宫 · 皇家崇台):
  1. zixiao_hall_cutout.webp  — Orthographically rectified, 0.0-deg level, railing-free 紫霄大殿
                                (1600x952 RGBA) seated flush on the 3D Sumeru terrace sill.
  2. zixiao_hall_depth.webp   — Pixel-aligned 2.5D architectural depth map (deep doorway -> wall
                                -> hanging plaques -> lower eave -> upper double-eave roof) for GPU POM.
  3. zixiao_zhanqi_peak.webp  — Seamless 2048x560 panoramic 展旗峰 ridge graded for a 110° curved arc.
  4. zixiao_cypress_l.webp & zixiao_cypress_r.webp — Two DISTINCT, non-mirrored pure Wudang cypress
                                foliage clusters (zero embedded eaves or stone walls).
"""
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "real_v7" / "zixiao_diorama"
OUT_DIR.mkdir(parents=True, exist_ok=True)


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

    # 1. Remove the small standing tourist in the central doorway + tiny shoe shadow in left small door
    #    Stop cleanly at y=934 (top of granite threshold) so the level stone sill stays 100% unbroken!
    retouched = bgr.copy()
    door_mask = np.zeros((h, w), dtype=np.uint8)
    cv2.rectangle(door_mask, (782, 795), (868, 936), 255, -1)
    left_strip = bgr[795:936, 725:782].astype(np.float32)
    right_strip = bgr[795:936, 868:896].astype(np.float32)
    fill_l = cv2.resize(left_strip, (86, 141), interpolation=cv2.INTER_LINEAR)
    fill_r = cv2.resize(right_strip, (86, 141), interpolation=cv2.INTER_LINEAR)
    ramp = np.linspace(0.0, 1.0, 86, dtype=np.float32)[None, :, None]
    fill_patch = (fill_l * (1.0 - 0.42 * ramp) + fill_r * (0.42 * ramp)) * np.linspace(0.95, 0.78, 141, dtype=np.float32)[:, None, None]
    retouched[795:936, 782:868] = np.clip(fill_patch, 0, 255).astype(np.uint8)
    # Cleanly patch the tiny pants leg over the granite threshold sill (y=934..968) using adjacent clean granite sill!
    sill_mask = np.zeros((h, w), dtype=np.uint8)
    cv2.rectangle(sill_mask, (792, 934), (860, 968), 255, -1)
    sill_donor = bgr[934:968, 722:790]
    retouched[934:968, 792:860] = sill_donor
    # Darken the small shadowed side-door opening at left (x=285..356, y=825..950)
    side_mask = np.zeros((h, w), dtype=np.uint8)
    cv2.rectangle(side_mask, (286, 825), (356, 948), 255, -1)
    retouched[825:948, 286:356] = (retouched[825:948, 286:356].astype(np.float32) * 0.25).astype(np.uint8)
    comb_mask = np.maximum(np.maximum(door_mask, sill_mask), side_mask)
    feathered_mask = cv2.GaussianBlur(comb_mask.astype(np.float32) / 255.0, (11, 11), 2.4)[..., None]
    bgr = np.clip(
        bgr.astype(np.float32) * (1.0 - feathered_mask) + retouched.astype(np.float32) * feathered_mask,
        0, 255
    ).astype(np.uint8)

    # 2. Architectural Homography Rectification (0.00-deg dead horizontal eaves, plaques & sill!)
    # Exact plumb-line corners of the two central timber jambs flanking the main doorway
    src_pts = np.float32([
        [506, 614],
        [1078, 598],
        [1125, 906],
        [490, 926]
    ])
    # Canvas 1760 x 1100 with +68px top headroom (y landmarks shifted +68px vs earlier grid):
    #   Upper flying eave tips:  y ≈ 72..220
    #   Upper dougong & 紫霄殿:  y ≈ 235..445
    #   Lower eave tiles:        y ≈ 415..510
    #   Three black-gold plaques: y ≈ 556..672  (100% UNTOUCHED!)
    #   Blue-gold frieze band:   y ≈ 674..716
    #   Stone railing finials:   left (x=280..376, y=682..1050), right (x=1348..1444, y=680..1050)
    #   Cinnabar lattice doors:  y ≈ 718..1000
    #   Level granite sill base: y ≈ 1000..1038
    CW, CH = 1760, 1080
    dst_pts = np.float32([
        [575, 668],
        [1185, 668],
        [1185, 984],
        [575, 984]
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

    # 3. Surgical Removal of BOTH Foreground Wide-Angle Stone Staircase Railings (strictly BELOW plaques y >= 682!)
    work = rect.astype(np.float32)
    yy_px, xx_px = np.mgrid[0:CH, 0:CW]

    # Pure Ming carved cinnabar lattice door donor (right-center closed double doors x=980..1136, y=706..1048)
    Y_DOOR0, Y_DOOR1 = 706, 1048
    door_h = Y_DOOR1 - Y_DOOR0  # 342px
    pure_door = rect[Y_DOOR0:Y_DOOR1, 980:1136].astype(np.float32)  # (342, 156, 3)
    tile_flip = pure_door[:, ::-1, :]
    pd_w = pure_door.shape[1]  # 156
    outer_wall_col = np.array([34.0, 44.0, 114.0], dtype=np.float32)

    # Left outer lattice bay (x = 0..384, y = 706..1048)
    left_fill = np.zeros((door_h, 384, 3), dtype=np.float32)
    left_fill[:, 384 - pd_w:384] = tile_flip
    left_fill[:, 384 - 2 * pd_w:384 - pd_w] = pure_door
    rem_l = 384 - 2 * pd_w  # 72px
    left_fill[:, 0:rem_l] = tile_flip[:, -rem_l:]
    lx_arr = np.linspace(0.0, 1.0, 384, dtype=np.float32)[None, :, None]
    l_shade = 0.54 + 0.46 * smoothstep_np(0.18, 0.96, lx_arr)
    left_fill = left_fill * l_shade + outer_wall_col * (1.0 - smoothstep_np(0.08, 0.42, lx_arr)) * 0.24

    # Right outer lattice bay (x = 1344..1760, y = 706..1048)
    r_span = CW - 1344  # 416px
    right_fill = np.zeros((door_h, r_span, 3), dtype=np.float32)
    right_fill[:, 0:pd_w] = pure_door
    right_fill[:, pd_w:2 * pd_w] = tile_flip
    rem_r = r_span - 2 * pd_w  # 104px
    right_fill[:, 2 * pd_w:r_span] = pure_door[:, 0:rem_r]
    rx_arr = np.linspace(0.0, 1.0, r_span, dtype=np.float32)[None, :, None]
    r_shade = 0.52 + 0.48 * (1.0 - smoothstep_np(0.04, 0.82, rx_arr))
    right_fill = right_fill * r_shade + outer_wall_col * smoothstep_np(0.56, 0.92, rx_arr) * 0.24

    # Replace ONLY the two tiny stone finial tips poking into the red lintel/frieze band (y = 682..724)
    # strictly BELOW the black-gold plaques (which end cleanly at y = 670)!
    frieze_l_donor = rect[680:726, 392:492].astype(np.float32)  # 46 x 100
    frieze_r_donor = rect[680:726, 1242:1342].astype(np.float32)
    fm_l = np.zeros((46, 100), dtype=np.float32)
    fm_l[4:46, 8:92] = 1.0
    fm_l = cv2.GaussianBlur(fm_l, (13, 13), 3.2)[..., None]
    work[680:726, 282:382] = work[680:726, 282:382] * (1.0 - fm_l) + frieze_l_donor * fm_l
    work[680:726, 1348:1448] = work[680:726, 1348:1448] * (1.0 - fm_l) + frieze_r_donor * fm_l

    # Blend the left & right reconstructed lattice bays strictly for y >= 710 (ZERO overlap with plaques!)
    l_mask = np.zeros((CH, CW), dtype=np.float32)
    l_mask[714:Y_DOOR1, 0:376] = 1.0
    l_mask = cv2.GaussianBlur(l_mask, (17, 17), 4.0) * smoothstep_np(708.0, 726.0, yy_px)
    work[Y_DOOR0:Y_DOOR1, 0:384] = (
        work[Y_DOOR0:Y_DOOR1, 0:384] * (1.0 - l_mask[Y_DOOR0:Y_DOOR1, 0:384, None])
        + left_fill * l_mask[Y_DOOR0:Y_DOOR1, 0:384, None]
    )

    r_mask = np.zeros((CH, CW), dtype=np.float32)
    r_mask[714:Y_DOOR1, 1352:CW] = 1.0
    r_mask = cv2.GaussianBlur(r_mask, (17, 17), 4.0) * smoothstep_np(708.0, 726.0, yy_px)
    work[Y_DOOR0:Y_DOOR1, 1344:CW] = (
        work[Y_DOOR0:Y_DOOR1, 1344:CW] * (1.0 - r_mask[Y_DOOR0:Y_DOOR1, 1344:CW, None])
        + right_fill * r_mask[Y_DOOR0:Y_DOOR1, 1344:CW, None]
    )

    # Mark valid reconstructed facade interior cleanly
    valid_ext = valid_warp.copy()
    valid_ext[Y_DOOR0:Y_DOOR1, 96:1664] = 255

    # Crop right at the dead-level granite palace threshold sill (y = 0..1046)
    crop_bgr = np.clip(work[0:1046, 0:CW], 0, 255).astype(np.uint8)
    valid_crop = valid_ext[0:1046, 0:CW]
    ch, cw = crop_bgr.shape[:2]  # 1046 x 1760

    # 4. Precision Blue-Sky & Upper-Right Background Tree Removal
    hsv = cv2.cvtColor(crop_bgr, cv2.COLOR_BGR2HSV)
    H, S, V = hsv[:, :, 0], hsv[:, :, 1], hsv[:, :, 2]
    B = crop_bgr[:, :, 0].astype(np.int16)
    G = crop_bgr[:, :, 1].astype(np.int16)
    R = crop_bgr[:, :, 2].astype(np.int16)

    sky_cand = (
        (H >= 92) & (H <= 128) &
        (S >= 65) & (V >= 110) &
        ((B - R) >= 38) & ((B - G) >= 12)
    ).astype(np.uint8)
    sky_soft = (
        (H >= 90) & (H <= 130) &
        (S >= 40) & (V >= 132) &
        ((B - R) >= 25)
    ).astype(np.uint8)
    sky_soft[int(ch * 0.48):, :] = 0
    sky_union = np.maximum(sky_cand, sky_soft)
    sky_union[valid_crop < 128] = 1

    _, labels = cv2.connectedComponents(sky_union, connectivity=8)
    border_labels = set()
    border_labels.update(labels[0, :].tolist())
    border_labels.update(labels[0:int(ch * 0.42), 0].tolist())
    border_labels.update(labels[0:int(ch * 0.36), cw - 1].tolist())
    border_labels.discard(0)
    is_sky = np.isin(labels, list(border_labels)).astype(np.uint8)

    # Surgically clean upper-right background tree & twigs behind the soaring right flying eave
    yy_c, xx_c = np.mgrid[0:ch, 0:cw]
    # Upper right roof eave climbs from (1380, 212) to tip (1742, 86)
    above_right_eave = (
        (xx_c > 1300) & (yy_c < 236) &
        (yy_c < (234 - (xx_c - 1300) * 0.34))
    )
    # Green/yellow-olive tree foliage tucked behind right eaves (note: glazed tiles are teal B >= G-8, foliage has G > B + 14)
    right_foliage = (
        (xx_c > 1470) & (yy_c < 410) &
        ((G - B) > 14) & ((G - R) > 0) & (V < 175)
    )
    # Wispy sunlit brown-olive tree tips right above right dragon corner (x > 1480, y < 180)
    right_twigs = (
        (xx_c > 1480) & (yy_c < 190) &
        (yy_c < (186 - (xx_c - 1480) * 0.35))
    )
    is_sky[above_right_eave | right_foliage | right_twigs] = 1
    tree_holes = np.zeros_like(is_sky)
    tree_holes[0:425, 1320:cw] = sky_cand[0:425, 1320:cw]
    is_sky = np.maximum(is_sky, tree_holes)

    # Left hillside pocket between upper & lower eaves
    left_hill_pocket = (
        (xx_c < 275) & (yy_c < 425) & (yy_c > 250) &
        ((G - R) > 4) & (V < 168) & (xx_c < 265 - (yy_c - 250) * 0.45)
    )
    is_sky[left_hill_pocket] = 1

    fg = (1 - is_sky).astype(np.uint8)
    fg[valid_crop < 128] = 0
    fg_n, fg_lbl, fg_stats, _ = cv2.connectedComponentsWithStats(fg, connectivity=8)
    for lid in range(1, fg_n):
        area = fg_stats[lid, cv2.CC_STAT_AREA]
        cx_cc = fg_stats[lid, cv2.CC_STAT_LEFT]
        cy_cc = fg_stats[lid, cv2.CC_STAT_TOP]
        # Aggressively clear stray floating foliage dots in upper-right sky pocket
        if area < 95 or (cx_cc > 1280 and cy_cc < 420 and area < 650):
            fg[fg_lbl == lid] = 0

    fg_eroded = cv2.erode(fg, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)), iterations=1)
    alpha = cv2.GaussianBlur(fg_eroded.astype(np.float32), (3, 3), 0.85)
    interior_solid = cv2.erode(fg, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)), iterations=1)
    alpha = np.where(interior_solid > 0, 1.0, alpha)

    rgb = cv2.cvtColor(crop_bgr, cv2.COLOR_BGR2RGB).astype(np.float32)
    edge_band = (alpha > 0.02) & (alpha < 0.98)
    b_excess = np.clip(rgb[:, :, 2] - np.maximum(rgb[:, :, 0], rgb[:, :, 1]), 0.0, 255.0)
    rgb[:, :, 2] = np.where(edge_band, rgb[:, :, 2] - b_excess * 0.85, rgb[:, :, 2])
    rgb = np.where(edge_band[..., None], rgb * 0.91, rgb)

    # Compute raw luminance BEFORE sanctuary candle glow for accurate depth map doorway detection!
    raw_lum = rgb[:, :, 0] * 0.299 + rgb[:, :, 1] * 0.587 + rgb[:, :, 2] * 0.114

    # 5. Crisp Ground Contact Grounding + Clean Outer Wing Taper (below eaves)
    yy_n = np.linspace(0.0, 1.0, ch, dtype=np.float32)[:, None]
    xx_n = np.linspace(0.0, 1.0, cw, dtype=np.float32)[None, :]
    bot_fade = smoothstep_np(1.0, 0.974, yy_n)
    base_ao = 0.70 + 0.30 * smoothstep_np(1.0, 0.942, yy_n)
    rgb *= base_ao[..., None]

    # Keep lower Ming lattice walls 100% solid out under both eaves (ZERO ghostly side fog gaps!)
    wing_l = smoothstep_np(0.012, 0.036, xx_n)
    wing_r = smoothstep_np(0.988, 0.964, xx_n)
    below_eave = smoothstep_np(0.64, 0.70, yy_n)
    side_mask = 1.0 - below_eave * (1.0 - wing_l * wing_r)
    alpha = np.clip(alpha * bot_fade * side_mask, 0.0, 1.0)
    # Deepen outer far-edge eaves shadow subtly for weighty architectural grounding
    outer_shade = 0.76 + 0.24 * (smoothstep_np(0.015, 0.11, xx_n) * smoothstep_np(0.985, 0.89, xx_n))
    rgb *= (1.0 - below_eave * (1.0 - outer_shade))[..., None]

    # 6. Harmonized Song-Celadon Morning Color Grade + Deep Mysterious Inner Sanctuary Shadow
    lum3 = raw_lum[..., None]
    rgb = rgb * 0.93 + lum3 * 0.07
    rgb[:, :, 0] = np.clip(rgb[:, :, 0] * 0.985 + 2.0, 0, 255)
    rgb[:, :, 1] = np.clip(rgb[:, :, 1] * 1.005 + 1.5, 0, 255)
    rgb[:, :, 2] = np.clip(rgb[:, :, 2] * 0.980 + 2.5, 0, 255)

    # Keep central sanctuary interior deep lacquer-obsidian with only a restrained distant warm altar hint
    dx_door = (xx_c - 882.0) / 68.0
    dy_door = (yy_c - 905.0) / 88.0
    door_core = np.exp(-(dx_door * dx_door + dy_door * dy_door) * 1.35)
    dark_interior = smoothstep_np(68.0, 18.0, raw_lum)
    rgb *= (1.0 - door_core * dark_interior * 0.42)[..., None]
    dx_shrine = (xx_c - 882.0) / 30.0
    dy_shrine = (yy_c - 890.0) / 42.0
    shrine_glint = np.exp(-(dx_shrine * dx_shrine + dy_shrine * dy_shrine) * 1.8) * dark_interior
    rgb[:, :, 0] = np.clip(rgb[:, :, 0] + shrine_glint * 22.0, 0, 255)
    rgb[:, :, 1] = np.clip(rgb[:, :, 1] + shrine_glint * 12.0, 0, 255)
    rgb[:, :, 2] = np.clip(rgb[:, :, 2] + shrine_glint * 4.0, 0, 255)

    rgba = np.dstack([rgb.astype(np.uint8), np.round(alpha * 255.0).astype(np.uint8)])
    out_w, out_h = 1600, 950
    img = Image.fromarray(rgba, mode="RGBA").resize((out_w, out_h), Image.Resampling.LANCZOS)
    out_path = OUT_DIR / "zixiao_hall_cutout.webp"
    img.save(out_path, format="WEBP", quality=92, method=6)
    print(f"Wrote {out_path} ({out_path.stat().st_size // 1024} KB)")

    # 7. Accurate Pixel-Aligned 2.5D Architectural Depth Map (aligned to shifted +68px canvas!)
    depth = np.full((ch, cw), 0.42, dtype=np.float32)  # base timber lattice wall plane

    # Protruding timber doorway columns (black couplet boards at x ≈ 575, 1185)
    for col_x in [575.0, 1185.0]:
        col_m = np.exp(-((xx_c - col_x) / 24.0) ** 2) * smoothstep_np(675.0, 715.0, yy_c)
        depth = np.maximum(depth, 0.42 + 0.14 * col_m)

    # Three hanging imperial black-gold plaques (y = 556..672) protruding proudly forward of the wall!
    for px0, px1, py0, py1 in [(180, 505, 570, 672), (705, 1055, 554, 668), (1255, 1595, 568, 670)]:
        pm = (
            smoothstep_np(px0 - 12.0, px0 + 12.0, xx_c) * smoothstep_np(px1 + 12.0, px1 - 12.0, xx_c) *
            smoothstep_np(py0 - 12.0, py0 + 12.0, yy_c) * smoothstep_np(py1 + 12.0, py1 - 12.0, yy_c)
        )
        depth = np.maximum(depth, 0.42 + 0.24 * pm)

    # Lower overhanging peacock-blue glazed eave & bracket shadow (y = 405..556)
    lower_eave = smoothstep_np(562.0, 495.0, yy_c) * smoothstep_np(385.0, 435.0, yy_c)
    depth = np.maximum(depth, 0.42 + 0.44 * lower_eave)

    # Upper story red wall & polychrome dougong brackets (y = 225..415)
    upper_story = smoothstep_np(420.0, 375.0, yy_c) * smoothstep_np(215.0, 265.0, yy_c)
    depth = np.maximum(depth, 0.42 + 0.36 * upper_story)

    # Proud overhanging blue vertical '紫霄殿' plaque (x = 842..930, y = 248..455)
    vplaque = (
        smoothstep_np(828.0, 848.0, xx_c) * smoothstep_np(946.0, 924.0, xx_c) *
        smoothstep_np(235.0, 260.0, yy_c) * smoothstep_np(465.0, 442.0, yy_c)
    )
    depth = np.maximum(depth, 0.42 + 0.50 * vplaque)

    # Upper soaring double-eave roof & upturned flying corners (y = 0..255)
    upper_eave = smoothstep_np(275.0, 200.0, yy_c)
    depth = np.maximum(depth, 0.42 + 0.56 * upper_eave)

    # Carve deep recessed open sanctuary doorways AFTER protruding layers so they genuinely recede inward!
    door_rec = (
        smoothstep_np(768.0, 800.0, xx_c) * smoothstep_np(992.0, 960.0, xx_c) *
        smoothstep_np(712.0, 742.0, yy_c) * smoothstep_np(1022.0, 995.0, yy_c) *
        smoothstep_np(92.0, 28.0, raw_lum)
    )
    depth = depth * (1.0 - door_rec) + 0.04 * door_rec

    for bx0, bx1 in [(595, 700), (1255, 1345)]:
        side_rec = (
            smoothstep_np(bx0 - 14.0, bx0 + 10.0, xx_c) * smoothstep_np(bx1 + 14.0, bx1 - 10.0, xx_c) *
            smoothstep_np(715.0, 745.0, yy_c) * smoothstep_np(1020.0, 990.0, yy_c) *
            smoothstep_np(68.0, 20.0, raw_lum)
        )
        depth = depth * (1.0 - side_rec) + 0.14 * side_rec

    depth = cv2.GaussianBlur(depth, (29, 29), 8.5)
    depth = np.clip(depth, 0.0, 1.0)
    depth_u8 = np.round(depth * 255.0).astype(np.uint8)
    depth_img = Image.fromarray(depth_u8, mode="L").resize((512, 304), Image.Resampling.BILINEAR)
    depth_path = OUT_DIR / "zixiao_hall_depth.webp"
    depth_img.save(depth_path, format="WEBP", quality=90, method=6)
    print(f"Wrote {depth_path} ({depth_path.stat().st_size} bytes)")
    return img, depth_img


def build_zhanqi_peak():
    """Seamless panoramic 2048x560 展旗峰 ridge with ZERO wrapped sky seams for 110° curved arc."""
    src = ROOT / "public" / "real_v7" / "official" / "zixiao_taichi_dawn.jpg"
    bgr = cv2.imread(str(src), cv2.IMREAD_COLOR)
    assert bgr is not None, f"Missing {src}"
    h, w = bgr.shape[:2]  # 1037 x 1920

    # Rows 0..222 are pure Zhanqi Peak cliffs + ridge; rows 152..222 are 100% pure dense pine forest across ALL x!
    pure_top = bgr[0:222, 0:w].copy()
    forest_band = bgr[154:222, 0:w].copy()  # 68px x 1920px: ZERO sky pixels anywhere!
    # Smoothly horizontally mirror-extend forest_band to tile lower foothills seamlessly with ZERO hard cut
    forest_flip = forest_band[:, ::-1, :].copy()
    # Cross-fade a shifted copy cleanly across the seam so ZERO vertical line can ever appear!
    def make_seamless_forest(band, shift):
        rolled = np.roll(band, shift, axis=1).astype(np.float32)
        # Hide the roll seam at x = shift with a wide 180px blend from the flipped band
        xx = np.arange(w, dtype=np.float32)
        dist = np.minimum(np.abs(xx - shift), w - np.abs(xx - shift))
        seam_m = smoothstep_np(0.0, 140.0, dist)[None, :, None]
        return np.clip(rolled * seam_m + forest_flip.astype(np.float32) * (1.0 - seam_m), 0, 255)

    band_1 = cv2.resize(forest_flip, (w, 118), interpolation=cv2.INTER_LINEAR).astype(np.float32)
    band_2 = cv2.resize(make_seamless_forest(forest_band, 520).astype(np.uint8), (w, 126), interpolation=cv2.INTER_LINEAR).astype(np.float32)
    band_3 = cv2.resize(make_seamless_forest(forest_flip, 940).astype(np.uint8), (w, 134), interpolation=cv2.INTER_LINEAR).astype(np.float32)

    ch = 500
    canvas = np.zeros((ch, w, 3), dtype=np.float32)
    canvas[0:222] = pure_top.astype(np.float32)

    def blend_strip(dst, strip, y0, overlap=36, darken=1.0):
        sh = strip.shape[0]
        s_f = strip * darken
        y1 = min(dst.shape[0], y0 + sh)
        usable = y1 - y0
        if usable <= 0:
            return
        ov = min(overlap, usable)
        ramp = np.linspace(0.0, 1.0, ov, dtype=np.float32)[:, None, None]
        dst[y0:y0 + ov] = dst[y0:y0 + ov] * (1.0 - ramp) + s_f[0:ov] * ramp
        if usable > ov:
            dst[y0 + ov:y1] = s_f[ov:usable]

    blend_strip(canvas, band_1, 186, overlap=36, darken=0.95)
    blend_strip(canvas, band_2, 272, overlap=36, darken=0.88)
    blend_strip(canvas, band_3, 366, overlap=36, darken=0.82)

    # Sky mask strictly on pure_top (y < 222)
    hsv = cv2.cvtColor(pure_top, cv2.COLOR_BGR2HSV)
    H, S, V = hsv[:, :, 0], hsv[:, :, 1], hsv[:, :, 2]
    B = pure_top[:, :, 0].astype(np.int16)
    G = pure_top[:, :, 1].astype(np.int16)
    R = pure_top[:, :, 2].astype(np.int16)
    sky_cand = (
        (H >= 92) & (H <= 130) &
        (S >= 56) & (V >= 66) &
        ((B - R) >= 22) & ((B - G) >= 7)
    ).astype(np.uint8)
    _, labels = cv2.connectedComponents(sky_cand, connectivity=8)
    top_labels = set(labels[0, :].tolist())
    top_labels.discard(0)
    is_sky_top = np.isin(labels, list(top_labels)).astype(np.uint8)

    fg = np.ones((ch, w), dtype=np.uint8)
    fg[0:222] = 1 - is_sky_top
    fg_eroded = cv2.erode(fg, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)), iterations=1)
    alpha = cv2.GaussianBlur(fg_eroded.astype(np.float32), (5, 5), 1.4)

    rgb = canvas[:, :, ::-1].copy()
    ridge_band = (alpha > 0.02) & (alpha < 0.98)
    b_ex = np.clip(rgb[:, :, 2] - np.maximum(rgb[:, :, 0], rgb[:, :, 1]), 0.0, 255.0)
    rgb[:, :, 2] = np.where(ridge_band, rgb[:, :, 2] - b_ex * 0.78, rgb[:, :, 2])

    lum = (rgb[:, :, 0] * 0.299 + rgb[:, :, 1] * 0.587 + rgb[:, :, 2] * 0.114)[..., None]
    rgb = rgb * 0.62 + lum * 0.38
    aerial_tint = np.array([0.74, 0.88, 1.01], dtype=np.float32)[None, None, :]
    rgb = rgb * aerial_tint + np.array([40.0, 56.0, 72.0], dtype=np.float32)[None, None, :] * 0.42

    yy = np.linspace(0.0, 1.0, ch, dtype=np.float32)[:, None]
    xx = np.linspace(0.0, 1.0, w, dtype=np.float32)[None, :]
    mist_lift = smoothstep_np(0.46, 0.96, yy)[..., None]
    mist_col = np.array([186.0, 206.0, 220.0], dtype=np.float32)[None, None, :]
    rgb = rgb * (1.0 - mist_lift * 0.68) + mist_col * (mist_lift * 0.68)
    rgb = np.clip(rgb, 0, 255)

    bot_fade = smoothstep_np(1.0, 0.66, yy)
    side_fade = smoothstep_np(0.0, 0.11, xx) * smoothstep_np(1.0, 0.89, xx)
    alpha = np.clip(alpha * bot_fade * side_fade, 0.0, 1.0)

    rgba = np.dstack([rgb.astype(np.uint8), np.round(alpha * 255.0).astype(np.uint8)])
    img = Image.fromarray(rgba, mode="RGBA").resize((2048, 560), Image.Resampling.LANCZOS)
    out_path = OUT_DIR / "zixiao_zhanqi_peak.webp"
    img.save(out_path, format="WEBP", quality=88, method=6)
    print(f"Wrote {out_path} ({out_path.stat().st_size // 1024} KB)")
    return img


def _extract_pure_foliage_cutout(bgr_crop, side="right"):
    """Extract 100% pure organic pine/cypress foliage + trunks (ZERO stone walls, ZERO stray eaves)."""
    ch, cw = bgr_crop.shape[:2]
    hsv = cv2.cvtColor(bgr_crop, cv2.COLOR_BGR2HSV)
    H, S, V = hsv[:, :, 0], hsv[:, :, 1], hsv[:, :, 2]
    B = bgr_crop[:, :, 0].astype(np.int16)
    G = bgr_crop[:, :, 1].astype(np.int16)
    R = bgr_crop[:, :, 2].astype(np.int16)
    lum = 0.114 * B + 0.587 * G + 0.299 * R

    is_sky = ((lum > 168) & (S < 50)) | (((B - R) > 20) & (lum > 130))
    yy = np.linspace(0.0, 1.0, ch, dtype=np.float32)[:, None]
    xx = np.linspace(0.0, 1.0, cw, dtype=np.float32)[None, :]
    grey_stone = (S < 30) & (lum > 88) & (yy > 0.65)
    fg = (~(is_sky | grey_stone)).astype(np.uint8)
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)))
    alpha = cv2.GaussianBlur(fg.astype(np.float32), (5, 5), 1.4)

    if side == "right":
        inner_fade = smoothstep_np(0.05, 0.35, xx)
        outer_fade = smoothstep_np(1.0, 0.84, xx)
        crown_center = 0.60
    else:
        inner_fade = smoothstep_np(0.95, 0.65, xx)
        outer_fade = smoothstep_np(0.0, 0.16, xx)
        crown_center = 0.40

    top_arch = 0.04 + 0.16 * np.abs(xx - crown_center)
    top_fade = smoothstep_np(top_arch, top_arch + 0.16, yy)
    bot_fade = smoothstep_np(1.0, 0.78, yy)
    alpha = np.clip(alpha * inner_fade * outer_fade * top_fade * bot_fade, 0.0, 1.0)

    rgb = cv2.cvtColor(bgr_crop, cv2.COLOR_BGR2RGB).astype(np.float32)
    edge_band = (alpha > 0.02) & (alpha < 0.92)
    rgb = np.where(edge_band[..., None], rgb * 0.78, rgb)
    lum3 = (rgb[:, :, 0] * 0.299 + rgb[:, :, 1] * 0.587 + rgb[:, :, 2] * 0.114)[..., None]
    rgb = rgb * 0.84 + lum3 * 0.16
    rgb[:, :, 0] *= 0.76
    rgb[:, :, 1] *= 0.88
    rgb[:, :, 2] *= 0.85
    rgb = np.clip(rgb, 0, 255)

    rgba = np.dstack([rgb.astype(np.uint8), np.round(alpha * 255.0).astype(np.uint8)])
    return Image.fromarray(rgba, mode="RGBA").resize((520, 860), Image.Resampling.LANCZOS)


def build_cypress_cutouts():
    """Extract TWO DISTINCT, non-mirrored pure ancient Wudang cypress clusters (zero stray eaves/walls!)."""
    src_b = ROOT / "public" / "gallery_real" / "zixiao_2025_b.jpg"
    bgr_b = cv2.imread(str(src_b), cv2.IMREAD_COLOR)
    assert bgr_b is not None, f"Missing {src_b}"

    # LEFT cluster: x=290..660, y=0..650 — 100% pure foliage & cypress trunks (clears left red-hall eave at x<280!)
    crop_l = bgr_b[0:650, 290:660].copy()
    # RIGHT cluster: x=1015..1455, y=0..705 — 100% pure towering cypress trunks & evergreen needles
    crop_r = bgr_b[0:705, 1015:1455].copy()

    img_l = _extract_pure_foliage_cutout(crop_l, side="left")
    img_r = _extract_pure_foliage_cutout(crop_r, side="right")

    out_l = OUT_DIR / "zixiao_cypress_l.webp"
    out_r = OUT_DIR / "zixiao_cypress_r.webp"
    img_l.save(out_l, format="WEBP", quality=86, method=6)
    img_r.save(out_r, format="WEBP", quality=86, method=6)
    print(f"Wrote {out_l} ({out_l.stat().st_size // 1024} KB) & {out_r} ({out_r.stat().st_size // 1024} KB)")
    return img_l, img_r


def build_preview_sheet(hall_img, depth_img, peak_img, cyp_l, cyp_r):
    scratch = Path("/root/.gemini/antigravity/brain/d50d3be7-04dc-46e8-a2b3-e7a4a8222942/scratch")
    scratch.mkdir(parents=True, exist_ok=True)
    W, H = 1600, 960
    bg = Image.new("RGBA", (W, H), (192, 212, 226, 255))
    bg.alpha_composite(peak_img.resize((W, 440), Image.Resampling.LANCZOS), (0, 20))
    mist = np.zeros((H, W, 4), dtype=np.uint8)
    yy = np.linspace(0, 1, H)[:, None]
    m_alpha = np.exp(-((yy - 0.36) / 0.13) ** 2) * 115
    mist[:, :, 0:3] = [214, 228, 238]
    mist[:, :, 3] = m_alpha.astype(np.uint8)
    bg.alpha_composite(Image.fromarray(mist, "RGBA"))
    bg.alpha_composite(cyp_l.resize((380, 630), Image.Resampling.LANCZOS), (-10, 240))
    bg.alpha_composite(cyp_r.resize((380, 630), Image.Resampling.LANCZOS), (W - 370, 240))
    h_res = hall_img.resize((1160, 688), Image.Resampling.LANCZOS)
    bg.alpha_composite(h_res, ((W - 1160) // 2, 246))
    out = scratch / "zixiao_v2_layers_preview.jpg"
    bg.convert("RGB").save(out, quality=90)
    depth_img.convert("RGB").save(scratch / "zixiao_v2_depth_preview.jpg", quality=90)
    print(f"Wrote previews {out}")


if __name__ == "__main__":
    hall, depth = build_hall_cutout_and_depth()
    peak = build_zhanqi_peak()
    cyp_l, cyp_r = build_cypress_cutouts()
    build_preview_sheet(hall, depth, peak, cyp_l, cyp_r)
