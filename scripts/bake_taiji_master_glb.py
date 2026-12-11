#!/usr/bin/env python3
"""
Bake sculpted 3D Song-Ink Cloud-Mist Wudang Taiji Grandmaster Apparition (V2 Art-Director Polish)
(武当云雾宗师虚影 · 云深见势一招半式) -> public/models/wudang_taiji_master.glb.

100% procedural Python/NumPy SDF Surface Nets:
- Heroic 3D Wudang Daoist Grandmaster in dynamic Taiji Cloud-Hands stance with cohesive wind-swept drapery
- Sharp cantilevered Song-Dynasty '斧劈皴' faceted cliff spire (no lumpy potato rock!)
- Sculpted angular gnarled Wudang cliff pine with multi-clustered organic foliage domes
- Unobstructed 3D calligraphic Taiji Qi ribbons unfurling cleanly past his raised Cloud-Hand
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
    sd_box,
    euler_matrix_inv,
    smoothstep,
    catmull_rom_chain,
    sample_curve_arclength,
    extract_surface_nets,
    make_swept_tube,
    make_double_sided_ribbon,
    merge_meshes,
    srgb_to_linear,
    write_glb,
)


COL_INK_DEEP   = np.array([0.11, 0.16, 0.22], dtype=np.float32)
COL_INK_MID    = np.array([0.26, 0.34, 0.42], dtype=np.float32)
COL_MIST_JADE  = np.array([0.62, 0.72, 0.78], dtype=np.float32)
COL_MIST_LIGHT = np.array([0.85, 0.90, 0.93], dtype=np.float32)
COL_PINE_BARK  = np.array([0.13, 0.17, 0.21], dtype=np.float32)
COL_PINE_LEAF  = np.array([0.17, 0.28, 0.31], dtype=np.float32)
COL_CLIFF_DARK = np.array([0.15, 0.21, 0.27], dtype=np.float32)
COL_GOLD_QI    = np.array([0.93, 0.80, 0.54], dtype=np.float32)


def mix_col(c1, c2, t):
    t = np.clip(t, 0.0, 1.0)[..., None]
    return c1 * (1.0 - t) + c2 * t


def sd_rotated_box(p, c, b, rad=0.05, rx=0.0, ry=0.0, rz=0.0):
    q = p - np.asarray(c, dtype=np.float32)
    if rx != 0.0 or ry != 0.0 or rz != 0.0:
        q = q @ euler_matrix_inv(rx, ry, rz).T
    q = np.abs(q) - np.asarray(b, dtype=np.float32)
    outside = np.sqrt(np.sum(np.maximum(q, 0.0) ** 2, axis=-1) + 1e-12)
    inside = np.minimum(np.maximum(q[..., 0], np.maximum(q[..., 1], q[..., 2])), 0.0)
    return outside + inside - float(rad)


# ==============================================================================
# 1. SCULPTED 3D WUDANG DAOIST GRANDMASTER (COHESIVE WIND FLOW "衣袂当风")
# ==============================================================================

def master_figure_sdf(p):
    x, y, z = p[:, 0], p[:, 1], p[:, 2]

    # --- 1. Lower Ceremonial Robe Skirt (sweeping dynamically leftward with deep carved pleats) ---
    h_skirt = np.clip((1.92 - y) / 1.90, 0.0, 1.0)
    wind_shift_x = -0.42 * (h_skirt ** 1.55)
    stance_shift_z = 0.08 * np.sin(h_skirt * math.pi)
    sx = x - (0.06 + wind_shift_x)
    sz = z - stance_shift_z

    rx_skirt = 0.31 + 0.58 * (h_skirt ** 1.15)
    rz_skirt = 0.24 + 0.34 * (h_skirt ** 1.10)
    ang = np.arctan2(sz, sx)

    pleat_phase = ang * 7.0 + h_skirt * 2.2 - 0.55 * np.sin(ang * 2.0)
    pleats = (
        0.055 * np.sin(pleat_phase)
        + 0.030 * np.cos(ang * 11.0 - h_skirt * 2.8)
        + 0.022 * np.sin(ang * 4.0 + 0.6)
    ) * (0.18 + 0.82 * h_skirt)

    r_ell = np.sqrt((sx / rx_skirt) ** 2 + (sz / rz_skirt) ** 2 + 1e-12)
    avg_r = 0.5 * (rx_skirt + rz_skirt)
    d_skirt_side = (r_ell - 1.0) * avg_r - pleats
    hem_wave = 0.065 * np.sin(ang * 3.0 - 0.5) * smoothstep(-0.2, 0.6, -sx)
    d_skirt_bot = (0.02 + hem_wave) - y
    d_skirt_top = y - 2.02
    d_skirt = smax(d_skirt_side, smax(d_skirt_bot, d_skirt_top, 0.08), 0.10)

    # Grounded forward right knee in Taiji bow-stance
    d_knee_r = sd_round_cone(p, (0.18, 1.72, 0.08), (0.36, 0.92, 0.36), 0.19, 0.145)
    d_shin_r = sd_round_cone(p, (0.36, 0.92, 0.36), (0.44, 0.10, 0.24), 0.14, 0.125)
    d_skirt = smin(d_skirt, smin(d_knee_r, d_shin_r, 0.08), 0.14)

    # --- 2. Upper Torso + Shoulders + Crossed Daoist Lapel + Waist Belt ---
    d_waist = sd_ellipsoid(p, (0.04, 1.96, 0.02), (0.31, 0.22, 0.24))
    d_chest = sd_rotated_ellipsoid(p, (0.06, 2.48, 0.06), (0.42, 0.44, 0.27), rx=0.04, ry=0.34, rz=-0.04)
    d_shld_r = sd_ellipsoid(p, (0.42, 2.74, 0.14), (0.22, 0.19, 0.20))
    d_shld_l = sd_ellipsoid(p, (-0.31, 2.72, -0.02), (0.21, 0.18, 0.19))

    d_torso = smin(d_skirt, d_waist, 0.12)
    d_torso = smin(d_torso, d_chest, 0.14)
    d_torso = smin(d_torso, d_shld_r, 0.11)
    d_torso = smin(d_torso, d_shld_l, 0.11)

    d_belt = sd_torus(p, (0.04, 1.94, 0.03), 0.315, 0.066, axis='y')
    d_torso = smin(d_torso, d_belt, 0.036)

    d_lapel_l = sd_round_cone(p, (-0.11, 2.95, 0.14), (0.22, 2.26, 0.30), 0.048, 0.042)
    d_lapel_r = sd_round_cone(p, (0.23, 2.95, 0.20), (0.04, 2.44, 0.31), 0.046, 0.040)
    d_torso = smin(d_torso, smin(d_lapel_l, d_lapel_r, 0.025), 0.035)

    # --- 3. Sculpted Noble Head + Daoist Topknot + Jade Hairpin + Flowing Wind-Swept Beard ---
    d_neck = sd_round_cone(p, (0.06, 2.86, 0.07), (0.08, 3.12, 0.11), 0.145, 0.115)
    d_cranium = sd_rotated_ellipsoid(p, (0.09, 3.31, 0.13), (0.175, 0.215, 0.195), rx=-0.06, ry=0.45, rz=0.03)
    d_jaw = sd_rotated_ellipsoid(p, (0.12, 3.16, 0.17), (0.125, 0.135, 0.145), rx=0.10, ry=0.45, rz=0.0)
    d_brow = sd_rotated_ellipsoid(p, (0.15, 3.33, 0.27), (0.10, 0.038, 0.055), rx=0.0, ry=0.45, rz=0.0)
    d_nose = sd_round_cone(p, (0.165, 3.32, 0.295), (0.182, 3.23, 0.330), 0.028, 0.020)
    d_head = smin(d_cranium, d_jaw, 0.065)
    d_head = smin(d_head, d_brow, 0.025)
    d_head = smin(d_head, d_nose, 0.018)

    d_bun = sd_rotated_ellipsoid(p, (0.07, 3.57, 0.10), (0.082, 0.110, 0.085), rx=-0.12, ry=0.45, rz=0.04)
    d_crown_ring = sd_torus(p, (0.075, 3.50, 0.105), 0.082, 0.024, axis='y')
    d_pin = sd_capsule(p, (-0.13, 3.56, 0.20), (0.27, 3.58, 0.00), 0.018)
    d_head = smin(d_head, d_bun, 0.028)
    d_head = smin(d_head, d_crown_ring, 0.018)
    d_head = smin(d_head, d_pin, 0.010)

    # Wind-swept long beard & hair sweeping gracefully leftward (-X)
    d_beard1 = sd_round_cone(p, (0.14, 3.13, 0.25), (0.02, 2.74, 0.31), 0.082, 0.052)
    d_beard2 = sd_round_cone(p, (0.02, 2.74, 0.31), (-0.22, 2.40, 0.25), 0.052, 0.018)
    d_hair_tail = sd_round_cone(p, (-0.04, 3.19, 0.02), (-0.48, 2.86, -0.15), 0.075, 0.022)
    d_head = smin(d_head, smin(d_beard1, d_beard2, 0.04), 0.032)
    d_head = smin(d_head, d_hair_tail, 0.04)

    d_all = smin(d_torso, smin(d_neck, d_head, 0.055), 0.075)

    # --- 4. RAISED RIGHT CLOUD-HAND & WIND-SWEPT WIDE SLEEVE ---
    d_ruarm = sd_round_cone(p, (0.42, 2.74, 0.14), (0.88, 2.68, 0.36), 0.172, 0.142)
    d_rfarm = sd_round_cone(p, (0.88, 2.68, 0.36), (1.30, 2.98, 0.56), 0.140, 0.090)
    d_rpalm = sd_rotated_ellipsoid(p, (1.42, 3.06, 0.63), (0.095, 0.118, 0.042), rx=-0.25, ry=-0.42, rz=-0.32)
    d_rfing = sd_round_cone(p, (1.43, 3.10, 0.64), (1.49, 3.28, 0.70), 0.050, 0.018)
    d_rarm = smin(d_ruarm, d_rfarm, 0.075)
    d_rarm = smin(d_rarm, smin(d_rpalm, d_rfing, 0.028), 0.035)

    # Billowing wide right sleeve trailing gently backward-leftward in the breeze!
    d_rsleeve1 = sd_round_cone(p, (0.52, 2.58, 0.16), (0.62, 1.98, 0.14), 0.21, 0.25)
    d_rsleeve2 = sd_round_cone(p, (0.86, 2.60, 0.34), (0.82, 1.90, 0.26), 0.19, 0.23)
    d_rsleeve3 = sd_round_cone(p, (1.12, 2.82, 0.48), (0.94, 2.18, 0.34), 0.14, 0.18)
    d_rsleeve = smin(smin(d_rsleeve1, d_rsleeve2, 0.15), d_rsleeve3, 0.15)
    r_fold = 0.032 * np.sin((x * 7.5 + y * 5.2 - z * 4.0))
    d_rsleeve = d_rsleeve + r_fold * smoothstep(0.42, 0.72, x) * (1.0 - smoothstep(2.78, 3.08, y))
    d_rarm = smin(d_rarm, d_rsleeve, 0.12)

    # --- 5. POISED LEFT PUSH-HAND & WIND-SWEPT WIDE SLEEVE ---
    d_luarm = sd_round_cone(p, (-0.31, 2.72, -0.02), (-0.72, 2.34, 0.22), 0.165, 0.135)
    d_lfarm = sd_round_cone(p, (-0.72, 2.34, 0.22), (-1.00, 2.24, 0.62), 0.135, 0.086)
    d_lpalm = sd_rotated_ellipsoid(p, (-1.06, 2.22, 0.74), (0.092, 0.044, 0.115), rx=0.22, ry=0.32, rz=0.18)
    d_larm = smin(d_luarm, d_lfarm, 0.075)
    d_larm = smin(d_larm, d_lpalm, 0.035)

    d_lsleeve1 = sd_round_cone(p, (-0.42, 2.52, 0.04), (-0.90, 1.78, 0.04), 0.19, 0.25)
    d_lsleeve2 = sd_round_cone(p, (-0.78, 2.28, 0.32), (-1.22, 1.70, 0.22), 0.17, 0.22)
    d_lsleeve = smin(d_lsleeve1, d_lsleeve2, 0.15)
    l_fold = 0.032 * np.sin((-x * 7.2 + y * 5.0 + z * 3.5))
    d_lsleeve = d_lsleeve + l_fold * smoothstep(-0.40, -0.75, x) * (1.0 - smoothstep(2.45, 2.80, y))
    d_larm = smin(d_larm, d_lsleeve, 0.12)

    d_all = smin(d_all, d_rarm, 0.09)
    d_all = smin(d_all, d_larm, 0.09)
    return d_all


def master_figure_color(verts, normals, ao):
    y = verts[:, 1]
    ny = normals[:, 1]
    height_t = smoothstep(0.0, 2.8, y)
    ink_t = np.clip(ao * 0.70 + smoothstep(-0.3, 0.9, ny) * 0.30, 0.0, 1.0)
    col = mix_col(COL_INK_DEEP, COL_INK_MID, smoothstep(0.18, 0.62, ink_t))
    col = mix_col(col, COL_MIST_JADE, smoothstep(0.54, 0.94, ink_t) * (0.48 + 0.36 * height_t))
    hem_mist = 1.0 - smoothstep(0.05, 0.68, y)
    col = mix_col(col, COL_MIST_LIGHT, hem_mist * 0.38)
    return srgb_to_linear(np.clip(col, 0.0, 1.0))


def master_figure_mask(verts, normals, ao):
    return np.clip(verts[:, 1] / 3.70, 0.0, 1.0).astype(np.float32)


# ==============================================================================
# 2. FLOWING WIND-SWEPT SILK WAIST SASHES
# ==============================================================================

def build_master_sashes():
    ribbons = []
    specs = [
        ([[-0.24, 1.92, 0.14], [-0.78, 1.76, 0.16], [-1.42, 1.90, 0.02], [-2.08, 1.68, -0.16], [-2.68, 1.86, -0.28]], 0.095, 0.35),
        ([[-0.22, 1.86, 0.06], [-0.72, 1.54, 0.06], [-1.30, 1.44, -0.08], [-1.92, 1.58, -0.22], [-2.46, 1.38, -0.36]], 0.082, -0.42),
    ]
    for ctrl, base_w, tw_amp in specs:
        pts, _ = sample_curve_arclength(catmull_rom_chain(ctrl, 10), 34)

        def col_fn(pos, nrm, uvs):
            u = uvs[:, 0]
            return srgb_to_linear(mix_col(COL_INK_MID, COL_MIST_LIGHT, 0.25 + 0.65 * u))

        def uv1_fn(pos, nrm, uvs):
            u = uvs[:, 0]
            return np.stack([0.85 - 0.15 * u, np.power(u, 1.25)], axis=-1).astype(np.float32)

        ribbons.append(make_double_sided_ribbon(
            pts,
            width_fn=lambda u, bw=base_w: bw * (0.75 + 0.45 * np.maximum(np.sin(u * math.pi), 0.0)) * (1.0 - 0.55 * smoothstep(0.75, 1.0, u)),
            thickness_fn=lambda u: 0.018 * (1.0 - 0.45 * u),
            twist_fn=lambda u, ta=tw_amp: ta * np.sin(u * math.pi * 1.8),
            cross_segs=8,
            init_up=(0.0, 1.0, 0.0),
            color_fn=col_fn,
            uv1_fn=uv1_fn,
        ))
    return merge_meshes(ribbons)


# ==============================================================================
# 3. SONG-DYNASTY "斧劈皴" CANTILEVERED CLIFF SPIRE & GNARLED CLUSTER PINE
# ==============================================================================

def cliff_spire_sdf(p):
    """
    Sharp faceted Song-Dynasty '斧劈皴' (axe-cut chisel) cantilevered mountain crag!
    Composed of tilted interlocking angular rock slabs tapering sharply downward into cloud-sea.
    """
    x, y, z = p[:, 0], p[:, 1], p[:, 2]

    # Taper X/Z smoothly inward toward y = -3.4 so the peak forms a dramatic mountain crag, NEVER a potato!
    taper = np.clip(1.0 + y * 0.22, 0.28, 1.15)
    pt = np.stack([x / taper, y, z / taper], axis=-1)

    # Central stepped cliff block under the Master
    d1 = sd_rotated_box(pt, (0.05, -1.65, -0.05), (1.35, 1.72, 0.92), rad=0.14, rx=0.04, ry=0.18, rz=-0.10)
    # Cantilevered sharp left precipice spur holding the pine roots!
    d2 = sd_rotated_box(pt, (-1.65, -1.30, -0.25), (1.05, 1.28, 0.68), rad=0.12, rx=-0.06, ry=-0.24, rz=0.26)
    # Stepped angular right ledge
    d3 = sd_rotated_box(pt, (1.35, -1.95, 0.05), (0.85, 1.20, 0.62), rad=0.12, rx=0.05, ry=0.30, rz=-0.22)
    # Dramatic vertical front-left granite rib
    d4 = sd_rotated_box(pt, (-0.75, -1.85, 0.52), (0.65, 1.45, 0.45), rad=0.10, rx=-0.10, ry=0.35, rz=0.12)

    d = smin(smin(d1, d2, 0.22), smin(d3, d4, 0.22), 0.22) * taper

    # Crisp slightly sloped Song-painting standing ledge around y ≈ 0.04
    ledge_cut = y - (0.06 - 0.08 * smoothstep(0.6, 2.2, x) - 0.14 * smoothstep(-1.2, -2.5, x))
    d = smax(d, ledge_cut, 0.09)

    # Sharp axe-cut ('斧劈皴') oblique rock strata fractures (triangle-wave bevels, not soft round bumps!)
    s1 = np.abs(np.mod(x * 0.72 + y * 0.42 + z * 0.35 + 4.0, 1.0) - 0.5) * 2.0
    s2 = np.abs(np.mod(x * 1.45 - y * 0.65 + z * 0.80 + 4.0, 1.0) - 0.5) * 2.0
    chisel = 0.15 * s1 + 0.07 * s2
    foot_calm = np.exp(-(((x - 0.05) / 0.90) ** 2 + ((z - 0.05) / 0.80) ** 2)) * smoothstep(-0.30, 0.06, y)
    return d - chisel * (1.0 - 0.85 * foot_calm)


def build_pine_canopy_cluster(center, rx, ry, rz, seed=0.0):
    """
    Build a sculptural 3D multi-tuft Song-ink pine canopy cluster via SDF Surface Nets
    (5 organically grouped plump needle domes with flattened bottoms & scalloped foliage tufts —
    looks like real sculpted Song pine boughs, never flat star pancakes!).
    """
    cx, cy, cz = center
    # 5 overlapping asymmetric sub-pads forming a natural layered cloud-pine bough
    offsets = [
        (0.00,  0.04,  0.00, 0.62, 0.85, 0.62),
        (-0.48, -0.04, 0.16, 0.50, 0.68, 0.48),
        (0.46,  -0.02, -0.14, 0.52, 0.72, 0.50),
        (0.14,  0.14,  0.34, 0.44, 0.62, 0.44),
        (-0.22, 0.10, -0.32, 0.46, 0.66, 0.46),
    ]

    def pad_sdf(p):
        q = p - np.array([cx, cy, cz], dtype=np.float32)
        d = np.full(len(p), 1e4, dtype=np.float32)
        for ox, oy, oz, sx, sy, sz in offsets:
            c_sub = (ox * rx, oy * ry, oz * rz)
            r_sub = (sx * rx, sy * ry, sz * rz)
            di = sd_ellipsoid(q, c_sub, r_sub)
            d = smin(d, di, 0.12 * min(rx, rz))
        # Gently flatten bottom face like authentic classical Wudang cliff pine canopy
        d = smax(d, -(q[:, 1] + 0.42 * ry), 0.14 * ry)
        # Sculpted organic needle-cluster tufts
        ang = np.arctan2(q[:, 2], q[:, 0])
        tuft = (
            0.055 * np.sin(q[:, 0] * 5.8 + seed) * np.cos(q[:, 2] * 5.4 - seed)
            + 0.035 * np.sin(ang * 9.0 + seed * 2.0)
        )
        return d - tuft

    def pad_col(verts, normals, ao):
        ny = normals[:, 1]
        top_lit = smoothstep(-0.30, 0.85, ny)
        c = mix_col(COL_PINE_BARK * 0.70, COL_PINE_LEAF, 0.30 + 0.70 * ao)
        c = mix_col(c, COL_MIST_JADE, top_lit * 0.52)
        return srgb_to_linear(np.clip(c, 0.0, 1.0))

    def pad_mask(verts, normals, ao):
        return np.full(len(verts), 0.92, dtype=np.float32)

    pad = 0.22
    return extract_surface_nets(
        pad_sdf,
        bmin=(cx - rx - pad, cy - ry * 0.85 - pad, cz - rz - pad),
        bmax=(cx + rx + pad, cy + ry * 1.15 + pad, cz + rz + pad),
        res=(32, 18, 26),
        newton_steps=2,
        taubin_iters=1,
        ao_scale=0.10,
        ao_strength=1.15,
        color_fn=pad_col,
        mask_fn=pad_mask,
    )


def build_cliff_and_pine():
    print("[Master V2] Extracting sharp faceted Song '斧劈皴' cliff spire...")
    def cliff_col(verts, normals, ao):
        y = verts[:, 1]
        ny = normals[:, 1]
        ridge = smoothstep(0.18, 0.88, ny)
        c = mix_col(COL_CLIFF_DARK, COL_INK_MID, smoothstep(0.20, 0.78, ao))
        c = mix_col(c, COL_MIST_JADE, ridge * 0.58)
        bot_mist = 1.0 - smoothstep(-3.1, -1.2, y)
        c = mix_col(c, COL_MIST_LIGHT, bot_mist * 0.72)
        return srgb_to_linear(np.clip(c, 0.0, 1.0))

    def cliff_mask(verts, normals, ao):
        return smoothstep(-3.25, -0.45, verts[:, 1]).astype(np.float32)

    cliff_mesh = extract_surface_nets(
        cliff_spire_sdf,
        bmin=(-3.2, -3.4, -2.0),
        bmax=(2.6, 0.30, 1.8),
        res=(68, 52, 48),
        newton_steps=2,
        taubin_iters=1,
        ao_scale=0.18,
        ao_strength=1.28,
        color_fn=cliff_col,
        mask_fn=cliff_mask,
    )

    pine_parts = [cliff_mesh]

    def bark_col(pos, nrm, uvs):
        u = uvs[:, 0]
        grain = 0.76 + 0.24 * np.sin(u * 44.0 + uvs[:, 1] * 16.0)
        c = mix_col(COL_PINE_BARK * 0.72, COL_INK_MID, 0.22 + 0.38 * smoothstep(-0.2, 0.8, nrm[:, 1])) * grain[:, None]
        return srgb_to_linear(np.clip(c, 0.0, 1.0))

    def pine_uv1(pos, nrm, uvs):
        return np.stack([0.62 + 0.28 * smoothstep(-0.3, 0.8, nrm[:, 1]), np.clip((pos[:, 1] + 2.2) / 6.8, 0.18, 1.0)], axis=-1).astype(np.float32)

    # Angular gnarled Wudang cliff-pine trunk ("虬曲苍劲") with dramatic S-elbows & gripping roots!
    trunk_ctrl = [
        [-1.78, -0.82, -0.42],
        [-2.32,  0.18, -0.50],
        [-2.62,  1.28, -0.62],
        [-2.24,  2.38, -0.74],
        [-2.38,  3.25, -0.78],
        [-1.42,  4.02, -0.70],
        [-0.24,  4.36, -0.56],
        [ 0.72,  4.28, -0.40],
    ]
    t_pts, _ = sample_curve_arclength(catmull_rom_chain(trunk_ctrl, 10), 46)
    pine_parts.append(make_swept_tube(
        t_pts, radial_segs=12,
        profile_fn=lambda UU, TT: (
            (0.28 * (1.0 - 0.78 * UU) + 0.028 * np.sin(UU * 26.0 + TT * 3.0)) * np.cos(TT),
            (0.25 * (1.0 - 0.78 * UU) + 0.025 * np.cos(UU * 22.0 - TT * 2.0)) * np.sin(TT),
        ),
        color_fn=bark_col, uv1_fn=pine_uv1,
    ))

    # Gripping gnarled surface roots & sweeping angular boughs
    branch_specs = [
        ([[-1.82, -0.58, -0.40], [-1.32, -0.52, -0.15], [-0.95, -0.78, 0.05]], 0.14, 0.042),
        ([[-1.92, -0.64, -0.45], [-2.18, -0.82, -0.34], [-2.22, -1.08, -0.24]], 0.13, 0.038),
        ([[-2.56, 1.48, -0.64], [-3.28, 1.72, -0.48], [-3.95, 1.62, -0.32]], 0.12, 0.032),
        ([[-2.28, 3.12, -0.76], [-2.98, 3.38, -0.58], [-3.52, 3.24, -0.40]], 0.10, 0.028),
        ([[-1.48, 3.96, -0.70], [-1.92, 4.44, -0.64], [-2.42, 4.56, -0.50]], 0.09, 0.025),
        ([[-0.42, 4.30, -0.58], [ 0.25, 4.64, -0.46], [ 0.96, 4.68, -0.32]], 0.08, 0.022),
    ]
    for b_ctrl, r0, r1 in branch_specs:
        b_pts, _ = sample_curve_arclength(catmull_rom_chain(b_ctrl, 8), 20)
        pine_parts.append(make_swept_tube(
            b_pts, radial_segs=10,
            profile_fn=lambda UU, TT, r0=r0, r1=r1: (
                (r0 * (1.0 - UU) + r1 * UU) * (1.0 + 0.11 * np.sin(UU * 18.0 + TT * 2.0)) * np.cos(TT),
                (r0 * (1.0 - UU) + r1 * UU) * (1.0 + 0.11 * np.cos(UU * 16.0 - TT * 2.0)) * np.sin(TT),
            ),
            color_fn=bark_col, uv1_fn=pine_uv1,
        ))

    print("[Master V2] Extracting 5 multi-tuft sculptural Song pine foliage clusters...")
    cluster_specs = [
        ((-3.82, 1.84, -0.30), 1.02, 0.34, 0.72, 1.1),
        ((-3.34, 3.46, -0.40), 0.96, 0.32, 0.68, 2.3),
        ((-2.25, 4.74, -0.52), 1.12, 0.36, 0.76, 3.7),
        ((-0.82, 4.54, -0.60), 1.24, 0.38, 0.80, 4.9),
        (( 0.82, 4.82, -0.34), 1.28, 0.36, 0.78, 6.2),
    ]
    for center, rx, ry, rz, seed in cluster_specs:
        pine_parts.append(build_pine_canopy_cluster(center, rx, ry, rz, seed=seed))

    return merge_meshes(pine_parts)


# ==============================================================================
# 4. UNOBSTRUCTED 3D CALLIGRAPHIC TAIJI QI RIBBONS
# ==============================================================================

def build_taiji_qi_ribbons():
    """
    Fluid 3D calligraphic Taiji Cloud-Hand energy sweeps routed cleanly BELOW the face
    and blossoming outward from the raised right Cloud-Hand into a majestic 3D spiral!
    """
    ribbons = []
    # Ribbon 1: Primary Taiji sweep emerging from lower left palm -> curving under chest -> surging past raised right palm into large 3D Yin-Yang curl!
    c1 = [
        [-1.12, 2.18,  0.80],
        [-0.38, 1.56,  1.15],
        [ 0.68, 1.88,  1.06],
        [ 1.54, 3.08,  0.74],
        [ 2.52, 3.82,  0.22],
        [ 3.40, 3.36, -0.34],
        [ 3.28, 2.24, -0.22],
        [ 2.32, 1.82,  0.34],
    ]
    # Ribbon 2: Graceful upper echo flowing behind the pine canopy & arching cleanly ABOVE the right cloud-hand (never crossing face!)
    c2 = [
        [ 1.26, 3.28,  0.72],
        [ 2.02, 3.98,  0.44],
        [ 3.08, 4.18, -0.05],
        [ 3.82, 3.40, -0.44],
        [ 3.55, 2.48, -0.36],
    ]
    # Ribbon 3: Lower mist-qi counter-arc circling gently around the lower bow-stance robe
    c3 = [
        [ 1.32, 1.32,  0.88],
        [ 0.18, 0.90,  1.12],
        [-1.15, 1.14,  0.82],
        [-2.02, 1.84,  0.18],
        [-1.72, 2.68, -0.28],
    ]

    for idx, (ctrl, max_w, twist) in enumerate([(c1, 0.165, 2.2), (c2, 0.095, -1.6), (c3, 0.115, 1.5)]):
        pts, _ = sample_curve_arclength(catmull_rom_chain(ctrl, 12), 58)

        def col_fn(pos, nrm, uvs):
            u = uvs[:, 0]
            c = mix_col(COL_MIST_LIGHT, COL_GOLD_QI, 0.35 + 0.55 * np.maximum(np.sin(u * math.pi), 0.0))
            return srgb_to_linear(np.clip(c, 0.0, 1.0))

        def uv1_fn(pos, nrm, uvs, r_id=idx):
            u = uvs[:, 0]
            tip_fade = np.maximum(np.sin(u * math.pi), 0.0) ** 0.55
            return np.stack([tip_fade, np.full_like(u, float(r_id) * 0.33)], axis=-1).astype(np.float32)

        ribbons.append(make_double_sided_ribbon(
            pts,
            width_fn=lambda u, mw=max_w: mw * (np.maximum(np.sin(u * math.pi), 0.0) ** 0.65) * (0.65 + 0.35 * np.sin(u * math.pi * 2.5 + 0.4)),
            thickness_fn=lambda u, mw=max_w: mw * 0.16 * (np.maximum(np.sin(u * math.pi), 0.0) ** 0.5),
            twist_fn=lambda u, tw=twist: tw * u * math.pi,
            cross_segs=8,
            init_up=(0.0, 1.0, 0.0),
            color_fn=col_fn,
            uv1_fn=uv1_fn,
        ))
    return merge_meshes(ribbons)


def main():
    print("[Master V2] Extracting sculpted 3D Taiji Grandmaster figure (74x94x60)...")
    figure_mesh = extract_surface_nets(
        master_figure_sdf,
        bmin=(-1.58, -0.08, -0.95),
        bmax=(1.78, 3.84, 1.15),
        res=(74, 94, 60),
        newton_steps=3,
        taubin_iters=2,
        ao_scale=0.14,
        ao_strength=1.24,
        color_fn=master_figure_color,
        mask_fn=master_figure_mask,
    )
    print(f"  Master_Figure: {len(figure_mesh['positions']):,} verts, {len(figure_mesh['indices']):,} tris")

    sashes_mesh = build_master_sashes()
    cliff_pine_mesh = build_cliff_and_pine()
    qi_mesh = build_taiji_qi_ribbons()

    materials = [
        {"name": "Master_Song_Ink_Mist", "pbrMetallicRoughness": {"baseColorFactor": [1, 1, 1, 1], "metallicFactor": 0.04, "roughnessFactor": 0.72}},
        {"name": "Master_Silk_Sash", "pbrMetallicRoughness": {"baseColorFactor": [1, 1, 1, 1], "metallicFactor": 0.05, "roughnessFactor": 0.58}},
        {"name": "Master_Cliff_Pine", "pbrMetallicRoughness": {"baseColorFactor": [1, 1, 1, 1], "metallicFactor": 0.02, "roughnessFactor": 0.88}},
        {"name": "Master_Taiji_Qi_Gold", "pbrMetallicRoughness": {"baseColorFactor": [1, 1, 1, 1], "metallicFactor": 0.45, "roughnessFactor": 0.28}, "emissiveFactor": [0.28, 0.22, 0.12]},
    ]

    parts = [
        {"name": "Master_Figure", "mesh": figure_mesh, "material": 0},
        {"name": "Master_Sashes", "mesh": sashes_mesh, "material": 1},
        {"name": "Cliff_And_Pine", "mesh": cliff_pine_mesh, "material": 2},
        {"name": "Taiji_Qi_Ribbons", "mesh": qi_mesh, "material": 3},
    ]

    out_path = ROOT / "public" / "models" / "wudang_taiji_master.glb"
    write_glb(out_path, parts, materials)


if __name__ == "__main__":
    main()
