"""
XPEDITION Phase 4A.2/4A.3 — Deterministic First Settlement 3D Asset Generator

Generates all 8 original realistic medieval-fantasy 3D assets for the First
Settlement in Blender 4.5 LTS headless mode, exporting optimized GLB (LOD0 + LOD1),
reproducible source `.blend` files, and a versioned manifest (`public/world3d/manifest.json`).

Usage:
  blender --background --python tools/blender/generate_settlement_assets.py -- \
    --out-dir public/world3d/models \
    --src-dir assets-src/world3d \
    --manifest public/world3d/manifest.json
"""

import argparse
import json
import math
import os
import random
import sys
import datetime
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
    add_cylinder,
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


def _add_displaced_icosphere(
    collection,
    name: str,
    radius: float,
    location,
    scale=(1.0, 1.0, 1.0),
    subdivisions: int = 2,
    noise_amp: float = 0.22,
    seed: int = 1,
    material=None,
):
    rng = random.Random(seed)
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)

    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdivisions, radius=radius)
    # Deterministic organic vertex displacement
    phase_x = rng.uniform(0.0, 6.28)
    phase_y = rng.uniform(0.0, 6.28)
    phase_z = rng.uniform(0.0, 6.28)
    for v in bm.verts:
        p = v.co
        d = (
            math.sin(p.x * 3.1 + phase_x) * math.cos(p.y * 2.9 + phase_y)
            + 0.5 * math.sin(p.z * 4.3 + phase_z)
        )
        factor = 1.0 + noise_amp * d + rng.uniform(-noise_amp * 0.25, noise_amp * 0.25)
        v.co = Vector((p.x * scale[0] * factor, p.y * scale[1] * factor, p.z * scale[2] * factor))
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()

    # Planar/box UV assignment
    bm2 = bmesh.new()
    bm2.from_mesh(mesh)
    uv = bm2.loops.layers.uv.verify()
    for f in bm2.faces:
        for l in f.loops:
            l[uv].uv = (l.vert.co.x * 0.5 + 0.5, l.vert.co.y * 0.5 + l.vert.co.z * 0.5)
    bm2.to_mesh(mesh)
    bm2.free()

    mesh.polygons.foreach_set("use_smooth", [False] * len(mesh.polygons))
    obj.location = Vector(location)
    if material:
        obj.data.materials.append(material)
    return obj


