#!/usr/bin/env python3
"""
DEPRECATED: Legacy NumPy SDF Feishu generator.
Superseded by `scripts/blender/build_feishu_v2.py` — do NOT use this script to
regenerate production `public/models/wudang_feishu*.glb` assets; edit and run
`scripts/blender/build_feishu_v2.py` instead.

Bake sculpted 3D Wudang Red-and-White Giant Flying Squirrel (武当红白鼯鼠)
(武当红白鼯鼠 · Petaurista alborufus) -> public/models/wudang_feishu.glb.

100% procedural Python/NumPy SDF Surface Nets + seamless aerodynamic patagium wings
+ buoyant volumetric plush S-plume tail + glossy clearcoat eyes + subtle whiskers
+ Wudang cinnabar braided collar & gilded Taiji blessing medallion.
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
    make_double_sided_ribbon,
    make_uv_sphere,
    compute_smooth_normals,
    merge_meshes,
    srgb_to_linear,
    write_glb,
)


# Refined Wudang Museum-Collectible Palette (sRGB -> converted to linear for glTF COLOR_0)
COL_RUSSET_DEEP = np.array([0.48, 0.14, 0.08], dtype=np.float32)
COL_RUSSET_MAIN = np.array([0.76, 0.27, 0.14], dtype=np.float32)
COL_RUSSET_WARM = np.array([0.89, 0.41, 0.22], dtype=np.float32)
COL_CREAM_PURE  = np.array([0.99, 0.96, 0.90], dtype=np.float32)
COL_CREAM_WARM  = np.array([0.93, 0.86, 0.76], dtype=np.float32)
COL_EAR_PINK    = np.array([0.96, 0.71, 0.67], dtype=np.float32)
COL_CHEEK_BLUSH = np.array([0.95, 0.62, 0.56], dtype=np.float32)
COL_PAW_TAUPE   = np.array([0.86, 0.72, 0.62], dtype=np.float32)
COL_NOSE_BERRY  = np.array([0.46, 0.16, 0.15], dtype=np.float32)
COL_CORD_RED    = np.array([0.76, 0.12, 0.11], dtype=np.float32)
COL_GOLD_MING   = np.array([0.95, 0.78, 0.38], dtype=np.float32)


def mix_col(c1, c2, t):
    t = np.clip(t, 0.0, 1.0)[..., None]
    return c1 * (1.0 - t) + c2 * t


# ==============================================================================
# 1. BODY + HEAD + EARS + PAWS (High-res SDF Surface Nets)
# ==============================================================================

def feishu_body_sdf(p):
    """Seamless plush SDF for head, fluffy cheeks, rounded ears, plump torso, and 4 articulated paws."""
    px = np.abs(p[:, 0])
    py = p[:, 1]
    pz = p[:, 2]
    ps = np.stack([px, py, pz], axis=-1)

    # --- Cranium & adorable fluffy squirrel cheeks ---
    d_head = sd_ellipsoid(p, (0.0, 0.235, 0.445), (0.228, 0.198, 0.238))
    d_cheeks = sd_ellipsoid(ps, (0.152, 0.148, 0.495), (0.128, 0.106, 0.135))
    d_head = smin(d_head, d_cheeks, 0.088)
    # Soft tapered cute muzzle
    d_muzzle = sd_ellipsoid(p, (0.0, 0.168, 0.628), (0.092, 0.070, 0.092))
    d_head = smin(d_head, d_muzzle, 0.058)
    d_chin = sd_ellipsoid(p, (0.0, 0.112, 0.580), (0.072, 0.048, 0.074))
    d_head = smin(d_head, d_chin, 0.045)
    # Gentle brow cushion above eyes
    d_brow = sd_ellipsoid(ps, (0.098, 0.280, 0.568), (0.078, 0.050, 0.068))
    d_head = smin(d_head, d_brow, 0.058)
    # Tiny cute wind-swept forehead fur tuft ("一撮小呆毛") on crown!
    d_tuft1 = sd_round_cone(p, (0.0, 0.415, 0.46), (0.015, 0.468, 0.395), 0.036, 0.014)
    d_tuft2 = sd_round_cone(p, (-0.012, 0.412, 0.43), (-0.025, 0.452, 0.365), 0.026, 0.011)
    d_head = smin(d_head, smin(d_tuft1, d_tuft2, 0.018), 0.028)

    # Soft eye socket depression so glossy obsidian eyes nestle naturally in fur
    d_socket = sd_sphere(ps, (0.144, 0.218, 0.602), 0.073)
    d_head = smax(d_head, -d_socket, 0.026)

    # Gentle 'w' smile dimple under nose
    d_smile = sd_capsule(ps, (0.008, 0.130, 0.688), (0.042, 0.136, 0.666), 0.008)
    d_head = smax(d_head, -d_smile, 0.006)

    # --- Cute rounded squirrel ears (tilted gracefully back & out, with concave inner hollow) ---
    d_ear_outer = sd_rotated_ellipsoid(ps, (0.172, 0.382, 0.398), (0.074, 0.100, 0.043), rx=-0.30, ry=0.38, rz=-0.32)
    d_ear_tuft = sd_rotated_ellipsoid(ps, (0.196, 0.458, 0.370), (0.035, 0.046, 0.025), rx=-0.35, ry=0.35, rz=-0.42)
    d_ear = smin(d_ear_outer, d_ear_tuft, 0.035)
    d_ear_hollow = sd_rotated_ellipsoid(ps, (0.168, 0.380, 0.435), (0.047, 0.068, 0.033), rx=-0.30, ry=0.38, rz=-0.32)
    d_ear = smax(d_ear, -d_ear_hollow, 0.016)
    d_head = smin(d_head, d_ear, 0.032)

    # --- Plump aerodynamic torso & cozy belly ---
    d_neck = sd_round_cone(p, (0.0, 0.152, 0.34), (0.0, 0.095, 0.18), 0.155, 0.195)
    d_chest = sd_ellipsoid(p, (0.0, 0.048, 0.12), (0.235, 0.172, 0.285))
    d_belly = sd_ellipsoid(p, (0.0, 0.025, -0.14), (0.242, 0.165, 0.315))
    d_rump = sd_ellipsoid(p, (0.0, 0.038, -0.34), (0.188, 0.142, 0.205))
    d_torso = smin(d_neck, d_chest, 0.088)
    d_torso = smin(d_torso, d_belly, 0.115)
    d_torso = smin(d_torso, d_rump, 0.095)

    d_body = smin(d_head, d_torso, 0.075)

    # --- Forearms + cute 4-toed forepaws reaching forward of the wing leading edge ---
    d_uarm = sd_round_cone(ps, (0.17, 0.045, 0.19), (0.37, 0.038, 0.27), 0.084, 0.056)
    d_farm = sd_round_cone(ps, (0.37, 0.038, 0.27), (0.505, 0.032, 0.345), 0.054, 0.040)
    d_fpalm = sd_ellipsoid(ps, (0.532, 0.028, 0.378), (0.050, 0.025, 0.046))
    d_ftoes = sd_capsule(ps, (0.522, 0.024, 0.392), (0.542, 0.020, 0.438), 0.0145)
    for ox, oz in [(-0.025, 0.042), (-0.007, 0.052), (0.012, 0.048), (0.030, 0.036)]:
        dt = sd_capsule(ps, (0.528 + ox * 0.45, 0.025, 0.388), (0.534 + ox, 0.020, 0.395 + oz), 0.014)
        d_ftoes = smin(d_ftoes, dt, 0.008)
    # Styliform cartilage gliding spur sweeping gracefully out-back from wrist into wingtip
    d_spur = sd_round_cone(ps, (0.505, 0.032, 0.325), (0.635, 0.042, 0.230), 0.032, 0.018)

    d_fore = smin(d_uarm, d_farm, 0.036)
    d_fore = smin(d_fore, d_fpalm, 0.022)
    d_fore = smin(d_fore, d_ftoes, 0.010)
    d_fore = smin(d_fore, d_spur, 0.022)

    # --- Hind legs + cute tucked hind paws ---
    d_thigh = sd_round_cone(ps, (0.16, 0.018, -0.26), (0.30, 0.010, -0.39), 0.095, 0.056)
    d_shin = sd_round_cone(ps, (0.30, 0.010, -0.39), (0.385, 0.002, -0.495), 0.054, 0.038)
    d_hpalm = sd_ellipsoid(ps, (0.410, -0.002, -0.532), (0.043, 0.024, 0.052))
    d_htoes = sd_capsule(ps, (0.400, -0.004, -0.552), (0.418, -0.006, -0.598), 0.0135)
    for ox, oz in [(-0.021, -0.040), (0.0, -0.050), (0.021, -0.042)]:
        dt = sd_capsule(ps, (0.408 + ox * 0.4, -0.003, -0.548), (0.412 + ox, -0.006, -0.558 + oz), 0.013)
        d_htoes = smin(d_htoes, dt, 0.008)

    d_hind = smin(d_thigh, d_shin, 0.036)
    d_hind = smin(d_hind, d_hpalm, 0.020)
    d_hind = smin(d_hind, d_htoes, 0.010)

    d_all = smin(d_body, d_fore, 0.072)
    d_all = smin(d_all, d_hind, 0.072)

    # Seamless tail-root funnel transitioning into articulated Tail_Plume
    d_tailroot = sd_round_cone(p, (0.0, 0.045, -0.36), (0.0, 0.068, -0.50), 0.125, 0.082)
    d_all = smin(d_all, d_tailroot, 0.075)

    # Ultra-gentle plush fur texture wave (suppressed on face)
    fluff = 0.0018 * (
        np.sin(p[:, 0] * 34.0 + p[:, 2] * 20.0)
        * np.cos(p[:, 1] * 30.0 - p[:, 2] * 16.0)
    )
    face_calm = smoothstep(0.45, 0.62, pz)
    return d_all + fluff * (1.0 - 0.88 * face_calm)


def feishu_body_color(verts, normals, ao):
    """Iconic Wudang Petaurista alborufus red-and-white fur coloring with soft plush AO."""
    x, y, z = verts[:, 0], verts[:, 1], verts[:, 2]
    ax = np.abs(x)
    ny = normals[:, 1]

    head_mask = smoothstep(0.24, 0.42, z)
    cap_line_body = -0.015 + 0.04 * np.cos(ax * 5.0)
    cap_line_head = (
        0.262
        + 0.078 * smoothstep(0.06, 0.20, ax)
        - 0.038 * np.exp(-((x / 0.085) ** 2)) * smoothstep(0.42, 0.58, z)
    )
    cap_line = cap_line_body * (1.0 - head_mask) + cap_line_head * head_mask

    ear_zone = (
        smoothstep(0.29, 0.36, y)
        * smoothstep(0.10, 0.16, ax)
        * smoothstep(0.28, 0.36, z)
        * (1.0 - smoothstep(0.46, 0.54, z))
    )
    dorsal_t = smoothstep(cap_line - 0.036, cap_line + 0.044, y + 0.04 * ny)
    dorsal_t = np.maximum(dorsal_t, ear_zone * 0.96)

    # Keep muzzle & chin pure cream
    muzzle_white = smoothstep(0.54, 0.64, z) * (1.0 - smoothstep(0.20, 0.28, y))
    dorsal_t = dorsal_t * (1.0 - muzzle_white)

    sun_ridge = smoothstep(-0.1, 0.85, ny) * (1.0 - 0.32 * smoothstep(0.12, 0.52, ax))
    russet_col = mix_col(COL_RUSSET_DEEP, COL_RUSSET_MAIN, smoothstep(0.15, 0.72, ao))
    russet_col = mix_col(russet_col, COL_RUSSET_WARM, sun_ridge * 0.56)

    cream_col = mix_col(COL_CREAM_WARM, COL_CREAM_PURE, smoothstep(0.26, 0.86, ao) * 0.7 + 0.3 * head_mask)
    col = mix_col(cream_col, russet_col, dorsal_t)

    # Concave inner ear warm shell-pink
    inner_ear = (
        ear_zone
        * smoothstep(0.25, 0.78, normals[:, 2])
        * smoothstep(0.37, 0.415, z)
        * (1.0 - smoothstep(0.43, 0.47, y))
    )
    col = mix_col(col, COL_EAR_PINK, inner_ear * 0.92)

    # Soft rosy cheek blush below eyes
    d_blush = np.sqrt(((ax - 0.160) / 0.072) ** 2 + ((y - 0.155) / 0.044) ** 2 + ((z - 0.558) / 0.064) ** 2)
    blush = np.exp(-d_blush * d_blush * 1.8) * (1.0 - dorsal_t)
    col = mix_col(col, COL_CHEEK_BLUSH, blush * 0.34)

    # Warm paw tips
    fore_paw = smoothstep(0.47, 0.54, ax) * smoothstep(0.31, 0.39, z)
    hind_paw = smoothstep(0.35, 0.43, ax) * smoothstep(-0.46, -0.55, z)
    col = mix_col(col, COL_PAW_TAUPE, np.clip(fore_paw + hind_paw, 0.0, 1.0) * 0.48)

    # Gentle warm brown lash shadow right around socket (soft, never harsh black)
    d_eye_rim = np.sqrt((ax - 0.134) ** 2 + (y - 0.218) ** 2 + (z - 0.580) ** 2)
    eye_rim = np.exp(-((d_eye_rim - 0.072) / 0.016) ** 2) * smoothstep(0.51, 0.58, z)
    col = mix_col(col, COL_RUSSET_DEEP * 0.68, eye_rim * 0.26)

    ao_shade = 0.68 + 0.32 * ao[:, None]
    return srgb_to_linear(np.clip(col * ao_shade, 0.0, 1.0))


# ==============================================================================
# 2. SEAMLESS AERODYNAMIC PATAGIUM WINGS (LEFT & RIGHT NODES)
# ==============================================================================

def build_wing_patagium(side=+1.0):
    """
    Smoothly integrated, thick plush airfoil-cambered gliding membrane flowing seamlessly
    from forearm & styliform wrist spur all the way back into the hind ankle, with zero sharp notches!
    """
    nu = 24
    nv = 28
    us = np.linspace(0.0, 1.0, nu, dtype=np.float32)
    vs = np.linspace(0.0, 1.0, nv, dtype=np.float32)
    UU, VV = np.meshgrid(us, vs, indexing='ij')
    sin_v = np.maximum(np.sin(VV * math.pi), 0.0)
    sin_u = np.maximum(np.sin(UU * math.pi), 0.0)

    # Root tucked cleanly inside torso & arm/leg shoulder creases
    x_root = 0.155 + 0.025 * sin_v
    z_root = 0.22 * (1.0 - VV) + (-0.42) * VV
    y_root = 0.042 - 0.022 * VV

    # Leading edge sweeps smoothly along forearm to wrist spur (0.64, 0.23), then arches gracefully to ankle (0.40, -0.49)
    # Smooth continuous gliding kite outline (zero pinched notches!)
    spur_arc = 0.145 * np.exp(-((VV - 0.18) / 0.24) ** 2)
    mid_scoop = -0.032 * (sin_v ** 1.4) * smoothstep(0.28, 0.72, VV)
    x_outer = 0.52 * (1.0 - VV) + 0.39 * VV + spur_arc + mid_scoop
    z_outer = 0.315 * (1.0 - VV) + (-0.495) * VV + 0.055 * sin_v * (1.0 - 0.65 * VV)
    y_outer = 0.036 * (1.0 - VV) + 0.004 * VV - 0.012 * sin_v

    x_mid = x_root * (1.0 - UU) + x_outer * UU
    z_mid = z_root * (1.0 - UU) + z_outer * UU
    camber = 0.088 * sin_u * (0.42 + 0.58 * sin_v)
    tip_curl = 0.034 * (UU ** 2.1) * (1.0 - 0.35 * VV)
    y_mid = y_root * (1.0 - UU) + y_outer * UU + camber + tip_curl

    # Rounded plush airfoil thickness
    rim_profile = np.sqrt(np.clip(1.0 - (np.maximum(UU - 0.86, 0.0) / 0.145) ** 2, 0.06, 1.0))
    edge_soft = np.sqrt(np.clip(sin_v, 0.18, 1.0))
    half_th = (0.046 * ((1.0 - UU) ** 1.15) + 0.016) * rim_profile * (0.62 + 0.38 * edge_soft)

    top_pos = np.stack([side * x_mid, y_mid + half_th, z_mid], axis=-1).reshape(-1, 3)
    bot_pos = np.stack([side * x_mid, y_mid - half_th * 0.80, z_mid], axis=-1).reshape(-1, 3)
    n_grid = nu * nv

    tris = []
    for i in range(nu - 1):
        for j in range(nv - 1):
            a = i * nv + j
            b = (i + 1) * nv + j
            c = i * nv + j + 1
            d = (i + 1) * nv + j + 1
            if side > 0:
                tris.extend([(a, b, c), (b, d, c), (n_grid + a, n_grid + c, n_grid + b), (n_grid + b, n_grid + c, n_grid + d)])
            else:
                tris.extend([(a, c, b), (b, c, d), (n_grid + a, n_grid + b, n_grid + c), (n_grid + b, n_grid + d, n_grid + c)])

    def add_seam_strip(idx_list, flip=False):
        for k in range(len(idx_list) - 1):
            t0, t1 = idx_list[k], idx_list[k + 1]
            b0, b1 = n_grid + t0, n_grid + t1
            if (side > 0) ^ flip:
                tris.extend([(t0, b0, t1), (t1, b0, b1)])
            else:
                tris.extend([(t0, t1, b0), (t1, b1, b0)])

    add_seam_strip([(nu - 1) * nv + j for j in range(nv)], flip=False)
    add_seam_strip([i * nv + 0 for i in range(nu)], flip=True)
    add_seam_strip([i * nv + (nv - 1) for i in range(nu)], flip=False)
    add_seam_strip([0 * nv + j for j in range(nv)], flip=True)

    pos = np.vstack([top_pos, bot_pos]).astype(np.float32)
    tris = np.asarray(tris, dtype=np.uint32)
    normals = compute_smooth_normals(pos, tris)
    if float(np.mean(normals[:n_grid, 1])) < 0.0:
        tris = tris[:, [0, 2, 1]].copy()
        normals = -normals

    uv_grid = np.stack([UU, VV], axis=-1).reshape(-1, 2)
    uvs = np.vstack([uv_grid, uv_grid]).astype(np.float32)
    u_all, v_all = uvs[:, 0], uvs[:, 1]
    is_top = np.concatenate([np.ones(n_grid, dtype=np.float32), np.zeros(n_grid, dtype=np.float32)])

    scallop = 0.028 * np.sin(v_all * math.pi * 6.0)
    border_cream = smoothstep(0.77 + scallop, 0.90 + scallop, u_all)
    dorsal_c = mix_col(COL_RUSSET_MAIN, COL_RUSSET_WARM, 0.35 + 0.42 * np.maximum(np.sin(u_all * math.pi), 0.0))
    dorsal_c = mix_col(dorsal_c, COL_RUSSET_DEEP, (1.0 - smoothstep(0.0, 0.30, u_all)) * 0.32)
    dorsal_c = mix_col(dorsal_c, COL_CREAM_PURE, border_cream * 0.94)

    ventral_c = mix_col(COL_CREAM_WARM, COL_CREAM_PURE, 0.40 + 0.50 * u_all)
    col = mix_col(ventral_c, dorsal_c, is_top)

    ao = (0.78 + 0.22 * smoothstep(0.0, 0.38, u_all)).astype(np.float32)
    col = np.clip(col * (0.76 + 0.24 * ao[:, None]), 0.0, 1.0)
    uv1s = np.stack([ao, u_all], axis=-1).astype(np.float32)

    return {
        "positions": pos,
        "normals": normals,
        "uvs": uvs,
        "uv1s": uv1s,
        "colors": srgb_to_linear(col),
        "indices": tris,
    }


# ==============================================================================
# 3. BUOYANT PLUSH S-PLUME TAIL (SEAMLESSLY ROOTED IN RUMP)
# ==============================================================================

def build_tail_plume():
    """
    Lush, buoyant upward-sweeping S-plume flying squirrel tail with fuller mid-plushness
    and seamless flared root tucked right into the rump.
    """
    ctrl = [
        [0.00,  0.00,  0.04],   # tucked cleanly inside rump!
        [0.00,  0.04, -0.18],
        [0.04,  0.14, -0.44],
        [0.06,  0.22, -0.72],
        [0.01,  0.23, -1.00],
        [-0.04, 0.17, -1.24],
    ]
    pts_dense = catmull_rom_chain(ctrl, samples_per_seg=12, closed=False)
    pts, _ = sample_curve_arclength(pts_dense, 44)

    def tail_profile(UU, TT):
        # Smooth seamless flared root -> lush cloud-like plush plume -> soft pointed brush tip!
        sin_env = np.maximum(np.sin(np.power(np.clip(UU, 0.0, 1.0), 0.72) * math.pi), 0.0)
        envelope = 0.095 * (1.0 - smoothstep(0.0, 0.22, UU)) + (0.072 + 0.128 * sin_env) * smoothstep(0.0, 0.16, UU)
        tip_taper = 1.0 - smoothstep(0.82, 1.0, UU) * 0.80
        r_base = envelope * tip_taper
        # Gentle organic plush tufts
        fluff = 1.0 + 0.048 * np.sin(UU * 22.0 + np.cos(TT * 3.0)) + 0.042 * np.cos(TT * 4.0)
        rN = r_base * 0.86 * fluff * np.cos(TT)
        rB = r_base * 1.16 * fluff * np.sin(TT)
        return rN, rB

    def tail_color(pos, nrm, uvs):
        u = uvs[:, 0]
        # Matches rump russet seamlessly at u=0 -> warm sunlit cinnamon -> luminous Xuan-cream brush tip!
        c = mix_col(COL_RUSSET_MAIN, COL_RUSSET_WARM, smoothstep(0.18, 0.58, u) * 0.72)
        c = mix_col(c, COL_RUSSET_DEEP, smoothstep(0.45, 0.68, u) * (1.0 - smoothstep(0.68, 0.84, u)) * 0.30)
        c = mix_col(c, COL_CREAM_PURE, smoothstep(0.68, 0.93, u))
        belly = smoothstep(0.15, -0.75, nrm[:, 1]) * (1.0 - smoothstep(0.65, 0.90, u))
        c = mix_col(c, COL_CREAM_WARM, belly * 0.45)
        ao = 0.84 + 0.16 * smoothstep(0.0, 0.25, u)
        return srgb_to_linear(np.clip(c * ao[:, None], 0.0, 1.0))

    def tail_uv1(pos, nrm, uvs):
        u = uvs[:, 0]
        ao = 0.82 + 0.18 * smoothstep(0.0, 0.22, u)
        return np.stack([ao, u], axis=-1).astype(np.float32)

    return make_swept_tube(
        pts,
        radial_segs=22,
        profile_fn=tail_profile,
        color_fn=tail_color,
        uv1_fn=tail_uv1,
        init_up=(0.0, 1.0, 0.0),
        cap_start=True,
        cap_end=True,
    )


# ==============================================================================
# 4. GLOSSY EYES + CATCHLIGHTS + NOSE + DELICATE WHISKERS
# ==============================================================================

def build_eyes_nose_whiskers():
    eye_parts = []
    catch_parts = []

    for s in (-1.0, 1.0):
        ex, ey, ez = s * 0.130, 0.218, 0.572
        eye_parts.append(make_uv_sphere(
            center=(ex, ey, ez),
            radius=0.068,
            seg_u=24, seg_v=18,
            color=srgb_to_linear((0.052, 0.036, 0.030)),
            ao=1.0, mask=1.0,
            scale=(0.95, 1.05, 0.92),
        ))
        eye_parts.append(make_uv_sphere(
            center=(ex + s * 0.012, ey - 0.015, ez + 0.022),
            radius=0.052,
            seg_u=18, seg_v=12,
            color=srgb_to_linear((0.28, 0.14, 0.055)),
            ao=1.0, mask=0.8,
            scale=(0.90, 0.90, 0.85),
        ))
        # Crisp twin catchlights
        catch_parts.append(make_uv_sphere(
            center=(ex + s * 0.018, ey + 0.026, ez + 0.054),
            radius=0.0168,
            seg_u=12, seg_v=10,
            color=srgb_to_linear((1.0, 0.99, 0.97)),
            ao=1.0, mask=1.0,
            scale=(1.0, 1.05, 0.55),
        ))
        catch_parts.append(make_uv_sphere(
            center=(ex - s * 0.014, ey - 0.022, ez + 0.054),
            radius=0.0085,
            seg_u=10, seg_v=8,
            color=srgb_to_linear((0.99, 0.95, 0.88)),
            ao=1.0, mask=1.0,
            scale=(1.0, 1.0, 0.55),
        ))

    # Cute heart-button berry nose
    nose = make_uv_sphere(
        center=(0.0, 0.175, 0.708),
        radius=0.025,
        seg_u=18, seg_v=12,
        color=srgb_to_linear(COL_NOSE_BERRY),
        ao=0.95, mask=0.5,
        scale=(1.22, 0.86, 0.80),
    )

    # 6 ultra-delicate tapered plush squirrel whiskers sweeping gently back along cheeks
    whisker_meshes = []
    for s in (-1.0, 1.0):
        for dy, dz, spread_y, length in [
            (0.006, 0.004, 0.028, 0.145),
            (-0.006, 0.000, -0.004, 0.165),
            (-0.018, -0.006, -0.032, 0.132),
        ]:
            w_ctrl = [
                [s * 0.072, 0.162 + dy, 0.642 + dz],
                [s * (0.072 + length * 0.55), 0.162 + dy + spread_y * 0.5, 0.635 + dz - length * 0.18],
                [s * (0.072 + length), 0.162 + dy + spread_y, 0.618 + dz - length * 0.45],
            ]
            w_pts, _ = sample_curve_arclength(catmull_rom_chain(w_ctrl, 6), 10)

            def w_prof(UU, TT):
                r = 0.0042 * (1.0 - 0.72 * UU)
                return r * np.cos(TT), r * np.sin(TT)

            def w_col(pos, nrm, uvs):
                return np.tile(srgb_to_linear((0.86, 0.78, 0.70)), (len(pos), 1))

            whisker_meshes.append(make_swept_tube(w_pts, radial_segs=6, profile_fn=w_prof, color_fn=w_col))

    return merge_meshes(eye_parts), merge_meshes(catch_parts), merge_meshes([nose] + whisker_meshes)


# ==============================================================================
# 5. WUDANG CINNABAR SILK COLLAR + WIND-SWEPT RIBBONS + GILDED TAIJI CHARM
# ==============================================================================

def build_wudang_charm():
    """
    Visibly proud braided cinnabar-red Daoist silk collar wrapping neatly around the neck,
    twin fluttering silk ribbons streaming gracefully from the nape over the russet cloak,
    and a sculpted gilded-bronze Wudang Taiji Blessing Medallion hanging at the chest.
    """
    angles = np.linspace(0.0, 2.0 * math.pi, 48, endpoint=True)
    # Fits cleanly OUTSIDE the neck fur so the cinnabar collar is clearly visible from all angles!
    cx = 0.194 * np.sin(angles)
    cy = 0.135 - 0.125 * np.cos(angles) + 0.015 * np.cos(2.0 * angles)
    cz = 0.258 + 0.148 * np.cos(angles)
    cord_pts = np.stack([cx, cy, cz], axis=-1).astype(np.float32)

    def cord_prof(UU, TT):
        r = 0.0175 * (1.0 + 0.12 * np.sin(UU * 56.0 + TT * 2.0))
        return r * np.cos(TT), r * np.sin(TT)

    def cord_col(pos, nrm, uvs):
        shade = 0.80 + 0.20 * np.sin(uvs[:, 0] * 56.0)
        return srgb_to_linear(np.clip(COL_CORD_RED[None, :] * shade[:, None], 0.0, 1.0))

    cord_mesh = make_swept_tube(cord_pts, radial_segs=12, profile_fn=cord_prof, color_fn=cord_col, cap_start=False, cap_end=False)

    def silk_col(pos, nrm, uvs):
        u = uvs[:, 0]
        # Silky smooth cinnabar satin fading slightly brighter toward fluttering ribbon tips
        c = mix_col(COL_CORD_RED * 0.90, np.array([0.88, 0.22, 0.16], dtype=np.float32), 0.35 + 0.45 * u)
        return srgb_to_linear(np.clip(c, 0.0, 1.0))

    # Twin delicate fluttering cinnabar silk nape ribbons trailing back above the shoulders!
    ribbon_meshes = [cord_mesh]
    for s, dy_w in [(-1.0, 0.025), (1.0, -0.010)]:
        r_ctrl = [
            [0.0, 0.275, 0.115],
            [s * 0.075, 0.265 + dy_w * 0.5, -0.04],
            [s * 0.145, 0.245 + dy_w, -0.22],
            [s * 0.110, 0.255 + dy_w * 0.8, -0.39],
        ]
        r_pts, _ = sample_curve_arclength(catmull_rom_chain(r_ctrl, 8), 22)
        ribbon_meshes.append(make_double_sided_ribbon(
            r_pts,
            width_fn=lambda u: 0.016 + 0.012 * u * (1.0 - 0.35 * smoothstep(0.85, 1.0, u)),
            thickness_fn=lambda u: 0.0045 * np.ones_like(u),
            twist_fn=lambda u, s=s: s * 0.45 * np.sin(u * math.pi),
            cross_segs=8,
            init_up=(0.0, 1.0, 0.0),
            color_fn=silk_col,
        ))
    # Small cinnabar knot bead at nape
    ribbon_meshes.append(make_uv_sphere(
        center=(0.0, 0.276, 0.116), radius=0.024, seg_u=12, seg_v=10,
        color=srgb_to_linear(COL_CORD_RED), scale=(1.15, 0.85, 0.95),
    ))

    # Gilded-bronze Wudang Taiji Blessing Medallion hanging clearly below the chin
    def charm_sdf(p):
        q = p - np.array([0.0, -0.010, 0.412], dtype=np.float32)
        ca, sa = math.cos(-0.42), math.sin(-0.42)
        qy = q[:, 1] * ca - q[:, 2] * sa
        qz = q[:, 1] * sa + q[:, 2] * ca
        qx = q[:, 0]
        r_xy = np.sqrt(qx * qx + qy * qy + 1e-12)
        d_disc = sd_ellipsoid(np.stack([qx, qy, qz], axis=-1), (0, 0, 0), (0.060, 0.060, 0.015))
        d_ring = sd_torus(np.stack([qx, qy, qz], axis=-1), (0, 0, 0), 0.055, 0.010, axis='z')
        d = smin(d_disc, d_ring, 0.004)
        d_bail = sd_torus(np.stack([qx, qy, qz], axis=-1), (0, 0.064, 0), 0.016, 0.0065, axis='x')
        d = smin(d, d_bail, 0.003)
        # Raised Taiji S-curve & yin-yang eyes on front face
        s_curve = qx - 0.020 * np.sin(qy / 0.048 * math.pi)
        yin_ridge = np.exp(-((s_curve / 0.0075) ** 2)) * smoothstep(0.048, 0.038, r_xy) * smoothstep(0.0, 0.012, qz)
        return d - 0.005 * yin_ridge

    def charm_col(verts, normals, ao):
        return srgb_to_linear(np.clip(COL_GOLD_MING[None, :] * (0.70 + 0.30 * ao[:, None]), 0.0, 1.0))

    medallion = extract_surface_nets(
        charm_sdf,
        bmin=(-0.09, -0.09, 0.32),
        bmax=(0.09, 0.09, 0.50),
        res=(36, 36, 36),
        newton_steps=2,
        taubin_iters=1,
        ao_scale=0.025,
        color_fn=charm_col,
    )
    gold_parts = [medallion]
    for s in (-1.0, 1.0):
        gold_parts.append(make_uv_sphere(
            center=(s * 0.072, 0.032, 0.395), radius=0.018, seg_u=12, seg_v=10,
            color=srgb_to_linear(COL_GOLD_MING),
        ))

    return merge_meshes(ribbon_meshes), merge_meshes(gold_parts)


def main():
    print("[Feishu V2] Extracting SDF plush body + head + ears + paws (82x58x86)...")
    body_mesh = extract_surface_nets(
        feishu_body_sdf,
        bmin=(-0.68, -0.24, -0.68),
        bmax=(0.68, 0.54, 0.76),
        res=(82, 58, 86),
        newton_steps=3,
        taubin_iters=2,
        ao_scale=0.075,
        ao_strength=1.05,
        color_fn=feishu_body_color,
    )
    print(f"  Body_Plush: {len(body_mesh['positions']):,} verts, {len(body_mesh['indices']):,} tris")

    wing_l = build_wing_patagium(side=+1.0)
    wing_r = build_wing_patagium(side=-1.0)
    tail_mesh = build_tail_plume()
    eyes_mesh, catch_mesh, nose_whiskers = build_eyes_nose_whiskers()
    cord_mesh, gold_mesh = build_wudang_charm()

    materials = [
        {"name": "Feishu_Plush_Fur", "pbrMetallicRoughness": {"baseColorFactor": [1, 1, 1, 1], "metallicFactor": 0.0, "roughnessFactor": 0.86}},
        {"name": "Feishu_Eye_Obsidian", "pbrMetallicRoughness": {"baseColorFactor": [1, 1, 1, 1], "metallicFactor": 0.06, "roughnessFactor": 0.04}},
        {"name": "Feishu_Eye_Catchlight", "pbrMetallicRoughness": {"baseColorFactor": [1, 1, 1, 1], "metallicFactor": 0.0, "roughnessFactor": 0.05}, "emissiveFactor": [0.96, 0.94, 0.90]},
        {"name": "Feishu_Nose_Soft", "pbrMetallicRoughness": {"baseColorFactor": [1, 1, 1, 1], "metallicFactor": 0.0, "roughnessFactor": 0.32}},
        {"name": "Wudang_Cinnabar_Cord", "pbrMetallicRoughness": {"baseColorFactor": [1, 1, 1, 1], "metallicFactor": 0.0, "roughnessFactor": 0.68}},
        {"name": "Wudang_Ming_Gold", "pbrMetallicRoughness": {"baseColorFactor": [1, 1, 1, 1], "metallicFactor": 0.88, "roughnessFactor": 0.22}},
    ]

    parts = [
        {"name": "Body_Plush", "mesh": body_mesh, "material": 0},
        {"name": "Wing_Patagium_L", "mesh": wing_l, "material": 0},
        {"name": "Wing_Patagium_R", "mesh": wing_r, "material": 0},
        {"name": "Tail_Plume", "mesh": tail_mesh, "material": 0, "translation": [0.0, 0.052, -0.445]},
        {"name": "Eyes_Obsidian", "mesh": eyes_mesh, "material": 1},
        {"name": "Eye_Catchlights", "mesh": catch_mesh, "material": 2},
        {"name": "Nose_And_Whiskers", "mesh": nose_whiskers, "material": 3},
        {"name": "Wudang_Charm_Cord", "mesh": cord_mesh, "material": 4},
        {"name": "Wudang_Charm_Gold", "mesh": gold_mesh, "material": 5},
    ]

    out_path = ROOT / "public" / "models" / "wudang_feishu.glb"
    write_glb(out_path, parts, materials)


if __name__ == "__main__":
    main()
