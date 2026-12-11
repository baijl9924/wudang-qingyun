#!/usr/bin/env python3
"""
Blender 3.4.1 script: Sculpt & export `zixiao_cliff_island.glb` (v3 High-Craft Song Shanshui Edition)
(武当展旗峰浮空崖岛 · 斧劈皴变质石英岩山体 + 护崖石垣 + 悬崖古松)

Run:
  blender --background --python scripts/blender_build_zixiao_cliff_island.py

Coordinate Contract:
  - Origin (0, 0, 0) maps in Three.js to world (0.0, TERRACE2_Y = 3.60m, -66.52m).
  - Blender +X -> World +X
  - Blender +Y -> World -Z (deeper north under Act 2 Plaza, Zixiao Hall & Rear Courtyard!)
  - Blender -Y -> World +Z (south toward Taiji Cloud Bridge)
  - Blender +Z -> World +Y (up)

Architectural & Geological Guarantees:
  1. ZERO bridge intrusion: strictly zero vertices in |X| < 4.55m for Y_blender < 1.0 (Z_world > -67.52m).
  2. ZERO Terrace 1 water-plane piercing: front cliff roots (Y_blender < 6.5m) stay at Z_blender >= -3.45m (Y_world >= +0.15m).
  3. ZERO rear floating void: cliff massif extends solidly to Y_blender = 43.2m (Z_world = -109.72m),
     supporting the entire Act 2 plaza, Zixiao Main Hall outer bays, and the Rear Mountain Courtyard!
  4. ZERO UV stretching: box-projected world-scale UVs + baked vertex color channels:
       R = cavity/crevice AO, G = horizontal ledge moss mask, B = vertical rock-to-mist root factor.
  5. Sculpted 3D Song-Shanshui cliffside Wudang pines (`Zixiao_Cliff_Pines`) clinging to rocky ledges!
"""
import math
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector, Matrix, Euler
import numpy as np
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent
OUT_GLB = REPO_ROOT / "public" / "models" / "zixiao_cliff_island.glb"
TEX_DIR = Path("/tmp/wudang_blender_tex/island_v3")
TEX_DIR.mkdir(parents=True, exist_ok=True)
OUT_GLB.parent.mkdir(parents=True, exist_ok=True)


# ---------------------------------------------------------------------------
# 1. PROCEDURAL HIGH-RES WUDANG QUARTZITE CLIFF TEXTURES (Tileable World-Space)
# ---------------------------------------------------------------------------
def _tileable_fbm(w, h, scales, seed=53):
    rng = np.random.default_rng(seed)
    acc = np.zeros((h, w), dtype=np.float32)
    amp = 0.55
    for gx, gy in scales:
        g = rng.random((gy, gx), dtype=np.float32)
        g_pad = np.pad(g, ((1, 1), (1, 1)), mode="wrap")
        im = Image.fromarray(np.uint8(g_pad * 255)).resize(
            (int(w * (gx + 2) / gx), int(h * (gy + 2) / gy)), Image.Resampling.BICUBIC
        )
        arr = np.asarray(im, dtype=np.float32) / 255.0
        ox, oy = int(w / gx), int(h / gy)
        acc += arr[oy:oy + h, ox:ox + w] * amp
        amp *= 0.50
    return (acc - acc.min()) / max(1e-5, acc.max() - acc.min())


def _height_to_normal(hmap, strength=5.6):
    dx = np.roll(hmap, -1, axis=1) - np.roll(hmap, 1, axis=1)
    dy = np.roll(hmap, -1, axis=0) - np.roll(hmap, 1, axis=0)
    nx, ny, nz = -dx * strength, dy * strength, np.ones_like(hmap)
    ln = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
    rgb = np.stack([(nx / ln) * 0.5 + 0.5, (ny / ln) * 0.5 + 0.5, (nz / ln) * 0.5 + 0.5], axis=-1)
    return Image.fromarray(np.uint8(np.clip(rgb * 255, 0, 255)), mode="RGB")