# =============================================================================
# 1. MEDIEVAL ACADEMY OF KNOWLEDGE (Centerpiece Landmark)
# =============================================================================
def build_academy_hall():
    reset_scene()
    col = bpy.context.collection
    m = build_kingdom_materials()

    # Stepped ashlar foundation plinth
    add_beveled_box(col, "Foundation_Base", (6.5, 4.7, 0.34), (0.0, 0.0, 0.0), bevel=0.05, material=m["stone_mossy"])
    add_beveled_box(col, "Foundation_Upper", (6.1, 4.3, 0.26), (0.0, 0.0, 0.32), bevel=0.04, material=m["stone_ashlar"])

    # Front grand stone entrance stairs + gold-capped bollards
    add_beveled_box(col, "Stair_1", (2.4, 1.05, 0.20), (0.0, -2.55, 0.0), bevel=0.03, material=m["stone_ashlar"])
    add_beveled_box(col, "Stair_2", (2.1, 0.72, 0.38), (0.0, -2.38, 0.0), bevel=0.03, material=m["stone_ashlar"])
    add_beveled_box(col, "Stair_3", (1.85, 0.42, 0.54), (0.0, -2.22, 0.0), bevel=0.03, material=m["stone_ashlar"])
    for sx in (-1.22, 1.22):
        add_beveled_box(col, f"Bollard_{sx}", (0.28, 0.28, 0.72), (sx, -2.75, 0.0), bevel=0.03, material=m["stone_ashlar"])
        add_cylinder(col, f"BollardOrb_{sx}", 0.12, 0.04, 0.22, vertices=8, location=(sx, -2.75, 0.72), material=m["gold_trim"])

    # Ground story stone hall
    add_beveled_box(col, "GroundHall", (5.6, 3.85, 2.25), (0.0, 0.0, 0.56), bevel=0.04, material=m["stone_ashlar"])
    # Corner stone buttresses
    for cx in (-2.82, 2.82):
        for cy in (-1.94, 1.94):
            add_beveled_box(col, f"Buttress_{cx}_{cy}", (0.46, 0.46, 2.32), (cx, cy, 0.54), bevel=0.04, material=m["stone_mossy"])

    # Cantilevered upper half-timbered scholar story
    add_beveled_box(col, "UpperStory_Plaster", (5.92, 4.16, 1.95), (0.0, 0.0, 2.80), bevel=0.03, material=m["plaster_cream"])
    # Timber framing (horizontal jetty beams + corner/bay posts + Tudor diagonal braces)
    add_beveled_box(col, "JettyBeam_Bot", (6.10, 4.34, 0.20), (0.0, 0.0, 2.74), bevel=0.02, material=m["timber_dark"])
    add_beveled_box(col, "JettyBeam_Top", (6.10, 4.34, 0.18), (0.0, 0.0, 4.62), bevel=0.02, material=m["timber_dark"])
    for px in (-2.96, -1.48, 0.0, 1.48, 2.96):
        for py in (-2.08, 2.08):
            add_beveled_box(col, f"Post_{px}_{py}", (0.16, 0.16, 1.92), (px, py, 2.82), bevel=0.015, material=m["timber_dark"])
    for py in (-2.08, -0.70, 0.70, 2.08):
        for px in (-2.96, 2.96):
            add_beveled_box(col, f"SidePost_{px}_{py}", (0.16, 0.16, 1.92), (px, py, 2.82), bevel=0.015, material=m["timber_dark"])
    # Diagonal decorative braces on front & back upper bays
    for bx in (-2.22, 2.22):
        for py in (-2.09, 2.09):
            add_beveled_box(
                col, f"Brace_{bx}_{py}", (0.11, 0.12, 1.45),
                (bx, py, 3.05), rotation=(0.0, 0.55 if bx < 0 else -0.55, 0.0),
                bevel=0.01, material=m["timber_dark"],
            )

    # Grand main royal-blue pitched roof (ridge along X -> rotate_z = pi/2)
    add_pitched_gable_roof(
        col, "MainRoof", width_x=4.22, length_y=6.05, ridge_height=2.35,
        location=(0.0, 0.0, 4.75), rotation_z=math.pi * 0.5, overhang=0.42,
        roof_mat=m["roof_royal_blue"], gable_mat=m["plaster_cream"],
        trim_mat=m["timber_dark"], gold_mat=m["gold_trim"],
    )

    # Front dormer housing & mini gable roof
    add_beveled_box(col, "DormerBox", (1.35, 1.10, 1.12), (0.0, -1.65, 4.92), bevel=0.02, material=m["plaster_cream"])
    add_pitched_gable_roof(
        col, "DormerRoof", width_x=1.42, length_y=1.18, ridge_height=0.72,
        location=(0.0, -1.68, 6.02), rotation_z=0.0, overhang=0.18,
        roof_mat=m["roof_royal_blue"], gable_mat=m["plaster_cream"],
        trim_mat=m["timber_dark"], gold_mat=m["gold_trim"],
    )
    add_mullioned_window(
        col, "DormerWindow", (0.0, -2.22, 5.05), rotation_z=0.0, width=0.68, height=0.82,
        frame_mat=m["timber_dark"], glass_mat=m["glass_warm"], sill_mat=m["stone_ashlar"],
    )

    # Front Arched Double Doorway
    add_arched_door(
        col, "MainDoor", (0.0, -1.94, 0.56), rotation_z=0.0, width=1.42, height=2.12,
        stone_mat=m["stone_ashlar"], wood_mat=m["timber_oak"],
        iron_mat=m["iron_wrought"], gold_mat=m["gold_trim"],
    )
    # Royal-Blue & Gold Academy Banners flanking entrance
    add_banner(col, "Banner_L", (-1.55, -2.06, 4.35), rotation_z=0.0, banner_mat=m["banner_blue"], gold_mat=m["gold_trim"], iron_mat=m["iron_wrought"])
    add_banner(col, "Banner_R", (1.55, -2.06, 4.35), rotation_z=0.0, banner_mat=m["banner_blue"], gold_mat=m["gold_trim"], iron_mat=m["iron_wrought"])

    # Glowing mullioned windows (ground + upper stories, all facades)
    for wx in (-1.85, 1.85):
        add_mullioned_window(col, f"Win_GF_F_{wx}", (wx, -1.94, 1.25), 0.0, 0.72, 1.02, m["timber_dark"], m["glass_warm"], m["stone_ashlar"])
        add_mullioned_window(col, f"Win_GF_B_{wx}", (wx, 1.94, 1.25), math.pi, 0.72, 1.02, m["timber_dark"], m["glass_warm"], m["stone_ashlar"])
        add_mullioned_window(col, f"Win_UP_F_{wx}", (wx, -2.08, 3.25), 0.0, 0.68, 0.96, m["timber_dark"], m["glass_warm"], m["timber_oak"])
        add_mullioned_window(col, f"Win_UP_B_{wx}", (wx, 2.08, 3.25), math.pi, 0.68, 0.96, m["timber_dark"], m["glass_warm"], m["timber_oak"])
    add_mullioned_window(col, "Win_UP_Center", (0.0, -2.08, 3.25), 0.0, 0.86, 1.05, m["gold_trim"], m["glass_warm"], m["stone_ashlar"])
    add_mullioned_window(col, "Win_Side_L", (-2.96, 0.0, 3.25), -math.pi * 0.5, 0.76, 0.98, m["timber_dark"], m["glass_warm"], m["timber_oak"])

    # Attached Octagonal Scholar's Bell / Observatory Tower (Right Wing)
    tx, ty = 3.25, 0.72
    add_cylinder(col, "Tower_Base", 1.52, 1.38, 0.72, vertices=8, location=(tx, ty, 0.0), material=m["stone_mossy"])
    add_cylinder(col, "Tower_Shaft", 1.32, 1.22, 4.95, vertices=8, location=(tx, ty, 0.70), material=m["stone_ashlar"])
    add_cylinder(col, "Tower_Corbel", 1.26, 1.48, 0.42, vertices=8, location=(tx, ty, 5.62), material=m["stone_ashlar"])
    add_cylinder(col, "Tower_Belfry", 1.36, 1.36, 1.10, vertices=8, location=(tx, ty, 6.02), material=m["plaster_cream"])
    # Belfry glowing arch windows around the tower
    for i in range(4):
        ang = i * (math.pi * 0.5)
        wx = tx + math.sin(ang) * 1.28
        wy = ty - math.cos(ang) * 1.28
        add_mullioned_window(
            col, f"TowerWin_{i}", (wx, wy, 6.12), rotation_z=ang, width=0.52, height=0.82,
            frame_mat=m["timber_dark"], glass_mat=m["glass_warm"], sill_mat=m["gold_trim"],
        )
    # Conical Royal-Blue Spire Roof + Gold Band + Astrolabe Finial
    add_cylinder(col, "Tower_GoldRing", 1.56, 1.56, 0.16, vertices=8, location=(tx, ty, 7.08), material=m["gold_trim"])
    add_cylinder(col, "Tower_Spire", 1.62, 0.05, 2.75, vertices=8, location=(tx, ty, 7.22), material=m["roof_royal_blue"])
    add_cylinder(col, "Tower_FinialPole", 0.05, 0.025, 0.85, vertices=8, location=(tx, ty, 9.90), material=m["gold_trim"])
    add_beveled_box(col, "Tower_AstrolabeRing", (0.42, 0.06, 0.42), (tx, ty, 10.15), rotation=(0.0, 0.0, 0.4), bevel=0.02, material=m["gold_trim"])

    # Stone hearth chimney on left wing
    add_beveled_box(col, "Chimney_Shaft", (0.72, 0.72, 6.45), (-2.65, 1.25, 0.55), bevel=0.04, material=m["stone_ashlar"])
    add_beveled_box(col, "Chimney_Cap", (0.92, 0.92, 0.24), (-2.65, 1.25, 6.95), bevel=0.04, material=m["stone_mossy"])


