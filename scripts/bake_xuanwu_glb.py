#!/usr/bin/env python3
"""
Bake monumental sculpted 3D Xuanwu Tortoise & Serpent Climax Sculpture (V2 Art-Director Polish)
(武当护山图腾 · 玄武龟蛇 · 水火既济) -> public/models/wudang_xuanwu.glb.

Ming Yongle Imperial Gilded-Bronze Xuanwu aesthetics:
  - Tortoise_Carapace: High-domed shell with true 3D beveled Voronoi hexagonal scutes
    (5 vertebral + 8 costal + 24 marginal rim plates) + concentric growth rings + golden bevel ridges.
  - Tortoise_Body_Head: Fierce ancient armored dragon-tortoise head (龙首玄龟) with deep-set
    browed eyes, swept horns, cheek mane, muscular plated neck, 4 powerful clawed legs perched
    PROUDLY atop the cloud billows, and spined intertwining tail.
  - Serpent_Coil: Sinuous double-S celestial Heavenly Serpent (腾蛇) physically coiling around
    the carapace with bold 3D diamond scale relief, tall serrated dorsal bronze spine fins,
    ventral belly armor ribs, and fierce crested horned dragon-serpent head locked face-to-face!
  - Cloud_Throne: Sculpted imperial Ming Ruyi cloud-scrolls (如意祥云) with curled spiral whorls.
"""
import math
import sys
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

from wudang_sculpt_lib import (
    smin,
    smax,
    sd_sphere,
    sd_ellipsoid,
    sd_rotated_ellipsoid,
    sd_capsule,
    sd_round_cone,
    sd_torus,
    smoothstep,
    catmull_rom_chain,
    sample_curve_arclength,
    extract_surface_nets,
    make_swept_tube,
    make_uv_sphere,
    merge_meshes,
    srgb_to_linear,
    write_glb,
)


COL_XUAN_DEEP   = np.array([0.10, 0.12, 0.17], dtype=np.float32)
COL_XUAN_MID    = np.array([0.22, 0.26, 0.33], dtype=np.float32)
COL_BRONZE_WARM = np.array([0.48, 0.42, 0.34], dtype=np.float32)
COL_GOLD_RIDGE  = np.array([0.92, 0.76, 0.42], dtype=np.float32)
COL_SERP_DARK   = np.array([0.11, 0.16, 0.21], dtype=np.float32)
COL_SERP_JADE   = np.array([0.26, 0.36, 0.39], dtype=np.float32)
COL_CLOUD_DARK  = np.array([0.21, 0.25, 0.32], dtype=np.float32)
COL_CLOUD_GOLD  = np.array([0.82, 0.74, 0.62], dtype=np.float32)


def mix_col(c1, c2, t):
    t = np.clip(t, 0.0, 1.0)[..., None]
    return c1 * (1.0 - t) + c2 * t


# ==============================================================================
# 1. TORTOISE CARAPACE WITH TRUE 3D BEVELED HEXAGONAL SCUTES (龟甲洛书十三板)
# ==============================================================================

SCUTE_CENTERS_2D = np.array([
    [-0.76,  0.00], [-0.38,  0.00], [ 0.00,  0.00], [ 0.38,  0.00], [ 0.76,  0.00],
    [-0.57,  0.52], [-0.19,  0.56], [ 0.19,  0.56], [ 0.57,  0.52],
    [-0.57, -0.52], [-0.19, -0.56], [ 0.19, -0.56], [ 0.57, -0.52],
], dtype=np.float32)

SHELL_RX = 2.48
SHELL_RY = 1.54
SHELL_RZ = 1.88


def compute_scute_voronoi(x, z):
    u = x / (SHELL_RX * 0.92)
    w = z / (SHELL_RZ * 0.92)
    du = u[:, None] - SCUTE_CENTERS_2D[None, :, 0]
    dw = w[:, None] - SCUTE_CENTERS_2D[None, :, 1]
    d2 = (du * 1.05) ** 2 + (dw * 0.98) ** 2
    part = np.partition(d2, 1, axis=1)
    f1 = np.sqrt(part[:, 0] + 1e-8)
    f2 = np.sqrt(part[:, 1] + 1e-8)
    return f1, f2 - f1