def generate_quartzite_textures():
    """Tileable Wudang ax-cut quartzite cliff base + crisp normal map (NO fake painted fog!)."""
    W, H = 512, 512
    yy = np.linspace(0.0, 1.0, H, dtype=np.float32)[:, None]
    rng = np.random.default_rng(701)

    macro = _tileable_fbm(W, H, [(4, 4), (8, 8), (16, 16)], seed=41)
    strata = _tileable_fbm(W, H, [(6, 20), (14, 44), (28, 88)], seed=89)
    cracks = _tileable_fbm(W, H, [(24, 6), (48, 12), (96, 24)], seed=131)
    grain = rng.normal(0.0, 0.035, size=(H, W)).astype(np.float32)

    # Crisp angular Wudang horizontal bedding planes + sheared vertical ax-cut fractures
    warp_y = yy * math.tau * 6.0 + (macro - 0.5) * 3.2 + (strata - 0.5) * 1.4
    bedding = 0.5 + 0.5 * np.tanh(np.sin(warp_y) * 2.4)
    cleft = np.clip((0.38 - cracks) * 3.0, 0.0, 1.0)
    h_smooth = np.clip(strata * 0.36 + bedding * 0.40 + cracks * 0.24 - cleft * 0.28, 0.0, 1.0)
    h = np.clip(h_smooth + grain, 0.0, 1.0)

    # Song-ink Wudang blue-grey slate & warm weathered limestone ochre veins (zero purple/pink cast!)
    r = 56.0 + h * 84.0 - cleft * 30.0
    g = 64.0 + h * 88.0 - cleft * 30.0
    b = 68.0 + h * 88.0 - cleft * 28.0

    ochre = np.clip((macro - 0.52) * 2.4, 0.0, 1.0) * bedding
    r = r * (1.0 - ochre * 0.32) + 148.0 * (ochre * 0.32)
    g = g * (1.0 - ochre * 0.32) + 136.0 * (ochre * 0.32)
    b = b * (1.0 - ochre * 0.32) + 112.0 * (ochre * 0.32)

    p_base = TEX_DIR / "wudang_quartzite_base.jpg"
    p_nor = TEX_DIR / "wudang_quartzite_nor.jpg"
    Image.fromarray(np.uint8(np.clip(np.stack([r, g, b], axis=-1), 0, 255)), mode="RGB").save(p_base, quality=90)
    _height_to_normal(h_smooth, strength=7.2).save(p_nor, quality=88)
    return str(p_base), str(p_nor)


# ---------------------------------------------------------------------------
# 2. GEOLOGICAL SCULPTING HELPERS (Ax-Cut Strata Blocks & Karst Crag Columns)
# ---------------------------------------------------------------------------
def _hash3(x, y, z):
    v = math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123
    return v - math.floor(v)


def _fbm3_scalar(x, y, z):
    """Fast smooth-yet-angular 3D trig-ridge geological displacement."""
    n1 = math.sin(x * 0.55 + y * 0.38 + z * 0.72) * math.cos(y * 0.47 - z * 0.61 + x * 0.29)
    n2 = math.sin(x * 1.32 - z * 1.18 + y * 0.84) * math.cos(x * 0.91 + y * 1.24 + z * 0.52)
    n3 = math.sin(x * 2.75 + y * 2.10 - z * 1.95)
    raw = n1 * 0.52 + n2 * 0.32 + n3 * 0.16
    # Sharpen toward angular Song 斧劈皴 rock planes
    return math.copysign(abs(raw) ** 0.72, raw)


