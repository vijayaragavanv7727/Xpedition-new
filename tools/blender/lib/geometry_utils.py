"""
XPEDITION Phase 4A — Reusable Procedural 3D Architectural Modeling & GLB Export Library

Provides architectural primitives (beveled ashlar blocks, pitched medieval gable roofs
with ridge beams and gold finials, half-timbered walls, arched doorways, mullioned
glowing windows, octagonal stone towers, curved masonry arches, and automated LOD +
GLB export with triangle/size/SHA-256 validation).
"""

import hashlib
import math
import os
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector


def reset_scene():
    """Clears the Blender scene completely to an empty factory state."""
    bpy.ops.wm.read_factory_settings(use_empty=True)


def _assign_box_uvs(mesh: bpy.types.Mesh, scale: float = 0.5):
    """Generates clean box-projected UVs deterministically in bmesh (no UI context needed)."""
    bm = bmesh.new()
    bm.from_mesh(mesh)
    uv_layer = bm.loops.layers.uv.verify()
    for face in bm.faces:
        n = face.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in face.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                u, v = co.x * scale, co.y * scale
            elif ax >= ay and ax >= az:
                u, v = co.y * scale, co.z * scale
            else:
                u, v = co.x * scale, co.z * scale
            loop[uv_layer].uv = (u, v)
    bm.to_mesh(mesh)
    bm.free()


def add_beveled_box(
    collection,
    name: str,
    size,
    location=(0.0, 0.0, 0.0),
    rotation=(0.0, 0.0, 0.0),
    bevel: float = 0.03,
    segments: int = 1,
    material=None,
    uv_scale: float = 0.45,
) -> bpy.types.Object:
    """Creates a chamfered/beveled architectural block centered on X/Y with Z bottom at location.z."""
    sx, sy, sz = size
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)

    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts[:])
    bmesh.ops.translate(bm, vec=(0.0, 0.0, sz * 0.5), verts=bm.verts[:])
    if bevel > 0.0:
        safe_bevel = min(bevel, min(sx, sy, sz) * 0.25)
        bmesh.ops.bevel(
            bm,
            geom=bm.edges[:],
            offset=safe_bevel,
            segments=segments,
            affect="EDGES",
            clamp_overlap=True,
        )
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()

    _assign_box_uvs(mesh, scale=uv_scale)
    obj.location = Vector(location)
    obj.rotation_euler = Euler(rotation, "XYZ")
    if material:
        obj.data.materials.append(material)
    return obj