def tortoise_carapace_sdf(p):
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    qc = np.stack([x, y - 0.28, z], axis=-1)
    d_dome = sd_ellipsoid(qc, (0.0, 0.0, 0.0), (SHELL_RX, SHELL_RY, SHELL_RZ))
    d_shell = smax(d_dome, -(y - 0.24), 0.14)

    r_ell = np.sqrt((x / (SHELL_RX * 1.06)) ** 2 + (z / (SHELL_RZ * 1.06)) ** 2 + 1e-12)
    ang = np.arctan2(z, x)
    rim_scallop = 0.055 * np.abs(np.cos(ang * 12.0))
    d_rim_ring = np.sqrt(((r_ell - 0.98) * 2.15) ** 2 + ((y - 0.32 - rim_scallop * 0.5) * 1.15) ** 2 + 1e-12) - (0.20 + rim_scallop)
    d_shell = smin(d_shell, d_rim_ring, 0.14)

    d_plastron = sd_ellipsoid(p, (0.0, 0.12, 0.0), (SHELL_RX * 0.86, 0.32, SHELL_RZ * 0.82))
    d_shell = smin(d_shell, d_plastron, 0.12)

    f1, edge_dist = compute_scute_voronoi(x, z)
    dome_mask = smoothstep(0.42, 0.72, y) * (1.0 - smoothstep(0.84, 0.99, r_ell))
    plate_bevel = smoothstep(0.015, 0.095, edge_dist)
    growth_rings = 0.020 * np.sin(f1 * 34.0) * plate_bevel
    spine_keel = 0.105 * np.exp(-((z / 0.24) ** 2)) * smoothstep(0.68, 1.40, y) * (0.65 + 0.35 * plate_bevel)
    scute_relief = (0.120 * plate_bevel - 0.034 * (1.0 - plate_bevel) + growth_rings) * dome_mask + spine_keel

    rim_mask = smoothstep(0.82, 0.96, r_ell) * smoothstep(0.10, 0.34, y) * (1.0 - smoothstep(0.58, 0.82, y))
    rim_grooves = 0.036 * smoothstep(0.15, 0.45, np.abs(np.sin(ang * 12.0))) * rim_mask
    return d_shell - scute_relief - rim_grooves


def carapace_color(verts, normals, ao):
    x, y, z = verts[:, 0], verts[:, 1], verts[:, 2]
    _, edge_dist = compute_scute_voronoi(x, z)
    r_ell = np.sqrt((x / (SHELL_RX * 1.06)) ** 2 + (z / (SHELL_RZ * 1.06)) ** 2 + 1e-12)
    dome_mask = smoothstep(0.40, 0.72, y) * (1.0 - smoothstep(0.85, 0.99, r_ell))

    in_suture = (1.0 - smoothstep(0.01, 0.085, edge_dist)) * dome_mask
    bevel_crest = smoothstep(0.04, 0.10, edge_dist) * (1.0 - smoothstep(0.10, 0.22, edge_dist)) * dome_mask
    spine_crest = np.exp(-((z / 0.28) ** 2)) * smoothstep(0.88, 1.54, y)
    rim_crest = smoothstep(0.86, 1.00, r_ell) * smoothstep(0.24, 0.50, y)

    up_lit = smoothstep(-0.2, 0.9, normals[:, 1])
    c = mix_col(COL_XUAN_DEEP, COL_XUAN_MID, smoothstep(0.16, 0.78, ao))
    c = mix_col(c, COL_BRONZE_WARM, up_lit * 0.44 * (1.0 - in_suture))
    gold_t = np.clip(bevel_crest * 0.78 + spine_crest * 0.72 + rim_crest * 0.52 + np.maximum(normals[:, 1], 0.0) ** 3 * 0.30, 0.0, 1.0)
    c = mix_col(c, COL_GOLD_RIDGE, gold_t * 0.82)
    c = mix_col(c, COL_XUAN_DEEP * 0.52, in_suture * 0.86)
    return srgb_to_linear(np.clip(c, 0.0, 1.0))


def carapace_mask(verts, normals, ao):
    x, y, z = verts[:, 0], verts[:, 1], verts[:, 2]
    _, edge_dist = compute_scute_voronoi(x, z)
    r_ell = np.sqrt((x / (SHELL_RX * 1.06)) ** 2 + (z / (SHELL_RZ * 1.06)) ** 2 + 1e-12)
    dome_mask = smoothstep(0.40, 0.72, y) * (1.0 - smoothstep(0.85, 0.99, r_ell))
    bevel_crest = smoothstep(0.035, 0.095, edge_dist) * (1.0 - smoothstep(0.095, 0.22, edge_dist)) * dome_mask
    spine_crest = np.exp(-((z / 0.30) ** 2)) * smoothstep(0.88, 1.54, y)
    rim_crest = smoothstep(0.88, 1.02, r_ell) * smoothstep(0.22, 0.50, y)
    return np.clip(0.22 + bevel_crest * 0.82 + spine_crest * 0.72 + rim_crest * 0.55, 0.0, 1.0).astype(np.float32)


# ==============================================================================
# 2. FIERCE IMPERIAL DRAGON-TORTOISE HEAD, PLATED NECK, 4 CLAWED LEGS & TAIL
# ==============================================================================

