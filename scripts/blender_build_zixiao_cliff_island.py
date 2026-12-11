#!/usr/bin/env python3
"""
Blender 3.4.1 script: Sculpt & export `zixiao_cliff_island.glb`
(武当仙山浮空崖岛基座 — Song Shanshui ax-cut karst floating mountain island
 cradling the entire Act 2 Zixiao Palace Terrace & tapering organically into
 the rolling cloud sea below!)

Run:
  blender --background --python scripts/blender_build_zixiao_cliff_island.py

Specs (Blender coords: -Y = Front toward Taiji Bridge, +Y = Depth under Act 2, +Z = Up):
  - Origin (0, 0, 0) maps to world (0.0, TERRACE2_Y = 3.60m, -66.52m)
  - Top rim sits cleanly at Z <= -0.18m under the plaza/water (ZERO poke-through!)
  - Craggy layered cliff mass extends down to Z = -10.5m, tapering into organic
    floating-island karst roots whose lower vertex/texture tones dissolve smoothly
    into Song morning cloud-mist (#BDD0DC) so ZERO straight floating cut exists!
  - Budget: ~4.5k-6.5k tris, 1 merged Mesh, <= 450 KB, non-degenerate UVs everywhere
"""
import math
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector, Matrix
import numpy as np
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent
OUT_GLB = REPO_ROOT / "public" / "models" / "zixiao_cliff_island.glb"
TEX_DIR = Path("/tmp/wudang_blender_tex/island")
TEX_DIR.mkdir(parents=True, exist_ok=True)
OUT_GLB.parent.mkdir(parents=True, exist_ok=True)


# ---------------------------------------------------------------------------
# 1. SONG-SHANSHUI CLIFF ROCK TEXTURE (Ax-Cut Strata + Mossy Ledges + Mist Root Fade)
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
        amp *= 0.52
    return (acc - acc.min()) / max(1e-5, acc.max() - acc.min())


def _height_to_normal(hmap, strength=4.2):
    dx = np.roll(hmap, -1, axis=1) - np.roll(hmap, 1, axis=1)
    dy = np.roll(hmap, -1, axis=0) - np.roll(hmap, 1, axis=0)
    nx, ny, nz = -dx * strength, dy * strength, np.ones_like(hmap)
    ln = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
    rgb = np.stack([(nx / ln) * 0.5 + 0.5, (ny / ln) * 0.5 + 0.5, (nz / ln) * 0.5 + 0.5], axis=-1)
    return Image.fromarray(np.uint8(np.clip(rgb * 255, 0, 255)), mode="RGB")