def add_faceted_karst_crag(
    bm,
    center_xy,
    rx,
    ry,
    z_top,
    z_bot,
    segs=14,
    tiers=7,
    seed=0.0,
    top_flat=True,
    taper_pow=1.32,
    overhang=0.08,
    strata_freq=3.2,
    skew_xy=(0.0, 0.0),
    rect_power=2.6,
):
    """
    Create a crisp, angular, multi-terraced Song Shanshui karst crag mass:
      - Faceted horizontal geological strata shelves (real ledges & undercuts, NOT smooth cones!)
      - Sharp vertical fracture cleavages along polygonal azimuths
      - Clean flat or beveled rock crown seated snugly beneath Ming stone terrace cornices
    """
    cx, cy = center_xy
    sx_skew, sy_skew = skew_xy
    height = max(0.3, z_top - z_bot)

    # Precompute sharp azimuthal facet radii (breaks cylindrical symmetry into bold angular cliff ribs!)
    az_ribs = []
    for s in range(segs):
        ang = (s / segs) * math.tau
        rib = (
            1.0
            + 0.16 * math.sin(ang * 3.0 + seed * 1.7)
            + 0.12 * math.cos(ang * 5.0 - seed * 2.3)
            + 0.08 * math.sin(ang * 7.0 + seed * 0.9)
        )
        az_ribs.append((ang, rib))

    rings = []
    for ti in range(tiers + 1):
        t = ti / tiers  # 0=top, 1=bottom tip
        # Non-linear vertical step spacing creates crisp alternating sheer faces & horizontal ledges!
        z_lin = z_top - height * (t ** 1.04)
        if ti == 0 and top_flat:
            rad_scale = 1.0
            z_step = 0.0
        else:
            # Broad stepped Song Shanshui massif profile (NO pinched ice-cream spinning tops!)
            brow = overhang * math.sin(min(1.0, t / 0.32) * math.pi)
            shelf = 0.085 * math.tanh(math.sin(t * math.pi * strata_freq + seed * 0.6) * 2.8) * (1.0 - t * 0.35)
            base_taper = 0.56 + 0.44 * max(0.0, 1.0 - t) ** taper_pow
            rad_scale = max(0.46, base_taper + brow + shelf)
            z_step = 0.0 if ti in (0, tiers) else 0.16 * math.sin(t * math.pi * strata_freq + seed)

        ring = []
        for s in range(segs):
            ang, rib = az_ribs[s]
            ca, sa = math.cos(ang), math.sin(ang)

            # Superellipse upper crown hugs rectangular terrace edges cleanly, transitioning to angular karst below
            p_exp = 2.0 + (rect_power - 2.0) * max(0.0, 1.0 - t * 1.9)
            denom = (abs(ca) ** p_exp + abs(sa) ** p_exp) ** (1.0 / p_exp)
            ux, uy = ca / max(1e-4, denom), sa / max(1e-4, denom)

            # Layered rock noise
            px_est = cx + ux * rx * rad_scale
            py_est = cy + uy * ry * rad_scale
            pz_est = z_lin + z_step
            f3 = _fbm3_scalar(px_est * 0.34 + seed, py_est * 0.34 - seed, pz_est * 0.65)

            mod = rib * (1.0 + f3 * (0.06 if (ti == 0 and top_flat) else 0.22 * math.sin(t * math.pi * 0.92 + 0.12)))
            wx = cx + ux * rx * rad_scale * mod + sx_skew * (t ** 1.4)
            wy = cy + uy * ry * rad_scale * mod + sy_skew * (t ** 1.4)
            wz = z_lin + (0.0 if (ti == 0 and top_flat) else z_step + f3 * 0.26 * math.sin(t * math.pi))

            # Enforce strict bridge corridor clearance (|X| >= 4.55m whenever front face Y < 1.15m!)
            if wy < 1.15 and abs(wx) < 4.55:
                if abs(cx) >= 3.2:
                    wx = math.copysign(max(abs(wx), 4.62), cx)
                else:
                    wy = max(wy, 1.20)

            # Clamp top strictly below terrace floor/water (Z <= z_top)
            if wz > z_top:
                wz = z_top

            # Keep front chasm roots (Y < 7.0m) strictly above Terrace 1 mirror water plane (Z >= -3.42m)!
            if wy < 7.0 and wz < -3.42:
                wz = -3.42

            ring.append(bm.verts.new((wx, wy, wz)))
        rings.append(ring)

    for ti in range(tiers):
        for s in range(segs):
            sn = (s + 1) % segs
            try:
                bm.faces.new([rings[ti][s], rings[ti + 1][s], rings[ti + 1][sn], rings[ti][sn]])
            except ValueError:
                pass

    # Cap top & bottom cleanly
    top_c = bm.verts.new((cx, cy, z_top - 0.02))
    bot_z = max(-3.45 if cy < 7.0 else z_bot - 0.35, z_bot - 0.35)
    bot_c = bm.verts.new((cx + sx_skew, cy + sy_skew, bot_z))
    for s in range(segs):
        sn = (s + 1) % segs
        try:
            bm.faces.new([top_c, rings[0][sn], rings[0][s]])
            bm.faces.new([bot_c, rings[-1][s], rings[-1][sn]])
        except ValueError:
            pass