TORTOISE_HEAD_CTR = np.array([-3.32, 2.18, 0.76], dtype=np.float32)
TORTOISE_HEAD_FWD = np.array([0.86, 0.40, 0.31], dtype=np.float32)
TORTOISE_HEAD_FWD /= np.linalg.norm(TORTOISE_HEAD_FWD)
TORTOISE_HEAD_RIGHT = np.cross(TORTOISE_HEAD_FWD, np.array([0.0, 1.0, 0.0], dtype=np.float32))
TORTOISE_HEAD_RIGHT /= np.linalg.norm(TORTOISE_HEAD_RIGHT)
TORTOISE_HEAD_UP = np.cross(TORTOISE_HEAD_RIGHT, TORTOISE_HEAD_FWD)


def tortoise_body_sdf(p):
    x, y, z = p[:, 0], p[:, 1], p[:, 2]

    # --- 1. Muscular Armored S-Neck with Sculpted Dorsal Mane Fins ---
    n_pts = [
        [-1.85, 0.38, 0.06],
        [-2.68, 0.62, 0.24],
        [-3.32, 1.24, 0.48],
        [-3.42, 1.96, 0.68],
    ]
    d_neck = sd_round_cone(p, n_pts[0], n_pts[1], 0.62, 0.49)
    d_neck = smin(d_neck, sd_round_cone(p, n_pts[1], n_pts[2], 0.49, 0.44), 0.14)
    d_neck = smin(d_neck, sd_round_cone(p, n_pts[2], n_pts[3], 0.44, 0.39), 0.14)
    # Sculpted neck armor plate rings!
    neck_rings = 0.042 * np.sin((x * 6.0 + y * 7.2)) * smoothstep(-3.6, -2.0, x) * smoothstep(0.35, 1.85, y)
    d_neck = d_neck - neck_rings
    # Sweeping dragon-mane dorsal spines trailing down back of neck!
    for mx, my, mz, r_m in [(-3.62, 1.92, 0.56, 0.13), (-3.56, 1.56, 0.46, 0.12), (-3.42, 1.20, 0.36, 0.11), (-3.15, 0.86, 0.24, 0.10)]:
        d_neck = smin(d_neck, sd_round_cone(p, (mx + 0.18, my, mz), (mx - 0.32, my - 0.10, mz - 0.10), r_m, 0.028), 0.05)

    # --- 2. Fierce Imperial Ming Dragon-Tortoise Head (龙首霸下 — 24% bolder & angular!) ---
    q = p - TORTOISE_HEAD_CTR[None, :]
    hx = np.sum(q * TORTOISE_HEAD_RIGHT[None, :], axis=-1)
    hy = np.sum(q * TORTOISE_HEAD_UP[None, :], axis=-1)
    hz = np.sum(q * TORTOISE_HEAD_FWD[None, :], axis=-1)
    ph = np.stack([hx, hy, hz], axis=-1)
    phs = np.stack([np.abs(hx), hy, hz], axis=-1)

    # Broad angular imperial bronze dragon skull + longer sculpted muzzle (never round hippo nose!)
    d_skull = sd_ellipsoid(ph, (0.0, 0.10, -0.06), (0.48, 0.38, 0.52))
    d_snout = sd_round_cone(ph, (0.0, 0.06, 0.18), (0.0, 0.04, 0.94), 0.38, 0.24)
    # Crisp carved nasal ridge + flared Ruyi dragon nostrils
    d_nridge = sd_round_cone(ph, (0.0, 0.24, 0.25), (0.0, 0.18, 0.92), 0.12, 0.09)
    d_nostril = sd_ellipsoid(phs, (0.19, 0.15, 0.86), (0.14, 0.12, 0.16))
    # Fierce roaring lower jaw + sculpted dragon goatee beard!
    d_ljaw = sd_rotated_ellipsoid(ph, (0.0, -0.26, 0.42), (0.29, 0.13, 0.48), rx=0.25, ry=0.0, rz=0.0)
    d_chin_mane = sd_round_cone(ph, (0.0, -0.32, 0.34), (0.0, -0.58, -0.10), 0.16, 0.04)
    # Dramatic overhanging heavy imperial dragon brow crests (eyes sit fiercely tucked UNDER brows!)
    d_brow = sd_round_cone(phs, (0.14, 0.34, 0.24), (0.44, 0.36, -0.26), 0.14, 0.105)
    # Bold swept-back branched imperial dragon horns!
    d_horn1 = sd_round_cone(phs, (0.22, 0.34, -0.14), (0.44, 0.68, -0.68), 0.10, 0.054)
    d_horn2 = sd_round_cone(phs, (0.44, 0.68, -0.68), (0.58, 0.92, -1.12), 0.054, 0.022)
    d_horn_fork = sd_round_cone(phs, (0.36, 0.56, -0.48), (0.28, 0.82, -0.42), 0.045, 0.018)
    # Sculpted flaming cheek fins & curved dragon whiskers
    d_cheek = sd_round_cone(phs, (0.38, -0.02, 0.08), (0.64, -0.06, -0.54), 0.13, 0.036)
    d_whisker = sd_round_cone(phs, (0.26, 0.02, 0.78), (0.76, -0.28, 0.34), 0.040, 0.014)
    # Fierce twin bronze fangs!
    d_fang = sd_round_cone(phs, (0.17, -0.04, 0.76), (0.16, -0.26, 0.78), 0.042, 0.012)

    d_head = smin(d_skull, d_snout, 0.14)
    d_head = smin(d_head, d_nridge, 0.06)
    d_head = smin(d_head, d_nostril, 0.06)
    d_head = smin(d_head, d_ljaw, 0.07)
    d_head = smin(d_head, d_chin_mane, 0.05)
    d_head = smin(d_head, d_brow, 0.05)
    d_head = smin(d_head, smin(smin(d_horn1, d_horn2, 0.04), d_horn_fork, 0.03), 0.05)
    d_head = smin(d_head, d_cheek, 0.06)
    d_head = smin(d_head, d_whisker, 0.03)
    d_head = smin(d_head, d_fang, 0.018)

    d_mouth = sd_ellipsoid(ph, (0.0, -0.12, 0.56), (0.24, 0.12, 0.42))
    d_head = smax(d_head, -d_mouth, 0.03)
    # Deep recessed fierce eye sockets underneath heavy overhanging brows
    d_eye_sock = sd_sphere(phs, (0.34, 0.16, 0.24), 0.115)
    d_head = smax(d_head, -d_eye_sock, 0.025)

    d_all = smin(d_neck, d_head, 0.14)

    # --- 3. Four Powerful Armored Legs Planted PROUDLY ON TOP OF the Cloud Throne! ---
    leg_specs = [
        ((-1.42, 0.20,  1.26), (-1.98, -0.10,  1.76), (-2.26, -0.34,  2.02), (-0.75, 0.0,  0.66)),
        ((-1.38, 0.20, -1.24), (-1.92, -0.10, -1.72), (-2.18, -0.34, -1.94), (-0.75, 0.0, -0.66)),
        (( 1.48, 0.18,  1.22), ( 1.94, -0.12,  1.66), ( 2.12, -0.34,  1.90), ( 0.65, 0.0,  0.76)),
        (( 1.44, 0.18, -1.20), ( 1.90, -0.12, -1.62), ( 2.08, -0.34, -1.84), ( 0.65, 0.0, -0.76)),
    ]
    for sh, el, ft, pdir in leg_specs:
        d_l1 = sd_round_cone(p, sh, el, 0.52, 0.40)
        d_l2 = sd_round_cone(p, el, ft, 0.40, 0.34)
        d_paw = sd_ellipsoid(p, (ft[0], ft[1] - 0.04, ft[2]), (0.45, 0.22, 0.42))
        d_leg = smin(smin(d_l1, d_l2, 0.12), d_paw, 0.08)
        pd = np.array(pdir, dtype=np.float32)
        pr = np.array([-pd[2], 0.0, pd[0]], dtype=np.float32)
        for c_off in (-0.20, 0.0, 0.20):
            c_base = np.array(ft, dtype=np.float32) + pd * 0.30 + pr * c_off + np.array([0, -0.02, 0], dtype=np.float32)
            c_tip  = c_base + pd * 0.30 + np.array([0, -0.14, 0], dtype=np.float32)
            d_leg = smin(d_leg, sd_round_cone(p, c_base, c_tip, 0.075, 0.022), 0.025)
        d_all = smin(d_all, d_leg, 0.08)

    # --- 4. Spined Tortoise Tail Sweeping Right-Rear to Intertwine with Serpent Tail ('两尾相交') ---
    t_pts = [
        [2.05, 0.24, -0.08],
        [2.82, 0.22, -0.22],
        [3.42, 0.44, -0.58],
        [3.84, 0.90, -0.44],
        [3.56, 1.32, -0.08],
    ]
    d_tail = sd_round_cone(p, t_pts[0], t_pts[1], 0.38, 0.26)
    d_tail = smin(d_tail, sd_round_cone(p, t_pts[1], t_pts[2], 0.26, 0.19), 0.08)
    d_tail = smin(d_tail, sd_round_cone(p, t_pts[2], t_pts[3], 0.19, 0.13), 0.07)
    d_tail = smin(d_tail, sd_round_cone(p, t_pts[3], t_pts[4], 0.13, 0.05), 0.05)
    d_all = smin(d_all, d_tail, 0.08)
    return d_all


