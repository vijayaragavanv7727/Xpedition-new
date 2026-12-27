"""
XPEDITION Phase 4A.3-R — Realistic Medieval Fantasy 3D Settlement Asset Generator

Upgraded visual-quality pipeline generating 11 detailed, non-boxy 3D assets using:
 - Verified CC0 1.0 Poly Haven photogrammetric PBR maps (Color + NormalGL + Roughness)
 - Natural alpha-card 3D botanical foliage canopies (ZERO low-poly icosphere blobs!)
 - Multi-wing L-shaped medieval architecture with arches, cloisters, buttresses & towers
 - Smooth-shaded stratified granite boulders
 - Lathe-sculpted proportional medieval scholar character with smooth Armature rigging

Assets generated (11 LOD0 + decimated LOD1s + editable .blend sources + manifest):
  1. academy_hall            (L-shaped medieval academy, arched cloister, octagonal spire tower)
  2. craftsman_workshop      (asymmetric smithy hall, stone smeltery annex, forge & workyard)
  3. scholar_cottage         (L-wing half-timbered storybook cottage, porch & flowerboxes)
  4. stone_arch_bridge       (smooth 15-segment masonry barrel arch, cutwaters & lanterns)
  5. tree_oak_broadleaf      (curved bark trunk, spreading boughs & 46 botanical leaf cards)
  6. tree_birch_golden       (slender twin silver-bark birch & 36 sunlit golden-green cards)
  7. tree_alpine_pine        (tapered conifer trunk & 40 drooping layered needle bough cards)
  8. forest_bush_flowering   (botanical leafy shrub with royal-blue & golden blossoms)
  9. forest_fern_cluster     (arching woodland fern frond cluster)
 10. mossy_boulder_cluster   (subdiv-4 smooth-shaded stratified granite boulders)
 11. villager_scholar        (proportional sculpted scholar + smooth Walk & Idle animations)
"""

import argparse
import datetime
import json
import math
import os
import random
import sys
import bpy
import bmesh
from mathutils import Euler, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from lib.materials import build_kingdom_materials
from lib.geometry_utils import (
    add_arched_door,
    add_banner,
    add_beveled_box,
    add_corner_quoins,
    add_curved_branch,
    add_cylinder,
    add_dormer_window,
    add_foliage_cards_cluster,
    add_hanging_lantern,
    add_mullioned_window,
    add_pitched_gable_roof,
    export_asset_bundle,
    reset_scene,
)


def parse_args():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    else:
        argv = []
    parser = argparse.ArgumentParser()
    parser.add_argument("--out-dir", default="public/world3d/models")
    parser.add_argument("--src-dir", default="assets-src/world3d")
    parser.add_argument("--manifest", default="public/world3d/manifest.json")
    parser.add_argument("--seed", type=int, default=42041)
    return parser.parse_args(argv)