def add_stepped_fortress_apron(bm, x0, x1, y_front, y_back, z_top, z_bot, batter=0.22):
    """
    Sculpted Ming Imperial battered stone cliff-retaining wall course (`护崖城垣`)
    seated cleanly under the terrace cornice and locking directly into the raw karst cliffs below!
    """
    v = [
        bm.verts.new((x0, y_front, z_top)),
        bm.verts.new((x1, y_front, z_top)),
        bm.verts.new((x1, y_back, z_top)),
        bm.verts.new((x0, y_back, z_top)),
        bm.verts.new((x0 - batter * 0.5, y_front - batter, z_bot)),
        bm.verts.new((x1 + batter * 0.5, y_front - batter, z_bot)),
        bm.verts.new((x1 + batter * 0.5, y_back + batter, z_bot)),
        bm.verts.new((x0 - batter * 0.5, y_back + batter, z_bot)),
    ]
    faces = [
        (0, 4, 5, 1),  # front
        (1, 5, 6, 2),  # right
        (2, 6, 7, 3),  # back
        (3, 7, 4, 0),  # left
        (0, 1, 2, 3),  # top
        (7, 6, 5, 4),  # bottom
    ]
    for f in faces:
        try:
            bm.faces.new([v[i] for i in f])
        except ValueError:
            pass


def apply_world_box_uvs(bm, uv_scale=0.22):
    """Apply crisp world-scale box-projected UVs (ZERO stretched stripes on ANY rock angle!)."""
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
    """Write AO(R) / moss(G) / root-mist(B) masks on POINT domain FLOAT_COLOR (0% scramble in Blender 3.4.1!)."""
    if "Col" in mesh.color_attributes:
        mesh.color_attributes.remove(mesh.color_attributes["Col"])
    col_attr = mesh.color_attributes.new(name="Col", type="FLOAT_COLOR", domain="POINT")
    mesh.color_attributes.active_color = col_attr
    mesh.color_attributes.render_color_index = mesh.color_attributes.find("Col")

    z_max_global = -0.22
    for vi, v in enumerate(mesh.vertices):
        co = v.co
        vn = v.normal
        z_span = 3.25 if co.y < 7.0 else 6.40
        depth_t = max(0.0, min(1.0, (z_max_global - co.z) / z_span))
        ao = 0.42 + 0.42 * max(0.0, min(1.0, vn.z * 0.5 + 0.5))
        n_det = _fbm3_scalar(co.x * 0.45, co.y * 0.45, co.z * 0.95)
        ao = max(0.24, min(1.0, ao + n_det * 0.18))
        up_mask = max(0.0, min(1.0, (vn.z - 0.32) / 0.45))
        upper_zone = max(0.0, min(1.0, (0.58 - depth_t) / 0.45))
        moss = up_mask * upper_zone * max(0.0, min(1.0, 0.55 + n_det * 0.55))
        mist_raw = max(0.0, min(1.0, (depth_t - 0.52) / 0.46))
        mist = mist_raw * mist_raw * (3.0 - 2.0 * mist_raw)
        col_attr.data[vi].color = (ao, moss, mist, 1.0)
    mesh.update()


# ---------------------------------------------------------------------------
# 3. SCULPTED 3D WUDANG CLIFFSIDE PINES (`Zixiao_Cliff_Pines`)
#    Gnarled overhanging trunks + flat-layered Song-painting needle pads!
# ---------------------------------------------------------------------------
def _add_tube(bm, pts, radii, segs=6):
    rings = []
    for i, (pt, rad) in enumerate(zip(pts, radii)):
        p = Vector(pt)
        if i == 0:
            tan = (Vector(pts[1]) - p).normalized()
        elif i == len(pts) - 1:
            tan = (p - Vector(pts[i - 1])).normalized()
        else:
            tan = (Vector(pts[i + 1]) - Vector(pts[i - 1])).normalized()
        up = Vector((0, 0, 1)) if abs(tan.z) < 0.9 else Vector((1, 0, 0))
        u_ax = tan.cross(up).normalized()
        v_ax = tan.cross(u_ax).normalized()
        ring = []
        for s in range(segs):
            a = (s / segs) * math.tau
            v_pos = p + (u_ax * math.cos(a) + v_ax * math.sin(a)) * rad
            ring.append(bm.verts.new(v_pos))
        rings.append(ring)
    for i in range(len(rings) - 1):
        for s in range(segs):
            sn = (s + 1) % segs
            try:
                bm.faces.new([rings[i][s], rings[i + 1][s], rings[i + 1][sn], rings[i][sn]])
            except ValueError:
                pass