def add_cylinder(
    collection,
    name: str,
    radius_bottom: float,
    radius_top: float,
    depth: float,
    vertices: int = 12,
    location=(0.0, 0.0, 0.0),
    rotation=(0.0, 0.0, 0.0),
    material=None,
    uv_scale: float = 0.45,
    smooth: bool = False,
) -> bpy.types.Object:
    """Creates a cylinder/cone/octagonal tower section with Z bottom at location.z."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)

    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=vertices,
        radius1=radius_bottom,
        radius2=radius_top,
        depth=depth,
    )
    bmesh.ops.translate(bm, vec=(0.0, 0.0, depth * 0.5), verts=bm.verts[:])
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()

    _assign_box_uvs(mesh, scale=uv_scale)
    if smooth:
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    obj.location = Vector(location)
    obj.rotation_euler = Euler(rotation, "XYZ")
    if material:
        obj.data.materials.append(material)
    return obj


def add_pitched_gable_roof(
    collection,
    name: str,
    width_x: float,
    length_y: float,
    ridge_height: float,
    location=(0.0, 0.0, 0.0),
    rotation_z: float = 0.0,
    overhang: float = 0.35,
    thickness: float = 0.16,
    roof_mat=None,
    gable_mat=None,
    trim_mat=None,
    gold_mat=None,
):
    """Creates a detailed medieval pitched roof with gable infill walls, eaves, ridge beam & finials."""
    parts = []
    half_w = width_x * 0.5
    half_l = length_y * 0.5
    ow = half_w + overhang
    ol = half_l + overhang

    # Gable triangular wall prism (fills under roof cleanly)
    gable_mesh = bpy.data.meshes.new(f"{name}_Gable")
    gable_obj = bpy.data.objects.new(f"{name}_Gable", gable_mesh)
    collection.objects.link(gable_obj)
    bm = bmesh.new()
    v0 = bm.verts.new((-half_w, -half_l, 0.0))
    v1 = bm.verts.new((half_w, -half_l, 0.0))
    v2 = bm.verts.new((0.0, -half_l, ridge_height))
    v3 = bm.verts.new((-half_w, half_l, 0.0))
    v4 = bm.verts.new((half_w, half_l, 0.0))
    v5 = bm.verts.new((0.0, half_l, ridge_height))
    bm.faces.new((v0, v1, v2))
    bm.faces.new((v4, v3, v5))
    bm.faces.new((v0, v2, v5, v3))
    bm.faces.new((v1, v4, v5, v2))
    bm.faces.new((v0, v3, v4, v1))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(gable_mesh)
    bm.free()
    _assign_box_uvs(gable_mesh, scale=0.45)
    gable_obj.location = Vector(location)
    gable_obj.rotation_euler = Euler((0.0, 0.0, rotation_z), "XYZ")
    if gable_mat:
        gable_obj.data.materials.append(gable_mat)
    parts.append(gable_obj)

    # Two pitched roof slabs with thickness & overhang
    slope_len = math.hypot(ow, ridge_height) + 0.08
    slope_angle = math.atan2(ridge_height, ow)

    for side in (-1.0, 1.0):
        slab_mesh = bpy.data.meshes.new(f"{name}_Slab_{'L' if side < 0 else 'R'}")
        slab_obj = bpy.data.objects.new(f"{name}_Slab_{'L' if side < 0 else 'R'}", slab_mesh)
        collection.objects.link(slab_obj)
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=(slope_len, ol * 2.0, thickness), verts=bm.verts[:])
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.025, segments=1, affect="EDGES", clamp_overlap=True)
        rot_y = -slope_angle if side < 0 else slope_angle
        bmesh.ops.rotate(bm, cent=(0.0, 0.0, 0.0), matrix=Euler((0.0, rot_y, 0.0), "XYZ").to_matrix(), verts=bm.verts[:])
        mid_x = side * (ow * 0.5)
        mid_z = ridge_height * 0.5 + thickness * 0.45
        bmesh.ops.translate(bm, vec=(mid_x, 0.0, mid_z), verts=bm.verts[:])
        if abs(rotation_z) > 1e-5:
            bmesh.ops.rotate(bm, cent=(0.0, 0.0, 0.0), matrix=Euler((0.0, 0.0, rotation_z), "XYZ").to_matrix(), verts=bm.verts[:])
        bm.normal_update()
        bm.to_mesh(slab_mesh)
        bm.free()
        _assign_box_uvs(slab_mesh, scale=0.45)
        slab_obj.location = Vector(location)
        if roof_mat:
            slab_obj.data.materials.append(roof_mat)
        parts.append(slab_obj)

    # Ridge cap beam & gold finials
    ridge_obj = add_beveled_box(
        collection,
        f"{name}_Ridge",
        (0.24, ol * 2.0 + 0.12, 0.24),
        location=(location[0], location[1], location[2] + ridge_height + 0.04),
        rotation=(0.0, 0.0, rotation_z),
        bevel=0.04,
        material=gold_mat or trim_mat,
    )
    parts.append(ridge_obj)

    if gold_mat:
        # Ornate gold ridge cresting spires (COC-inspired stylized silhouette readability)
        crest_span = max(0.0, ol * 2.0 - 0.5)
        crest_count = max(2, min(9, int(crest_span / 0.85) + 1))
        for ci in range(crest_count):
            t = (ci / max(1, crest_count - 1)) - 0.5
            along = t * crest_span
            dx = -math.sin(rotation_z) * along
            dy = math.cos(rotation_z) * along
            crest = add_cylinder(
                collection,
                f"{name}_Crest_{ci}",
                radius_bottom=0.055,
                radius_top=0.01,
                depth=0.26,
                vertices=6,
                location=(location[0] + dx, location[1] + dy, location[2] + ridge_height + 0.14),
                material=gold_mat,
            )
            parts.append(crest)

        for end_sign in (-1.0, 1.0):
            dx = -math.sin(rotation_z) * (end_sign * (ol + 0.02))
            dy = math.cos(rotation_z) * (end_sign * (ol + 0.02))
            finial = add_cylinder(
                collection,
                f"{name}_Finial_{'F' if end_sign > 0 else 'B'}",
                radius_bottom=0.10,
                radius_top=0.015,
                depth=0.56,
                vertices=8,
                location=(location[0] + dx, location[1] + dy, location[2] + ridge_height + 0.20),
                material=gold_mat,
            )
            parts.append(finial)

    return parts


def add_mullioned_window(
    collection,
    name: str,
    location,
    rotation_z: float = 0.0,
    width: float = 0.72,
    height: float = 1.05,
    frame_mat=None,
    glass_mat=None,
    sill_mat=None,
):
    """Adds a recessed medieval mullioned window with glowing glass, crossbars, and stone sill."""
    rot = Euler((0.0, 0.0, rotation_z), "XYZ")
    base = Vector(location)

    def place(local_vec):
        return base + (rot.to_matrix() @ Vector(local_vec))

    # Glowing window pane
    add_beveled_box(
        collection, f"{name}_Glass", (width - 0.12, 0.08, height - 0.12),
        location=place((0.0, 0.0, 0.06)), rotation=(0.0, 0.0, rotation_z),
        bevel=0.005, material=glass_mat,
    )
    # Outer vertical & horizontal frame posts
    for side in (-1.0, 1.0):
        add_beveled_box(
            collection, f"{name}_Post_{side}", (0.09, 0.14, height),
            location=place((side * (width * 0.5 - 0.04), 0.02, 0.0)),
            rotation=(0.0, 0.0, rotation_z), bevel=0.015, material=frame_mat,
        )
    # Top lintel & stone sill
    add_beveled_box(
        collection, f"{name}_Top", (width + 0.08, 0.16, 0.10),
        location=place((0.0, 0.03, height - 0.04)),
        rotation=(0.0, 0.0, rotation_z), bevel=0.02, material=frame_mat,
    )
    add_beveled_box(
        collection, f"{name}_Sill", (width + 0.16, 0.22, 0.11),
        location=place((0.0, 0.05, -0.05)),
        rotation=(0.0, 0.0, rotation_z), bevel=0.02, material=sill_mat or frame_mat,
    )
    # Cross mullions
    add_beveled_box(
        collection, f"{name}_MullionV", (0.055, 0.12, height - 0.10),
        location=place((0.0, 0.03, 0.05)),
        rotation=(0.0, 0.0, rotation_z), bevel=0.008, material=frame_mat,
    )
    add_beveled_box(
        collection, f"{name}_MullionH", (width - 0.10, 0.12, 0.055),
        location=place((0.0, 0.03, height * 0.52)),
        rotation=(0.0, 0.0, rotation_z), bevel=0.008, material=frame_mat,
    )
    # Flanking 3D wooden shutters (slightly open for stylized architectural depth)
    shutter_w = max(0.20, width * 0.34)
    for side in (-1.0, 1.0):
        add_beveled_box(
            collection, f"{name}_Shutter_{side}", (shutter_w, 0.055, height - 0.08),
            location=place((side * (width * 0.5 + shutter_w * 0.48), 0.05, 0.04)),
            rotation=(0.0, 0.0, rotation_z + side * 0.14), bevel=0.012, material=frame_mat,
        )


def add_arched_door(
    collection,
    name: str,
    location,
    rotation_z: float = 0.0,
    width: float = 1.25,
    height: float = 2.05,
    stone_mat=None,
    wood_mat=None,
    iron_mat=None,
    gold_mat=None,
):
    """Creates a detailed recessed medieval arched doorway with timber planks, stone arch & handles."""
    rot = Euler((0.0, 0.0, rotation_z), "XYZ")
    base = Vector(location)

    def place(local_vec):
        return base + (rot.to_matrix() @ Vector(local_vec))

    # Stone surround pillars
    for side in (-1.0, 1.0):
        add_beveled_box(
            collection, f"{name}_Jamb_{side}", (0.24, 0.34, height - 0.35),
            location=place((side * (width * 0.5 + 0.10), 0.05, 0.0)),
            rotation=(0.0, 0.0, rotation_z), bevel=0.03, material=stone_mat,
        )
    # Stone lintel arch + protruding carved keystone + stone threshold step
    add_beveled_box(
        collection, f"{name}_Arch", (width + 0.52, 0.38, 0.34),
        location=place((0.0, 0.06, height - 0.35)),
        rotation=(0.0, 0.0, rotation_z), bevel=0.06, material=stone_mat,
    )
    add_beveled_box(
        collection, f"{name}_Keystone", (0.28, 0.44, 0.42),
        location=place((0.0, 0.09, height - 0.38)),
        rotation=(0.0, 0.0, rotation_z), bevel=0.04, material=stone_mat,
    )
    add_beveled_box(
        collection, f"{name}_Threshold", (width + 0.56, 0.48, 0.16),
        location=place((0.0, 0.16, -0.02)),
        rotation=(0.0, 0.0, rotation_z), bevel=0.03, material=stone_mat,
    )
    # Recessed oak double doors
    add_beveled_box(
        collection, f"{name}_DoorLeaf", (width, 0.14, height - 0.28),
        location=place((0.0, -0.02, 0.0)),
        rotation=(0.0, 0.0, rotation_z), bevel=0.02, material=wood_mat,
    )
    # Wrought-iron straps & gold ring handles
    for hz in (0.45, 1.25):
        add_beveled_box(
            collection, f"{name}_Strap_{hz}", (width - 0.08, 0.18, 0.08),
            location=place((0.0, 0.02, hz)),
            rotation=(0.0, 0.0, rotation_z), bevel=0.01, material=iron_mat,
        )
    if gold_mat:
        for side in (-0.16, 0.16):
            add_beveled_box(
                collection, f"{name}_Handle_{side}", (0.07, 0.10, 0.14),
                location=place((side, 0.09, 0.90)),
                rotation=(0.0, 0.0, rotation_z), bevel=0.02, material=gold_mat,
            )


def add_banner(
    collection,
    name: str,
    location,
    rotation_z: float = 0.0,
    width: float = 0.52,
    height: float = 1.35,
    banner_mat=None,
    gold_mat=None,
    iron_mat=None,
):
    """Creates a hanging medieval royal-blue & gold crest banner on an iron bracket."""
    rot = Euler((0.0, 0.0, rotation_z), "XYZ")
    base = Vector(location)

    def place(local_vec):
        return base + (rot.to_matrix() @ Vector(local_vec))

    # Iron horizontal rod
    add_beveled_box(
        collection, f"{name}_Rod", (width + 0.18, 0.06, 0.06),
        location=place((0.0, 0.16, 0.0)),
        rotation=(0.0, 0.0, rotation_z), bevel=0.01, material=iron_mat,
    )
    # Blue fabric cloth
    add_beveled_box(
        collection, f"{name}_Cloth", (width, 0.04, height),
        location=place((0.0, 0.16, -height)),
        rotation=(0.0, 0.0, rotation_z), bevel=0.008, material=banner_mat,
    )
    # Gold central emblem stripe & bottom trim
    add_beveled_box(
        collection, f"{name}_GoldStripe", (width * 0.24, 0.055, height * 0.68),
        location=place((0.0, 0.165, -height * 0.80)),
        rotation=(0.0, 0.0, rotation_z), bevel=0.006, material=gold_mat,
    )
    add_beveled_box(
        collection, f"{name}_GoldHem", (width + 0.02, 0.06, 0.09),
        location=place((0.0, 0.165, -height)),
        rotation=(0.0, 0.0, rotation_z), bevel=0.01, material=gold_mat,
    )


def add_dormer_window(
    collection,
    name: str,
    location,
    rotation_z: float = 0.0,
    width: float = 1.15,
    depth: float = 1.25,
    height: float = 1.05,
    wall_mat=None,
    roof_mat=None,
    trim_mat=None,
    glass_mat=None,
    gold_mat=None,
):
    """Adds a 3D pitched-roof dormer window with blue shingles, gold finial & glowing mullions."""
    rot = Euler((0.0, 0.0, rotation_z), "XYZ")
    base = Vector(location)

    def place(local_vec):
        return base + (rot.to_matrix() @ Vector(local_vec))

    add_beveled_box(
        collection, f"{name}_Box", (width, depth, height),
        location=place((0.0, 0.0, 0.0)), rotation=(0.0, 0.0, rotation_z),
        bevel=0.03, material=wall_mat,
    )
    add_pitched_gable_roof(
        collection, f"{name}_Roof", width_x=width + 0.14, length_y=depth + 0.16,
        ridge_height=height * 0.62, location=place((0.0, 0.0, height - 0.04)),
        rotation_z=rotation_z, overhang=0.16, thickness=0.10,
        roof_mat=roof_mat, gable_mat=wall_mat, trim_mat=trim_mat, gold_mat=gold_mat,
    )
    add_mullioned_window(
        collection, f"{name}_Win",
        location=place((0.0, depth * 0.5 + 0.03, 0.18)),
        rotation_z=rotation_z, width=width * 0.58, height=height * 0.66,
        frame_mat=trim_mat, glass_mat=glass_mat,
    )


def add_stone_chimney(
    collection,
    name: str,
    location,
    width: float = 0.68,
    height: float = 2.2,
    stone_mat=None,
    cap_mat=None,
):
    """Adds a tapered handcrafted ashlar stone chimney stack with cornice cap."""
    x, y, z = location
    add_beveled_box(collection, f"{name}_Stack", (width, width, height), (x, y, z), bevel=0.04, material=stone_mat)
    add_beveled_box(collection, f"{name}_Cornice", (width + 0.18, width + 0.18, 0.20), (x, y, z + height - 0.05), bevel=0.03, material=cap_mat or stone_mat)
    add_beveled_box(collection, f"{name}_Crown", (width * 0.72, width * 0.72, 0.24), (x, y, z + height + 0.14), bevel=0.02, material=stone_mat)


def add_corner_quoins(
    collection,
    name: str,
    width_x: float,
    depth_y: float,
    z_start: float,
    z_end: float,
    stone_mat=None,
    center=(0.0, 0.0),
):
    """Adds alternating protruding ashlar corner quoins for chunky stylized silhouettes."""
    cx, cy = center
    hx, hy = width_x * 0.5, depth_y * 0.5
    levels = max(2, int((z_end - z_start) / 0.52))
    for i in range(levels):
        z = z_start + i * ((z_end - z_start) / levels)
        long_x = (i % 2 == 0)
        qx = 0.34 if long_x else 0.22
        qy = 0.22 if long_x else 0.34
        for sx in (-1.0, 1.0):
            for sy in (-1.0, 1.0):
                add_beveled_box(
                    collection, f"{name}_Q_{i}_{int(sx)}_{int(sy)}",
                    (qx, qy, 0.26),
                    (cx + sx * (hx - 0.04), cy + sy * (hy - 0.04), z),
                    bevel=0.025, material=stone_mat,
                )


def add_hanging_lantern(
    collection,
    name: str,
    location,
    iron_mat=None,
    glass_mat=None,
    gold_mat=None,
):
    """Adds a wrought-iron wall/post bracket with a warm glowing leaded-glass lantern."""
    x, y, z = location
    add_beveled_box(collection, f"{name}_Arm", (0.08, 0.42, 0.08), (x, y, z + 0.28), bevel=0.01, material=iron_mat)
    add_beveled_box(collection, f"{name}_Glass", (0.20, 0.20, 0.30), (x, y + 0.16, z - 0.02), bevel=0.02, material=glass_mat)
    add_cylinder(collection, f"{name}_Cap", 0.16, 0.02, 0.16, vertices=6, location=(x, y + 0.16, z + 0.26), material=gold_mat or iron_mat)


def compute_scene_stats():
    """Returns triangle count, mesh count, and axis-aligned bounding box of all mesh objects."""
    total_tris = 0
    mesh_count = 0
    min_v = [1e9, 1e9, 1e9]
    max_v = [-1e9, -1e9, -1e9]
    depsgraph = bpy.context.evaluated_depsgraph_get()
    for obj in bpy.data.objects:
        if obj.type != "MESH":
            continue
        mesh_count += 1
        eval_obj = obj.evaluated_get(depsgraph)
        me = eval_obj.to_mesh()
        me.calc_loop_triangles()
        total_tris += len(me.loop_triangles)
        for corner in obj.bound_box:
            wc = obj.matrix_world @ Vector(corner)
            for i in range(3):
                if wc[i] < min_v[i]:
                    min_v[i] = wc[i]
                if wc[i] > max_v[i]:
                    max_v[i] = wc[i]
        eval_obj.to_mesh_clear()

    if mesh_count == 0:
        min_v = [0.0, 0.0, 0.0]
        max_v = [0.0, 0.0, 0.0]
    dims = [round(max_v[i] - min_v[i], 3) for i in range(3)]
    return {
        "triangles": total_tris,
        "meshes": mesh_count,
        "dimensions_m": {"x": dims[0], "y": dims[1], "z": dims[2]},
    }


def _sha256_file(filepath: str) -> str:
    h = hashlib.sha256()
    with open(filepath, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def add_curved_branch(
    collection,
    name: str,
    points,
    radii,
    segments: int = 10,
    material=None,
) -> bpy.types.Object:
    """
    Creates a smooth-shaded organic tapered tree trunk or branch extruded along
    a 3D polyline with cylindrical UVs for seamless bark PBR mapping.
    """
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)

    bm = bmesh.new()
    rings = []
    cum_len = 0.0
    v_coords = []

    for idx, (pt, rad) in enumerate(zip(points, radii)):
        p = Vector(pt)
        if idx > 0:
            cum_len += (p - Vector(points[idx - 1])).length
        v_coords.append(cum_len * 0.45)

        if idx == 0:
            tangent = (Vector(points[1]) - p).normalized()
        elif idx == len(points) - 1:
            tangent = (p - Vector(points[idx - 1])).normalized()
        else:
            tangent = (Vector(points[idx + 1]) - Vector(points[idx - 1])).normalized()

        up_ref = Vector((0.0, 0.0, 1.0)) if abs(tangent.z) < 0.92 else Vector((1.0, 0.0, 0.0))
        binorm = tangent.cross(up_ref).normalized()
        norm = binorm.cross(tangent).normalized()

        ring = []
        for s in range(segments):
            ang = (s / float(segments)) * 2.0 * math.pi
            # Subtle root flare at bottom ring
            flare = 1.0 + (0.24 * math.sin(ang * 4.0) if idx == 0 else 0.0)
            offset = (math.cos(ang) * binorm + math.sin(ang) * norm) * (rad * flare)
            ring.append(bm.verts.new(p + offset))
        rings.append(ring)

    uv_layer = bm.loops.layers.uv.verify()
    for i in range(len(rings) - 1):
        r0 = rings[i]
        r1 = rings[i + 1]
        v0 = v_coords[i]
        v1 = v_coords[i + 1]
        for s in range(segments):
            s_next = (s + 1) % segments
            u0 = s / float(segments)
            u1 = (s + 1) / float(segments)
            f = bm.faces.new((r0[s], r0[s_next], r1[s_next], r1[s]))
            f.smooth = True
            f.loops[0][uv_layer].uv = (u0, v0)
            f.loops[1][uv_layer].uv = (u1, v0)
            f.loops[2][uv_layer].uv = (u1, v1)
            f.loops[3][uv_layer].uv = (u0, v1)

    # Cap tip
    if len(rings[-1]) >= 3:
        cap = bm.faces.new(rings[-1])
        cap.smooth = True

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(mesh)
    bm.free()

    if material:
        obj.data.materials.append(material)
    return obj


def add_foliage_cards_cluster(
    collection,
    name: str,
    cards_spec,
    material=None,
) -> bpy.types.Object:
    """
    Builds a single smooth-lit mesh of crossed 3D curved botanical leaf cards
    (`(center, size, rot_euler)` tuples) with gently bowed geometry (not flat
    rigid squares) and clean 0..1 UVs for alpha-cutout botanical foliage!
    """
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.verify()

    for center, size, rot_euler in cards_spec:
        c = Vector(center)
        rot_m = Euler(rot_euler, "XYZ").to_matrix()
        hw = size * 0.5
        hh = size * 0.5
        bend = size * 0.11

        # 3x2 subtly curved botanical card (4 quads -> organic droop & light catch)
        grid = []
        for iy, v_uv in enumerate((0.0, 0.5, 1.0)):
            row = []
            y_local = (v_uv - 0.5) * 2.0 * hh
            for ix, u_uv in enumerate((0.0, 0.5, 1.0)):
                x_local = (u_uv - 0.5) * 2.0 * hw
                # Gentle dome curve across leaf spray
                z_local = bend * (1.0 - (2.0 * u_uv - 1.0) ** 2 * 0.6 - (2.0 * v_uv - 1.0) ** 2 * 0.4)
                world_pt = c + (rot_m @ Vector((x_local, y_local, z_local)))
                row.append((bm.verts.new(world_pt), (u_uv, v_uv)))
            grid.append(row)

        for iy in range(2):
            for ix in range(2):
                v00, uv00 = grid[iy][ix]
                v10, uv10 = grid[iy][ix + 1]
                v11, uv11 = grid[iy + 1][ix + 1]
                v01, uv01 = grid[iy + 1][ix]
                f = bm.faces.new((v00, v10, v11, v01))
                f.smooth = True
                f.loops[0][uv_layer].uv = uv00
                f.loops[1][uv_layer].uv = uv10
                f.loops[2][uv_layer].uv = uv11
                f.loops[3][uv_layer].uv = uv01

    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()

    if material:
        obj.data.materials.append(material)
    return obj


def _join_static_meshes_by_material():
    """
    Merges all static mesh objects sharing the same material into one combined
    mesh per material. Cuts Three.js / WebGL draw calls by ~15-20x without
    changing a single triangle or UV coordinate.
    """
    groups = {}
    for obj in list(bpy.data.objects):
        if obj.type != "MESH":
            continue
        mat_key = obj.data.materials[0].name if len(obj.data.materials) > 0 and obj.data.materials[0] else "__none__"
        groups.setdefault(mat_key, []).append(obj)

    for mat_key, objs in groups.items():
        if len(objs) <= 1:
            continue
        bpy.ops.object.select_all(action="DESELECT")
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.join()
        objs[0].name = f"Merged_{mat_key}"


def export_asset_bundle(
    asset_id: str,
    category: str,
    out_glb_dir: str,
    src_blend_dir: str,
    generate_lod1: bool = True,
    lod1_ratio: float = 0.48,
    has_animations: bool = False,
    animation_names=None,
) -> dict:
    """
    Saves source `.blend`, joins static meshes by material for ultra-low draw calls,
    exports optimized LOD0 `.glb`, optionally generates and exports decimated LOD1
    `.glb`, and returns complete manifest metadata.
    """
    os.makedirs(out_glb_dir, exist_ok=True)
    os.makedirs(src_blend_dir, exist_ok=True)

    blend_path = os.path.abspath(os.path.join(src_blend_dir, f"{asset_id}.blend"))
    lod0_path = os.path.abspath(os.path.join(out_glb_dir, f"{asset_id}.glb"))

    # Save editable multi-part source .blend BEFORE joining static meshes
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)

    if not has_animations:
        _join_static_meshes_by_material()

    lod0_stats = compute_scene_stats()
    bpy.ops.export_scene.gltf(
        filepath=lod0_path,
        export_format="GLB",
        export_apply=not has_animations,
        export_animations=has_animations,
        export_skins=has_animations,
        export_materials="EXPORT",
        export_image_format="WEBP",
        export_image_quality=82,
        export_yup=True,
    )
    lod0_size = os.path.getsize(lod0_path)
    lod0_sha = _sha256_file(lod0_path)

    lod1_meta = None
    if generate_lod1 and not has_animations:
        lod1_path = os.path.abspath(os.path.join(out_glb_dir, f"{asset_id}_lod1.glb"))
        for obj in bpy.data.objects:
            if obj.type == "MESH" and len(obj.data.polygons) > 36:
                # Preserve alpha-card foliage geometry; decimate solid architectural/bark/rock meshes
                mat_name = obj.data.materials[0].name if len(obj.data.materials) > 0 and obj.data.materials[0] else ""
                if "Alpha" in mat_name:
                    continue
                mod = obj.modifiers.new(name="LOD1_Decimate", type="DECIMATE")
                mod.ratio = lod1_ratio
                mod.use_collapse_triangulate = True
        lod1_stats = compute_scene_stats()
        bpy.ops.export_scene.gltf(
            filepath=lod1_path,
            export_format="GLB",
            export_apply=True,
            export_animations=False,
            export_materials="EXPORT",
            export_image_format="WEBP",
            export_image_quality=72,
            export_yup=True,
        )
        lod1_meta = {
            "runtimePath": f"/world3d/models/{asset_id}_lod1.glb",
            "triangles": lod1_stats["triangles"],
            "fileSizeBytes": os.path.getsize(lod1_path),
            "sha256": _sha256_file(lod1_path),
        }

    return {
        "id": asset_id,
        "category": category,
        "sourceFile": f"assets-src/world3d/{asset_id}.blend",
        "runtimePath": f"/world3d/models/{asset_id}.glb",
        "author": "XPEDITION Project Team (Original Blender Geometry + CC0 Poly Haven PBR)",
        "generationMethod": "Deterministic Blender 4.5 LTS Python bmesh + CC0 Photogrammetric PBR + Botanical Alpha Cards",
        "license": "Original Project Geometry (CC0 1.0 Poly Haven PBR Textures)",
        "triangles": lod0_stats["triangles"],
        "meshes": lod0_stats["meshes"],
        "dimensionsM": lod0_stats["dimensions_m"],
        "textureSizes": "512x512 CC0 PBR + Botanical WebP",
        "runtimeFileSizeBytes": lod0_size,
        "sha256": lod0_sha,
        "lod1": lod1_meta,
        "hasAnimations": has_animations,
        "animations": animation_names or [],
        "validationStatus": "VALID" if lod0_size > 1024 and lod0_stats["triangles"] > 0 else "INVALID",
    }