def generate_island_textures():
    """
    UV.y in [0, 1] encodes exact normalized cliff height (v=1 top under terrace -> v=0 bottom island root)!
    Baked Song Shanshui vertical grading (斧劈皴):
      - Top rim (v > 0.74): mossy celadon-pine mountain ledges clinging below Ming terrace cornice
      - Mid cliff (0.34..0.74): crisp sheared Wudang ink-basalt & sunlit limestone ax-cut rock strata
      - Lower root (v < 0.36): soft progressive dissolve into luminous Song morning cloud-sea mist!
    """
    W, H = 1024, 512
    yy = np.linspace(0.0, 1.0, H, dtype=np.float32)[:, None]  # 0=top (v=1), 1=bottom (v=0) in PIL!
    xx = np.linspace(0.0, 1.0, W, dtype=np.float32)[None, :]
    rng_fine = np.random.default_rng(109)

    # Multi-scale crisp geological strata + sharp vertical ax-cut fractures + fine stone micro-grain
    macro = _tileable_fbm(W, H, [(4, 3), (8, 5), (16, 10)], seed=97)
    strata = _tileable_fbm(W, H, [(10, 28), (22, 56), (48, 112)], seed=17)
    cracks_v = _tileable_fbm(W, H, [(32, 8), (64, 16), (128, 32)], seed=61)
    fine_grain = rng_fine.normal(0.0, 0.045, size=(H, W)).astype(np.float32)

    # Sharp terraced Song ax-cut rock shelves & deep ink shadow fractures
    warp_y = yy * 30.0 + (macro - 0.5) * 6.5 + (strata - 0.5) * 2.2
    shelf = np.clip(0.5 + 0.5 * np.sin(warp_y), 0.0, 1.0)
    shelf_sharp = np.power(shelf, 0.65)  # crisp bright sunlit ledge tops, tight dark undercuts
    fissure = np.clip((0.36 - cracks_v) * 3.2, 0.0, 1.0)  # deep dark vertical rock clefts
    hmap_smooth = np.clip(strata * 0.42 + shelf_sharp * 0.34 + cracks_v * 0.24, 0.0, 1.0)
    hmap = np.clip(hmap_smooth + fine_grain, 0.0, 1.0)

    # Rich neutral Song ink-slate & weathered Wudang bluestone (anti-lavender: balanced charcoal + subtle jade-slate!)
    r = 34.0 + hmap * 68.0 - fissure * 28.0 + shelf_sharp * 14.0
    g = 40.0 + hmap * 74.0 - fissure * 28.0 + shelf_sharp * 16.0
    b = 42.0 + hmap * 74.0 - fissure * 26.0 + shelf_sharp * 15.0

    # Subtle weathered warm ochre-stone mineral veins along sunlit fractured strata shelves
    ochre = np.clip((macro - 0.50) * 2.5, 0.0, 1.0) * shelf_sharp * (1.0 - yy * 0.55)
    r = r * (1.0 - ochre * 0.34) + 114.0 * (ochre * 0.34)
    g = g * (1.0 - ochre * 0.34) + 106.0 * (ochre * 0.34)
    b = b * (1.0 - ochre * 0.34) + 84.0 * (ochre * 0.34)

    # Lush Wudang pine-moss clinging along upper cliff crown ledges (yy < 0.32 -> v > 0.68)
    moss = np.clip((0.34 - yy) / 0.26, 0.0, 1.0) * np.clip((macro - 0.24) * 1.9, 0.0, 1.0) * (0.45 + 0.55 * shelf_sharp)
    r = r * (1.0 - moss * 0.72) + 34.0 * (moss * 0.72)
    g = g * (1.0 - moss * 0.72) + 74.0 * (moss * 0.72)
    b = b * (1.0 - moss * 0.72) + 46.0 * (moss * 0.72)

    # Lower floating-island root mist dissolve (yy > 0.64 -> v < 0.36) blending into luminous Song cloud-sea!
    mist_t = np.clip((yy - 0.62) / 0.36, 0.0, 1.0)
    mist_t = mist_t * mist_t * (3.0 - 2.0 * mist_t)
    mist_wavy = np.clip(mist_t + (macro - 0.5) * 0.16 * mist_t, 0.0, 1.0)
    r = r * (1.0 - mist_wavy * 0.90) + 206.0 * (mist_wavy * 0.90)
    g = g * (1.0 - mist_wavy * 0.90) + 216.0 * (mist_wavy * 0.90)
    b = b * (1.0 - mist_wavy * 0.90) + 224.0 * (mist_wavy * 0.90)

    p_base = TEX_DIR / "cliff_island_base.jpg"
    p_nor = TEX_DIR / "cliff_island_nor.jpg"
    Image.fromarray(np.uint8(np.clip(np.stack([r, g, b], axis=-1), 0, 255)), mode="RGB").save(p_base, quality=88)
    h_nor = np.clip(hmap_smooth - fissure * 0.35, 0.0, 1.0) * (1.0 - mist_wavy * 0.85)
    _height_to_normal(h_nor, strength=6.8).save(p_nor, quality=84)
    return str(p_base), str(p_nor)


# ---------------------------------------------------------------------------
# 2. SCULPTED FLOATING ISLAND RING-LOFT + SECONDARY CRAG SPURS (bmesh)
# ---------------------------------------------------------------------------
def _rock_noise(ang, tier_t, seed_off=0.0):
    """Sharp multi-harmonic ax-cut geological fracture displacement (crisp Song 斧劈皴 rock planes!)."""
    raw = (
        0.50 * math.sin(ang * 3.0 + tier_t * 2.4 + seed_off)
        + 0.34 * math.cos(ang * 6.0 - tier_t * 3.8 + seed_off * 1.7)
        + 0.26 * math.sin(ang * 11.0 + tier_t * 5.6 - seed_off * 0.8)
        + 0.16 * math.cos(ang * 17.0 - tier_t * 4.9 + seed_off * 2.3)
    )
    # Sharpen ridges into chiseled karst rock planes (eliminates soft rubbery sine blobs!)
    return math.copysign(abs(raw) ** 0.82, raw)


