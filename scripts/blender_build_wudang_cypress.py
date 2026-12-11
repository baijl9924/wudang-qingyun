#!/usr/bin/env python3
"""
Blender 3.4.1 script: Build & export P1 lean instanced hero asset `wudang_cypress.glb`
(武当百年古柏 — True 3D gnarled ancient trunk + spreading Ming shanshui boughs +
 real-photo-derived Alpha-Clip Wudang evergreen cypress needle clusters)

Run:
  blender --background --python scripts/blender_build_wudang_cypress.py

Specs:
  - Origin: trunk base at (0, 0, 0)
  - Height: ~15.0m, crown diameter ~7.2m
  - Budget: ~4.0k-5.0k tris, STRICTLY 2 Meshes (Cypress_Trunk, Cypress_Foliage) for
    Three.js InstancedMesh (2 draw calls total for 8 trees!), <= 0.8 MB
  - Foliage Alpha Mode: MASK (CLIP, threshold 0.42), Double-Sided = True
"""
import math
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector, Matrix
import numpy as np
from PIL import Image, ImageFilter

REPO_ROOT = Path(__file__).resolve().parent.parent
OUT_GLB = REPO_ROOT / "public" / "models" / "wudang_cypress.glb"
TEX_DIR = Path("/tmp/wudang_blender_tex/cypress")
TEX_DIR.mkdir(parents=True, exist_ok=True)
OUT_GLB.parent.mkdir(parents=True, exist_ok=True)


# ---------------------------------------------------------------------------
# 1. TEXTURE GENERATION (Furrowed Cypress Bark + Real Wudang Cypress Sprig)
# ---------------------------------------------------------------------------
def _tileable_noise(w, h, scales, seed=11):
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
        amp *= 0.52
    return (acc - acc.min()) / max(1e-5, acc.max() - acc.min())


def _height_to_normal(hmap, strength=3.5):
    dx = np.roll(hmap, -1, axis=1) - np.roll(hmap, 1, axis=1)
    dy = np.roll(hmap, -1, axis=0) - np.roll(hmap, 1, axis=0)
    nx, ny, nz = -dx * strength, dy * strength, np.ones_like(hmap)
    ln = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
    rgb = np.stack([(nx / ln) * 0.5 + 0.5, (ny / ln) * 0.5 + 0.5, (nz / ln) * 0.5 + 0.5], axis=-1)
    return Image.fromarray(np.uint8(np.clip(rgb * 255, 0, 255)), mode="RGB")


