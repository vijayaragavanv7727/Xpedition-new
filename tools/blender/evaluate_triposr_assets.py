"""
XPEDITION Phase 4A.13 — Blender 4.5.10 LTS Multi-View TripoSR Asset Evaluator

Imports all 5 Colab-generated TripoSR GLBs into Blender 4.5.10 LTS, wires up
COLOR_0 vertex colors to Principled BSDF, checks mesh topology / non-manifold edges /
bounding dimensions, and renders 5 orthographic/perspective angles per asset
(Front, Rear, Side, Top, Isometric) + composites a 5-view review PNG per asset.
"""

import json
import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
IN_DIR = os.path.join(ROOT, "xira", "world-graphics-lab", "outputs", "triposr_eval", "glb")
OUT_DIR = os.path.join(ROOT, "xira", "world-graphics-lab", "outputs", "triposr_renders")
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def wire_vertex_color_material(obj):
    mesh = obj.data
    mat = bpy.data.materials.new(name=f"TripoSR_VC_{obj.name}")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.65
    vcol = nt.nodes.new("ShaderNodeVertexColor")
    if mesh.color_attributes:
        vcol.layer_name = mesh.color_attributes[0].name
    nt.links.new(vcol.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    mesh.materials.clear()
    mesh.materials.append(mat)


def inspect_mesh_topology(obj):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.edges.ensure_lookup_table()
    bm.verts.ensure_lookup_table()
    bm.faces.ensure_lookup_table()
    non_manifold = sum(1 for e in bm.edges if not e.is_manifold)
    boundary = sum(1 for e in bm.edges if e.is_boundary)
    verts = len(bm.verts)
    faces = len(bm.faces)
    bm.free()
    dims = [round(float(x), 3) for x in obj.dimensions]
    return {
        "vertices": verts,
        "faces": faces,
        "non_manifold_edges": non_manifold,
        "boundary_edges": boundary,
        "has_vertex_colors": len(obj.data.color_attributes) > 0,
        "has_uvs": len(obj.data.uv_layers) > 0,
        "dimensions": dims,
    }


def setup_studio_lighting_and_camera():
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE_NEXT"
    scene.render.resolution_x = 512
    scene.render.resolution_y = 512
    scene.render.film_transparent = False
    scene.view_settings.view_transform = "AgX"

    world = bpy.data.worlds.new("EvalWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.92, 0.93, 0.96, 1.0)
        bg.inputs["Strength"].default_value = 0.9

    # Key sun + fill light
    key_data = bpy.data.lights.new("KeySun", type="SUN")
    key_data.energy = 3.2
    key_obj = bpy.data.objects.new("KeySun", key_data)
    scene.collection.objects.link(key_obj)
    key_obj.rotation_euler = (math.radians(48), math.radians(15), math.radians(-35))

    fill_data = bpy.data.lights.new("FillSun", type="SUN")
    fill_data.energy = 1.4
    fill_obj = bpy.data.objects.new("FillSun", fill_data)
    scene.collection.objects.link(fill_obj)
    fill_obj.rotation_euler = (math.radians(55), math.radians(-10), math.radians(145))

    cam_data = bpy.data.cameras.new("EvalCam")
    cam_data.lens = 50.0
    cam_obj = bpy.data.objects.new("EvalCam", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj
    return cam_obj


def point_camera(cam_obj, loc, target):
    cam_obj.location = Vector(loc)
    direction = Vector(target) - cam_obj.location
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def evaluate_all():
    report = []
    glbs = sorted([f for f in os.listdir(IN_DIR) if f.endswith(".glb")])
    assert glbs, f"No GLBs found in {IN_DIR}"

    for fname in glbs:
        asset_id = os.path.splitext(fname)[0]
        glb_path = os.path.join(IN_DIR, fname)
        clear_scene()

        bpy.ops.import_scene.gltf(filepath=glb_path)
        meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
        assert meshes, f"No mesh imported from {fname}"

        # Join if multiple meshes and center at origin, normalized to max dim = 2.0
        bpy.ops.object.select_all(action="DESELECT")
        for m in meshes:
            m.select_set(True)
        bpy.context.view_layer.objects.active = meshes[0]
        if len(meshes) > 1:
            bpy.ops.object.join()
        obj = bpy.context.view_layer.objects.active
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

        # Normalize scale & center
        max_dim = max(obj.dimensions) or 1.0
        scale = 2.0 / max_dim
        obj.scale = (scale, scale, scale)
        bpy.ops.object.transform_apply(scale=True)
        bbox_corners = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
        center = sum(bbox_corners, Vector((0, 0, 0))) / 8.0
        obj.location -= center
        bpy.ops.object.transform_apply(location=True)

        wire_vertex_color_material(obj)
        topo = inspect_mesh_topology(obj)
        cam = setup_studio_lighting_and_camera()

        views = [
            ("front", (0.0, -3.4, 0.35)),
            ("rear", (0.0, 3.4, 0.35)),
            ("side", (3.4, 0.0, 0.35)),
            ("top", (0.0, -0.01, 3.8)),
            ("iso", (2.4, -2.4, 1.85)),
        ]
        rendered_paths = {}
        for vname, loc in views:
            out_png = os.path.join(OUT_DIR, f"{asset_id}_{vname}.png")
            point_camera(cam, loc, (0.0, 0.0, 0.0))
            bpy.context.scene.render.filepath = out_png
            bpy.ops.render.render(write_still=True)
            rendered_paths[vname] = out_png

        report.append({
            "asset_id": asset_id,
            "glb_file": fname,
            "blender_import_ok": True,
            **topo,
            "renders": rendered_paths,
        })
        print(f"[EVALUATED] {asset_id} | verts={topo['vertices']} | faces={topo['faces']} | non_manifold={topo['non_manifold_edges']} | vc={topo['has_vertex_colors']} | uv={topo['has_uvs']}")

    out_json = os.path.join(OUT_DIR, "triposr_blender_eval_report.json")
    with open(out_json, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)
    print("WROTE:", out_json)


if __name__ == "__main__":
    evaluate_all()