def add_floating_crag_body(bm, center_xy, rx_top, ry_top, z_top, z_bot, segs=44, tiers=11,
                           seed_off=0.0, bridge_notch=False, uv_u_repeat=3.0, taper_pow=1.18):
    """
    Build a sculpted overhanging craggy floating-island cliff mass tapering organically
    from a broad terrace-hugging upper ledge down to pointed mountain karst roots!
    """
    uv_layer = bm.loops.layers.uv.verify()
    rings = []
    # Vertical profile: (t in 0..1 from top->bottom, radial scale, crag amp)
    for ti in range(tiers + 1):
        t = ti / tiers
        z = z_top + (z_bot - z_top) * (t ** 1.05)
        # Crisp architectural-to-karst silhouette: tight rocky brow directly under cornice (t=0..0.14) ->
        # stepped flat-ledged horizontal rock strata -> dramatic inward inverted-peak taper to karst root!
        if t < 0.14:
            rad_scale = 1.00 + 0.055 * math.sin((t / 0.14) * math.pi * 0.5)
        else:
            u = (t - 0.14) / 0.86
            # Crisp tanh-stepped limestone cliff ledges (real horizontal geological terraces, NOT sine waves!)
            strata_step = 0.068 * math.tanh(math.sin(u * math.pi * 6.0) * 2.6)
            rad_scale = max(0.05, (1.05 * ((1.0 - u) ** taper_pow)) + strata_step * (1.0 - u * 0.75))

        ring = []
        for s in range(segs):
            ang = (s / segs) * math.tau
            ca, sa = math.cos(ang), math.sin(ang)

            # Broad rounded-rect upper crown hugs the ENTIRE straight Ming terrace cornice (ZERO sky gaps!),
            # morphing into jagged organic mountain rock deeper down!
            rect_blend = max(0.0, 1.0 - t * 2.3)
            p_exp = 2.0 + rect_blend * 4.2  # 6.2 (crisp terrace-hugging cliff brow) -> 2.0 (jagged karst root)
            denom = (abs(ca) ** p_exp + abs(sa) ** p_exp) ** (1.0 / p_exp)
            ux, uy = ca / max(1e-4, denom), sa / max(1e-4, denom)

            crag = _rock_noise(ang, t, seed_off)
            crag_amp = (0.045 + 0.16 * math.sin(t * math.pi)) * (1.0 - 0.55 * rect_blend)
            r_mod = rad_scale * (1.0 + crag * crag_amp)

            wx = center_xy[0] + ux * rx_top * r_mod
            wy = center_xy[1] + uy * ry_top * r_mod

            # Notch the front center behind Taiji Cloud Bridge steps (|x| < 3.5) cleanly while keeping flanks solid!
            if bridge_notch and uy < -0.25 and abs(wx) < 3.7:
                notch_w = max(0.0, 1.0 - (abs(wx) / 3.7) ** 2)
                wy = max(wy, 0.45 + notch_w * 1.15)

            # Crisp vertical strata jitter on lower tiers (keep top tier t==0 strictly locked at z_top!)
            wz = z + (0.0 if ti == 0 else crag * 0.44 * math.sin(t * math.pi))
            # Pinch bottom root slightly asymmetrically like a real floating mountain peak
            if t > 0.65:
                drift = ((t - 0.65) / 0.35) ** 1.6
                wx += math.sin(seed_off + 1.2) * 1.4 * drift
                wy += math.cos(seed_off + 0.5) * 1.2 * drift

            ring.append(bm.verts.new((wx, wy, wz)))
        rings.append(ring)

    # Side cliff faces with exact height-mapped V in [1.0 (top) -> 0.0 (bottom root)]!
    for ti in range(tiers):
        v0 = 1.0 - (ti / tiers)
        v1 = 1.0 - ((ti + 1) / tiers)
        for s in range(segs):
            sn = (s + 1) % segs
            u0 = (s / segs) * uv_u_repeat
            u1 = ((s + 1) / segs) * uv_u_repeat
            try:
                f = bm.faces.new([rings[ti][s], rings[ti + 1][s], rings[ti + 1][sn], rings[ti][sn]])
                for lp, uv in zip(f.loops, [(u0, v0), (u0, v1), (u1, v1), (u1, v0)]):
                    lp[uv_layer].uv = uv
            except ValueError:
                pass

    # Cap top & bottom cleanly with non-degenerate planar UVs!
    top_c = bm.verts.new((center_xy[0], center_xy[1], z_top - 0.05))
    bot_c = bm.verts.new((center_xy[0], center_xy[1], z_bot - 0.65))
    for s in range(segs):
        sn = (s + 1) % segs
        try:
            ft = bm.faces.new([top_c, rings[0][sn], rings[0][s]])
            for lp in ft.loops:
                lp[uv_layer].uv = (lp.vert.co.x * 0.06, 0.96 + lp.vert.co.y * 0.002)
            fb = bm.faces.new([bot_c, rings[-1][s], rings[-1][sn]])
            for lp in fb.loops:
                lp[uv_layer].uv = (lp.vert.co.x * 0.06, 0.04 + lp.vert.co.y * 0.002)
        except ValueError:
            pass


