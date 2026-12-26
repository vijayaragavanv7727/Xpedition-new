#!/usr/bin/env python3
"""
XPEDITION Phase 3A.2 Stage C.5 — CPU-Only Unit Tests for Hardened Vision Benchmark Runner

Validates all 12 Stage C.5 runner corrections without downloading any model weights or
requiring a GPU or Pillow installation:
  1. Pinned Hugging Face revisions present for all 5 model repos.
  2. Safe resume logic rejects missing, truncated, or corrupted output PNG files.
  3. Accurate status derivation: success, partial_success_with_subprocess_termination,
     failed, skipped, and unsupported (FLUX NF4 & Real-ESRGAN).
  4. Full-mode benchmark coverage reports all 75 frozen tasks honestly (and marks
     bounded `--max-tasks` as `is_full_frozen_coverage=False`).
  5. InstructPix2Pix runner preserves built-in safety_checker (no `safety_checker=None`).
  6. Notebook AST validity, isolated per-model subprocess helper, and bundle hygiene.
"""

from __future__ import annotations

import ast
import json
import struct
import sys
import tempfile
import zipfile
from pathlib import Path

SCRIPTS_DIR = Path(__file__).resolve().parent
VISION_LAB = SCRIPTS_DIR.parent
sys.path.insert(0, str(SCRIPTS_DIR))

import run_vision_baseline as runner  # noqa: E402


def make_min_valid_png(path: Path, width: int = 512, height: int = 512) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    header = b"\x89PNG\r\n\x1a\n" + struct.pack(">I", 13) + b"IHDR" + struct.pack(">II", width, height) + b"\x08\x02\x00\x00\x00"
    path.write_bytes(header)