# =============================================================================
# 2. MEDIEVAL CRAFTSMAN WORKSHOP
# =============================================================================
def build_craftsman_workshop():
    reset_scene()
    col = bpy.context.collection
    m = build_kingdom_materials()

    # Cobblestone plinth
    add_beveled_box(col, "WS_Plinth", (5.1, 3.9, 0.36), (0.0, 0.0, 0.0), bevel=0.05, material=m["stone_mossy"])
    # Main stone lower + timber/plaster upper workshop body
    add_beveled_box(col, "WS_LowerStone", (4.55, 3.35, 1.15), (0.0, 0.0, 0.34), bevel=0.04, material=m["stone_ashlar"])
    add_beveled_box(col, "WS_UpperBody", (4.65, 3.45, 1.48), (0.0, 0.0, 1.48), bevel=0.03, material=m["plaster_cream"])

    # Heavy oak timber framing
    add_beveled_box(col, "WS_MidBeam", (4.82, 3.62, 0.16), (0.0, 0.0, 1.44), bevel=0.02, material=m["timber_dark"])
    add_beveled_box(col, "WS_TopBeam", (4.82, 3.62, 0.16), (0.0, 0.0, 2.86), bevel=0.02, material=m["timber_dark"])
    for px in (-2.34, 0.0, 2.34):
        for py in (-1.74, 1.74):
            add_beveled_box(col, f"WS_Post_{px}_{py}", (0.16, 0.16, 2.65), (px, py, 0.34), bevel=0.015, material=m["timber_dark"])
    # Diagonal braces
    for bx in (-1.15, 1.15):
        add_beveled_box(col, f"WS_Brace_{bx}", (0.10, 0.10, 1.30), (bx, -1.75, 1.62), rotation=(0.0, 0.55 if bx < 0 else -0.55, 0.0), bevel=0.01, material=m["timber_dark"])

    # Pitched slate-blue shingle roof with gold ridge accents
    add_pitched_gable_roof(
        col, "WS_Roof", width_x=3.55, length_y=4.75, ridge_height=1.95,
        location=(0.0, 0.0, 2.98), rotation_z=math.pi * 0.5, overhang=0.38,
        roof_mat=m["roof_slate"], gable_mat=m["plaster_cream"],
        trim_mat=m["timber_dark"], gold_mat=m["gold_trim"],
    )

    # Double workshop doors + glowing windows
    add_arched_door(col, "WS_Door", (-0.65, -1.70, 0.34), 0.0, 1.38, 1.98, m["stone_ashlar"], m["timber_oak"], m["iron_wrought"], m["gold_trim"])
    add_mullioned_window(col, "WS_WinF", (1.28, -1.74, 1.58), 0.0, 0.78, 0.92, m["timber_dark"], m["glass_warm"], m["timber_oak"])
    add_mullioned_window(col, "WS_WinB1", (-1.1, 1.74, 1.58), math.pi, 0.72, 0.88, m["timber_dark"], m["glass_warm"], m["timber_oak"])
    add_mullioned_window(col, "WS_WinB2", (1.1, 1.74, 1.58), math.pi, 0.72, 0.88, m["timber_dark"], m["glass_warm"], m["timber_oak"])
    add_banner(col, "WS_Banner", (1.28, -1.76, 2.78), 0.0, 0.44, 0.98, m["banner_blue"], m["gold_trim"], m["iron_wrought"])

    # Stone forge chimney on right side with glowing ember hearth
    add_beveled_box(col, "Forge_Base", (1.18, 1.35, 1.45), (2.75, 0.35, 0.0), bevel=0.05, material=m["stone_mossy"])
    add_beveled_box(col, "Forge_Ember", (0.52, 0.62, 0.42), (2.92, 0.35, 0.78), bevel=0.02, material=m["forge_ember"])
    add_beveled_box(col, "Forge_Flue", (0.86, 0.86, 3.85), (2.68, 0.35, 1.42), bevel=0.04, material=m["stone_ashlar"])
    add_beveled_box(col, "Forge_Crown", (1.06, 1.06, 0.22), (2.68, 0.35, 5.22), bevel=0.04, material=m["stone_mossy"])

    # Cantilevered outdoor crafting porch + anvil + oak barrels + timber pile
    add_beveled_box(col, "Awning_Roof", (1.75, 2.85, 0.12), (-3.05, 0.0, 2.18), rotation=(0.0, -0.26, 0.0), bevel=0.02, material=m["roof_royal_blue"])
    for py in (-1.22, 1.22):
        add_beveled_box(col, f"Awning_Post_{py}", (0.16, 0.16, 2.02), (-3.75, py, 0.0), bevel=0.015, material=m["timber_oak"])
    # Anvil on oak stump
    add_cylinder(col, "Anvil_Stump", 0.28, 0.25, 0.56, vertices=10, location=(-3.15, -0.45, 0.0), material=m["bark_forest"])
    add_beveled_box(col, "Anvil_Body", (0.48, 0.24, 0.26), (-3.15, -0.45, 0.56), bevel=0.03, material=m["iron_wrought"])
    add_beveled_box(col, "Anvil_Horn", (0.28, 0.14, 0.14), (-3.45, -0.45, 0.66), bevel=0.02, material=m["iron_wrought"])
    # Oak barrels
    for idx, (bx, by) in enumerate([(-3.22, 0.65), (-2.75, 0.92)]):
        add_cylinder(col, f"Barrel_{idx}", 0.24, 0.26, 0.72, vertices=10, location=(bx, by, 0.0), material=m["timber_oak"])
        add_cylinder(col, f"BarrelRing_{idx}", 0.265, 0.265, 0.06, vertices=10, location=(bx, by, 0.52), material=m["iron_wrought"])
    # Wooden spoked workshop wheel on rear-right wall
    add_cylinder(col, "GearWheel_Rim", 0.76, 0.76, 0.18, vertices=14, location=(2.42, -0.92, 1.38), rotation=(0.0, math.pi * 0.5, 0.0), material=m["timber_oak"])
    add_cylinder(col, "GearWheel_Hub", 0.22, 0.22, 0.28, vertices=10, location=(2.42, -0.92, 1.38), rotation=(0.0, math.pi * 0.5, 0.0), material=m["gold_trim"])