def _add_pine_pad(bm, center, rx, ry, rz, tilt=(0.0, 0.0, 0.0), seed=0.0):
    """Sculpted flat-bottomed, softly domed Song-painting pine canopy cluster."""
    ret = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)
    verts = ret["verts"]
    rot = Euler(tilt, "XYZ").to_matrix()
    c = Vector(center)
    for v in verts:
        p = v.co.copy()
        # Flatten bottom like real Wudang wind-sheared cliff pine (迎客松式云片!)
        if p.z < 0.0:
            p.z *= 0.34
        n = 1.0 + 0.18 * math.sin(p.x * 5.0 + seed) * math.cos(p.y * 5.0 - seed)
        p.x *= rx * n
        p.y *= ry * n
        p.z *= rz * (0.90 + 0.14 * math.cos(p.x * 3.0 + seed))
        v.co = c + rot @ p


def build_cliff_pines(mat_bark, mat_needles):
    bm_bark = bmesh.new()
    bm_needles = bmesh.new()

    # Strategically rooted lower/outward on flanking cliff ledges (ZERO Terrace 2 balustrade penetration!)
    pine_specs = [
        # (root_xyz, lean_dir_x, scale, seed) — Blender +Y = World -Z, so ry <= -0.65 keeps world Z >= -65.87 (cleanly outside front balustrade!)
        ((-9.4,  -0.75, -1.55), -1.0, 0.96, 1.1),
        (( 9.6,  -0.72, -1.50),  1.0, 0.94, 2.7),
        ((-14.6, -0.68, -1.45), -1.0, 1.08, 4.3),
        (( 14.8, -0.65, -1.48),  1.0, 1.06, 5.9),
        ((-18.2,  0.40, -1.55), -1.0, 0.92, 7.2),
        (( 18.4,  0.45, -1.50),  1.0, 0.94, 8.8),
    ]
    for (rx, ry, rz), sx, sc, sd in pine_specs:
        # Gnarled S-curving trunk growing outward & slightly upward over the cloud abyss
        t_pts = [
            (rx, ry, rz - 0.15),
            (rx + sx * 0.55 * sc, ry - 0.35 * sc, rz + 0.10 * sc),
            (rx + sx * 1.25 * sc, ry - 0.72 * sc, rz + 0.42 * sc),
            (rx + sx * 1.85 * sc, ry - 0.95 * sc, rz + 0.88 * sc),
            (rx + sx * 2.25 * sc, ry - 1.12 * sc, rz + 1.12 * sc),
        ]
        t_rads = [0.16 * sc, 0.13 * sc, 0.10 * sc, 0.07 * sc, 0.035 * sc]
        _add_tube(bm_bark, t_pts, t_rads, segs=6)

        # Secondary upward side bough
        b2_pts = [
            t_pts[2],
            (rx + sx * 0.95 * sc, ry - 0.52 * sc, rz + 0.95 * sc),
            (rx + sx * 0.75 * sc, ry - 0.65 * sc, rz + 1.38 * sc),
        ]
        _add_tube(bm_bark, b2_pts, [0.08 * sc, 0.055 * sc, 0.025 * sc], segs=5)

        # Layered sculptural cloud-like pine needle pads (云片松冠)
        _add_pine_pad(bm_needles, (t_pts[4][0], t_pts[4][1], t_pts[4][2] + 0.14 * sc), 1.05 * sc, 0.82 * sc, 0.34 * sc, (0.08, -sx * 0.10, sd * 0.3), sd)
        _add_pine_pad(bm_needles, (t_pts[3][0] - sx * 0.15 * sc, t_pts[3][1] + 0.18 * sc, t_pts[3][2] + 0.24 * sc), 0.92 * sc, 0.74 * sc, 0.30 * sc, (-0.06, -sx * 0.08, sd * 0.6), sd + 1.4)
        _add_pine_pad(bm_needles, (b2_pts[2][0], b2_pts[2][1], b2_pts[2][2] + 0.14 * sc), 0.88 * sc, 0.72 * sc, 0.30 * sc, (0.05, sx * 0.06, sd * 0.9), sd + 2.8)

    bmesh.ops.recalc_face_normals(bm_bark, faces=bm_bark.faces)
    bmesh.ops.recalc_face_normals(bm_needles, faces=bm_needles.faces)

    # Assign basic non-degenerate UVs on pines
    for bm_p in (bm_bark, bm_needles):
        uv_l = bm_p.loops.layers.uv.verify()
        for f in bm_p.faces:
            for lp in f.loops:
                lp[uv_l].uv = (lp.vert.co.x * 0.5, lp.vert.co.z * 0.5)

    m_bark = bpy.data.meshes.new("Pine_Bark_M")
    bm_bark.to_mesh(m_bark)
    bm_bark.free()
    o_bark = bpy.data.objects.new("Pine_Bark", m_bark)
    o_bark.data.materials.append(mat_bark)
    bpy.context.collection.objects.link(o_bark)

    m_nd = bpy.data.meshes.new("Pine_Needles_M")
    bm_needles.to_mesh(m_nd)
    bm_needles.free()
    o_nd = bpy.data.objects.new("Pine_Needles", m_nd)
    o_nd.data.materials.append(mat_needles)
    bpy.context.collection.objects.link(o_nd)

    bpy.ops.object.select_all(action="DESELECT")
    o_bark.select_set(True)
    o_nd.select_set(True)
    bpy.context.view_layer.objects.active = o_nd
    bpy.ops.object.join()
    o_nd.name = "Zixiao_Cliff_Pines"
    o_nd.data.polygons.foreach_set("use_smooth", [True] * len(o_nd.data.polygons))
    o_nd.data.use_auto_smooth = True
    o_nd.data.auto_smooth_angle = math.radians(38.0)
    return o_nd