def generate_cypress_textures():
    # A. Furrowed grey-brown ancient Wudang cypress bark (512x512 seamless)
    BW = 512
    # Vertical fibrous bark ridges (high X frequency, low Y frequency)
    furrow = _tileable_noise(BW, BW, [(18, 4), (36, 8), (72, 16)], seed=23)
    knot = _tileable_noise(BW, BW, [(6, 6), (12, 12)], seed=47)
    h_bark = np.clip(furrow * 0.72 + knot * 0.28, 0.0, 1.0)

    r = 68.0 + (h_bark - 0.5) * 44.0
    g = 62.0 + (h_bark - 0.5) * 40.0
    b = 54.0 + (h_bark - 0.5) * 34.0
    # Subtle celadon mountain lichen whisper in recesses
    moss = np.clip((0.46 - h_bark) * 2.5, 0.0, 1.0) * np.clip((knot - 0.45) * 2.0, 0.0, 1.0)
    r = r * (1 - moss) + 56.0 * moss
    g = g * (1 - moss) + 74.0 * moss
    b = b * (1 - moss) + 58.0 * moss

    p_bark_b = TEX_DIR / "cypress_bark_base.jpg"
    p_bark_n = TEX_DIR / "cypress_bark_nor.jpg"
    Image.fromarray(np.uint8(np.clip(np.stack([r, g, b], axis=-1), 0, 255)), mode="RGB").save(p_bark_b, quality=88)
    _height_to_normal(h_bark, strength=4.2).save(p_bark_n, quality=86)

    # B. Ultra-crisp feathered Wudang evergreen cypress needle spray (512x512 RGBA, ZERO halo under Alpha Clip!)
    FW = 512
    src_photo = REPO_ROOT / "public" / "gallery_real" / "zixiao_2025_b.jpg"
    im_src = Image.open(src_photo).convert("RGB")
    # Pure dense deep-green foliage patch (zero sky gaps, zero blue roof glints!)
    crop = np.asarray(im_src.crop((1020, 120, 1290, 390)).resize((FW, FW), Image.Resampling.LANCZOS), dtype=np.float32)

    # Build a crisp multi-tuft organic cypress spray mask (18 overlapping feathery needle tufts!)
    yy, xx = np.mgrid[0:FW, 0:FW].astype(np.float32) / FW
    fine_n = _tileable_noise(FW, FW, [(16, 16), (36, 36), (72, 72)], seed=89)
    rng_m = np.random.default_rng(137)
    mask = np.zeros((FW, FW), dtype=np.float32)
    tufts = [(0.50, 0.50, 0.24)]
    for k in range(16):
        a = (k / 16.0) * math.tau + float(rng_m.uniform(-0.18, 0.18))
        d = float(rng_m.uniform(0.14, 0.28))
        tr = float(rng_m.uniform(0.10, 0.16))
        tufts.append((0.50 + math.cos(a) * d, 0.50 + math.sin(a) * d, tr))
    for tx, ty, tr in tufts:
        dx, dy = xx - tx, yy - ty
        dist = np.sqrt(dx * dx + dy * dy)
        ang_t = np.arctan2(dy, dx)
        serr = tr * (0.86 + 0.18 * np.cos(ang_t * 7.0 + tx * 20.0) + (fine_n - 0.5) * 0.42)
        t_m = np.clip((serr - dist) * 28.0, 0.0, 1.0)
        mask = np.maximum(mask, t_m)
    # Tiny crisp natural needle gaps toward tips (never big bright sky holes)
    rad = np.sqrt((xx - 0.5) ** 2 + (yy - 0.5) ** 2)
    pinholes = np.clip((rad - 0.20) / 0.18, 0.0, 1.0) * np.clip((fine_n - 0.62) * 5.0, 0.0, 1.0)
    mask = np.clip(mask * (1.0 - pinholes * 0.90), 0.0, 1.0)
    alpha = np.uint8(np.clip(mask * 255.0, 0, 255))

    # Suppress any stray bright pixel inside the real crop & grade to deep Song-celadon evergreen
    lum = 0.299 * crop[:, :, 0] + 0.587 * crop[:, :, 1] + 0.114 * crop[:, :, 2]
    bright_cap = np.clip((lum - 118.0) / 60.0, 0.0, 1.0)
    base_green = np.array([44.0, 74.0, 56.0], dtype=np.float32)
    rgb = crop * (1.0 - bright_cap[..., None] * 0.85) + base_green[None, None, :] * (bright_cap[..., None] * 0.85)
    tip_lift = np.clip((rad - 0.10) / 0.30, 0.0, 1.0)
    rgb *= (0.74 + 0.36 * tip_lift)[..., None]
    rgb[:, :, 0] *= 0.80
    rgb[:, :, 1] *= 0.98
    rgb[:, :, 2] *= 0.86
    # Flood pure deep evergreen into ALL transparent margin pixels -> ZERO white halo on mipmaps/Alpha Clip!
    rgb = np.where((alpha > 60)[..., None], rgb, base_green[None, None, :] * 0.82)
    rgb = np.clip(rgb, 0, 255)

    rgba = np.dstack([rgb.astype(np.uint8), alpha])
    p_fol = TEX_DIR / "cypress_foliage_sprig.png"
    Image.fromarray(rgba, mode="RGBA").save(p_fol, optimize=True)

    return {
        "bark_base": str(p_bark_b),
        "bark_nor": str(p_bark_n),
        "foliage_rgba": str(p_fol),
    }