# =============================================================================
# 3. MEDIEVAL SCHOLAR'S COTTAGE (Residential Building)
# =============================================================================
def build_scholar_cottage():
    reset_scene()
    col = bpy.context.collection
    m = build_kingdom_materials()

    # Foundation + stone lower + cream plaster upper
    add_beveled_box(col, "Cot_Base", (4.35, 3.55, 0.32), (0.0, 0.0, 0.0), bevel=0.04, material=m["stone_mossy"])
    add_beveled_box(col, "Cot_Lower", (3.85, 3.05, 0.95), (0.0, 0.0, 0.30), bevel=0.03, material=m["stone_ashlar"])
    add_beveled_box(col, "Cot_Upper", (3.98, 3.18, 1.42), (0.0, 0.0, 1.24), bevel=0.03, material=m["plaster_cream"])

    # Timber framing posts & crossbeams
    add_beveled_box(col, "Cot_BeamMid", (4.12, 3.32, 0.15), (0.0, 0.0, 1.20), bevel=0.02, material=m["timber_dark"])
    add_beveled_box(col, "Cot_BeamTop", (4.12, 3.32, 0.15), (0.0, 0.0, 2.58), bevel=0.02, material=m["timber_dark"])
    for px in (-1.99, 0.0, 1.99):
        for py in (-1.59, 1.59):
            add_beveled_box(col, f"Cot_Post_{px}_{py}", (0.14, 0.14, 2.38), (px, py, 0.30), bevel=0.015, material=m["timber_dark"])

    # Steep royal-blue pitched roof with gold ridge & finials
    add_pitched_gable_roof(
        col, "Cot_Roof", width_x=3.26, length_y=4.12, ridge_height=1.88,
        location=(0.0, 0.0, 2.70), rotation_z=math.pi * 0.5, overhang=0.36,
        roof_mat=m["roof_royal_blue"], gable_mat=m["plaster_cream"],
        trim_mat=m["timber_dark"], gold_mat=m["gold_trim"],
    )

    # Cozy front porch awning + arched door + steps
    add_beveled_box(col, "Porch_Step", (1.65, 0.85, 0.28), (-0.55, -1.92, 0.0), bevel=0.03, material=m["stone_ashlar"])
    add_arched_door(col, "Cot_Door", (-0.55, -1.55, 0.30), 0.0, 1.02, 1.82, m["stone_ashlar"], m["timber_oak"], m["iron_wrought"], m["gold_trim"])
    add_beveled_box(col, "Porch_Roof", (1.68, 0.92, 0.10), (-0.55, -1.98, 2.25), rotation=(0.28, 0.0, 0.0), bevel=0.02, material=m["roof_royal_blue"])
    for px in (-1.28, 0.18):
        add_beveled_box(col, f"Porch_Post_{px}", (0.12, 0.12, 1.92), (px, -2.30, 0.28), bevel=0.015, material=m["timber_oak"])

    # Shuttered glowing windows
    add_mullioned_window(col, "Cot_WinF", (1.02, -1.59, 1.28), 0.0, 0.72, 0.86, m["timber_dark"], m["glass_warm"], m["stone_ashlar"])
    add_mullioned_window(col, "Cot_WinB", (0.0, 1.59, 1.28), math.pi, 0.82, 0.88, m["timber_dark"], m["glass_warm"], m["stone_ashlar"])
    add_mullioned_window(col, "Cot_WinR", (1.99, 0.0, 1.28), math.pi * 0.5, 0.68, 0.82, m["timber_dark"], m["glass_warm"], m["stone_ashlar"])

    # Side stone chimney + stacked firewood logs
    add_beveled_box(col, "Cot_Chimney", (0.64, 0.64, 4.75), (-2.12, 0.55, 0.0), bevel=0.04, material=m["stone_ashlar"])
    add_beveled_box(col, "Cot_ChimneyCap", (0.82, 0.82, 0.20), (-2.12, 0.55, 4.72), bevel=0.04, material=m["stone_mossy"])
    for idx in range(4):
        add_cylinder(
            col, f"Firewood_{idx}", 0.11, 0.10, 0.68, vertices=7,
            location=(1.22 + (idx % 2) * 0.22, -1.85, 0.12 + (idx // 2) * 0.18),
            rotation=(0.0, math.pi * 0.5, 0.0), material=m["bark_forest"],
        )


# =============================================================================
# 4. MEDIEVAL STONE ARCH BRIDGE (Spans the Flowing River)
# =============================================================================
def build_stone_arch_bridge():
    reset_scene()
    col = bpy.context.collection
    m = build_kingdom_materials()

    span = 7.6
    width = 2.9
    segments = 11

    # Cambered arched stone deck segments + stone voussoirs underneath
    for i in range(segments):
        t = (i + 0.5) / segments
        x = (t - 0.5) * span
        # Smooth parabolic arch curve
        arch_z = 0.85 * (1.0 - (2.0 * (t - 0.5)) ** 2)
        slope = -0.85 * 4.0 * (t - 0.5) / (span * 0.5)
        rot_y = -math.atan(slope)
        seg_len = (span / segments) + 0.14

        # Deck slab
        add_beveled_box(
            col, f"BridgeDeck_{i}", (seg_len, width, 0.34),
            location=(x, 0.0, arch_z + 0.30), rotation=(0.0, rot_y, 0.0),
            bevel=0.03, material=m["stone_ashlar"],
        )
        # Side stone parapets with royal-blue & gold coping caps
        for side in (-1.0, 1.0):
            add_beveled_box(
                col, f"Parapet_{i}_{side}", (seg_len * 0.96, 0.26, 0.64),
                location=(x, side * (width * 0.5 - 0.13), arch_z + 0.58),
                rotation=(0.0, rot_y, 0.0), bevel=0.03, material=m["stone_ashlar"],
            )

    # Heavy stone riverbank abutments (extending deep into riverbanks so never floating!)
    for side_x in (-1.0, 1.0):
        add_beveled_box(
            col, f"Abutment_{side_x}", (1.35, width + 0.45, 2.25),
            location=(side_x * (span * 0.5 - 0.42), 0.0, -1.65),
            bevel=0.06, material=m["stone_mossy"],
        )
        # Twin corner stone lantern piers with glowing lanterns & gold finials
        for side_y in (-1.0, 1.0):
            px = side_x * (span * 0.5 - 0.22)
            py = side_y * (width * 0.5 - 0.05)
            add_beveled_box(col, f"Pier_{side_x}_{side_y}", (0.48, 0.48, 1.28), (px, py, 0.18), bevel=0.04, material=m["stone_ashlar"])
            add_beveled_box(col, f"LanternBase_{side_x}_{side_y}", (0.34, 0.34, 0.10), (px, py, 1.46), bevel=0.02, material=m["gold_trim"])
            add_beveled_box(col, f"LanternGlow_{side_x}_{side_y}", (0.24, 0.24, 0.34), (px, py, 1.56), bevel=0.02, material=m["glass_warm"])
            add_cylinder(col, f"LanternCap_{side_x}_{side_y}", 0.24, 0.04, 0.24, vertices=6, location=(px, py, 1.90), material=m["roof_royal_blue"])
            add_cylinder(col, f"LanternFinial_{side_x}_{side_y}", 0.05, 0.015, 0.14, vertices=6, location=(px, py, 2.12), material=m["gold_trim"])


# =============================================================================
# 5. BROADLEAF FOREST OAK TREE (Organic Multi-Cluster Canopy)
# =============================================================================
def build_tree_oak(seed: int):
    reset_scene()
    col = bpy.context.collection
    m = build_kingdom_materials()

    # Flared root buttresses & tapered multi-segment trunk
    add_cylinder(col, "Oak_Roots", 0.54, 0.32, 0.72, vertices=8, location=(0.0, 0.0, -0.10), material=m["bark_forest"])
    add_cylinder(col, "Oak_Trunk1", 0.33, 0.24, 1.95, vertices=8, location=(0.0, 0.0, 0.58), rotation=(0.04, -0.03, 0.0), material=m["bark_forest"])
    add_cylinder(col, "Oak_Trunk2", 0.24, 0.15, 1.55, vertices=7, location=(0.06, -0.05, 2.45), rotation=(-0.05, 0.06, 0.0), material=m["bark_forest"])

    # Organic branching boughs
    boughs = [
        ((0.05, 0.0, 2.65), (0.62, 0.25, 0.2), 1.65),
        ((0.02, -0.02, 2.85), (-0.58, -0.35, 1.6), 1.55),
        ((0.04, 0.03, 3.05), (0.45, -0.55, 3.4), 1.45),
        ((0.08, -0.04, 3.20), (-0.42, 0.48, 4.9), 1.38),
    ]
    for idx, (loc, rot, length) in enumerate(boughs):
        add_cylinder(col, f"Oak_Bough_{idx}", 0.14, 0.06, length, vertices=6, location=loc, rotation=rot, material=m["bark_forest"])

    # Lush overlapping organically displaced emerald foliage clusters
    clusters = [
        ((0.0, 0.0, 4.65), 1.55, (1.15, 1.10, 0.85)),
        ((1.15, 0.45, 4.10), 1.22, (1.10, 1.05, 0.80)),
        ((-1.10, 0.55, 4.18), 1.18, (1.08, 1.02, 0.82)),
        ((0.55, -1.12, 3.95), 1.15, (1.05, 1.12, 0.78)),
        ((-0.85, -0.92, 3.88), 1.10, (1.12, 1.00, 0.80)),
        ((0.25, 1.10, 4.25), 1.08, (1.04, 1.08, 0.76)),
        ((0.05, -0.10, 5.45), 1.12, (1.05, 1.05, 0.75)),
    ]
    for idx, (loc, rad, sc) in enumerate(clusters):
        _add_displaced_icosphere(
            col, f"Oak_Canopy_{idx}", radius=rad, location=loc, scale=sc,
            subdivisions=2, noise_amp=0.22, seed=seed + idx * 17, material=m["foliage_oak"],
        )


# =============================================================================
# 6. ALPINE FOREST PINE TREE (Tiered Drooping Conifer)
# =============================================================================
def build_tree_pine(seed: int):
    reset_scene()
    col = bpy.context.collection
    m = build_kingdom_materials()
    rng = random.Random(seed)

    # Tapered bark trunk
    add_cylinder(col, "Pine_Trunk", 0.32, 0.07, 5.8, vertices=8, location=(0.0, 0.0, -0.10), material=m["bark_forest"])

    # 6 tiered irregular conifer foliage whorls
    tiers = [
        (1.65, 1.75, 1.65),
        (2.55, 1.48, 1.52),
        (3.40, 1.24, 1.38),
        (4.18, 0.98, 1.25),
        (4.90, 0.74, 1.12),
        (5.55, 0.48, 1.05),
    ]
    for idx, (z_base, rad, height) in enumerate(tiers):
        mesh = bpy.data.meshes.new(f"Pine_Tier_{idx}")
        obj = bpy.data.objects.new(f"Pine_Tier_{idx}", mesh)
        col.objects.link(obj)
        bm = bmesh.new()
        bmesh.ops.create_cone(
            bm, cap_ends=True, cap_tris=True, segments=11,
            radius1=rad, radius2=rad * 0.08, depth=height,
        )
        bmesh.ops.translate(bm, vec=(0.0, 0.0, height * 0.5), verts=bm.verts[:])
        # Irregular organic droop & scalloped bough tips
        for v in bm.verts:
            if v.co.z < height * 0.35:
                ang = math.atan2(v.co.y, v.co.x)
                wave = 1.0 + 0.16 * math.sin(ang * 5.0 + idx * 1.4) + rng.uniform(-0.06, 0.06)
                v.co.x *= wave
                v.co.y *= wave
                v.co.z -= 0.14 * abs(math.sin(ang * 5.0 + idx))
        bm.normal_update()
        bm.to_mesh(mesh)
        bm.free()

        bm2 = bmesh.new()
        bm2.from_mesh(mesh)
        uv = bm2.loops.layers.uv.verify()
        for f in bm2.faces:
            for l in f.loops:
                l[uv].uv = (l.vert.co.x * 0.45 + 0.5, l.vert.co.z * 0.45)
        bm2.to_mesh(mesh)
        bm2.free()

        obj.location = Vector((0.0, 0.0, z_base))
        obj.rotation_euler = Euler((0.0, 0.0, idx * 0.65), "XYZ")
        obj.data.materials.append(m["foliage_pine"])


# =============================================================================
# 7. MOSSY GRANITE BOULDER CLUSTER
# =============================================================================
def build_mossy_boulders(seed: int):
    reset_scene()
    col = bpy.context.collection
    m = build_kingdom_materials()

    specs = [
        ((0.0, 0.0, 0.42), 0.92, (1.25, 1.05, 0.78)),
        ((0.95, 0.42, 0.26), 0.58, (1.15, 0.95, 0.72)),
        ((-0.78, 0.52, 0.20), 0.46, (1.05, 1.18, 0.68)),
    ]
    for idx, (loc, rad, sc) in enumerate(specs):
        _add_displaced_icosphere(
            col, f"Boulder_{idx}", radius=rad, location=loc, scale=sc,
            subdivisions=2, noise_amp=0.26, seed=seed + idx * 29, material=m["stone_mossy"],
        )


# =============================================================================
# 8. SKELETALLY ANIMATED MEDIEVAL VILLAGER / SCHOLAR (Walk + Idle)
# =============================================================================
def build_animated_villager():
    reset_scene()
    col = bpy.context.collection
    m = build_kingdom_materials()

    # Build Blender Armature
    arm_data = bpy.data.armatures.new("VillagerArmature")
    arm_obj = bpy.data.objects.new("VillagerRig", arm_data)
    col.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")

    eb = arm_data.edit_bones
    b_root = eb.new("Root")
    b_root.head = (0.0, 0.0, 0.78)
    b_root.tail = (0.0, 0.0, 0.98)

    b_torso = eb.new("Torso")
    b_torso.head = (0.0, 0.0, 0.80)
    b_torso.tail = (0.0, 0.0, 1.38)
    b_torso.parent = b_root

    b_head = eb.new("Head")
    b_head.head = (0.0, 0.0, 1.40)
    b_head.tail = (0.0, 0.0, 1.76)
    b_head.parent = b_torso

    b_arm_l = eb.new("Arm_L")
    b_arm_l.head = (-0.28, 0.0, 1.32)
    b_arm_l.tail = (-0.28, 0.0, 0.80)
    b_arm_l.parent = b_torso

    b_arm_r = eb.new("Arm_R")
    b_arm_r.head = (0.28, 0.0, 1.32)
    b_arm_r.tail = (0.28, 0.0, 0.80)
    b_arm_r.parent = b_torso

    b_leg_l = eb.new("Leg_L")
    b_leg_l.head = (-0.12, 0.0, 0.78)
    b_leg_l.tail = (-0.12, 0.0, 0.02)
    b_leg_l.parent = b_root

    b_leg_r = eb.new("Leg_R")
    b_leg_r.head = (0.12, 0.0, 0.78)
    b_leg_r.tail = (0.12, 0.0, 0.02)
    b_leg_r.parent = b_root

    bpy.ops.object.mode_set(mode="OBJECT")

    def attach_to_bone(obj: bpy.types.Object, bone_name: str):
        # Use standard glTF 2.0 Armature skinning via 100% weight vertex group
        # so boots sit at exact Z=0.0m and Three.js / Godot 4 import cleanly.
        vg = obj.vertex_groups.new(name=bone_name)
        vert_indices = [v.index for v in obj.data.vertices]
        vg.add(vert_indices, 1.0, "REPLACE")
        mod = obj.modifiers.new(name="Armature", type="ARMATURE")
        mod.object = arm_obj
        obj.parent = arm_obj

    # Torso: Royal-blue scholar tunic + gold sash + leather belt + shoulder cape
    tunic = add_cylinder(col, "Scholar_Tunic", 0.25, 0.20, 0.64, vertices=10, location=(0.0, 0.0, 0.74), material=m["banner_blue"])
    attach_to_bone(tunic, "Torso")
    belt = add_cylinder(col, "Scholar_Belt", 0.225, 0.225, 0.09, vertices=10, location=(0.0, 0.0, 0.88), material=m["leather_brown"])
    attach_to_bone(belt, "Torso")
    buckle = add_beveled_box(col, "Scholar_Buckle", (0.10, 0.06, 0.09), (0.0, -0.22, 0.88), bevel=0.01, material=m["gold_trim"])
    attach_to_bone(buckle, "Torso")
    cape = add_cylinder(col, "Scholar_Collar", 0.26, 0.16, 0.16, vertices=10, location=(0.0, 0.0, 1.24), material=m["gold_trim"])
    attach_to_bone(cape, "Torso")

    # Head + hair + medieval scholar cap
    head = _add_displaced_icosphere(col, "Scholar_Head", 0.16, (0.0, 0.0, 1.54), (0.95, 1.0, 1.05), subdivisions=2, noise_amp=0.03, seed=9, material=m["skin_warm"])
    attach_to_bone(head, "Head")
    cap = add_cylinder(col, "Scholar_Cap", 0.18, 0.14, 0.14, vertices=10, location=(0.0, 0.02, 1.62), rotation=(-0.15, 0.0, 0.0), material=m["banner_blue"])
    attach_to_bone(cap, "Head")
    cap_band = add_cylinder(col, "Scholar_CapBand", 0.185, 0.185, 0.04, vertices=10, location=(0.0, 0.02, 1.61), rotation=(-0.15, 0.0, 0.0), material=m["gold_trim"])
    attach_to_bone(cap_band, "Head")

    # Arms + leather-bound scholar tome in right hand
    arm_l = add_cylinder(col, "Scholar_ArmL", 0.065, 0.075, 0.52, vertices=8, location=(-0.28, 0.0, 0.82), material=m["fabric_cream"])
    attach_to_bone(arm_l, "Arm_L")
    hand_l = _add_displaced_icosphere(col, "Scholar_HandL", 0.06, (-0.28, 0.0, 0.80), (1.0, 1.0, 1.0), subdivisions=1, noise_amp=0.02, seed=11, material=m["skin_warm"])
    attach_to_bone(hand_l, "Arm_L")

    arm_r = add_cylinder(col, "Scholar_ArmR", 0.065, 0.075, 0.52, vertices=8, location=(0.28, 0.0, 0.82), material=m["fabric_cream"])
    attach_to_bone(arm_r, "Arm_R")
    hand_r = _add_displaced_icosphere(col, "Scholar_HandR", 0.06, (0.28, 0.0, 0.80), (1.0, 1.0, 1.0), subdivisions=1, noise_amp=0.02, seed=12, material=m["skin_warm"])
    attach_to_bone(hand_r, "Arm_R")
    tome = add_beveled_box(col, "Scholar_Book", (0.08, 0.24, 0.28), (0.31, -0.06, 0.66), bevel=0.015, material=m["leather_brown"])
    attach_to_bone(tome, "Arm_R")
    tome_clasp = add_beveled_box(col, "Scholar_BookGold", (0.095, 0.06, 0.14), (0.31, -0.15, 0.73), bevel=0.008, material=m["gold_trim"])
    attach_to_bone(tome_clasp, "Arm_R")

    # Legs + leather boots
    for side_label, sx, bname in [("L", -0.12, "Leg_L"), ("R", 0.12, "Leg_R")]:
        leg = add_cylinder(col, f"Scholar_Leg{side_label}", 0.075, 0.085, 0.54, vertices=8, location=(sx, 0.0, 0.24), material=m["leather_brown"])
        attach_to_bone(leg, bname)
        boot = add_beveled_box(col, f"Scholar_Boot{side_label}", (0.14, 0.24, 0.24), (sx, -0.04, 0.0), bevel=0.03, material=m["timber_dark"])
        attach_to_bone(boot, bname)

    # Create 2 real NLA-pushed skeletal animations: Walk & Idle
    arm_obj.animation_data_create()
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "XYZ"

    # --- Action 1: Walk (24 frames seamless loop @ 24 fps = 1.0s) ---
    walk_action = bpy.data.actions.new(name="Walk")
    arm_obj.animation_data.action = walk_action
    frames_walk = [1, 7, 13, 19, 25]
    for f in frames_walk:
        t = (f - 1) / 24.0 * 2.0 * math.pi
        swing = 0.52 * math.sin(t)
        arm_swing = 0.42 * math.sin(t)
        bob = 0.045 * abs(math.sin(t))

        arm_obj.pose.bones["Root"].location = (0.0, bob, 0.0)
        arm_obj.pose.bones["Root"].keyframe_insert(data_path="location", frame=f)

        arm_obj.pose.bones["Leg_L"].rotation_euler = (swing, 0.0, 0.0)
        arm_obj.pose.bones["Leg_L"].keyframe_insert(data_path="rotation_euler", frame=f)
        arm_obj.pose.bones["Leg_R"].rotation_euler = (-swing, 0.0, 0.0)
        arm_obj.pose.bones["Leg_R"].keyframe_insert(data_path="rotation_euler", frame=f)

        arm_obj.pose.bones["Arm_L"].rotation_euler = (-arm_swing, 0.0, 0.0)
        arm_obj.pose.bones["Arm_L"].keyframe_insert(data_path="rotation_euler", frame=f)
        arm_obj.pose.bones["Arm_R"].rotation_euler = (arm_swing * 0.55, 0.0, 0.0)
        arm_obj.pose.bones["Arm_R"].keyframe_insert(data_path="rotation_euler", frame=f)

        arm_obj.pose.bones["Torso"].rotation_euler = (0.04, 0.06 * math.sin(t), 0.0)
        arm_obj.pose.bones["Torso"].keyframe_insert(data_path="rotation_euler", frame=f)

    track_walk = arm_obj.animation_data.nla_tracks.new()
    track_walk.name = "Walk"
    track_walk.strips.new("Walk", 1, walk_action)

    # --- Action 2: Idle (48 frames gentle breathing & head look @ 24 fps = 2.0s) ---
    idle_action = bpy.data.actions.new(name="Idle")
    arm_obj.animation_data.action = idle_action
    for f in (1, 13, 25, 37, 49):
        t = (f - 1) / 48.0 * 2.0 * math.pi
        arm_obj.pose.bones["Root"].location = (0.0, 0.012 * math.sin(t), 0.0)
        arm_obj.pose.bones["Root"].keyframe_insert(data_path="location", frame=f)

        arm_obj.pose.bones["Head"].rotation_euler = (0.04 * math.sin(t), 0.16 * math.sin(t * 0.5), 0.0)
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
        ("tree_alpine_pine", "vegetation", lambda: build_tree_pine(args.seed + 23), True, False, []),
        ("mossy_boulder_cluster", "environment", lambda: build_mossy_boulders(args.seed + 37), True, False, []),
        ("villager_scholar", "character", build_animated_villager, False, True, ["Walk", "Idle"]),
    ]

    entries = []
    for asset_id, category, fn, gen_lod1, has_anim, anim_names in builders:
        print(f"[XPEDITION Blender Pipeline] Generating {asset_id} ({category})...")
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
            f"  -> {asset_id}.glb: {meta['triangles']} tris, "
            f"{round(meta['runtimeFileSizeBytes'] / 1024, 1)} KB"
            + (
                f" | LOD1: {meta['lod1']['triangles']} tris, {round(meta['lod1']['fileSizeBytes'] / 1024, 1)} KB"
                if meta["lod1"]
                else ""
            )
        )

    manifest = {
        "schemaVersion": "1.0.0",
        "project": "XPEDITION WORLD — THE KINGDOM OF KNOWLEDGE",
        "milestone": "Stage 4A.3 — First Realistic 3D Forest Settlement",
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