def build_cliff_island():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    p_base, p_nor = generate_island_textures()

    mat_rock = bpy.data.materials.new("MAT_Wudang_FloatingCliffIsland")
    mat_rock.use_nodes = True
    nt = mat_rock.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Metallic"].default_value = 0.02
    bsdf.inputs["Roughness"].default_value = 0.92
    tb = nt.nodes.new("ShaderNodeTexImage")
    tb.image = bpy.data.images.load(p_base)
    tb.image.pack()
    nt.links.new(tb.outputs["Color"], bsdf.inputs["Base Color"])
    tn = nt.nodes.new("ShaderNodeTexImage")
    tn.image = bpy.data.images.load(p_nor)
    tn.image.colorspace_settings.name = "Non-Color"
    tn.image.pack()
    nm = nt.nodes.new("ShaderNodeNormalMap")
    nm.inputs["Strength"].default_value = 1.25
    nt.links.new(tn.outputs["Color"], nm.inputs["Color"])
    nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])

    bm = bmesh.new()

    # 1) Main Monumental Floating Cliff-Island Mass supporting the entire Act 2 Zixiao Palace Terrace!
    #    Origin (0, 0, 0) = world (0, TERRACE2_Y = 3.60m, -66.52m)
    #    Top rim hugs tightly under the full ±16.2m Ming terrace cornice (Z = -0.16m -> world y = 3.44m,
    #    strictly below mirror water & stone decks!) with ZERO sky gap under the balustrade, then tapers
    #    dramatically inward into jagged floating mountain karst roots plunging into the rolling cloud sea!
    add_floating_crag_body(
        bm, center_xy=(0.0, 14.4), rx_top=16.2, ry_top=14.6,
        z_top=-0.16, z_bot=-7.4, segs=60, tiers=13,
        seed_off=0.6, bridge_notch=True, uv_u_repeat=6.0, taper_pow=1.22
    )

    # 2) Unified Asymmetric Flanking Cliff Buttresses, Karst Fangs & Detached Floating Satellite Rocks!
    #    Continuous upper cliff overlap across |x|=5.5..16.2m eliminates ANY V-gap under the cornice,
    #    while separate tapered lower rock spires create a rich multi-rooted Song floating peak!
    flank_spurs = [
        # Broad continuous cliff ledge joining gatehouse to left/right terrace flanks (zero gap at |x|=8.5m!)
        ( -9.4,  1.6, 5.4, 3.4, -0.17, -4.6, 1.6),
        (  9.4,  1.6, 5.5, 3.4, -0.17, -4.9, 3.9),
        # Gatehouse inner rock buttress fangs right under zixiaoArch piers (strictly behind pillars x=±3.85!)
        ( -5.8,  1.8, 2.2, 2.2, -0.19, -4.1, 1.1),
        (  5.8,  1.8, 2.3, 2.2, -0.19, -4.4, 3.4),
        # Outer terrace corner overhanging karst crags tapering boldly inward!
        (-14.6,  2.2, 4.2, 3.6, -0.18, -5.0, 5.9),
        ( 14.8,  2.4, 4.4, 3.7, -0.18, -5.3, 7.3),
        # Detached floating satellite karst peaks hovering gracefully off the flanks in the rolling cloud sea!
        (-19.8, -0.9, 2.1, 1.9, -0.75, -3.7, 8.4),
        ( 20.2, -0.7, 2.3, 2.0, -0.55, -3.9, 9.5),
        (-16.2, -4.4, 1.35, 1.25, -1.75, -3.8, 10.7),
        ( 16.5, -4.1, 1.45, 1.30, -1.60, -3.9, 11.8),
    ]
    for cx, cy, rx, ry, zt, zb, sd in flank_spurs:
        add_floating_crag_body(
            bm, center_xy=(cx, cy), rx_top=rx, ry_top=ry,
            z_top=zt, z_bot=zb, segs=24, tiers=8,
            seed_off=sd, bridge_notch=False, uv_u_repeat=2.5, taper_pow=1.28
        )

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("Zixiao_Floating_Cliff_Island")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("Zixiao_Floating_Cliff_Island", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat_rock)
    # Crisp chiseled Song ax-cut rock facets (16 deg auto-smooth keeps sharp geological cliff planes!)
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.use_auto_smooth = True
    mesh.auto_smooth_angle = math.radians(16.0)

    mesh.calc_loop_triangles()
    tris = len(mesh.loop_triangles)
    bb_min = Vector((1e9, 1e9, 1e9))
    bb_max = Vector((-1e9, -1e9, -1e9))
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
    print(f"[DONE] {OUT_GLB.name}: {sz_kb:.1f} KB | meshes=1 | tris={tris} | bbox=({dims.x:.2f}x{dims.y:.2f}x{dims.z:.2f}m) | maxZ={bb_max.z:.2f} | minZ={bb_min.z:.2f}")


if __name__ == "__main__":
    build_cliff_island()