def build_tortoise_body():
    print("[Xuanwu V2] Extracting fierce Dragon-Tortoise head, plated neck, 4 clawed legs & tail...")
    def body_col(verts, normals, ao):
        x, y, _ = verts[:, 0], verts[:, 1], verts[:, 2]
        up_lit = smoothstep(-0.2, 0.88, normals[:, 1])
        c = mix_col(COL_XUAN_DEEP, COL_XUAN_MID, smoothstep(0.15, 0.78, ao))
        c = mix_col(c, COL_BRONZE_WARM, up_lit * 0.46)
        head_crest = smoothstep(2.15, 2.85, y) * smoothstep(-2.4, -3.7, x)
        claw_tip = smoothstep(-0.26, -0.52, y)
        gold_t = np.clip(head_crest * 0.78 + claw_tip * 0.62 + np.maximum(normals[:, 1], 0.0) ** 3 * 0.34, 0.0, 1.0)
        c = mix_col(c, COL_GOLD_RIDGE, gold_t * 0.78)
        return srgb_to_linear(np.clip(c, 0.0, 1.0))

    def body_mask(verts, normals, ao):
        up_lit = smoothstep(0.12, 0.90, normals[:, 1])
        head_zone = smoothstep(1.5, 2.6, verts[:, 1])
        return np.clip(0.24 + up_lit * 0.46 + head_zone * 0.35, 0.0, 1.0).astype(np.float32)

    body_mesh = extract_surface_nets(
        tortoise_body_sdf,
        bmin=(-4.5, -0.68, -2.6),
        bmax=( 4.2,  3.45,  2.6),
        res=(92, 54, 58),
        newton_steps=3,
        taubin_iters=2,
        ao_scale=0.14,
        ao_strength=1.24,
        color_fn=body_col,
        mask_fn=body_mask,
    )

    # Fierce deep-set gilded bronze eyes tucked safely under the heavy overhanging brows (not bulging!)
    eyes = []
    for s in (-1.0, 1.0):
        ec = TORTOISE_HEAD_CTR + TORTOISE_HEAD_RIGHT * (s * 0.30) + TORTOISE_HEAD_UP * 0.15 + TORTOISE_HEAD_FWD * 0.22
        eyes.append(make_uv_sphere(ec, radius=0.072, seg_u=14, seg_v=10, color=srgb_to_linear((0.96, 0.76, 0.30)), ao=1.0, mask=1.0))
    return merge_meshes([body_mesh] + eyes)