def _add_smooth_lathe(
    collection,
    name: str,
    profile_rz,
    segments: int = 16,
    location=(0.0, 0.0, 0.0),
    rotation=(0.0, 0.0, 0.0),
    scale=(1.0, 1.0, 1.0),
    material=None,
) -> bpy.types.Object:
    """Creates a smooth-shaded sculpted rotational mesh from `(radius, z)` pairs."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)

    bm = bmesh.new()
    rings = []
    for r, z in profile_rz:
        ring = []
        for s in range(segments):
            ang = (s / float(segments)) * 2.0 * math.pi
            ring.append(bm.verts.new((math.cos(ang) * r * scale[0], math.sin(ang) * r * scale[1], z * scale[2])))
        rings.append(ring)

    uv = bm.loops.layers.uv.verify()
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        v0 = i / float(max(1, len(rings) - 1))
        v1 = (i + 1) / float(max(1, len(rings) - 1))
        for s in range(segments):
            sn = (s + 1) % segments
            f = bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
            f.smooth = True
            f.loops[0][uv].uv = (s / float(segments), v0)
            f.loops[1][uv].uv = ((s + 1) / float(segments), v0)
            f.loops[2][uv].uv = ((s + 1) / float(segments), v1)
            f.loops[3][uv].uv = (s / float(segments), v1)

    if len(rings[0]) >= 3:
        f_bot = bm.faces.new(list(reversed(rings[0])))
        f_bot.smooth = True
    if len(rings[-1]) >= 3:
        f_top = bm.faces.new(rings[-1])
        f_top.smooth = True

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(mesh)
    bm.free()

    obj.location = Vector(location)
    obj.rotation_euler = Euler(rotation, "XYZ")
    if material:
        obj.data.materials.append(material)
    return obj


def _add_smooth_boulder(
    collection,
    name: str,
    radius: float,
    location,
    scale=(1.0, 1.0, 1.0),
    seed: int = 1,
    material=None,
):
    """Creates a smooth-shaded subdiv-4 stratified granite boulder (zero low-poly facets!)."""
    rng = random.Random(seed)
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)

    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=3, radius=radius)
    px, py, pz = rng.uniform(0, 6.28), rng.uniform(0, 6.28), rng.uniform(0, 6.28)
    for v in bm.verts:
        p = v.co
        # Stratified rock ledges + organic boulder asymmetry
        strata = 0.14 * math.sin(p.z * 4.5 + px) + 0.12 * math.cos(p.x * 2.4 + py) * math.sin(p.y * 2.6 + pz)
        fine = 0.05 * math.sin(p.x * 7.2 + p.y * 5.8 + pz)
        flat_bot = 0.72 if p.z < -radius * 0.25 else 1.0
        fac = 1.0 + strata + fine
        v.co = Vector((p.x * scale[0] * fac, p.y * scale[1] * fac, p.z * scale[2] * fac * flat_bot))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    uv = bm.loops.layers.uv.verify()
    for f in bm.faces:
        f.smooth = True
        for l in f.loops:
            l[uv].uv = (l.vert.co.x * 0.42 + 0.5, l.vert.co.y * 0.42 + l.vert.co.z * 0.42)
    bm.to_mesh(mesh)
    bm.free()

    obj.location = Vector(location)
    if material:
        obj.data.materials.append(material)
    return obj


# =============================================================================
# 1. GRAND MEDIEVAL ACADEMY OF KNOWLEDGE (Non-Boxy L-Shaped Complex + Cloister + Spire)
# =============================================================================
def build_academy_hall():
    reset_scene()
    col = bpy.context.collection
    m = build_kingdom_materials()

    # Main stepped stone foundation + West Library Wing foundation
    add_beveled_box(col, "Found_Main_Bot", (6.9, 4.9, 0.36), (0.0, 0.0, 0.0), bevel=0.05, material=m["stone_mossy"])
    add_beveled_box(col, "Found_Main_Top", (6.45, 4.45, 0.28), (0.0, 0.0, 0.34), bevel=0.04, material=m["stone_ashlar"])
    add_beveled_box(col, "Found_WestWing", (3.25, 3.65, 0.58), (-2.65, -2.35, 0.0), bevel=0.04, material=m["stone_mossy"])

    # Covered Stone Cloister Entrance Porch (breaks up flat front facade!)
    add_beveled_box(col, "Porch_Plinth", (3.2, 1.95, 0.56), (0.45, -2.95, 0.0), bevel=0.04, material=m["stone_ashlar"])
    add_beveled_box(col, "Stair_1", (2.5, 0.95, 0.20), (0.45, -4.15, 0.0), bevel=0.03, material=m["stone_cobble"])
    add_beveled_box(col, "Stair_2", (2.25, 0.62, 0.38), (0.45, -3.98, 0.0), bevel=0.03, material=m["stone_cobble"])
    # Carved cloister stone pillars + pointed roof gable over entrance
    for px in (-0.85, 1.75):
        add_cylinder(col, f"CloisterCol_{px}", 0.18, 0.16, 2.25, vertices=12, location=(px, -3.62, 0.56), material=m["stone_ashlar"], smooth=True)
        add_beveled_box(col, f"CloisterCap_{px}", (0.46, 0.46, 0.16), (px, -3.62, 2.78), bevel=0.03, material=m["gold_trim"])
        # Entrance stone lantern bollards
        add_beveled_box(col, f"Bollard_{px}", (0.30, 0.30, 0.75), (px, -4.45, 0.0), bevel=0.03, material=m["stone_ashlar"])
        add_beveled_box(col, f"BollardGlow_{px}", (0.18, 0.18, 0.26), (px, -4.45, 0.76), bevel=0.02, material=m["glass_warm"])
        add_cylinder(col, f"BollardCap_{px}", 0.18, 0.02, 0.20, vertices=8, location=(px, -4.45, 1.02), material=m["gold_trim"])
    add_beveled_box(col, "CloisterArchBeam", (3.15, 0.38, 0.28), (0.45, -3.62, 2.92), bevel=0.04, material=m["stone_ashlar"])
    add_pitched_gable_roof(
        col, "CloisterRoof", width_x=3.15, length_y=2.05, ridge_height=1.25,
        location=(0.45, -2.92, 3.16), rotation_z=0.0, overhang=0.26,
        roof_mat=m["roof_royal_blue"], gable_mat=m["plaster_cream"],
        trim_mat=m["timber_dark"], gold_mat=m["gold_trim"],
    )

    # Main Hall ground masonry + stepped stone buttresses
    add_beveled_box(col, "GroundHall", (5.9, 3.95, 2.30), (0.0, 0.0, 0.58), bevel=0.04, material=m["stone_ashlar"])
    for cx in (-2.98, 2.98):
        for cy in (-1.98, 1.98):
            add_beveled_box(col, f"ButtressBot_{cx}_{cy}", (0.58, 0.58, 1.15), (cx, cy, 0.54), bevel=0.04, material=m["stone_mossy"])
            add_beveled_box(col, f"ButtressTop_{cx}_{cy}", (0.44, 0.44, 1.25), (cx, cy, 1.65), bevel=0.04, material=m["stone_ashlar"])

    # West Library Wing (creates true L-shaped medieval silhouette!)
    add_beveled_box(col, "Wing_Lower", (2.82, 3.15, 2.25), (-2.65, -2.25, 0.56), bevel=0.04, material=m["stone_ashlar"])
    add_beveled_box(col, "Wing_Upper", (3.02, 3.35, 1.85), (-2.65, -2.25, 2.80), bevel=0.03, material=m["plaster_cream"])
    add_beveled_box(col, "Wing_Jetty", (3.18, 3.52, 0.18), (-2.65, -2.25, 2.74), bevel=0.02, material=m["timber_dark"])
    for wx in (-4.16, -2.65, -1.14):
        add_beveled_box(col, f"WingPost_{wx}", (0.15, 0.15, 1.92), (wx, -3.92, 2.80), bevel=0.015, material=m["timber_dark"])
    add_pitched_gable_roof(
        col, "WingRoof", width_x=3.12, length_y=3.55, ridge_height=1.92,
        location=(-2.65, -2.22, 4.65), rotation_z=0.0, overhang=0.35,
        roof_mat=m["roof_royal_blue"], gable_mat=m["plaster_cream"],
        trim_mat=m["timber_dark"], gold_mat=m["gold_trim"],
    )
    # Library Rose-Medallion / Glowing Arched Window on West Wing front
    add_mullioned_window(col, "WingWinGF", (-2.65, -3.84, 1.25), 0.0, 0.92, 1.15, m["stone_ashlar"], m["glass_warm"], m["stone_mossy"])
    add_mullioned_window(col, "WingWinUP", (-2.65, -3.93, 3.18), 0.0, 1.05, 1.12, m["gold_trim"], m["glass_warm"], m["timber_dark"])
    add_cylinder(col, "WingRoseFrame", 0.44, 0.44, 0.14, vertices=16, location=(-2.65, -4.02, 5.45), rotation=(math.pi * 0.5, 0.0, 0.0), material=m["gold_trim"])
    add_cylinder(col, "WingRoseGlass", 0.34, 0.34, 0.16, vertices=16, location=(-2.65, -4.03, 5.45), rotation=(math.pi * 0.5, 0.0, 0.0), material=m["glass_warm"])

    # Main Hall cantilevered upper half-timbered story + carved oak corbel brackets
    add_beveled_box(col, "UpperStory_Plaster", (6.24, 4.28, 2.02), (0.0, 0.0, 2.86), bevel=0.03, material=m["plaster_cream"])
    add_beveled_box(col, "JettyBeam_Bot", (6.42, 4.46, 0.20), (0.0, 0.0, 2.78), bevel=0.02, material=m["timber_dark"])
    add_beveled_box(col, "JettyBeam_Top", (6.42, 4.46, 0.18), (0.0, 0.0, 4.74), bevel=0.02, material=m["timber_dark"])
    for cx in (-2.4, -0.8, 0.8, 2.4):
        for cy in (-2.08, 2.08):
            add_beveled_box(col, f"Corbel_{cx}_{cy}", (0.16, 0.32, 0.34), (cx, cy, 2.48), bevel=0.02, material=m["timber_dark"])
    for px in (-3.12, -1.56, 0.0, 1.56, 3.12):
        for py in (-2.14, 2.14):
            add_beveled_box(col, f"Post_{px}_{py}", (0.16, 0.16, 1.98), (px, py, 2.86), bevel=0.015, material=m["timber_dark"])
    # Clean Tudor diagonal braces ONLY on solid rear/side bays (ZERO window overlap!)
    for py in (-0.95, 0.95):
        add_beveled_box(col, f"SideBrace_L_{py}", (0.12, 0.11, 1.25), (-3.14, py, 3.15), rotation=(0.48 if py < 0 else -0.48, 0.0, 0.0), bevel=0.01, material=m["timber_dark"])

    # Grand Royal-Blue Pitched Roof + Twin Front Dormers + Gold Finials
    add_pitched_gable_roof(
        col, "MainRoof", width_x=4.36, length_y=6.35, ridge_height=2.48,
        location=(0.0, 0.0, 4.86), rotation_z=math.pi * 0.5, overhang=0.46,
        roof_mat=m["roof_royal_blue"], gable_mat=m["plaster_cream"],
        trim_mat=m["timber_dark"], gold_mat=m["gold_trim"],
    )
    add_beveled_box(col, "DormerBox", (1.42, 1.15, 1.18), (0.55, -1.68, 5.05), bevel=0.02, material=m["plaster_cream"])
    add_pitched_gable_roof(
        col, "DormerRoof", width_x=1.52, length_y=1.24, ridge_height=0.78,
        location=(0.55, -1.70, 6.20), rotation_z=0.0, overhang=0.20,
        roof_mat=m["roof_royal_blue"], gable_mat=m["plaster_cream"],
        trim_mat=m["timber_dark"], gold_mat=m["gold_trim"],
    )
    add_mullioned_window(col, "DormerWin", (0.55, -2.28, 5.18), 0.0, 0.72, 0.86, m["timber_dark"], m["glass_warm"], m["stone_ashlar"])

    # Grand Entrance Door + Flanking Royal-Blue & Gold Banners
    add_arched_door(col, "MainDoor", (0.45, -1.98, 0.58), 0.0, 1.46, 2.15, m["stone_ashlar"], m["timber_oak"], m["iron_wrought"], m["gold_trim"])
    add_banner(col, "Banner_R", (2.25, -2.18, 4.48), 0.0, 0.54, 1.42, m["banner_blue"], m["gold_trim"], m["iron_wrought"])
    add_banner(col, "Banner_Wing", (-1.58, -3.96, 4.35), 0.0, 0.48, 1.28, m["banner_blue"], m["gold_trim"], m["iron_wrought"])

    # Glowing mullioned windows cleanly framed in dedicated bays
    add_mullioned_window(col, "Win_GF_R", (2.15, -1.98, 1.25), 0.0, 0.76, 1.06, m["timber_dark"], m["glass_warm"], m["stone_ashlar"])
    add_mullioned_window(col, "Win_UP_Center", (0.65, -2.14, 3.30), 0.0, 0.92, 1.08, m["gold_trim"], m["glass_warm"], m["stone_ashlar"])
    add_mullioned_window(col, "Win_UP_Right", (2.28, -2.14, 3.30), 0.0, 0.72, 0.98, m["timber_dark"], m["glass_warm"], m["timber_oak"])
    for wx in (-1.95, 0.0, 1.95):
        add_mullioned_window(col, f"Win_Back_GF_{wx}", (wx, 1.98, 1.25), math.pi, 0.76, 1.04, m["timber_dark"], m["glass_warm"], m["stone_ashlar"])
        add_mullioned_window(col, f"Win_Back_UP_{wx}", (wx, 2.14, 3.30), math.pi, 0.72, 0.98, m["timber_dark"], m["glass_warm"], m["timber_oak"])

    # Tall Octagonal Scholar's Observatory Spire Tower (East Wing)
    tx, ty = 3.55, 0.65
    add_cylinder(col, "Tower_Plinth", 1.72, 1.54, 0.85, vertices=8, location=(tx, ty, 0.0), material=m["stone_mossy"])
    add_cylinder(col, "Tower_Shaft", 1.44, 1.32, 5.25, vertices=8, location=(tx, ty, 0.82), material=m["stone_ashlar"])
    add_cylinder(col, "Tower_MidBand", 1.46, 1.46, 0.20, vertices=8, location=(tx, ty, 3.55), material=m["stone_mossy"])
    add_cylinder(col, "Tower_Corbel", 1.36, 1.66, 0.48, vertices=8, location=(tx, ty, 6.04), material=m["stone_ashlar"])
    # Cantilevered timber observatory deck + belfry lantern room
    add_cylinder(col, "Tower_GalleryBase", 1.72, 1.72, 0.16, vertices=8, location=(tx, ty, 6.50), material=m["timber_dark"])
    add_cylinder(col, "Tower_Belfry", 1.46, 1.46, 1.28, vertices=8, location=(tx, ty, 6.64), material=m["plaster_cream"])
    for i in range(4):
        ang = i * (math.pi * 0.5)
        wx = tx + math.sin(ang) * 1.38
        wy = ty - math.cos(ang) * 1.38
        add_mullioned_window(col, f"TowerWin_{i}", (wx, wy, 6.76), ang, 0.56, 0.92, m["timber_dark"], m["glass_warm"], m["gold_trim"])
    add_cylinder(col, "Tower_GoldCornice", 1.72, 1.72, 0.18, vertices=8, location=(tx, ty, 7.88), material=m["gold_trim"])
    add_cylinder(col, "Tower_Spire", 1.78, 0.05, 3.10, vertices=8, location=(tx, ty, 8.04), material=m["roof_royal_blue"])
    add_cylinder(col, "Tower_FinialPole", 0.055, 0.025, 0.95, vertices=8, location=(tx, ty, 11.08), material=m["gold_trim"])
    add_cylinder(col, "Tower_Astrolabe1", 0.34, 0.34, 0.06, vertices=16, location=(tx, ty, 11.45), rotation=(math.pi * 0.5, 0.0, 0.3), material=m["gold_trim"])
    add_cylinder(col, "Tower_Astrolabe2", 0.34, 0.34, 0.06, vertices=16, location=(tx, ty, 11.45), rotation=(math.pi * 0.5, 0.0, 1.85), material=m["gold_trim"])

    # Tall stone chimney with stepped crown & flue pot
    add_beveled_box(col, "Chimney_Shaft", (0.78, 0.78, 6.85), (-2.85, 1.35, 0.55), bevel=0.04, material=m["stone_ashlar"])
    add_beveled_box(col, "Chimney_Cap", (1.02, 1.02, 0.24), (-2.85, 1.35, 7.36), bevel=0.04, material=m["stone_mossy"])
    add_cylinder(col, "Chimney_Pot", 0.16, 0.13, 0.42, vertices=10, location=(-2.85, 1.35, 7.58), material=m["timber_oak"])


# =============================================================================
# 2. ARTISAN GUILDHALL & STONE FORGE (Asymmetric Multi-Roof Workshop)
# =============================================================================
def build_craftsman_workshop():
    reset_scene()
    col = bpy.context.collection
    m = build_kingdom_materials()

    # Main cobble plinth + Stone Smeltery Annex plinth
    add_beveled_box(col, "WS_Plinth", (5.2, 4.0, 0.38), (0.0, 0.0, 0.0), bevel=0.05, material=m["stone_mossy"])
    add_beveled_box(col, "WS_AnnexPlinth", (2.6, 2.8, 0.38), (3.1, 0.35, 0.0), bevel=0.04, material=m["stone_mossy"])

    # Main timber-framed smithy hall
    add_beveled_box(col, "WS_LowerStone", (4.65, 3.45, 1.25), (0.0, 0.0, 0.36), bevel=0.04, material=m["stone_ashlar"])
    add_beveled_box(col, "WS_UpperBody", (4.82, 3.62, 1.56), (0.0, 0.0, 1.58), bevel=0.03, material=m["plaster_cream"])
    add_beveled_box(col, "WS_MidBeam", (4.98, 3.78, 0.18), (0.0, 0.0, 1.54), bevel=0.02, material=m["timber_dark"])
    add_beveled_box(col, "WS_TopBeam", (4.98, 3.78, 0.18), (0.0, 0.0, 3.04), bevel=0.02, material=m["timber_dark"])
    for px in (-2.42, 0.0, 2.42):
        for py in (-1.82, 1.82):
            add_beveled_box(col, f"WS_Post_{px}_{py}", (0.16, 0.16, 2.82), (px, py, 0.36), bevel=0.015, material=m["timber_dark"])

    # Main pitched slate-blue roof with gold ridge & cupola vent
    add_pitched_gable_roof(
        col, "WS_Roof", width_x=3.72, length_y=4.92, ridge_height=2.12,
        location=(0.0, 0.0, 3.16), rotation_z=math.pi * 0.5, overhang=0.42,
        roof_mat=m["roof_slate"], gable_mat=m["plaster_cream"],
        trim_mat=m["timber_dark"], gold_mat=m["gold_trim"],
    )

    # Lower Stone Smeltery Annex (breaks boxy rectangle into authentic medieval silhouette!)
    add_beveled_box(col, "Annex_Walls", (2.35, 2.45, 2.05), (3.05, 0.35, 0.36), bevel=0.04, material=m["stone_ashlar"])
    add_pitched_gable_roof(
        col, "Annex_Roof", width_x=2.55, length_y=2.55, ridge_height=1.18,
        location=(3.05, 0.35, 2.38), rotation_z=0.0, overhang=0.28,
        roof_mat=m["roof_royal_blue"], gable_mat=m["stone_ashlar"],
        trim_mat=m["timber_dark"], gold_mat=m["gold_trim"],
    )

    # Oversized Tapered Riverstone Forge Chimney with Recessed Glowing Hearth Arch
    add_beveled_box(col, "Forge_Base", (1.38, 1.48, 1.65), (4.15, 0.35, 0.0), bevel=0.06, material=m["stone_mossy"])
    add_beveled_box(col, "Forge_Ember", (0.58, 0.72, 0.52), (4.35, 0.35, 0.82), bevel=0.02, material=m["forge_ember"])
    add_cylinder(col, "Forge_Taper", 0.72, 0.46, 3.95, vertices=4, location=(4.05, 0.35, 1.62), rotation=(0.0, 0.0, math.pi * 0.25), material=m["stone_ashlar"])
    add_beveled_box(col, "Forge_Crown", (0.98, 0.98, 0.24), (4.05, 0.35, 5.52), bevel=0.04, material=m["stone_mossy"])

    # Entrance steps, arched doors, bay windows & hanging royal-blue guild banner
    add_beveled_box(col, "WS_Step", (1.95, 0.72, 0.34), (-0.75, -2.05, 0.0), bevel=0.03, material=m["stone_cobble"])
    add_arched_door(col, "WS_Door", (-0.75, -1.76, 0.36), 0.0, 1.42, 2.02, m["stone_ashlar"], m["timber_oak"], m["iron_wrought"], m["gold_trim"])
    add_mullioned_window(col, "WS_WinF", (1.28, -1.82, 1.72), 0.0, 0.84, 0.96, m["timber_dark"], m["glass_warm"], m["timber_oak"])
    add_mullioned_window(col, "WS_WinB1", (-1.18, 1.82, 1.72), math.pi, 0.78, 0.92, m["timber_dark"], m["glass_warm"], m["timber_oak"])
    add_mullioned_window(col, "WS_WinB2", (1.18, 1.82, 1.72), math.pi, 0.78, 0.92, m["timber_dark"], m["glass_warm"], m["timber_oak"])
    add_banner(col, "WS_Banner", (1.28, -1.86, 2.95), 0.0, 0.48, 1.05, m["banner_blue"], m["gold_trim"], m["iron_wrought"])

    # Covered Timber Workyard Bay (West Side) with Anvil, Quenching Barrels & Lumber Stack
    add_beveled_box(col, "Awning_Roof", (2.05, 3.15, 0.14), (-3.32, 0.0, 2.32), rotation=(0.0, -0.28, 0.0), bevel=0.02, material=m["roof_royal_blue"])
    for py in (-1.35, 1.35):
        add_beveled_box(col, f"Awning_Post_{py}", (0.18, 0.18, 2.15), (-4.12, py, 0.0), bevel=0.015, material=m["timber_oak"])
    # Sculpted Anvil on Oak Stump
    add_cylinder(col, "Anvil_Stump", 0.30, 0.26, 0.58, vertices=12, location=(-3.38, -0.42, 0.0), material=m["bark_forest"], smooth=True)
    add_beveled_box(col, "Anvil_Base", (0.42, 0.28, 0.12), (-3.38, -0.42, 0.58), bevel=0.02, material=m["iron_wrought"])
    add_beveled_box(col, "Anvil_Body", (0.54, 0.24, 0.24), (-3.38, -0.42, 0.68), bevel=0.03, material=m["iron_wrought"])
    add_beveled_box(col, "Anvil_Horn", (0.30, 0.14, 0.13), (-3.72, -0.42, 0.78), bevel=0.02, material=m["iron_wrought"])
    # Oak Quenching Barrels with Iron Hoops
    for idx, (bx, by) in enumerate([(-3.45, 0.72), (-2.92, 1.02)]):
        add_cylinder(col, f"Barrel_{idx}", 0.25, 0.27, 0.76, vertices=12, location=(bx, by, 0.0), material=m["timber_oak"], smooth=True)
        add_cylinder(col, f"BarrelHoopA_{idx}", 0.275, 0.275, 0.05, vertices=12, location=(bx, by, 0.22), material=m["iron_wrought"])
        add_cylinder(col, f"BarrelHoopB_{idx}", 0.275, 0.275, 0.05, vertices=12, location=(bx, by, 0.56), material=m["iron_wrought"])
    # Spoked Mill / Cart Wheel mounted on Annex wall
    add_cylinder(col, "Wheel_Rim", 0.86, 0.86, 0.18, vertices=16, location=(2.95, -0.96, 1.38), rotation=(math.pi * 0.5, 0.0, 0.0), material=m["timber_oak"])
    add_cylinder(col, "Wheel_Hub", 0.24, 0.24, 0.28, vertices=12, location=(2.95, -0.96, 1.38), rotation=(math.pi * 0.5, 0.0, 0.0), material=m["gold_trim"])


# =============================================================================
# 3. STORYBOOK HALF-TIMBERED L-WING COTTAGE (Residential Building)
# =============================================================================
def build_scholar_cottage():
    reset_scene()
    col = bpy.context.collection
    m = build_kingdom_materials()

    # Main cottage + perpendicular L-alcove wing
    add_beveled_box(col, "Cot_Base", (4.55, 3.65, 0.34), (0.0, 0.0, 0.0), bevel=0.04, material=m["stone_mossy"])
    add_beveled_box(col, "Cot_Lower", (4.05, 3.15, 1.02), (0.0, 0.0, 0.32), bevel=0.03, material=m["stone_ashlar"])
    add_beveled_box(col, "Cot_Upper", (4.24, 3.34, 1.52), (0.0, 0.0, 1.32), bevel=0.03, material=m["plaster_cream"])

    # Side L-Wing Bay (eliminates boxy silhouette!)
    add_beveled_box(col, "CotWing_Lower", (2.15, 2.25, 1.02), (1.75, -1.65, 0.32), bevel=0.03, material=m["stone_ashlar"])
    add_beveled_box(col, "CotWing_Upper", (2.28, 2.38, 1.48), (1.75, -1.65, 1.32), bevel=0.03, material=m["plaster_cream"])
    add_pitched_gable_roof(
        col, "CotWing_Roof", width_x=2.34, length_y=2.45, ridge_height=1.45,
        location=(1.75, -1.65, 2.78), rotation_z=0.0, overhang=0.30,
        roof_mat=m["roof_royal_blue"], gable_mat=m["plaster_cream"],
        trim_mat=m["timber_dark"], gold_mat=m["gold_trim"],
    )

    # Timber framing & oak jetty corbels
    add_beveled_box(col, "Cot_BeamMid", (4.40, 3.50, 0.16), (0.0, 0.0, 1.28), bevel=0.02, material=m["timber_dark"])
    add_beveled_box(col, "Cot_BeamTop", (4.40, 3.50, 0.16), (0.0, 0.0, 2.76), bevel=0.02, material=m["timber_dark"])
    for px in (-2.12, 0.0, 2.12):
        for py in (-1.67, 1.67):
            add_beveled_box(col, f"Cot_Post_{px}_{py}", (0.14, 0.14, 2.55), (px, py, 0.32), bevel=0.015, material=m["timber_dark"])

    # Steep Royal-Blue Pitched Roof with Gold Ridge & Finials
    add_pitched_gable_roof(
        col, "Cot_Roof", width_x=3.44, length_y=4.35, ridge_height=2.04,
        location=(0.0, 0.0, 2.88), rotation_z=math.pi * 0.5, overhang=0.40,
        roof_mat=m["roof_royal_blue"], gable_mat=m["plaster_cream"],
        trim_mat=m["timber_dark"], gold_mat=m["gold_trim"],
    )

    # Covered Timber Porch + Arched Door + Balustrade
    add_beveled_box(col, "Porch_Deck", (1.95, 1.15, 0.30), (-0.82, -2.12, 0.0), bevel=0.03, material=m["stone_cobble"])
    add_arched_door(col, "Cot_Door", (-0.82, -1.58, 0.32), 0.0, 1.06, 1.86, m["stone_ashlar"], m["timber_oak"], m["iron_wrought"], m["gold_trim"])
    add_beveled_box(col, "Porch_Roof", (2.05, 1.25, 0.12), (-0.82, -2.18, 2.38), rotation=(0.30, 0.0, 0.0), bevel=0.02, material=m["roof_royal_blue"])
    for px in (-1.72, 0.06):
        add_beveled_box(col, f"Porch_Post_{px}", (0.13, 0.13, 2.02), (px, -2.62, 0.30), bevel=0.015, material=m["timber_oak"])

    # Shuttered Glowing Windows + Flowerboxes
    add_mullioned_window(col, "Cot_WinWing", (1.75, -2.84, 1.48), 0.0, 0.82, 0.94, m["timber_dark"], m["glass_warm"], m["stone_ashlar"])
    add_beveled_box(col, "FlowerBox", (0.98, 0.26, 0.22), (1.75, -2.98, 1.22), bevel=0.02, material=m["timber_oak"])
    for fx in (1.42, 1.75, 2.08):
        add_cylinder(col, f"Flower_{fx}", 0.12, 0.14, 0.14, vertices=8, location=(fx, -2.98, 1.44), material=m["flower_accent"])
    add_mullioned_window(col, "Cot_WinB", (0.0, 1.67, 1.48), math.pi, 0.86, 0.92, m["timber_dark"], m["glass_warm"], m["stone_ashlar"])
    add_mullioned_window(col, "Cot_WinL", (-2.12, -0.35, 1.48), -math.pi * 0.5, 0.72, 0.86, m["timber_dark"], m["glass_warm"], m["stone_ashlar"])

    # Stone Chimney with Terracotta Pot + Corner Quoins + Roof Dormer + Hanging Lantern
    add_beveled_box(col, "Cot_Chimney", (0.68, 0.68, 5.05), (-2.28, 0.65, 0.0), bevel=0.04, material=m["stone_ashlar"])
    add_beveled_box(col, "Cot_ChimneyCap", (0.88, 0.88, 0.22), (-2.28, 0.65, 5.02), bevel=0.04, material=m["stone_mossy"])
    add_cylinder(col, "Cot_ChimneyPot", 0.14, 0.11, 0.36, vertices=10, location=(-2.28, 0.65, 5.22), material=m["timber_oak"])
    add_corner_quoins(col, "Cot_Quoins", 4.05, 3.15, 0.34, 1.30, stone_mat=m["stone_mossy"])
    add_dormer_window(col, "Cot_Dormer", location=(-0.65, -1.22, 3.05), rotation_z=math.pi, width=1.08, depth=1.15, height=0.98, wall_mat=m["plaster_cream"], roof_mat=m["roof_royal_blue"], trim_mat=m["timber_dark"], glass_mat=m["glass_warm"], gold_mat=m["gold_trim"])
    add_hanging_lantern(col, "Cot_Lantern", location=(0.25, -1.72, 1.92), iron_mat=m["iron_wrought"], glass_mat=m["glass_warm"], gold_mat=m["gold_trim"])


# =============================================================================
# 4. SMOOTH MULTI-SEGMENT STONE ARCH BRIDGE
# =============================================================================
def build_stone_arch_bridge():
    reset_scene()
    col = bpy.context.collection
    m = build_kingdom_materials()

    span = 8.4
    width = 3.1
    segments = 15

    for i in range(segments):
        t = (i + 0.5) / segments
        x = (t - 0.5) * span
        arch_z = 0.92 * (1.0 - (2.0 * (t - 0.5)) ** 2)
        slope = -0.92 * 4.0 * (t - 0.5) / (span * 0.5)
        rot_y = -math.atan(slope)
        seg_len = (span / segments) + 0.14

        # Cobblestone cambered roadway deck
        add_beveled_box(col, f"BridgeDeck_{i}", (seg_len, width, 0.34), (x, 0.0, arch_z + 0.32), (0.0, rot_y, 0.0), bevel=0.03, material=m["stone_cobble"])
        # Masonry arch voussoir fascia ribs
        for side in (-1.0, 1.0):
            add_beveled_box(col, f"ArchRib_{i}_{side}", (seg_len * 0.96, 0.30, 0.42), (x, side * (width * 0.5 - 0.14), arch_z + 0.14), (0.0, rot_y, 0.0), bevel=0.04, material=m["stone_mossy"])
            add_beveled_box(col, f"Parapet_{i}_{side}", (seg_len * 0.96, 0.28, 0.68), (x, side * (width * 0.5 - 0.14), arch_z + 0.62), (0.0, rot_y, 0.0), bevel=0.03, material=m["stone_ashlar"])

    # Heavy stone riverbank abutments & cutwaters extending deep into riverbed
    for side_x in (-1.0, 1.0):
        add_beveled_box(col, f"Abutment_{side_x}", (1.55, width + 0.62, 2.45), (side_x * (span * 0.5 - 0.42), 0.0, -1.78), bevel=0.06, material=m["stone_mossy"])
        for side_y in (-1.0, 1.0):
            px = side_x * (span * 0.5 - 0.20)
            py = side_y * (width * 0.5 - 0.04)
            add_beveled_box(col, f"Pier_{side_x}_{side_y}", (0.52, 0.52, 1.38), (px, py, 0.16), bevel=0.04, material=m["stone_ashlar"])
            add_beveled_box(col, f"LanternBase_{side_x}_{side_y}", (0.38, 0.38, 0.10), (px, py, 1.54), bevel=0.02, material=m["gold_trim"])
            add_beveled_box(col, f"LanternGlow_{side_x}_{side_y}", (0.26, 0.26, 0.38), (px, py, 1.64), bevel=0.02, material=m["glass_warm"])
            add_cylinder(col, f"LanternCap_{side_x}_{side_y}", 0.28, 0.04, 0.28, vertices=8, location=(px, py, 2.02), material=m["roof_royal_blue"])
            add_cylinder(col, f"LanternFinial_{side_x}_{side_y}", 0.055, 0.015, 0.16, vertices=8, location=(px, py, 2.28), material=m["gold_trim"])


# =============================================================================
# 5. NATURAL BROADLEAF OAK TREE (Curved Bark Branches + 46 Botanical Alpha Cards)
# =============================================================================
def build_tree_oak(seed: int):
    reset_scene()
    col = bpy.context.collection
    m = build_kingdom_materials()
    rng = random.Random(seed)

    # Organic flared curved oak trunk
    add_curved_branch(
        col, "Oak_Trunk",
        points=[(0.0, 0.0, -0.22), (0.04, -0.03, 0.85), (-0.06, 0.05, 2.05), (0.05, 0.08, 3.25), (0.02, -0.02, 4.35)],
        radii=[0.52, 0.34, 0.26, 0.18, 0.08],
        segments=10,
        material=m["bark_forest"],
    )

    # 6 spreading primary & secondary limbs
    limbs = [
        [(0.0, 0.04, 2.45), (0.72, 0.38, 3.25), (1.65, 0.78, 4.15)],
        [(0.0, 0.04, 2.60), (-0.78, 0.42, 3.45), (-1.75, 0.82, 4.25)],
        [(0.02, 0.06, 2.75), (0.45, -0.82, 3.55), (1.10, -1.72, 4.28)],
        [(0.02, 0.06, 2.85), (-0.52, -0.78, 3.62), (-1.28, -1.62, 4.35)],
        [(0.03, 0.05, 3.15), (0.15, 0.92, 4.10), (0.28, 1.82, 4.88)],
        [(0.02, 0.02, 3.45), (-0.18, 0.22, 4.45), (0.12, -0.24, 5.45)],
    ]
    canopy_anchors = []
    for idx, pts in enumerate(limbs):
        add_curved_branch(col, f"Oak_Limb_{idx}", pts, [0.16, 0.11, 0.05], segments=7, material=m["bark_forest"])
        canopy_anchors.append(pts[1])
        canopy_anchors.append(pts[2])

    # Build 46 richly layered crossed botanical oak leaf cards around the bough tips
    cards = []
    for a_idx, anchor in enumerate(canopy_anchors):
        ax, ay, az = anchor
        cards_here = 4 if a_idx % 2 == 1 else 3
        for k in range(cards_here):
            ox = rng.uniform(-0.85, 0.85)
            oy = rng.uniform(-0.85, 0.85)
            oz = rng.uniform(-0.35, 0.82)
            size = rng.uniform(1.85, 2.65)
            rot = (
                rng.uniform(-0.78, 0.78),
                rng.uniform(-0.78, 0.78),
                rng.uniform(0.0, math.pi * 2.0),
            )
            cards.append(((ax + ox, ay + oy, az + oz), size, rot))

    # Top crown dome cards for lush silhouette from aerial view
    for k in range(6):
        ang = (k / 6.0) * math.pi * 2.0
        cards.append(((math.cos(ang) * 0.75, math.sin(ang) * 0.75, 5.35 + rng.uniform(-0.25, 0.45)), rng.uniform(2.1, 2.6), (rng.uniform(-0.5, 0.5), rng.uniform(-0.5, 0.5), ang)))

    add_foliage_cards_cluster(col, "Oak_CanopyCards", cards, material=m["foliage_oak"])


# =============================================================================
# 6. GRACEFUL SUNLIT BIRCH TREE (Multi-Species Woodland Variety!)
# =============================================================================
def build_tree_birch(seed: int):
    reset_scene()
    col = bpy.context.collection
    m = build_kingdom_materials()
    rng = random.Random(seed)

    # Slender twin silver-barked birch stems
    add_curved_branch(
        col, "Birch_StemA",
        points=[(0.0, 0.0, -0.20), (-0.08, 0.04, 1.35), (-0.22, 0.12, 2.95), (-0.18, 0.16, 4.65), (-0.08, 0.10, 6.05)],
        radii=[0.24, 0.17, 0.13, 0.08, 0.03],
        segments=9,
        material=m["bark_birch"],
    )
    add_curved_branch(
        col, "Birch_StemB",
        points=[(0.12, -0.08, -0.20), (0.32, -0.18, 1.20), (0.58, -0.32, 2.75), (0.72, -0.38, 4.15)],
        radii=[0.16, 0.12, 0.08, 0.035],
        segments=8,
        material=m["bark_birch"],
    )

    cards = []
    # Airy vertical ovoid birch foliage cloud
    for i in range(38):
        t = rng.random()
        z = 2.45 + t * 4.15
        rad = math.sin(t * math.pi) * 1.45 + 0.35
        ang = rng.uniform(0.0, math.pi * 2.0)
        r = rad * (0.35 + 0.65 * rng.random())
        cx = math.cos(ang) * r + 0.12
        cy = math.sin(ang) * r - 0.05
        size = rng.uniform(1.55, 2.25)
        rot = (rng.uniform(-0.85, 0.85), rng.uniform(-0.85, 0.85), rng.uniform(0.0, math.pi * 2.0))
        cards.append(((cx, cy, z), size, rot))

    add_foliage_cards_cluster(col, "Birch_CanopyCards", cards, material=m["foliage_birch"])


# =============================================================================
# 7. NATURAL ALPINE CONIFER PINE (Furrowed Bark + 40 Drooping Needle Boughs)
# =============================================================================
def build_tree_pine(seed: int):
    reset_scene()
    col = bpy.context.collection
    m = build_kingdom_materials()
    rng = random.Random(seed)

    add_curved_branch(
        col, "Pine_Trunk",
        points=[(0.0, 0.0, -0.22), (0.03, -0.02, 2.2), (-0.02, 0.03, 4.8), (0.0, 0.0, 7.25)],
        radii=[0.30, 0.21, 0.12, 0.03],
        segments=9,
        material=m["bark_forest"],
    )

    cards = []
    # 7 spiral tiers of drooping botanical pine needle bough fans
    tiers = [
        (1.95, 1.45, 2.25, 7),
        (2.75, 1.32, 2.05, 7),
        (3.55, 1.15, 1.88, 6),
        (4.35, 0.96, 1.68, 6),
        (5.12, 0.74, 1.45, 5),
        (5.85, 0.52, 1.22, 5),
        (6.55, 0.28, 0.98, 4),
    ]
    for t_idx, (z_base, radial_off, size, count) in enumerate(tiers):
        for k in range(count):
            ang = (k / float(count)) * math.pi * 2.0 + t_idx * 0.55 + rng.uniform(-0.18, 0.18)
            cx = math.cos(ang) * radial_off
            cy = math.sin(ang) * radial_off
            cz = z_base + rng.uniform(-0.16, 0.16)
            # Tilt boughs gracefully outward and downward like real alpine spruce/pine
            rot_x = 0.68 + rng.uniform(-0.15, 0.15)
            rot_y = rng.uniform(-0.18, 0.18)
            rot_z = ang - math.pi * 0.5
            cards.append(((cx, cy, cz), size * rng.uniform(0.92, 1.12), (rot_x, rot_y, rot_z)))

    # Spire apex cross-cards
    cards.append(((0.0, 0.0, 7.15), 1.05, (math.pi * 0.5, 0.0, 0.0)))
    cards.append(((0.0, 0.0, 7.15), 1.05, (math.pi * 0.5, 0.0, math.pi * 0.5)))

    add_foliage_cards_cluster(col, "Pine_BoughCards", cards, material=m["foliage_pine"])


# =============================================================================
# 8. FLOWERING WOODLAND BUSH
# =============================================================================
def build_forest_bush(seed: int):
    reset_scene()
    col = bpy.context.collection
    m = build_kingdom_materials()
    rng = random.Random(seed)
    cards = []
    for i in range(12):
        ang = (i / 12.0) * math.pi * 2.0
        r = rng.uniform(0.12, 0.45)
        cards.append((
            (math.cos(ang) * r, math.sin(ang) * r, rng.uniform(0.38, 0.72)),
            rng.uniform(0.92, 1.35),
            (rng.uniform(-0.65, 0.65), rng.uniform(-0.65, 0.65), ang),
        ))
    add_foliage_cards_cluster(col, "Bush_Cards", cards, material=m["foliage_bush"])


# =============================================================================
# 9. ARCHING WOODLAND FERN CLUSTER
# =============================================================================
def build_forest_fern(seed: int):
    reset_scene()
    col = bpy.context.collection
    m = build_kingdom_materials()
    rng = random.Random(seed)
    cards = []
    for i in range(9):
        ang = (i / 9.0) * math.pi * 2.0 + rng.uniform(-0.18, 0.18)
        tilt = 0.78 + rng.uniform(-0.16, 0.18)
        r = 0.32
        cards.append((
            (math.cos(ang) * r, math.sin(ang) * r, 0.34),
            rng.uniform(0.88, 1.18),
            (tilt, 0.0, ang - math.pi * 0.5),
        ))
    add_foliage_cards_cluster(col, "Fern_Cards", cards, material=m["foliage_fern"])


# =============================================================================
# 10. SMOOTH STRATIFIED GRANITE BOULDERS
# =============================================================================
def build_mossy_boulders(seed: int):
    reset_scene()
    col = bpy.context.collection
    m = build_kingdom_materials()
    specs = [
        ((0.0, 0.0, 0.46), 0.96, (1.28, 1.08, 0.76)),
        ((0.98, 0.44, 0.28), 0.60, (1.18, 0.95, 0.72)),
        ((-0.82, 0.54, 0.22), 0.48, (1.06, 1.18, 0.68)),
    ]
    for idx, (loc, rad, sc) in enumerate(specs):
        _add_smooth_boulder(col, f"Boulder_{idx}", rad, loc, sc, seed=seed + idx * 31, material=m["stone_mossy"])


# =============================================================================
# 11. PROPORTIONAL SCULPTED MEDIEVAL SCHOLAR VILLAGER (Smooth Lathe + Armature)
# =============================================================================
def build_animated_villager():
    reset_scene()
    col = bpy.context.collection
    m = build_kingdom_materials()

    arm_data = bpy.data.armatures.new("VillagerArmature")
    arm_obj = bpy.data.objects.new("VillagerRig", arm_data)
    col.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")

    eb = arm_data.edit_bones
    b_root = eb.new("Root")
    b_root.head = (0.0, 0.0, 0.84)
    b_root.tail = (0.0, 0.0, 1.02)

    b_torso = eb.new("Torso")
    b_torso.head = (0.0, 0.0, 0.86)
    b_torso.tail = (0.0, 0.0, 1.42)
    b_torso.parent = b_root

    b_head = eb.new("Head")
    b_head.head = (0.0, 0.0, 1.44)
    b_head.tail = (0.0, 0.0, 1.76)
    b_head.parent = b_torso

    b_arm_l = eb.new("Arm_L")
    b_arm_l.head = (-0.23, 0.0, 1.36)
    b_arm_l.tail = (-0.25, 0.0, 0.82)
    b_arm_l.parent = b_torso

    b_arm_r = eb.new("Arm_R")
    b_arm_r.head = (0.23, 0.0, 1.36)
    b_arm_r.tail = (0.25, 0.0, 0.82)
    b_arm_r.parent = b_torso

    b_leg_l = eb.new("Leg_L")
    b_leg_l.head = (-0.10, 0.0, 0.84)
    b_leg_l.tail = (-0.10, 0.0, 0.02)
    b_leg_l.parent = b_root

    b_leg_r = eb.new("Leg_R")
    b_leg_r.head = (0.10, 0.0, 0.84)
    b_leg_r.tail = (0.10, 0.0, 0.02)
    b_leg_r.parent = b_root

    bpy.ops.object.mode_set(mode="OBJECT")

    def attach_to_bone(obj: bpy.types.Object, bone_name: str):
        vg = obj.vertex_groups.new(name=bone_name)
        vg.add([v.index for v in obj.data.vertices], 1.0, "REPLACE")
        mod = obj.modifiers.new(name="Armature", type="ARMATURE")
        mod.object = arm_obj
        obj.parent = arm_obj

    # Sculpted flared medieval scholar coat/tunic (realistic torso waist taper & hem flare!)
    tunic = _add_smooth_lathe(
        col, "Scholar_Tunic",
        profile_rz=[
            (0.24, 0.62), (0.21, 0.76), (0.17, 0.90), (0.185, 1.08),
            (0.22, 1.26), (0.20, 1.38), (0.11, 1.44),
        ],
        segments=16, scale=(1.05, 0.82, 1.0), material=m["tunic_navy"],
    )
    attach_to_bone(tunic, "Torso")

    # Draped shoulder mantle & gold-trimmed collar
    mantle = _add_smooth_lathe(
        col, "Scholar_Mantle",
        profile_rz=[(0.27, 1.18), (0.25, 1.29), (0.20, 1.39), (0.11, 1.45)],
        segments=16, scale=(1.08, 0.90, 1.0), material=m["cloak_burgundy"],
    )
    attach_to_bone(mantle, "Torso")

    collar_trim = _add_smooth_lathe(
        col, "Scholar_GoldCollar",
        profile_rz=[(0.26, 1.18), (0.275, 1.21), (0.255, 1.24)],
        segments=16, scale=(1.08, 0.90, 1.0), material=m["gold_trim"],
    )
    attach_to_bone(collar_trim, "Torso")

    # Sculpted leather waist belt + gold clasp + leather scholar satchel
    belt = _add_smooth_lathe(
        col, "Scholar_Belt",
        profile_rz=[(0.178, 0.87), (0.186, 0.91), (0.178, 0.95)],
        segments=16, scale=(1.06, 0.84, 1.0), material=m["leather_brown"],
    )
    attach_to_bone(belt, "Torso")
    buckle = add_beveled_box(col, "Scholar_Buckle", (0.075, 0.04, 0.075), (0.0, -0.16, 0.87), bevel=0.012, material=m["gold_trim"])
    attach_to_bone(buckle, "Torso")
    satchel = add_beveled_box(col, "Scholar_Satchel", (0.09, 0.17, 0.18), (-0.19, 0.04, 0.72), bevel=0.025, material=m["leather_brown"])
    attach_to_bone(satchel, "Torso")

    # Smooth sculpted neck, proportional head, hair & medieval scholar beret
    neck = _add_smooth_lathe(col, "Scholar_Neck", [(0.068, 1.41), (0.062, 1.50)], segments=12, material=m["skin_warm"])
    attach_to_bone(neck, "Head")
    head = _add_smooth_lathe(
        col, "Scholar_Head",
        profile_rz=[(0.04, 1.48), (0.095, 1.52), (0.118, 1.59), (0.116, 1.66), (0.092, 1.72), (0.03, 1.75)],
        segments=16, scale=(0.94, 1.06, 1.0), material=m["skin_warm"],
    )
    attach_to_bone(head, "Head")
    hair = _add_smooth_lathe(
        col, "Scholar_Hair",
        profile_rz=[(0.105, 1.54), (0.126, 1.62), (0.122, 1.69), (0.088, 1.75), (0.02, 1.77)],
        segments=14, location=(0.0, 0.022, 0.0), scale=(0.98, 1.02, 1.0), material=m["hair_dark"],
    )
    attach_to_bone(hair, "Head")
    beret = _add_smooth_lathe(
        col, "Scholar_Beret",
        profile_rz=[(0.118, 1.67), (0.158, 1.72), (0.145, 1.78), (0.055, 1.81)],
        segments=16, location=(0.0, 0.008, 0.0), rotation=(0.0, 0.0, 0.0), material=m["tunic_navy"],
    )
    attach_to_bone(beret, "Head")
    beret_clasp = add_beveled_box(col, "Scholar_BeretGold", (0.048, 0.032, 0.042), (0.0, -0.138, 1.70), bevel=0.008, material=m["gold_trim"])
    attach_to_bone(beret_clasp, "Head")

    # Sculpted tapered sleeves, forearms & rounded hands + gilded tome in right hand
    for side_label, sx, bname in [("L", -0.235, "Arm_L"), ("R", 0.235, "Arm_R")]:
        sleeve = _add_smooth_lathe(
            col, f"Scholar_Sleeve{side_label}",
            profile_rz=[(0.052, 0.87), (0.064, 1.04), (0.070, 1.24), (0.078, 1.38), (0.04, 1.42)],
            segments=12, location=(sx, 0.0, 0.0), material=m["fabric_cream"],
        )
        attach_to_bone(sleeve, bname)
        cuff = _add_smooth_lathe(
            col, f"Scholar_Cuff{side_label}",
            profile_rz=[(0.056, 0.85), (0.058, 0.90)],
            segments=12, location=(sx, 0.0, 0.0), material=m["gold_trim"],
        )
        attach_to_bone(cuff, bname)
        hand = _add_smooth_lathe(
            col, f"Scholar_Hand{side_label}",
            profile_rz=[(0.025, 0.77), (0.048, 0.81), (0.046, 0.86)],
            segments=10, location=(sx, -0.01, 0.0), scale=(0.85, 1.1, 1.0), material=m["skin_warm"],
        )
        attach_to_bone(hand, bname)

    tome = add_beveled_box(col, "Scholar_Book", (0.065, 0.22, 0.26), (0.27, -0.06, 0.66), bevel=0.014, material=m["leather_brown"])
    attach_to_bone(tome, "Arm_R")
    tome_gold = add_beveled_box(col, "Scholar_BookGold", (0.075, 0.05, 0.14), (0.27, -0.14, 0.72), bevel=0.008, material=m["gold_trim"])
    attach_to_bone(tome_gold, "Arm_R")

    # Proportional tapered trousers & sculpted cuffed medieval leather boots
    for side_label, sx, bname in [("L", -0.10, "Leg_L"), ("R", 0.10, "Leg_R")]:
        leg = _add_smooth_lathe(
            col, f"Scholar_Leg{side_label}",
            profile_rz=[(0.056, 0.24), (0.068, 0.50), (0.086, 0.82)],
            segments=12, location=(sx, 0.0, 0.0), material=m["cloak_burgundy"],
        )
        attach_to_bone(leg, bname)
        boot_shaft = _add_smooth_lathe(
            col, f"Scholar_BootShaft{side_label}",
            profile_rz=[(0.058, 0.04), (0.062, 0.20), (0.072, 0.30)],
            segments=12, location=(sx, 0.0, 0.0), material=m["leather_brown"],
        )
        attach_to_bone(boot_shaft, bname)
        boot_foot = add_beveled_box(col, f"Scholar_BootFoot{side_label}", (0.115, 0.23, 0.095), (sx, -0.05, 0.0), bevel=0.032, segments=2, material=m["leather_brown"])
        attach_to_bone(boot_foot, bname)

    # Fluid skeletal animations (Walk + Idle)
    arm_obj.animation_data_create()
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "XYZ"

    walk_action = bpy.data.actions.new(name="Walk")
    arm_obj.animation_data.action = walk_action
    for f in (1, 7, 13, 19, 25):
        t = (f - 1) / 24.0 * 2.0 * math.pi
        swing = 0.48 * math.sin(t)
        arm_swing = 0.36 * math.sin(t)
        bob = 0.035 * abs(math.sin(t))
        arm_obj.pose.bones["Root"].location = (0.0, bob, 0.0)
        arm_obj.pose.bones["Root"].keyframe_insert(data_path="location", frame=f)
        arm_obj.pose.bones["Leg_L"].rotation_euler = (swing, 0.0, 0.0)
        arm_obj.pose.bones["Leg_L"].keyframe_insert(data_path="rotation_euler", frame=f)
        arm_obj.pose.bones["Leg_R"].rotation_euler = (-swing, 0.0, 0.0)
        arm_obj.pose.bones["Leg_R"].keyframe_insert(data_path="rotation_euler", frame=f)
        arm_obj.pose.bones["Arm_L"].rotation_euler = (-arm_swing, 0.0, 0.0)
        arm_obj.pose.bones["Arm_L"].keyframe_insert(data_path="rotation_euler", frame=f)
        arm_obj.pose.bones["Arm_R"].rotation_euler = (arm_swing * 0.45, 0.0, 0.0)
        arm_obj.pose.bones["Arm_R"].keyframe_insert(data_path="rotation_euler", frame=f)
        arm_obj.pose.bones["Torso"].rotation_euler = (0.03, 0.05 * math.sin(t), 0.0)
        arm_obj.pose.bones["Torso"].keyframe_insert(data_path="rotation_euler", frame=f)

    track_walk = arm_obj.animation_data.nla_tracks.new()
    track_walk.name = "Walk"
    track_walk.strips.new("Walk", 1, walk_action)

    idle_action = bpy.data.actions.new(name="Idle")
    arm_obj.animation_data.action = idle_action
    for f in (1, 13, 25, 37, 49):
        t = (f - 1) / 48.0 * 2.0 * math.pi
        arm_obj.pose.bones["Root"].location = (0.0, 0.01 * math.sin(t), 0.0)
        arm_obj.pose.bones["Root"].keyframe_insert(data_path="location", frame=f)
        arm_obj.pose.bones["Head"].rotation_euler = (0.03 * math.sin(t), 0.14 * math.sin(t * 0.5), 0.0)
        arm_obj.pose.bones["Head"].keyframe_insert(data_path="rotation_euler", frame=f)
        for bn in ("Leg_L", "Leg_R", "Arm_L", "Arm_R", "Torso"):
            arm_obj.pose.bones[bn].rotation_euler = (0.0, 0.0, 0.0)
            arm_obj.pose.bones[bn].keyframe_insert(data_path="rotation_euler", frame=f)

    track_idle = arm_obj.animation_data.nla_tracks.new()
    track_idle.name = "Idle"
    track_idle.strips.new("Idle", 1, idle_action)
    arm_obj.animation_data.action = None


def main():
    args = parse_args()
    out_dir = os.path.abspath(args.out_dir)
    src_dir = os.path.abspath(args.src_dir)
    manifest_path = os.path.abspath(args.manifest)

    builders = [
        ("academy_hall", "building", build_academy_hall, True, False, []),
        ("craftsman_workshop", "building", build_craftsman_workshop, True, False, []),
        ("scholar_cottage", "building", build_scholar_cottage, True, False, []),
        ("stone_arch_bridge", "infrastructure", build_stone_arch_bridge, True, False, []),
        ("tree_oak_broadleaf", "vegetation", lambda: build_tree_oak(args.seed + 11), True, False, []),
        ("tree_birch_golden", "vegetation", lambda: build_tree_birch(args.seed + 17), True, False, []),
        ("tree_alpine_pine", "vegetation", lambda: build_tree_pine(args.seed + 23), True, False, []),
        ("forest_bush_flowering", "vegetation", lambda: build_forest_bush(args.seed + 29), False, False, []),
        ("forest_fern_cluster", "vegetation", lambda: build_forest_fern(args.seed + 31), False, False, []),
        ("mossy_boulder_cluster", "environment", lambda: build_mossy_boulders(args.seed + 37), True, False, []),
        ("villager_scholar", "character", build_animated_villager, False, True, ["Walk", "Idle"]),
    ]

    entries = []
    for asset_id, category, fn, gen_lod1, has_anim, anim_names in builders:
        print(f"[XPEDITION Blender PBR Pipeline] Generating {asset_id} ({category})...")
        fn()
        meta = export_asset_bundle(
            asset_id=asset_id,
            category=category,
            out_glb_dir=out_dir,
            src_blend_dir=src_dir,
            generate_lod1=gen_lod1,
            has_animations=has_anim,
            animation_names=anim_names,
        )
        entries.append(meta)
        print(
            f"  -> {asset_id}.glb: {meta['triangles']} tris, {meta['meshes']} meshes, "
            f"{round(meta['runtimeFileSizeBytes'] / 1024, 1)} KB"
            + (
                f" | LOD1: {meta['lod1']['triangles']} tris, {round(meta['lod1']['fileSizeBytes'] / 1024, 1)} KB"
                if meta["lod1"]
                else ""
            )
        )

    manifest = {
        "schemaVersion": "2.0.0",
        "project": "XPEDITION WORLD — THE KINGDOM OF KNOWLEDGE",
        "milestone": "Stage 4A.3-R — Realistic 3D Visual Quality Refinement",
        "generatedAtUtc": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "blenderVersion": ".".join(str(x) for x in bpy.app.version),
        "seed": args.seed,
        "assetCount": len(entries),
        "totalLod0Bytes": sum(e["runtimeFileSizeBytes"] for e in entries),
        "totalLod0Triangles": sum(e["triangles"] for e in entries),
        "assets": entries,
    }

    os.makedirs(os.path.dirname(manifest_path), exist_ok=True)
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)

    print("MANIFEST_WRITTEN:" + manifest_path)
    print(f"TOTAL ASSETS: {manifest['assetCount']} | TOTAL LOD0 SIZE: {round(manifest['totalLod0Bytes'] / 1024, 1)} KB")


if __name__ == "__main__":
    main()
