"""
XPEDITION Phase 4A — Reusable Procedural PBR Material Library for Blender 4.5 LTS

Generates original, physically based Principled BSDF materials tailored to the
XPEDITION World: The Kingdom of Knowledge art direction (warm medieval stone,
aged oak timber, royal-blue glazed roof tiles, brushed gold architectural trim,
warm lantern glass, lush forest foliage, and granite boulders).

All materials export cleanly to glTF 2.0 / GLB (`KHR_materials_*` compatible)
using baked lightweight procedural textures generated deterministically in Python
so every GLB carries crisp surface variation (stone grain, timber grain, roof
shingles, plaster stucco, bark ridges) without external paid texture packs.
"""

import math
import random
import bpy


def _create_procedural_image(name: str, width: int, height: int, pixel_fn) -> bpy.types.Image:
    """Creates and packs a deterministic RGBA texture image directly inside Blender."""
    if name in bpy.data.images:
        return bpy.data.images[name]
    img = bpy.data.images.new(name=name, width=width, height=height, alpha=False)
    pixels = [0.0] * (width * height * 4)
    idx = 0
    for y in range(height):
        v = y / float(height)
        for x in range(width):
            u = x / float(width)
            r, g, b = pixel_fn(u, v, x, y)
            pixels[idx] = max(0.0, min(1.0, r))
            pixels[idx + 1] = max(0.0, min(1.0, g))
            pixels[idx + 2] = max(0.0, min(1.0, b))
            pixels[idx + 3] = 1.0
            idx += 4
    img.pixels.foreach_set(pixels)
    img.pack()
    return img


def _hash2d(ix: int, iy: int, seed: int) -> float:
    n = (ix * 374761393 + iy * 668265263 + seed * 1442695041) & 0x7FFFFFFF
    n = (n ^ (n >> 13)) * 1274126177 & 0x7FFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFF) / 65535.0


def _value_noise(u: float, v: float, scale: float, seed: int) -> float:
    x = u * scale
    y = v * scale
    ix = int(math.floor(x))
    iy = int(math.floor(y))
    fx = x - ix
    fy = y - iy
    # Smoothstep
    sx = fx * fx * (3.0 - 2.0 * fx)
    sy = fy * fy * (3.0 - 2.0 * fy)
    w = int(scale)
    x0, x1 = ix % w, (ix + 1) % w
    y0, y1 = iy % w, (iy + 1) % w
    n00 = _hash2d(x0, y0, seed)
    n10 = _hash2d(x1, y0, seed)
    n01 = _hash2d(x0, y1, seed)
    n11 = _hash2d(x1, y1, seed)
    nx0 = n00 + (n10 - n00) * sx
    nx1 = n01 + (n11 - n01) * sx
    return nx0 + (nx1 - nx0) * sy


def _fbm(u: float, v: float, base_scale: float, seed: int) -> float:
    val = 0.0
    amp = 0.55
    freq = base_scale
    for o in range(3):
        val += amp * _value_noise(u, v, freq, seed + o * 31)
        freq *= 2.0
        amp *= 0.45
    return val


