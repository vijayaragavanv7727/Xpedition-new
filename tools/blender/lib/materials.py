"""
XPEDITION Phase 4A.3-R — Realistic Photogrammetric CC0 PBR & Botanical Foliage Material Library

Loads verified CC0 1.0 Poly Haven photogrammetric PBR maps (Color + NormalGL +
Roughness) and original 512x512 RGBA alpha-cutout botanical foliage textures
from `assets-src/world3d/textures/` into Blender 4.5 LTS Principled BSDF materials
that export cleanly as full glTF 2.0 PBR (`baseColorTexture`, `normalTexture`,
`metallicRoughnessTexture`, `alphaMode: MASK`).
"""

import os
import bpy

TEX_DIR = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "..", "..", "assets-src", "world3d", "textures")
)


def _load_image(filename: str, non_color: bool = False) -> bpy.types.Image:
    full = os.path.join(TEX_DIR, filename)
    if not os.path.exists(full):
        raise FileNotFoundError(f"Required PBR texture missing: {full}. Run tools/blender/fetch_cc0_pbr_assets.mjs first.")
    key = f"{filename}_{'nc' if non_color else 'srgb'}"
    if key in bpy.data.images:
        return bpy.data.images[key]
    img = bpy.data.images.load(full, check_existing=False)
    img.name = key
    if non_color:
        img.colorspace_settings.name = "Non-Color"
    else:
        img.colorspace_settings.name = "sRGB"
    img.pack()
    return img


def _make_pbr_material(
    name: str,
    diff_file: str,
    nor_file: str = None,
    rough_file: str = None,
    roughness_default: float = 0.78,
    metallic: float = 0.0,
    normal_strength: float = 0.85,
    uv_scale: float = 1.0,
) -> bpy.types.Material:
    if name in bpy.data.materials:
        return bpy.data.materials[name]

    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links

    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = roughness_default
    bsdf.inputs["Metallic"].default_value = metallic

    tex_coord = nodes.new("ShaderNodeTexCoord")
    mapping = nodes.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (uv_scale, uv_scale, uv_scale)
    links.new(tex_coord.outputs["UV"], mapping.inputs["Vector"])

    # Albedo (sRGB)
    tex_diff = nodes.new("ShaderNodeTexImage")
    tex_diff.image = _load_image(diff_file, non_color=False)
    links.new(mapping.outputs["Vector"], tex_diff.inputs["Vector"])
    links.new(tex_diff.outputs["Color"], bsdf.inputs["Base Color"])

    # Tangent-Space Normal Map (glTF 2.0 normalTexture)
    if nor_file and os.path.exists(os.path.join(TEX_DIR, nor_file)):
        tex_nor = nodes.new("ShaderNodeTexImage")
        tex_nor.image = _load_image(nor_file, non_color=True)
        nor_map = nodes.new("ShaderNodeNormalMap")
        nor_map.inputs["Strength"].default_value = normal_strength
        links.new(mapping.outputs["Vector"], tex_nor.inputs["Vector"])
        links.new(tex_nor.outputs["Color"], nor_map.inputs["Color"])
        links.new(nor_map.outputs["Normal"], bsdf.inputs["Normal"])

    # Roughness Map
    if rough_file and os.path.exists(os.path.join(TEX_DIR, rough_file)):
        tex_r = nodes.new("ShaderNodeTexImage")
        tex_r.image = _load_image(rough_file, non_color=True)
        links.new(mapping.outputs["Vector"], tex_r.inputs["Vector"])
        links.new(tex_r.outputs["Color"], bsdf.inputs["Roughness"])

    return mat


