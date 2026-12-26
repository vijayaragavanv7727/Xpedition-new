"""
XPEDITION Phase 4A.1 — Headless Blender Verification Smoke Test
Generates a beveled medieval boundary marker stone with PBR material and exports a GLB.
Run with:
  blender --background --python tools/blender/smoke_test.py -- --output <path.glb>
"""

import argparse
import json
import os
import sys
import bpy
import bmesh


def parse_args():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    else:
        argv = []
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", default="test/artifacts/phase4a/smoke_test.glb")
    return parser.parse_args(argv)


def main():
    args = parse_args()
    bpy.ops.wm.read_factory_settings(use_empty=True)

    # Create beveled stone plinth
    mesh = bpy.data.meshes.new("SmokeTestStone")
    obj = bpy.data.objects.new("SmokeTestStone", mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.bevel(
        bm,
        geom=bm.edges[:],
        offset=0.08,
        segments=2,
        affect="EDGES",
        clamp_overlap=True,
    )
    bm.to_mesh(mesh)
    bm.free()

    # Create Principled BSDF material
    mat = bpy.data.materials.new("SmokeStoneMat")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (0.45, 0.48, 0.52, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.78
    obj.data.materials.append(mat)

    out_path = os.path.abspath(args.output)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        export_apply=True,
    )

    tri_count = sum(len(p.vertices) - 2 for p in mesh.polygons)
    size_bytes = os.path.getsize(out_path)
    print(
        "SMOKE_TEST_JSON:"
        + json.dumps(
            {
                "blender_version": ".".join(str(x) for x in bpy.app.version),
                "output": out_path,
                "size_bytes": size_bytes,
                "triangles": tri_count,
                "ok": size_bytes > 500 and tri_count > 0,
            }
        )
    )


if __name__ == "__main__":
    main()
