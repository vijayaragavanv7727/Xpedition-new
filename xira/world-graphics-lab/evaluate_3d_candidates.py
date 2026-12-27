"""
XPEDITION Phase 4A.13.4 — Offline 3D Asset Quality Rubric & License Gate Evaluator

Implements the mandatory 100-point evaluation rubric:
  - Visual fidelity & detail:       25
  - Artistic consistency:           20
  - Geometry quality:               15
  - Material & texture quality:     15
  - Silhouette & readability:       10
  - Runtime optimization potential: 10
  - Refinement effort:               5

Licensing & security are strict PASS/FAIL gates (not optional points).
"""

import json
import os
import sys

ALLOWED_LICENSES = {
    "CC0 1.0 Universal",
    "MIT",
    "Apache-2.0",
    "Original XPEDITION Geometry + CC0 1.0 PBR",
    "Stability AI Community (<$1M/yr)",
}

REJECTED_MODEL_PREFIXES = (
    "hunyuan3d",  # Geographic EU/UK/KR restriction in Tencent Hunyuan Community License
    "coc_ripped",
)

RUBRIC_MAX = {
    "visual_fidelity": 25,
    "artistic_consistency": 20,
    "geometry_quality": 15,
    "material_texture": 15,
    "silhouette_readability": 10,
    "runtime_optimization": 10,
    "refinement_effort": 5,
}


def evaluate_candidate(candidate: dict) -> dict:
    model_id = str(candidate.get("model_id", "")).lower()
    license_name = str(candidate.get("license", ""))
    security_clean = bool(candidate.get("security_clean", False))

    if any(model_id.startswith(p) for p in REJECTED_MODEL_PREFIXES):
        return {
            "id": candidate.get("id"),
            "gate_passed": False,
            "reason": f"Rejected model family (license/geo restriction): {model_id}",
            "total_score": 0,
        }
    if license_name not in ALLOWED_LICENSES:
        return {
            "id": candidate.get("id"),
            "gate_passed": False,
            "reason": f"Incompatible or unverified license: {license_name}",
            "total_score": 0,
        }
    if not security_clean:
        return {
            "id": candidate.get("id"),
            "gate_passed": False,
            "reason": "Failed security / provenance gate",
            "total_score": 0,
        }

    scores = candidate.get("scores", {})
    total = 0
    for key, max_val in RUBRIC_MAX.items():
        val = int(scores.get(key, 0))
        if val < 0 or val > max_val:
            raise ValueError(f"Rubric score {key}={val} out of bounds [0, {max_val}]")
        total += val

    return {
        "id": candidate.get("id"),
        "gate_passed": True,
        "approved_for_production": total >= 78,
        "total_score": total,
        "max_score": 100,
    }


def run_self_tests() -> None:
    assert sum(RUBRIC_MAX.values()) == 100, "Rubric must sum to 100"

    # 1. Geo-restricted Hunyuan3D must fail mandatory gate regardless of high score
    r_hy = evaluate_candidate(
        {
            "id": "academy_hunyuan",
            "model_id": "hunyuan3d-2.1",
            "license": "Tencent Hunyuan Community",
            "security_clean": True,
            "scores": {k: v for k, v in RUBRIC_MAX.items()},
        }
    )
    assert r_hy["gate_passed"] is False, "Hunyuan3D must be rejected by license/geo gate"

    # 2. Upgraded Blender 4A.13 Stylized-PBR asset passes gate & rubric
    r_bl = evaluate_candidate(
        {
            "id": "academy_hall_premium",
            "model_id": "blender-4.5-stylized-pbr",
            "license": "Original XPEDITION Geometry + CC0 1.0 PBR",
            "security_clean": True,
            "scores": {
                "visual_fidelity": 21,
                "artistic_consistency": 19,
                "geometry_quality": 14,
                "material_texture": 13,
                "silhouette_readability": 10,
                "runtime_optimization": 10,
                "refinement_effort": 5,
            },
        }
    )
    assert r_bl["gate_passed"] is True and r_bl["total_score"] == 92 and r_bl["approved_for_production"] is True

    # 3. Validate Colab notebook JSON, executable model inference cells & Python AST syntax
    import ast
    nb_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "xira_world_3d_colab_lab.ipynb")
    with open(nb_path, "r", encoding="utf-8") as f:
        nb = json.load(f)
    assert nb["nbformat"] == 4 and len(nb["cells"]) >= 8
    full_code = ""
    for idx, cell in enumerate(nb["cells"]):
        if cell.get("cell_type") == "code":
            src = "".join(cell.get("source", []))
            ast.parse(src, filename=f"colab_cell_{idx}")
            full_code += "\n" + src
    for required_api in (
        "micromamba",
        "vram_gb >= 24.0",
        "SMOKE_TEST_ONLY",
        "TORCH_CUDA_ARCH_LIST",
        "--no-build-isolation",
        "huggingface-hub==0.17.3",
        "tokenizers==0.14.1",
        "accelerate==0.24.1",
        "diffusers==0.21.4",
        "opencv-python-headless==4.11.0.86",
        "--dry-run",
        "cmake<4.0",
        "pymcubes_cpu_fallback",
        "RasterizeCudaContext",
        "nvidia-kaolin.s3.us-east-2.amazonaws.com/torch-2.4.0_cu121.html",
        "--o-voxel",
        "preflight_triposr.log",
        "preflight_instantmesh.log",
        "preflight_trellis1.log",
        "preflight_trellis2.log",
        "Trellis2ImageTo3DPipeline.from_pretrained",
        "TrellisImageTo3DPipeline.from_pretrained",
        "TSR.from_pretrained",
        "InstantMesh",
        "o_voxel.postprocess.to_glb",
        "postprocessing_utils.to_glb",
        "files.download",
    ):
        assert required_api in full_code, f"Missing required v2 repair element in notebook: {required_api}"
    assert "vram_gb >= 22.0" not in full_code, "Unsupported 22 GB threshold for TRELLIS.2 must be removed"
    assert "Hunyuan3D" not in full_code, "Rejected geo-restricted Hunyuan3D must not be executed"
    print("WORLD GRAPHICS LAB CPU TESTS: 3 passed, 0 failed")


if __name__ == "__main__":
    run_self_tests()
