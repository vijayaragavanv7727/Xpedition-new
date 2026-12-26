# XPEDITION Phase 3A.2 — Stage C.5 Vision Benchmark Runner & Notebook Corrections

> **Scope:** CPU-verified engineering fixes applied to `xira/vision-lab/scripts/run_vision_baseline.py`, `xira/vision-lab/scripts/build_colab_bundle.py`, and regenerated `xira/vision-lab/notebooks/xira_vision_baseline_colab.ipynb` + sanitized bundle.  
> **Note:** No new GPU experiments were executed in Stage C/D. Regenerated bundle is saved for future optional runs only.

---

## 1. Root-Cause Audit & Exact Fixes Implemented (All 12 Weaknesses Resolved)

| # | Weakness Observed in Stage B | Root Cause | Exact Stage C.5 Fix Implemented | CPU Verification |
|---|---|---|---|---|
| 1 | Multiple heavy models in one subprocess | `--stage t2i` loaded `sdxl-turbo` and `sdxl-base-1.0` sequentially inside one Python process, accumulating host RAM before exit `-9` | Replaced multi-model stage dispatch with explicit `--model <id>` CLI and `run_isolated_model_stage(model_id)` notebook helper launching one clean subprocess per model | `test_vision_runner_cpu.py` V6 |
| 2 | Insufficient visibility into model-loading failures | No flush/unbuffered logs and no `try/except` around `from_pretrained()` | Added timestamped `flush=True` logging (`PYTHONUNBUFFERED=1`, `python -u`) and structured `model_load_failed` JSONL logging on load exceptions | `run_vision_baseline.py` |
| 3 | Missing explicit low-memory loading config | `from_pretrained()` omitted `low_cpu_mem_usage=True` | Added `low_cpu_mem_usage=True` + `torch.float16` + `enable_attention_slicing()` + `enable_vae_tiling()` + `enable_model_cpu_offload()` across all diffusion loaders | `test_vision_runner_cpu.py` V5 |
| 4 | Model revision recorded but not passed to `from_pretrained` | `get_hf_revision()` queried `main` dynamically without passing `revision=` | Hard-pinned all 5 Stage B verified Hugging Face SHAs in `PINNED_MODEL_REVISIONS` and passed `revision=revision` (and `revision=ctrl_rev` / `revision=base_rev`) into every `from_pretrained()` call | `test_vision_runner_cpu.py` V1, V5 |
| 5 | Partial stage completion misrepresented | Manual `stage10_control_status.json` marked `deferred` despite 1 saved ControlNet output | Implemented `derive_stage_status()` computing exact states: `success`, `partial_success_with_subprocess_termination`, `partial`, `failed`, `skipped`, `unsupported` | `test_vision_runner_cpu.py` V3 |
| 6 | Subprocess termination not logged as failed attempt | Non-zero / `-9` return codes threw exception without appending JSONL evidence | `run_isolated_model_stage()` appends an explicit `subprocess_terminated` JSONL record with exact `exit_code` and writes `stage_status_<model>.json` | `test_vision_runner_cpu.py` V6 |
| 7 | Contact sheet only showed last stage's images | `build_contact_sheet(all_imgs)` only passed images generated during the final subprocess call (Stage 11 overwrote earlier outputs) | Added `rebuild_complete_contact_sheet(jsonl_path, out_dir)` reading ALL verified PNG outputs across the entire `experiment_metrics.jsonl` + `--rebuild-summary-only` CLI | `run_vision_baseline.py` |
| 8 | Resume logic trusted metrics without verifying PNGs | `load_completed_keys()` only checked `status == "success"` in JSONL | Replaced with `load_verified_completed_keys(jsonl_path, out_dir)` validating file existence, non-empty size, PNG magic bytes `\x89PNG\r\n\x1a\n`, and `IHDR` dimensions `>= 64px` | `test_vision_runner_cpu.py` V2 |
| 9 | `--mode full` ran only a subset of 75 tasks | Hardcoded `[:12]`, `[:5]`, `[:4]` slices inside `main()` | `select_tasks_for_model()` runs all `40 + 15 + 10 + 10 = 75` tasks in `full` mode and reports exact `is_full_frozen_coverage` boolean if `--max-tasks` bounds a run | `test_vision_runner_cpu.py` V4 |
| 10 | FLUX.1-schnell NF4 & Real-ESRGAN listed but unimplemented | Notebook/runner implied support without implemented NF4/ESRGAN code | Marked `implemented: False` in `MODEL_RESOURCE_SPECS` with explicit `unsupported_reason`; running either writes `status: "unsupported"` honestly | `test_vision_runner_cpu.py` V3 |
| 11 | Safety checker disabled in experimental InstructPix2Pix | Passed `safety_checker=None` in Stage B runner | Removed `safety_checker=None`; built-in `safety_checker` stays ENABLED by default and records `safety_checker_enabled: True` & `nsfw_flagged` in JSONL | `test_vision_runner_cpu.py` V5 |
| 12 | Cropped 256px synthetic base & hardcoded 512px Lanczos | Fixed 512px pixel coordinates cropped the 256px input; `enh_02` (`4x`) wrote `512x512` identical to `enh_01` | Scaled `make_synthetic_edit_base()` geometry proportionally with `size`; honored `upscale_4x -> 1024x1024` vs `upscale_2x -> 512x512`; also saved `inputs/control_canny_768.png` for visual audit | `run_vision_baseline.py` |

---

## 2. Regenerated Sanitized Bundle Metadata (For Future Optional GPU Runs Only)

- **Notebook:** `xira/vision-lab/notebooks/xira_vision_baseline_colab.ipynb` (AST-validated across all code cells; `ENABLE_DRIVE_BACKUP = False`)
- **Bundle:** `xira/vision-lab/bundles/xira-vision-baseline-colab-bundle.zip`
- **Size:** `19,718 bytes` (`19.26 KB`, 6 files, 0 secrets, 0 model weights)
- **SHA-256:** `2bdf0c5a7a591516beb5153cce83f7796003aa6f482258634c6fb93e34e818ac`
- **CPU Unit Test Suite:** `python xira/vision-lab/scripts/test_vision_runner_cpu.py` — **6/6 PASSED**.