# ---------------------------------------------------------------------------
# 2. GEOMETRY HELPERS
# ---------------------------------------------------------------------------
def add_branch_tube(bm, pts_r, segs=8, uv_scale_v=0.45):
    uv_layer = bm.loops.layers.uv.verify()
    rings = []
    n = len(pts_r)
    cum_len = [0.0]
    for i in range(1, n):
        cum_len.append(cum_len[-1] + (pts_r[i][0] - pts_r[i - 1][0]).length)

    prev_u = None
    for i, (pt, rad) in enumerate(pts_r):
        if i == 0:
            tan = (pts_r[1][0] - pt).normalized()
        elif i == n - 1:
            tan = (pt - pts_r[i - 1][0]).normalized()
        else:
            tan = (pts_r[i + 1][0] - pts_r[i - 1][0]).normalized()

        if prev_u is None:
            ref = Vector((1, 0, 0)) if abs(tan.x) < 0.8 else Vector((0, 1, 0))
            u_vec = tan.cross(ref).normalized()
        else:
            # Parallel transport frame prevents ugly tube twist pinches!
            u_vec = (prev_u - tan * prev_u.dot(tan))
            u_vec = u_vec.normalized() if u_vec.length > 1e-4 else tan.cross(Vector((0, 0, 1))).normalized()
        v_vec = tan.cross(u_vec).normalized()
        prev_u = u_vec

        ring = []
        for s in range(segs):
            a = (s / segs) * math.tau
            # Subtle organic gnarled ridge on lower trunk
            wob = 1.0 + 0.08 * math.sin(a * 3.0 + cum_len[i] * 0.9)
            p = pt + (u_vec * math.cos(a) + v_vec * math.sin(a)) * (rad * wob)
            ring.append(bm.verts.new(p))
        rings.append(ring)

    for i in range(n - 1):
        v0 = cum_len[i] * uv_scale_v
        v1 = cum_len[i + 1] * uv_scale_v
        for s in range(segs):
            sn = (s + 1) % segs
            u0, u1 = s / segs, (s + 1) / segs
            try:
                f = bm.faces.new([rings[i][s], rings[i][sn], rings[i + 1][sn], rings[i + 1][s]])
                for lp, uv in zip(f.loops, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]):
                    lp[uv_layer].uv = uv
            except ValueError:
                pass
    try:
        bm.faces.new(rings[-1])
    except ValueError:
        pass


def add_foliage_dome_pad(bm, center, radius_x, radius_y, arch_h, rot_mat):
    """Add a gently domed 3x3 curved evergreen bough spray (18 verts -> 16 tris per cluster, rich 3D volume!)."""
    uv_layer = bm.loops.layers.uv.verify()
    grid = []
    for iy in range(3):
        row = []
        vy = (iy / 2.0) - 0.5  # -0.5, 0, +0.5
        for ix in range(3):
            vx = (ix / 2.0) - 0.5
            r2 = vx * vx + vy * vy
            # Umbrella-like downward droop at outer tips (real ancient cypress pad profile!)
            lz = arch_h * (1.0 - 2.6 * r2)
            local = Vector((vx * 2.0 * radius_x, vy * 2.0 * radius_y, lz))
            row.append(bm.verts.new(center + (rot_mat @ local)))
        grid.append(row)

    for iy in range(2):
        for ix in range(2):
            u0, u1 = ix * 0.5, (ix + 1) * 0.5
            v0, v1 = iy * 0.5, (iy + 1) * 0.5
            try:
                f = bm.faces.new([grid[iy][ix], grid[iy][ix + 1], grid[iy + 1][ix + 1], grid[iy + 1][ix]])
                for lp, uv in zip(f.loops, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]):
                    lp[uv_layer].uv = uv
            except ValueError:
                pass