def _make_foliage_alpha_material(name: str, rgba_file: str, roughness: float = 0.72) -> bpy.types.Material:
    """Creates a double-sided alpha-cutout botanical foliage material for 3D leaf cards."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]

    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    mat.use_backface_culling = False
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links

    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = 0.0

    tex = nodes.new("ShaderNodeTexImage")
    tex.image = _load_image(rgba_file, non_color=False)
    links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])

    return mat


def _make_solid_pbr(
    name: str,
    color,
    roughness: float = 0.5,
    metallic: float = 0.0,
    emission_color=None,
    emission_strength: float = 0.0,
) -> bpy.types.Material:
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission_color is not None and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = (*emission_color, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def build_kingdom_materials() -> dict:
    """Builds the complete Phase 4A.3-R realistic CC0 PBR + botanical material palette."""
    mats = {}

    # 1. Architectural Stone Masonry (Poly Haven castle_brick_07 — CC0)
    mats["stone_ashlar"] = _make_pbr_material(
        "Mat_StoneAshlar_PBR",
        "arch_stone_diff.png",
        "arch_stone_nor.png",
        "arch_stone_rough.png",
        roughness_default=0.82,
        normal_strength=0.95,
        uv_scale=0.65,
    )

    # 2. Weathered Alpine Granite & Cliff Stone (Poly Haven cliff_side granite-graded — CC0)
    mats["stone_mossy"] = _make_pbr_material(
        "Mat_StoneCliff_PBR",
        "terrain_rock_granite_diff.png",
        "terrain_rock_nor.png",
        "terrain_rock_rough.png",
        roughness_default=0.88,
        normal_strength=1.05,
        uv_scale=0.58,
    )

    # 3. Cobblestone Bridge Deck (Poly Haven cobblestone_02 — CC0)
    mats["stone_cobble"] = _make_pbr_material(
        "Mat_Cobble_PBR",
        "terrain_cobble_diff.png",
        "terrain_cobble_nor.png",
        "terrain_cobble_rough.png",
        roughness_default=0.84,
        normal_strength=0.9,
        uv_scale=0.7,
    )

    # 4. Aged Oak Timber Planks (Poly Haven oak_wood_planks — CC0)
    mats["timber_oak"] = _make_pbr_material(
        "Mat_TimberOak_PBR",
        "arch_oak_diff.png",
        "arch_oak_nor.png",
        "arch_oak_rough.png",
        roughness_default=0.74,
        normal_strength=0.85,
        uv_scale=0.8,
    )

    # 5. Dark Tudor Structural Timber (Poly Haven dark_wood — CC0)
    mats["timber_dark"] = _make_pbr_material(
        "Mat_TimberDark_PBR",
        "arch_dark_timber_diff.png",
        "arch_dark_timber_nor.png",
        "arch_dark_timber_rough.png",
        roughness_default=0.68,
        normal_strength=0.85,
        uv_scale=0.75,
    )

    # 6. Warm Medieval Lime Plaster (Poly Haven clay_plaster tinted warm cream — CC0)
    mats["plaster_cream"] = _make_pbr_material(
        "Mat_PlasterCream_PBR",
        "arch_plaster_cream_diff.png",
        "arch_plaster_nor.png",
        "arch_plaster_rough.png",
        roughness_default=0.86,
        normal_strength=0.65,
        uv_scale=0.55,
    )

    # 7. Rich Royal Sapphire Medieval Roof Tiles (Poly Haven grey_roof_tiles_02 royal-blue graded — CC0)
    mats["roof_royal_blue"] = _make_pbr_material(
        "Mat_RoofRoyalBlue_PBR",
        "arch_roof_royal_blue_diff.png",
        "arch_roof_tiles_nor.png",
        "arch_roof_tiles_rough.png",
        roughness_default=0.58,
        metallic=0.06,
        normal_strength=1.1,
        uv_scale=0.78,
    )

    # 8. Deep Slate-Indigo Workshop Roof Tiles (Poly Haven grey_roof_tiles_02 slate graded — CC0)
    mats["roof_slate"] = _make_pbr_material(
        "Mat_RoofSlate_PBR",
        "arch_roof_slate_diff.png",
        "arch_roof_tiles_nor.png",
        "arch_roof_tiles_rough.png",
        roughness_default=0.64,
        normal_strength=1.05,
        uv_scale=0.78,
    )

    # 9. Furrowed Forest Tree Bark (Poly Haven bark_brown_02 — CC0)
    mats["bark_forest"] = _make_pbr_material(
        "Mat_BarkForest_PBR",
        "tree_bark_diff.png",
        "tree_bark_nor.png",
        "tree_bark_rough.png",
        roughness_default=0.90,
        normal_strength=1.1,
        uv_scale=1.0,
    )

    # 10. Silver-Cream Birch Bark
    mats["bark_birch"] = _make_pbr_material(
        "Mat_BarkBirch_PBR",
        "arch_plaster_diff.png",
        "tree_bark_nor.png",
        "tree_bark_rough.png",
        roughness_default=0.84,
        normal_strength=0.75,
        uv_scale=1.1,
    )

    # 11. Botanical Alpha-Cutout Foliage Cards (Original XPEDITION SVG -> 512px RGBA, matte leaf shading)
    mats["foliage_oak"] = _make_foliage_alpha_material("Mat_FoliageOak_Alpha", "foliage_oak_cluster.png", roughness=0.86)
    mats["foliage_birch"] = _make_foliage_alpha_material("Mat_FoliageBirch_Alpha", "foliage_birch_cluster.png", roughness=0.84)
    mats["foliage_pine"] = _make_foliage_alpha_material("Mat_FoliagePine_Alpha", "foliage_pine_bough.png", roughness=0.88)
    mats["foliage_fern"] = _make_foliage_alpha_material("Mat_FoliageFern_Alpha", "foliage_fern_frond.png", roughness=0.82)
    mats["foliage_bush"] = _make_foliage_alpha_material("Mat_FoliageBush_Alpha", "foliage_bush_flower.png", roughness=0.84)

    # 12. Architectural Metals, Reflective Leaded Daytime Glass & Villager Clothing
    mats["gold_trim"] = _make_solid_pbr("Mat_GoldTrim", (0.83, 0.61, 0.16), roughness=0.28, metallic=0.88)
    mats["iron_wrought"] = _make_solid_pbr("Mat_IronWrought", (0.16, 0.17, 0.20), roughness=0.44, metallic=0.85)
    # Dark reflective medieval leaded glass (NO unrealistic blinding white daytime window glow!)
    mats["glass_warm"] = _make_solid_pbr(
        "Mat_GlassWarm",
        (0.08, 0.13, 0.21),
        roughness=0.12,
        metallic=0.24,
        emission_color=(0.95, 0.68, 0.28),
        emission_strength=0.06,
    )
    mats["forge_ember"] = _make_solid_pbr(
        "Mat_ForgeEmber",
        (1.0, 0.38, 0.08),
        roughness=0.32,
        emission_color=(1.0, 0.44, 0.08),
        emission_strength=2.8,
    )
    mats["banner_blue"] = _make_solid_pbr("Mat_BannerBlue", (0.12, 0.33, 0.74), roughness=0.76)
    mats["tunic_navy"] = _make_solid_pbr("Mat_TunicNavy", (0.14, 0.36, 0.72), roughness=0.72)
    mats["cloak_burgundy"] = _make_solid_pbr("Mat_CloakTrim", (0.20, 0.28, 0.48), roughness=0.78)
    mats["fabric_cream"] = _make_solid_pbr("Mat_FabricCream", (0.88, 0.83, 0.73), roughness=0.80)
    mats["leather_brown"] = _make_solid_pbr("Mat_LeatherBrown", (0.34, 0.20, 0.11), roughness=0.60)
    mats["skin_warm"] = _make_solid_pbr("Mat_SkinWarm", (0.82, 0.62, 0.48), roughness=0.58)
    mats["hair_dark"] = _make_solid_pbr("Mat_HairDark", (0.20, 0.13, 0.08), roughness=0.65)
    mats["flower_accent"] = _make_solid_pbr("Mat_FlowerAccent", (0.94, 0.74, 0.22), roughness=0.55)

    return mats