# ==============================================================================
# 3. SINUOUS DOUBLE-S HEAVENLY SERPENT WITH BOLD SCALES & DORSAL BRONZE SPINES
# ==============================================================================

def build_serpent_coil():
    """
    Dynamic double-S celestial Heavenly Serpent coiling tightly around the carapace,
    rearing with an athletic graceful S-crest (zero stiff C-handle!) and bold sculpted
    diamond scales + tall serrated Ming-bronze dorsal spine fins!
    """
    ctrl = [
        [ 3.92,  1.15, -0.25],  # 0.00: Tail tip entwined tightly around tortoise tail ('两尾相交')
        [ 3.60,  0.44, -0.02],
        [ 3.16,  0.22,  0.76],
        [ 1.98,  0.34,  1.92],  # Clamps boldly across front-right flank!
        [ 0.38,  1.04,  2.08],  # Climbs powerfully up front face of hexagonal carapace!
        [-0.92,  1.84,  1.24],  # Crests snugly over left dome of shell!
        [-0.18,  2.14, -0.52],  # Wraps behind upper dome
        [ 1.56,  1.96, -1.42],  # Sweeps around back-right flank
        [ 2.84,  2.62, -0.42],  # Surges dramatically upward on right!
        [ 2.38,  3.56,  0.32],  # Rising right loop
        [ 1.24,  3.12,  0.72],  # Athletic graceful inward S-dip (breaks stiff arch into living serpent motion!)
        [ 0.16,  3.82,  0.96],  # Heroic high hooded swan-neck zenith directly above dome!
        [-0.96,  3.22,  1.06],  # Poised striking hooded neck arching toward Tortoise!
    ]
    pts_dense = catmull_rom_chain(ctrl, samples_per_seg=14, closed=False)
    pts, _ = sample_curve_arclength(pts_dense, 152)

    def serpent_profile(UU, TT):
        r_body = (
            0.058
            + 0.325 * smoothstep(0.0, 0.26, UU) * (1.0 - 0.14 * smoothstep(0.55, 0.90, UU))
            + 0.068 * np.exp(-((UU - 0.92) / 0.055) ** 2)
        ) * (1.0 - 0.24 * smoothstep(0.95, 1.0, UU))

        # Bold 3D carved overlapping diamond scales ("鳞甲竦然") clearly legible even from 25m!
        dorsal_mask = smoothstep(-0.38, 0.22, np.cos(TT))
        scales = 0.036 * (np.sin(UU * 124.0 + TT * 5.0) * np.sin(UU * 124.0 - TT * 5.0)) * dorsal_mask * smoothstep(0.04, 0.16, UU)

        # Tall rhythmic serrated Ming-bronze dorsal dragon-serpent spine fins along back!
        dorsal_ridge = (
            0.155
            * np.power(np.maximum(np.cos(TT), 0.0), 7.0)
            * (0.58 + 0.42 * np.sin(UU * 165.0))
            * smoothstep(0.05, 0.18, UU)
            * (1.0 - smoothstep(0.94, 1.0, UU))
        )

        # Crisp ribbed ventral belly armor plates
        belly_mask = smoothstep(-0.35, -0.82, np.cos(TT))
        belly_ribs = 0.018 * np.sin(UU * 150.0) * belly_mask

        r_eff = r_body + scales + dorsal_ridge + belly_ribs
        n_scale = np.where(np.cos(TT) < 0.0, 0.84, 1.06)
        return r_eff * n_scale * np.cos(TT), r_eff * 1.08 * np.sin(TT)

    def serpent_col(pos, nrm, uvs):
        u = uvs[:, 0]
        th = uvs[:, 1] * 2.0 * math.pi
        dorsal_keel = np.power(np.maximum(np.cos(th), 0.0), 5.0)
        belly = smoothstep(-0.35, -0.82, np.cos(th))
        scale_gleam = 0.5 + 0.5 * np.sin(u * 124.0 + th * 5.0) * np.sin(u * 124.0 - th * 5.0)

        c = mix_col(COL_SERP_DARK, COL_SERP_JADE, 0.24 + 0.56 * scale_gleam)
        c = mix_col(c, COL_BRONZE_WARM * 1.18, belly * 0.68)
        # Dawn-gilded Ming gold catching every serrated dorsal spine & high coil rim!
        gold_t = np.clip(dorsal_keel * 0.88 + scale_gleam * 0.22 * np.maximum(nrm[:, 1], 0.0) + np.maximum(nrm[:, 1], 0.0) ** 3 * 0.26, 0.0, 1.0)
        c = mix_col(c, COL_GOLD_RIDGE, gold_t * 0.84)
        return srgb_to_linear(np.clip(c, 0.0, 1.0))

    def serpent_uv1(pos, nrm, uvs):
        th = uvs[:, 1] * 2.0 * math.pi
        dorsal_keel = np.power(np.maximum(np.cos(th), 0.0), 4.5)
        ao = 0.58 + 0.42 * smoothstep(-0.5, 0.8, nrm[:, 1])
        ridge = np.clip(0.30 + dorsal_keel * 0.70, 0.0, 1.0)
        return np.stack([ao, ridge], axis=-1).astype(np.float32)

    coil_mesh = make_swept_tube(
        pts,
        radial_segs=26,
        profile_fn=serpent_profile,
        color_fn=serpent_col,
        uv1_fn=serpent_uv1,
        init_up=(0.0, 1.0, 0.0),
        cap_start=True,
        cap_end=True,
    )

    # --- Sculpted Fierce Horned Heavenly Serpent Head (腾蛇龙首) locked face-to-face with Dragon-Tortoise! ---
    head_pos = pts[-1].astype(np.float32)
    fwd = TORTOISE_HEAD_CTR - head_pos
    fwd /= np.linalg.norm(fwd)
    right = np.cross(fwd, np.array([0.0, 1.0, 0.0], dtype=np.float32))
    right /= np.linalg.norm(right)
    up = np.cross(right, fwd)

    def serpent_head_sdf(p):
        q = p - head_pos[None, :]
        hx = np.sum(q * right[None, :], axis=-1)
        hy = np.sum(q * up[None, :], axis=-1)
        hz = np.sum(q * fwd[None, :], axis=-1)
        ph = np.stack([hx, hy, hz], axis=-1)
        phs = np.stack([np.abs(hx), hy, hz], axis=-1)

        d_skull = sd_ellipsoid(ph, (0.0, 0.06, 0.08), (0.40, 0.27, 0.48))
        d_snout = sd_round_cone(ph, (0.0, 0.04, 0.30), (0.0, 0.03, 0.98), 0.28, 0.13)
        d_jowl = sd_ellipsoid(phs, (0.28, -0.02, -0.04), (0.18, 0.15, 0.26))
        d_ljaw = sd_rotated_ellipsoid(ph, (0.0, -0.20, 0.46), (0.18, 0.082, 0.48), rx=0.28, ry=0.0, rz=0.0)
        d_brow = sd_round_cone(phs, (0.15, 0.23, 0.28), (0.34, 0.28, -0.22), 0.085, 0.062)
        # Proud twin swept-back celestial serpent horns & cobra-dragon hood crest!
        d_horn = sd_round_cone(phs, (0.18, 0.22, -0.16), (0.38, 0.56, -0.92), 0.075, 0.024)
        d_hood = sd_round_cone(phs, (0.26, 0.02, -0.18), (0.52, -0.04, -0.78), 0.125, 0.038)
        d_fang = sd_round_cone(phs, (0.11, -0.03, 0.80), (0.11, -0.23, 0.82), 0.030, 0.009)
        d_tongue1 = sd_round_cone(ph, (0.0, -0.13, 0.60), (0.0, -0.10, 1.12), 0.026, 0.014)
        d_tongue2 = sd_round_cone(phs, (0.0, -0.10, 1.08), (0.09, -0.08, 1.32), 0.015, 0.006)

        d = smin(d_skull, d_snout, 0.10)
        d = smin(d, d_jowl, 0.08)
        d = smin(d, d_ljaw, 0.05)
        d = smin(d, d_brow, 0.045)
        d = smin(d, d_horn, 0.04)
        d = smin(d, d_hood, 0.06)
        d = smin(d, d_fang, 0.015)
        d = smin(d, smin(d_tongue1, d_tongue2, 0.01), 0.015)

        d_mouth = sd_ellipsoid(ph, (0.0, -0.09, 0.64), (0.17, 0.09, 0.40))
        d = smax(d, -d_mouth, 0.022)
        d_sock = sd_sphere(phs, (0.27, 0.11, 0.30), 0.084)
        d = smax(d, -d_sock, 0.020)
        return d

    def shead_col(verts, normals, ao):
        up_lit = smoothstep(-0.2, 0.85, normals[:, 1])
        c = mix_col(COL_SERP_DARK, COL_SERP_JADE, smoothstep(0.15, 0.78, ao))
        c = mix_col(c, COL_GOLD_RIDGE, np.clip(up_lit * 0.68 + smoothstep(3.25, 3.72, verts[:, 1]) * 0.48, 0.0, 1.0) * 0.80)
        return srgb_to_linear(np.clip(c, 0.0, 1.0))

    def shead_mask(verts, normals, ao):
        return np.clip(0.38 + 0.62 * smoothstep(0.0, 0.85, normals[:, 1]), 0.0, 1.0).astype(np.float32)

    print("[Xuanwu V2] Extracting fierce horned Heavenly Serpent head...")
    b_lo = head_pos - np.array([1.60, 1.25, 1.25], dtype=np.float32)
    b_hi = head_pos + np.array([1.25, 1.15, 1.25], dtype=np.float32)
    head_mesh = extract_surface_nets(
        serpent_head_sdf,
        bmin=b_lo,
        bmax=b_hi,
        res=(54, 46, 46),
        newton_steps=3,
        taubin_iters=2,
        ao_scale=0.09,
        ao_strength=1.20,
        color_fn=shead_col,
        mask_fn=shead_mask,
    )

    s_eyes = []
    for s in (-1.0, 1.0):
        ec = head_pos + right * (s * 0.25) + up * 0.11 + fwd * 0.29
        s_eyes.append(make_uv_sphere(ec, radius=0.062, seg_u=14, seg_v=10, color=srgb_to_linear((1.0, 0.82, 0.32)), ao=1.0, mask=1.0))

    return merge_meshes([coil_mesh, head_mesh] + s_eyes)