# ---------------------------------------------------------------------------
# 3. BUILD ANCIENT WUDANG CYPRESS (Trunk + Boughs + Volumetric Foliage Pads)
# ---------------------------------------------------------------------------
def build_cypress():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    tex = generate_cypress_textures()
    rng = np.random.default_rng(780)

    # Materials
    mat_bark = bpy.data.materials.new("MAT_Wudang_Cypress_Bark")
    mat_bark.use_nodes = True
    nt = mat_bark.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Metallic"].default_value = 0.0
    bsdf.inputs["Roughness"].default_value = 0.92
    tb = nt.nodes.new("ShaderNodeTexImage")
    tb.image = bpy.data.images.load(tex["bark_base"])
    tb.image.pack()
    nt.links.new(tb.outputs["Color"], bsdf.inputs["Base Color"])
    tn = nt.nodes.new("ShaderNodeTexImage")
    tn.image = bpy.data.images.load(tex["bark_nor"])
    tn.image.colorspace_settings.name = "Non-Color"
    tn.image.pack()
    nm = nt.nodes.new("ShaderNodeNormalMap")
    nm.inputs["Strength"].default_value = 1.0
    nt.links.new(tn.outputs["Color"], nm.inputs["Color"])
    nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])

    mat_fol = bpy.data.materials.new("MAT_Wudang_Cypress_Foliage")
    mat_fol.use_nodes = True
    mat_fol.blend_method = "CLIP"
    mat_fol.alpha_threshold = 0.42
    mat_fol.use_backface_culling = False
    ntf = mat_fol.node_tree
    bsdf_f = ntf.nodes["Principled BSDF"]
    bsdf_f.inputs["Metallic"].default_value = 0.0
    bsdf_f.inputs["Roughness"].default_value = 0.86
    tf = ntf.nodes.new("ShaderNodeTexImage")
    tf.image = bpy.data.images.load(tex["foliage_rgba"])
    tf.image.pack()
    ntf.links.new(tf.outputs["Color"], bsdf_f.inputs["Base Color"])
    ntf.links.new(tf.outputs["Alpha"], bsdf_f.inputs["Alpha"])

    bm_trunk = bmesh.new()
    bm_fol = bmesh.new()

    # 1) Sinuous ancient main trunk (Z = -0.25 -> 13.8m)
    trunk_pts = []
    trunk_steps = 12
    for i in range(trunk_steps + 1):
        t = i / trunk_steps
        z = -0.25 + t * 14.05
        # Graceful Chinese shanshui S-curve lean
        x = 0.36 * math.sin(t * math.pi * 1.45) + 0.14 * math.sin(t * math.pi * 2.8)
        y = 0.24 * math.cos(t * math.pi * 1.15) - 0.24
        # Flared root collar -> smooth taper
        r = 0.42 * ((1.0 - t) ** 0.78) + 0.065 + (0.14 * ((1.0 - min(1.0, t * 5.0)) ** 2))
        trunk_pts.append((Vector((x, y, z)), r))
    add_branch_tube(bm_trunk, trunk_pts, segs=9, uv_scale_v=0.38)

    # 2) 4 gnarled surface root buttresses gripping ground cleanly
    for rk in range(4):
        ra = rk * (math.tau / 4.0) + 0.35
        r_pts = [
            (Vector((math.cos(ra) * 0.20, math.sin(ra) * 0.20, 1.05)), 0.18),
            (Vector((math.cos(ra) * 0.58, math.sin(ra) * 0.58, 0.35)), 0.14),
            (Vector((math.cos(ra) * 0.98, math.sin(ra) * 0.98, -0.18)), 0.08),
        ]
        add_branch_tube(bm_trunk, r_pts, segs=6, uv_scale_v=0.6)

    # Helper to interpolate trunk centerline at t in [0, 1]
    def sample_trunk(t):
        idx = min(trunk_steps - 1, int(t * trunk_steps))
        frac = t * trunk_steps - idx
        p0, r0 = trunk_pts[idx]
        p1, r1 = trunk_pts[idx + 1]
        return p0.lerp(p1, frac), r0 + (r1 - r0) * frac

    foliage_anchors = []

    # 3) 12 lush tiered spreading ancient boughs starting lower (Z = 4.2 -> 14.6m) for full ancient cypress crown!
    bough_tiers = [
        (0.28, 0.8,  2.35, 0.16),
        (0.35, 2.9,  2.55, 0.20),
        (0.42, 5.0,  2.50, 0.24),
        (0.48, 1.5,  2.45, 0.28),
        (0.55, 3.7,  2.40, 0.32),
        (0.61, 5.8,  2.25, 0.36),
        (0.68, 0.4,  2.10, 0.42),
        (0.74, 2.4,  1.90, 0.46),
        (0.80, 4.5,  1.70, 0.50),
        (0.86, 1.1,  1.45, 0.56),
        (0.91, 3.3,  1.20, 0.60),
        (0.96, 5.2,  0.95, 0.66),
    ]
    for bt, az, reach, lift in bough_tiers:
        origin, tr = sample_trunk(bt)
        dir_xy = Vector((math.cos(az), math.sin(az), 0.0))
        side_xy = Vector((-math.sin(az), math.cos(az), 0.0))
        b_pts = []
        for s in range(6):
            f = s / 5.0
            # Ancient cypress bough: dips slightly mid-span then sweeps gently upward at tip!
            droop = -0.32 * math.sin(f * math.pi) + lift * reach * (f ** 1.25)
            wiggle = 0.26 * math.sin(f * math.pi * 1.4 + az)
            p = origin + dir_xy * (reach * f) + side_xy * wiggle + Vector((0, 0, droop))
            br = max(0.035, tr * 0.52 * ((1.0 - f * 0.78) ** 0.85))
            b_pts.append((p, br))
        add_branch_tube(bm_trunk, b_pts, segs=6, uv_scale_v=0.55)

        # Record lush foliage pad anchors along outer 60% of each bough
        foliage_anchors.append((b_pts[3][0] + Vector((0, 0, 0.25)), 1.55 + 0.35 * (1.0 - bt)))
        foliage_anchors.append((b_pts[5][0] + Vector((0, 0, 0.20)), 1.75 + 0.40 * (1.0 - bt)))

        # 2 forked sub-branches per primary bough
        for sub_sd in (-1.0, 1.0):
            s_origin = b_pts[2][0] if sub_sd < 0 else b_pts[3][0]
            s_az = az + sub_sd * (0.55 + float(rng.uniform(-0.12, 0.14)))
            s_reach = reach * (0.48 if sub_sd < 0 else 0.42)
            s_dir = Vector((math.cos(s_az), math.sin(s_az), 0.22 + lift * 0.35)).normalized()
            sp0 = s_origin
            sp1 = s_origin + s_dir * (s_reach * 0.55) + Vector((0, 0, -0.10))
            sp2 = s_origin + s_dir * s_reach + Vector((0, 0, 0.18))
            add_branch_tube(bm_trunk, [(sp0, b_pts[2][1] * 0.72), (sp1, 0.048), (sp2, 0.025)], segs=5, uv_scale_v=0.7)
            foliage_anchors.append((sp2 + Vector((0, 0, 0.18)), 1.45 + 0.28 * (1.0 - bt)))

    # Crowning umbrella canopy apex (Z = 13.5..15.2m)
    apex_p, _ = sample_trunk(0.99)
    for k in range(5):
        ka = k * (math.tau / 5.0)
        foliage_anchors.append((apex_p + Vector((math.cos(ka) * 0.75, math.sin(ka) * 0.75, 0.45)), 1.65))
    foliage_anchors.append((apex_p + Vector((0, 0, 0.95)), 1.85))

    # 4) Populate dense, multi-layered 3D foliage clusters (5 varied-angle pads per anchor -> ~2,200 tris, lush ancient canopy!)
    for anchor, pad_r in foliage_anchors:
        pr = pad_r * 1.05
        yaw = float(rng.uniform(0, math.tau))
        pitch = float(rng.uniform(-0.20, 0.20))
        roll = float(rng.uniform(-0.18, 0.18))
        rot1 = Matrix.Rotation(yaw, 3, "Z") @ Matrix.Rotation(pitch, 3, "X") @ Matrix.Rotation(roll, 3, "Y")
        add_foliage_dome_pad(bm_fol, anchor, pr, pr * 0.94, 0.36 * pr, rot1)

        for k2 in range(4):
            yaw2 = yaw + (k2 + 1) * (math.tau / 4.0) + float(rng.uniform(-0.25, 0.25))
            pitch2 = float(rng.uniform(0.32, 0.78)) * (1 if k2 % 2 == 0 else -1)
            rot2 = Matrix.Rotation(yaw2, 3, "Z") @ Matrix.Rotation(pitch2, 3, "X")
            off2 = Vector((float(rng.uniform(-0.48, 0.48)), float(rng.uniform(-0.48, 0.48)), float(rng.uniform(-0.34, 0.28))))
            add_foliage_dome_pad(bm_fol, anchor + off2, pr * 0.88, pr * 0.82, 0.24 * pr, rot2)

    # Finalize strictly 2 Meshes: Cypress_Trunk & Cypress_Foliage
    bmesh.ops.recalc_face_normals(bm_trunk, faces=bm_trunk.faces)
    m_tr = bpy.data.meshes.new("Cypress_Trunk")
    bm_trunk.to_mesh(m_tr)
    bm_trunk.free()
    o_tr = bpy.data.objects.new("Cypress_Trunk", m_tr)
    bpy.context.collection.objects.link(o_tr)
    o_tr.data.materials.append(mat_bark)
    m_tr.polygons.foreach_set("use_smooth", [True] * len(m_tr.polygons))
    m_tr.use_auto_smooth = True
    m_tr.auto_smooth_angle = math.radians(50)

    bmesh.ops.recalc_face_normals(bm_fol, faces=bm_fol.faces)
    m_fl = bpy.data.meshes.new("Cypress_Foliage")
    bm_fol.to_mesh(m_fl)
    bm_fol.free()
    o_fl = bpy.data.objects.new("Cypress_Foliage", m_fl)
    bpy.context.collection.objects.link(o_fl)
    o_fl.data.materials.append(mat_fol)
    m_fl.polygons.foreach_set("use_smooth", [True] * len(m_fl.polygons))

    total_tris = 0
    bb_min = Vector((1e9, 1e9, 1e9))
    bb_max = Vector((-1e9, -1e9, -1e9))
    for obj in (o_tr, o_fl):
        obj.data.calc_loop_triangles()
        t = len(obj.data.loop_triangles)
        total_tris += t
        print(f"  mesh {obj.name}: {t} tris")
        for v in obj.bound_box:
            wv = obj.matrix_world @ Vector(v)
            for ax in range(3):
                bb_min[ax] = min(bb_min[ax], wv[ax])
                bb_max[ax] = max(bb_max[ax], wv[ax])

    bpy.ops.export_scene.gltf(
        filepath=str(OUT_GLB),
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="AUTO",
        export_cameras=False,
        export_lights=False,
        export_draco_mesh_compression_enable=False,
    )
    sz_kb = OUT_GLB.stat().st_size / 1024.0
    dims = bb_max - bb_min
    print(f"[DONE] {OUT_GLB.name}: {sz_kb:.1f} KB | meshes=2 | tris={total_tris} | bbox=({dims.x:.2f}x{dims.y:.2f}x{dims.z:.2f}m)")


if __name__ == "__main__":
    build_cypress()