# ---------------------------------------------------------------------------
# 4. MAIN BUILD & EXPORT
# ---------------------------------------------------------------------------
def build_cliff_island():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    p_base, p_nor = generate_quartzite_textures()

    # Main Cliff Rock Material
    mat_rock = bpy.data.materials.new("MAT_Wudang_FloatingCliffIsland")
    mat_rock.use_nodes = True
    nt = mat_rock.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Metallic"].default_value = 0.02
    bsdf.inputs["Roughness"].default_value = 0.90
    tb = nt.nodes.new("ShaderNodeTexImage")
    tb.image = bpy.data.images.load(p_base)
    tb.image.pack()
    nt.links.new(tb.outputs["Color"], bsdf.inputs["Base Color"])
    tn = nt.nodes.new("ShaderNodeTexImage")
    tn.image = bpy.data.images.load(p_nor)
    tn.image.colorspace_settings.name = "Non-Color"
    tn.image.pack()
    nm = nt.nodes.new("ShaderNodeNormalMap")
    nm.inputs["Strength"].default_value = 1.45
    nt.links.new(tn.outputs["Color"], nm.inputs["Color"])
    nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])

    # Pine Bark & Needles Materials (restrained Song-painting deep celadon-pine palette!)
    mat_bark = bpy.data.materials.new("MAT_Wudang_CliffPine_Bark")
    mat_bark.use_nodes = True
    bsdf_b = mat_bark.node_tree.nodes["Principled BSDF"]
    bsdf_b.inputs["Base Color"].default_value = (0.11, 0.085, 0.070, 1.0)
    bsdf_b.inputs["Roughness"].default_value = 0.92

    mat_needles = bpy.data.materials.new("MAT_Wudang_CliffPine_Needles")
    mat_needles.use_nodes = True
    bsdf_n = mat_needles.node_tree.nodes["Principled BSDF"]
    bsdf_n.inputs["Base Color"].default_value = (0.075, 0.145, 0.108, 1.0)
    bsdf_n.inputs["Roughness"].default_value = 0.86

    bm = bmesh.new()

    # =========================================================================
    # A. UPPER ARCHITECTURAL-TO-CLIFF TRANSITION CROWN (Z = -0.46 .. -1.65m)
    #    Recessed strictly behind subFrieze/bastion (y_front = +0.34 -> world Z <= -66.86m, ZERO front poke-through!)
    # =========================================================================
    for sd in (-1.0, 1.0):
        x_lo = 4.75 if sd > 0 else -16.20
        x_hi = 16.20 if sd > 0 else -4.75
        add_stepped_fortress_apron(bm, x_lo, x_hi, y_front=0.34, y_back=4.4, z_top=-0.46, z_bot=-1.68, batter=0.22)

    # Central bridge-undercut massif rock foundation starting cleanly behind Y = 1.25m (Z_world <= -67.77m)
    add_faceted_karst_crag(
        bm, center_xy=(0.0, 6.6), rx=7.4, ry=5.2, z_top=-0.20, z_bot=-3.40,
        segs=20, tiers=8, seed=0.8, top_flat=True, taper_pow=0.85, overhang=0.05, strata_freq=3.8, rect_power=3.6
    )

    # =========================================================================
    # B. HERO FRONT MONUMENTAL SONG-SHANSHUI QUARTZITE CLIFF ESCARPMENTS
    #    Strict architectural clearance: z_top <= -0.62 (world Y <= 2.98m) stays cleanly
    #    BELOW bastion (Y>=3.03m), corbels (Y>=3.06m), and subFrieze (Y>=3.22m) -> ZERO clipping!
    # =========================================================================
    front_cliff_crags = [
        # (cx, cy, rx, ry, z_top, z_bot, segs, tiers, seed, taper_pow, overhang, strata_freq, skew_xy, rect_power)
        # Left & Right broad primary cliff shoulders anchoring the entire gatehouse & wing walls!
        (-10.8, 3.2, 6.2, 4.2, -0.64, -3.40, 22, 9, 1.4, 0.78, 0.08, 4.2, (-0.30, 0.25), 3.6),
        ( 10.8, 3.2, 6.2, 4.2, -0.64, -3.40, 22, 9, 3.1, 0.78, 0.08, 4.0, ( 0.30, 0.25), 3.6),
        # Sculpted inner gatehouse rock buttresses cleanly framing bridge gorge at |X| >= 4.62m
        (-6.8,  2.4, 2.3, 2.6, -0.66, -3.38, 16, 8, 5.2, 0.84, 0.06, 3.8, (-0.15, 0.20), 3.2),
        ( 6.8,  2.4, 2.3, 2.6, -0.66, -3.38, 16, 8, 6.9, 0.84, 0.06, 3.8, ( 0.15, 0.20), 3.2),
        # Outer terraced mountain spurs flaring smoothly into valley clouds
        (-16.6, 4.2, 4.6, 4.8, -0.62, -3.38, 18, 8, 8.4, 0.92, 0.10, 4.4, (-0.55, 0.35), 2.8),
        ( 16.6, 4.2, 4.6, 4.8, -0.62, -3.38, 18, 8, 9.7, 0.92, 0.10, 4.4, ( 0.55, 0.35), 2.8),
        # Layered mid-height stepped quartzite cliff ledges (adds dramatic Song horizontal strata depth!)
        (-10.4, 1.05, 4.8, 1.55, -1.04, -3.36, 18, 7, 11.4, 0.88, 0.07, 4.0, (-0.20, 0.15), 3.0),
        ( 10.4, 1.05, 4.8, 1.55, -1.04, -3.36, 18, 7, 12.8, 0.88, 0.07, 4.0, ( 0.20, 0.15), 3.0),
    ]
    for cx, cy, rx, ry, zt, zb, segs, tiers, seed, tp, oh, sf, sk, rp in front_cliff_crags:
        add_faceted_karst_crag(
            bm, (cx, cy), rx, ry, zt, zb,
            segs=segs, tiers=tiers, seed=seed, top_flat=True,
            taper_pow=tp, overhang=oh, strata_freq=sf, skew_xy=sk, rect_power=rp
        )

    # =========================================================================
    # C. DEEP MAIN PLAZA, ZIXIAO MAIN HALL & REAR COURTYARD MOUNTAIN MASSIF
    #    Extends solidly from Y = 6.0m all the way to Y = 43.2m (world Z = -109.72m!)
    #    so outer hall bays & Rear Courtyard sit on towering sculpted rock, NEVER floating!
    # =========================================================================
    deep_massif_crags = [
        # Main central plaza mountain core (Y = 8..28m, world Z = -74.5..-94.5)
        (  0.0, 17.5, 16.2, 12.2, -0.22, -6.50, 22, 7, 16.5, 1.25, 0.06, 3.4, ( 0.0,  0.4), 4.2),
        # Flanking eastern & western cliff flanks under cloisters
        (-15.2, 14.0,  4.2,  8.8, -0.22, -5.60, 14, 6, 18.1, 1.32, 0.10, 3.6, (-0.6,  0.2), 2.8),
        ( 15.2, 14.0,  4.2,  8.8, -0.22, -5.60, 14, 6, 19.4, 1.32, 0.10, 3.6, ( 0.6,  0.2), 2.8),
        # Monumental cliff massif supporting 3-tier Sumeru terrace & ENTIRE Zixiao Main Hall (Y = 26..37.5m -> Z = -92.5..-104.0)
        (  0.0, 31.8, 15.4,  7.6, -0.24, -6.60, 20, 7, 21.0, 1.22, 0.06, 3.5, ( 0.0, -0.2), 4.4),
        (-12.6, 31.5,  4.4,  6.8, -0.24, -5.80, 14, 6, 22.3, 1.30, 0.10, 3.8, (-0.5,  0.0), 2.8),
        ( 12.6, 31.5,  4.4,  6.8, -0.24, -5.80, 14, 6, 23.7, 1.30, 0.10, 3.8, ( 0.5,  0.0), 2.8),
        # Rear Mountain Courtyard supporting karst crag (Y = 36.5..43.2m -> world Z = -103.0..-109.72m!)
        # Top stays at Z = +1.18m (world Y = 4.78m, cleanly 0.54m below Rear Courtyard deck y=5.32m!)
        (  0.0, 39.6,  6.6,  4.2,  1.12, -5.40, 16, 6, 25.1, 1.32, 0.08, 3.6, ( 0.0, -0.3), 3.6),
        ( -6.8, 39.2,  2.8,  3.6,  0.96, -4.80, 12, 5, 26.4, 1.38, 0.09, 3.4, (-0.4, -0.2), 2.4),
        (  6.8, 39.2,  2.8,  3.6,  0.96, -4.80, 12, 5, 27.8, 1.38, 0.09, 3.4, ( 0.4, -0.2), 2.4),
    ]
    for cx, cy, rx, ry, zt, zb, segs, tiers, seed, tp, oh, sf, sk, rp in deep_massif_crags:
        add_faceted_karst_crag(
            bm, (cx, cy), rx, ry, zt, zb,
            segs=segs, tiers=tiers, seed=seed, top_flat=True,
            taper_pow=tp, overhang=oh, strata_freq=sf, skew_xy=sk, rect_power=rp
        )

    apply_world_box_uvs(bm)

    mesh = bpy.data.meshes.new("Zixiao_Floating_Cliff_Island")
    bm.to_mesh(mesh)
    bm.free()
    write_point_cliff_vcols(mesh)
    obj = bpy.data.objects.new("Zixiao_Floating_Cliff_Island", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat_rock)

    # Sharp faceted ax-cut geological cliff planes (auto-smooth 22 deg gives crisp chiseled faces!)
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.use_auto_smooth = True
    mesh.auto_smooth_angle = math.radians(22.0)

    # Add sculpted 3D cliffside Wudang pines clinging to the flanking rocky ledges!
    pines_obj = build_cliff_pines(mat_bark, mat_needles)

    # QA verification (exact world bounds & clearance proof!)
    mesh.calc_loop_triangles()
    pines_obj.data.calc_loop_triangles()
    total_tris = len(mesh.loop_triangles) + len(pines_obj.data.loop_triangles)

    bridge_violations = 0
    front_water_pierce = 0
    front_frieze_violations = 0
    min_world_z = 1e9
    max_world_z = -1e9
    for v in mesh.vertices:
        wx = v.co.x
        wy = 3.60 + v.co.z
        wz = -66.52 - v.co.y
        min_world_z = min(min_world_z, wz)
        max_world_z = max(max_world_z, wz)
        if wz > -67.50 and abs(wx) < 4.50:
            bridge_violations += 1
        if wz > -73.50 and wy < 0.02:
            front_water_pierce += 1
        # Verify ZERO rock pierces subFrieze (Y>=3.22), bastion (Y>=3.03, Z>=-66.82), or corbels (Y>=3.06, Z>=-66.63)!
        if wz > -66.85 and wy > 3.01 and abs(wx) <= 16.0:
            front_frieze_violations += 1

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
        f"[DONE] {OUT_GLB.name}: {sz_kb:.1f} KB | tris={total_tris} "
        f"| worldZ=[{min_world_z:.2f}, {max_world_z:.2f}] "
        f"| bridge_violations={bridge_violations} | front_water_pierce={front_water_pierce} "
        f"| front_frieze_violations={front_frieze_violations}"
    )
    assert bridge_violations == 0, f"Bridge clearance violated by {bridge_violations} vertices!"
    assert front_water_pierce == 0, f"Front water plane pierced by {front_water_pierce} vertices!"
    assert front_frieze_violations == 0, f"Front frieze/bastion/corbel pierced by {front_frieze_violations} vertices!"


if __name__ == "__main__":
    build_cliff_island()