# ==============================================================================
# 4. CARVED MING IMPERIAL RUYI CLOUD-SCROLL THRONE (如意祥云底座)
# ==============================================================================

def cloud_throne_sdf(p):
    """
    Sculpted Ming-Dynasty carved Ruyi cloud-scrolls (如意祥云) positioned cleanly BELOW the
    tortoise's clawed feet (y <= -0.34), flaring out into curling auspicious spiral cloud-wings!
    """
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    ax = np.abs(x)
    ps = np.stack([ax, y, z], axis=-1)

    # Broad stepped cloud bank supporting all 4 clawed paws cleanly on top!
    d = sd_ellipsoid(p, (0.0, -0.78, 0.05), (3.15, 0.44, 2.22))
    # Symmetrical sculpted multi-tiered Ruyi cloud scrolls curling gracefully upward on flanks
    lobes = [
        ( 2.85, -0.66,  1.25, 1.15, 0.36, 0.86),
        ( 3.65, -0.52,  0.22, 1.32, 0.44, 0.98),
        ( 4.88, -0.22, -0.08, 0.92, 0.42, 0.72),
        ( 5.55,  0.14, -0.28, 0.52, 0.32, 0.48),
        ( 2.15, -0.64, -1.35, 1.25, 0.40, 0.84),
        ( 0.00, -0.72,  1.95, 1.48, 0.34, 0.65),
    ]
    for cx, cy, cz, rx, ry, rz in lobes:
        d = smin(d, sd_ellipsoid(ps, (cx, cy, cz), (rx, ry, rz)), 0.28)

    # Crisp sculpted Ming Ruyi spiral cloud-scroll whorls (torus scroll rings!) on left & right wings
    d_whorl1 = sd_torus(ps, (4.72, -0.14, 0.38), 0.46, 0.14, axis='z')
    d_whorl2 = sd_torus(ps, (3.22, -0.44, 1.56), 0.38, 0.13, axis='z')
    d_whorl3 = sd_torus(ps, (1.42, -0.54, 2.08), 0.34, 0.12, axis='z')
    d = smin(d, d_whorl1, 0.16)
    d = smin(d, d_whorl2, 0.14)
    d = smin(d, d_whorl3, 0.14)

    # Carved stepped cloud-contour grooves
    step_wave = 0.055 * np.sin(ax * 2.4 + z * 1.6) * np.cos(y * 5.2)
    d = smax(d + step_wave, -(y + 1.25), 0.20)
    return d