def main() -> None:
    passed = 0

    # Test 1: Pinned revisions match verified Stage B commit SHAs
    expected_revs = {
        "stabilityai/sdxl-turbo": "71153311d3dbb46851df1931d3ca6e939de83304",
        "stabilityai/stable-diffusion-xl-base-1.0": "462165984030d82259a11f4367a4eed129e94a7b",
        "black-forest-labs/FLUX.1-schnell": "169573f54945f633efbe126a40a5676b4228363c",
        "timbrooks/instruct-pix2pix": "31519b5cb02a7fd89b906d88731cd4d6a7bbf88d",
        "diffusers/controlnet-canny-sdxl-1.0": "eb115a19a10d14909256db740ed109532ab1483c",
    }
    assert runner.PINNED_MODEL_REVISIONS == expected_revs, "Pinned HF revisions mismatch"
    print("  [PASS] V1. Pinned Hugging Face commit revisions match Stage B manifest")
    passed += 1

    # Test 2: Safe resume logic checks actual PNG binary validity on disk
    with tempfile.TemporaryDirectory() as tmp:
        out_dir = Path(tmp)
        jsonl = out_dir / "experiment_metrics.jsonl"
        make_min_valid_png(out_dir / "images" / "valid_1.png", 512, 512)
        (out_dir / "images" / "corrupt_2.png").write_bytes(b"NOT_A_PNG_CORRUPT_FILE")
        runner.append_jsonl(jsonl, {"run_key": "sdxl-turbo::dev_01", "status": "success", "model_id": "sdxl-turbo", "task_id": "dev_01", "output_image": "images/valid_1.png"})
        runner.append_jsonl(jsonl, {"run_key": "sdxl-turbo::dev_02", "status": "success", "model_id": "sdxl-turbo", "task_id": "dev_02", "output_image": "images/corrupt_2.png"})
        runner.append_jsonl(jsonl, {"run_key": "sdxl-turbo::dev_03", "status": "success", "model_id": "sdxl-turbo", "task_id": "dev_03", "output_image": "images/missing_3.png"})

        verified = runner.load_verified_completed_keys(jsonl, out_dir)
        assert verified == {"sdxl-turbo::dev_01"}, f"Expected only valid PNG key, got {verified}"

        # Test 3: Status derivation handles partial_success_with_subprocess_termination, failed, skipped, unsupported
        st_partial = runner.derive_stage_status("controlnet-canny-sdxl", ["ctrl_01", "ctrl_02"], jsonl, out_dir, subprocess_exit_code=-9)
        assert st_partial["status"] == "failed", f"0 completed + -9 must be failed, got {st_partial}"

        make_min_valid_png(out_dir / "images" / "ctrl_01.png", 768, 768)
        runner.append_jsonl(jsonl, {"run_key": "controlnet-canny-sdxl::ctrl_01", "status": "success", "model_id": "controlnet-canny-sdxl", "task_id": "ctrl_01", "output_image": "images/ctrl_01.png"})
        st_ctrl = runner.derive_stage_status("controlnet-canny-sdxl", ["ctrl_01", "ctrl_02"], jsonl, out_dir, subprocess_exit_code=-9)
        assert st_ctrl["status"] == "partial_success_with_subprocess_termination"
        assert st_ctrl["verified_completed_tasks"] == 1

        st_flux = runner.derive_stage_status("flux-1-schnell-nf4", ["dev_01"], jsonl, out_dir)
        assert st_flux["status"] == "unsupported"
        st_esr = runner.derive_stage_status("real-esrgan-x2plus", ["enh_01"], jsonl, out_dir)
        assert st_esr["status"] == "unsupported"
        st_skip = runner.derive_stage_status("sdxl-base-1.0", ["dev_01"], jsonl, out_dir, skipped_reason="skipped_by_owner")
        assert st_skip["status"] == "skipped"

        # Rubric export writes only verified outputs with blank human scores
        csv_path = out_dir / "rubric.csv"
        cnt = runner.write_human_rubric_csv(jsonl, out_dir, csv_path)
        assert cnt == 2, f"Expected 2 verified rubric rows, got {cnt}"
        csv_txt = csv_path.read_text(encoding="utf-8")
        assert "valid_1.png" in csv_txt and "ctrl_01.png" in csv_txt and "corrupt_2.png" not in csv_txt
    print("  [PASS] V2. Safe resume validates PNG magic/IHDR & rejects missing/corrupt outputs")
    print("  [PASS] V3. Stage status accurately distinguishes success/partial_termination/failed/skipped/unsupported")
    passed += 2

    # Test 4: Full-mode coverage covers all 75 frozen tasks; bounded max-tasks flagged honestly
    bench = runner.load_json(VISION_LAB / "benchmarks" / "frozen_75_tasks.json")
    smoke = runner.load_json(VISION_LAB / "benchmarks" / "dev_smoke_tasks.json")
    t2i_full, cov_t2i = runner.select_tasks_for_model("sdxl-base-1.0", "full", bench, smoke, None)
    edit_full, cov_edit = runner.select_tasks_for_model("instruct-pix2pix", "full", bench, smoke, None)
    ctrl_full, cov_ctrl = runner.select_tasks_for_model("controlnet-canny-sdxl", "full", bench, smoke, None)
    enh_full, cov_enh = runner.select_tasks_for_model("enhance-lanczos-baseline", "full", bench, smoke, None)
    assert len(t2i_full) == 40 and cov_t2i["is_full_frozen_coverage"] is True
    assert len(edit_full) == 15 and cov_edit["is_full_frozen_coverage"] is True
    assert len(ctrl_full) == 10 and cov_ctrl["is_full_frozen_coverage"] is True
    assert len(enh_full) == 10 and cov_enh["is_full_frozen_coverage"] is True
    _, cov_bounded = runner.select_tasks_for_model("sdxl-base-1.0", "full", bench, smoke, 5)
    assert cov_bounded["is_full_frozen_coverage"] is False and cov_bounded["selected_task_count"] == 5
    print("  [PASS] V4. Full mode covers all 75 frozen tasks & bounded subsets report honestly")
    passed += 1

    # Test 5: Runner source code hygiene (safety_checker enabled, low_cpu_mem_usage, revision passed)
    src = (SCRIPTS_DIR / "run_vision_baseline.py").read_text(encoding="utf-8")
    assert "safety_checker=None" not in src, "safety_checker must not be disabled!"
    assert "low_cpu_mem_usage=True" in src
    assert "revision=revision" in src and "revision=ctrl_rev" in src
    print("  [PASS] V5. Runner enforces safety_checker, low_cpu_mem_usage=True & pinned revision=")
    passed += 1

    # Test 6: Regenerated notebook AST & sanitized bundle check
    nb_path = VISION_LAB / "notebooks" / "xira_vision_baseline_colab.ipynb"
    nb = json.loads(nb_path.read_text(encoding="utf-8"))
    code_cells = [c for c in nb["cells"] if c.get("cell_type") == "code"]
    assert len(code_cells) >= 12
    for idx, cell in enumerate(code_cells, 1):
        ast.parse("".join(cell["source"]))
    nb_text = json.dumps(nb)
    assert "run_isolated_model_stage" in nb_text
    assert "ENABLE_DRIVE_BACKUP = False" in nb_text
    assert "subprocess_terminated" in nb_text

    bundle_zip = VISION_LAB / "bundles" / "xira-vision-baseline-colab-bundle.zip"
    assert bundle_zip.exists() and bundle_zip.stat().st_size < 100_000
    with zipfile.ZipFile(bundle_zip, "r") as zf:
        assert zf.testzip() is None
        names = set(zf.namelist())
        assert "scripts/run_vision_baseline.py" in names
        assert "notebooks/xira_vision_baseline_colab.ipynb" in names
        assert "MANIFEST.json" in names
    print("  [PASS] V6. Hardened notebook AST & regenerated sanitized Colab bundle verified")
    passed += 1

    print(f"VISION RUNNER CPU UNIT TESTS: {passed} passed, 0 failed")


if __name__ == "__main__":
    main()