def _make_textured_pbr(
    name: str,
    albedo_img: bpy.types.Image,
    roughness: float = 0.78,
    metallic: float = 0.0,
    bump_strength: float = 0.12,
    emission_color=None,
    emission_strength: float = 0.0,
) -> bpy.types.Material:
    if name in bpy.data.materials:
        return bpy.data.materials[name]

    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links

    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic

    tex = nodes.new("ShaderNodeTexImage")
    tex.image = albedo_img
    tex.location = (-420, 220)
    links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])

    if bump_strength > 0.0:
        bump = nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = bump_strength
        bump.inputs["Distance"].default_value = 0.03
        bump.location = (-160, -120)
        links.new(tex.outputs["Color"], bump.inputs["Height"])
        links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    if emission_color is not None and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = (*emission_color, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength

    return mat


def _make_solid_pbr(
    name: str,
    color,
    roughness: float = 0.7,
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
    """Creates the complete shared XPEDITION Kingdom PBR material palette."""
    mats = {}

    # 1. Warm Ashlar Dressed Stone (masonry blocks with subtle mortar joints)
    def ashlar_px(u, v, _x, _y):
        rows = 8.0
        cols = 4.0
        ry = v * rows
        row_idx = int(math.floor(ry))
        fy = ry - row_idx
        rx = u * cols + (0.5 if row_idx % 2 == 1 else 0.0)
        col_idx = int(math.floor(rx))
        fx = rx - col_idx
        mortar = fy < 0.08 or fy > 0.94 or fx < 0.04 or fx > 0.96
        block_var = (_hash2d(col_idx % 4, row_idx % 8, 101) - 0.5) * 0.14
        grain = (_fbm(u, v, 16.0, 17) - 0.5) * 0.12
        if mortar:
            return (0.28 + grain * 0.3, 0.27 + grain * 0.3, 0.25 + grain * 0.3)
        base_r = 0.54 + block_var + grain
        base_g = 0.52 + block_var + grain * 0.95
        base_b = 0.47 + block_var * 0.8 + grain * 0.9
        return (base_r, base_g, base_b)

    img_stone = _create_procedural_image("tex_stone_ashlar", 128, 128, ashlar_px)
    mats["stone_ashlar"] = _make_textured_pbr("Mat_StoneAshlar", img_stone, roughness=0.84, bump_strength=0.18)

    # 2. Mossy River / Foundation Stone
    def mossy_stone_px(u, v, _x, _y):
        r, g, b = ashlar_px(u, v, _x, _y)
        moss = max(0.0, _fbm(u, v, 8.0, 209) - 0.46) * 2.2
        moss = min(1.0, moss)
        return (
            r * (1.0 - moss) + 0.18 * moss,
            g * (1.0 - moss) + 0.34 * moss,
            b * (1.0 - moss) + 0.14 * moss,
        )

    img_mossy = _create_procedural_image("tex_stone_mossy", 128, 128, mossy_stone_px)
    mats["stone_mossy"] = _make_textured_pbr("Mat_StoneMossy", img_mossy, roughness=0.88, bump_strength=0.22)

    # 3. Aged Medieval Oak Timber (horizontal wood grain)
    def oak_px(u, v, _x, _y):
        grain = math.sin(v * 64.0 + _fbm(u, v, 8.0, 53) * 8.0) * 0.045
        noise = (_fbm(u, v, 16.0, 61) - 0.5) * 0.09
        return (0.31 + grain + noise, 0.20 + grain * 0.7 + noise * 0.7, 0.11 + grain * 0.4 + noise * 0.5)

    img_oak = _create_procedural_image("tex_timber_oak", 128, 128, oak_px)
    mats["timber_oak"] = _make_textured_pbr("Mat_TimberOak", img_oak, roughness=0.76, bump_strength=0.14)

    # 4. Dark Structural Beam Timber
    def dark_oak_px(u, v, _x, _y):
        r, g, b = oak_px(u, v, _x, _y)
        return (r * 0.55, g * 0.52, b * 0.50)

    img_dark_oak = _create_procedural_image("tex_timber_dark", 128, 128, dark_oak_px)
    mats["timber_dark"] = _make_textured_pbr("Mat_TimberDark", img_dark_oak, roughness=0.72, bump_strength=0.15)

    # 5. Warm Medieval Lime Plaster (Stucco)
    def plaster_px(u, v, _x, _y):
        n = (_fbm(u, v, 12.0, 77) - 0.5) * 0.10
        return (0.86 + n, 0.81 + n * 0.95, 0.70 + n * 0.85)

    img_plaster = _create_procedural_image("tex_plaster_cream", 128, 128, plaster_px)
    mats["plaster_cream"] = _make_textured_pbr("Mat_PlasterCream", img_plaster, roughness=0.88, bump_strength=0.08)

    # 6. Royal Blue Glazed Roof Tiles (Signature XPEDITION Kingdom Accent!)
    def roof_blue_px(u, v, _x, _y):
        rows = 12.0
        cols = 8.0
        ry = v * rows
        row_idx = int(math.floor(ry))
        fy = ry - row_idx
        rx = u * cols + (0.5 if row_idx % 2 == 1 else 0.0)
        col_idx = int(math.floor(rx))
        fx = rx - col_idx
        tile_var = (_hash2d(col_idx % 8, row_idx % 12, 311) - 0.5) * 0.11
        shade = 0.78 + 0.25 * fy
        if fy < 0.10 or fx < 0.05:
            shade *= 0.62
        return (
            (0.11 + tile_var * 0.35) * shade,
            (0.28 + tile_var * 0.55) * shade,
            (0.56 + tile_var * 0.75) * shade,
        )

    img_roof_blue = _create_procedural_image("tex_roof_royal_blue", 128, 128, roof_blue_px)
    mats["roof_royal_blue"] = _make_textured_pbr("Mat_RoofRoyalBlue", img_roof_blue, roughness=0.46, metallic=0.08, bump_strength=0.18)

    # 7. Slate Roof Shingles (Workshop secondary roof tone with cool blue-slate tint)
    def roof_slate_px(u, v, _x, _y):
        rows = 12.0
        cols = 8.0
        ry = v * rows
        row_idx = int(math.floor(ry))
        fy = ry - row_idx
        rx = u * cols + (0.5 if row_idx % 2 == 1 else 0.0)
        col_idx = int(math.floor(rx))
        fx = rx - col_idx
        tile_var = (_hash2d(col_idx % 8, row_idx % 12, 419) - 0.5) * 0.09
        shade = 0.80 + 0.22 * fy
        if fy < 0.10 or fx < 0.05:
            shade *= 0.64
        return (
            (0.20 + tile_var * 0.4) * shade,
            (0.27 + tile_var * 0.45) * shade,
            (0.38 + tile_var * 0.55) * shade,
        )

    img_roof_slate = _create_procedural_image("tex_roof_slate", 128, 128, roof_slate_px)
    mats["roof_slate"] = _make_textured_pbr("Mat_RoofSlate", img_roof_slate, roughness=0.58, bump_strength=0.18)

    # 8. Tree Bark (Furrowed vertical oak/pine bark)
    def bark_px(u, v, _x, _y):
        ridge = math.sin(u * 48.0 + _fbm(u, v, 8.0, 503) * 6.0) * 0.05
        n = (_fbm(u, v, 16.0, 509) - 0.5) * 0.08
        return (0.24 + ridge + n, 0.17 + ridge * 0.8 + n * 0.8, 0.11 + ridge * 0.5 + n * 0.5)

    img_bark = _create_procedural_image("tex_bark", 128, 128, bark_px)
    mats["bark_forest"] = _make_textured_pbr("Mat_BarkForest", img_bark, roughness=0.92, bump_strength=0.25)

    # 9. Lush Forest Foliage (Sunlit Emerald Canopy)
    def foliage_oak_px(u, v, _x, _y):
        n = _fbm(u, v, 16.0, 601)
        return (0.11 + n * 0.16, 0.34 + n * 0.24, 0.10 + n * 0.08)

    img_oak_leaf = _create_procedural_image("tex_foliage_oak", 128, 128, foliage_oak_px)
    mats["foliage_oak"] = _make_textured_pbr("Mat_FoliageOak", img_oak_leaf, roughness=0.78, bump_strength=0.16)

    # 10. Deep Alpine Pine Needles
    def foliage_pine_px(u, v, _x, _y):
        n = _fbm(u, v, 16.0, 701)
        return (0.06 + n * 0.09, 0.22 + n * 0.18, 0.11 + n * 0.09)

    img_pine_leaf = _create_procedural_image("tex_foliage_pine", 128, 128, foliage_pine_px)
    mats["foliage_pine"] = _make_textured_pbr("Mat_FoliagePine", img_pine_leaf, roughness=0.80, bump_strength=0.18)

    # 11. Brushed Gold Architectural Trim & Finials (Signature XPEDITION Accent!)
    mats["gold_trim"] = _make_solid_pbr("Mat_GoldTrim", (0.86, 0.67, 0.21), roughness=0.28, metallic=0.88)

    # 12. Wrought Iron (Lanterns, Hinges, Anvil)
    mats["iron_wrought"] = _make_solid_pbr("Mat_IronWrought", (0.14, 0.15, 0.18), roughness=0.45, metallic=0.82)

    # 13. Warm Illuminated Window / Lantern Glass
    mats["glass_warm"] = _make_solid_pbr(
        "Mat_GlassWarm",
        (1.0, 0.84, 0.45),
        roughness=0.18,
        metallic=0.05,
        emission_color=(1.0, 0.78, 0.35),
        emission_strength=1.8,
    )

    # 14. Forge Hearth Ember Glow
    mats["forge_ember"] = _make_solid_pbr(
        "Mat_ForgeEmber",
        (1.0, 0.36, 0.08),
        roughness=0.35,
        emission_color=(1.0, 0.42, 0.08),
        emission_strength=2.6,
    )

    # 15. Royal Blue Banner Cloth & Villager Fabrics
    mats["banner_blue"] = _make_solid_pbr("Mat_BannerBlue", (0.10, 0.27, 0.62), roughness=0.82)
    mats["fabric_cream"] = _make_solid_pbr("Mat_FabricCream", (0.84, 0.79, 0.68), roughness=0.85)
    mats["leather_brown"] = _make_solid_pbr("Mat_LeatherBrown", (0.30, 0.18, 0.10), roughness=0.68)
    mats["skin_warm"] = _make_solid_pbr("Mat_SkinWarm", (0.78, 0.58, 0.44), roughness=0.65)
    mats["hair_dark"] = _make_solid_pbr("Mat_HairDark", (0.16, 0.11, 0.08), roughness=0.72)

    return mats