def build_cloud_throne():
    print("[Xuanwu V2] Extracting sculpted Ming Ruyi cloud-scroll throne...")
    def cloud_col(verts, normals, ao):
        up_lit = smoothstep(-0.22, 0.85, normals[:, 1])
        c = mix_col(COL_CLOUD_DARK, COL_XUAN_MID, smoothstep(0.16, 0.76, ao))
        c = mix_col(c, COL_CLOUD_GOLD, up_lit * 0.72)
        return srgb_to_linear(np.clip(c, 0.0, 1.0))

    def cloud_mask(verts, normals, ao):
        return smoothstep(-1.24, -0.34, verts[:, 1]).astype(np.float32)

    return extract_surface_nets(
        cloud_throne_sdf,
        bmin=(-6.3, -1.42, -2.70),
        bmax=( 6.3,  0.62,  2.75),
        res=(84, 30, 44),
        newton_steps=2,
        taubin_iters=1,
        ao_scale=0.20,
        ao_strength=1.22,
        color_fn=cloud_col,
        mask_fn=cloud_mask,
    )


def main():
    print("[Xuanwu V2] Extracting monumental domed Tortoise Carapace (84x42x68)...")
    carapace_mesh = extract_surface_nets(
        tortoise_carapace_sdf,
        bmin=(-3.10, -0.30, -2.45),
        bmax=( 3.10,  2.20,  2.45),
        res=(84, 42, 68),
        newton_steps=3,
        taubin_iters=1,
        ao_scale=0.14,
        ao_strength=1.32,
        color_fn=carapace_color,
        mask_fn=carapace_mask,
    )
    print(f"  Tortoise_Carapace: {len(carapace_mesh['positions']):,} verts, {len(carapace_mesh['indices']):,} tris")

    body_mesh = build_tortoise_body()
    print(f"  Tortoise_Body_Head: {len(body_mesh['positions']):,} verts, {len(body_mesh['indices']):,} tris")

    serpent_mesh = build_serpent_coil()
    print(f"  Serpent_Coil: {len(serpent_mesh['positions']):,} verts, {len(serpent_mesh['indices']):,} tris")

    cloud_mesh = build_cloud_throne()
    print(f"  Cloud_Throne: {len(cloud_mesh['positions']):,} verts, {len(cloud_mesh['indices']):,} tris")

    materials = [
        {"name": "Xuanwu_Bronze_Shell", "pbrMetallicRoughness": {"baseColorFactor": [1, 1, 1, 1], "metallicFactor": 0.44, "roughnessFactor": 0.44}},
        {"name": "Xuanwu_Tortoise_Body", "pbrMetallicRoughness": {"baseColorFactor": [1, 1, 1, 1], "metallicFactor": 0.38, "roughnessFactor": 0.48}},
        {"name": "Xuanwu_Serpent_Jade", "pbrMetallicRoughness": {"baseColorFactor": [1, 1, 1, 1], "metallicFactor": 0.46, "roughnessFactor": 0.38}},
        {"name": "Xuanwu_Cloud_Throne", "pbrMetallicRoughness": {"baseColorFactor": [1, 1, 1, 1], "metallicFactor": 0.04, "roughnessFactor": 0.84}},
    ]

    parts = [
        {"name": "Tortoise_Carapace", "mesh": carapace_mesh, "material": 0},
        {"name": "Tortoise_Body_Head", "mesh": body_mesh, "material": 1},
        {"name": "Serpent_Coil", "mesh": serpent_mesh, "material": 2},
        {"name": "Cloud_Throne", "mesh": cloud_mesh, "material": 3},
    ]

    out_path = ROOT / "public" / "models" / "wudang_xuanwu.glb"
    write_glb(out_path, parts, materials)


if __name__ == "__main__":
    main()
