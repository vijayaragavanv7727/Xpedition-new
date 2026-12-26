# XPEDITION Phase 3A.2 — Generative Image Benchmark Design & Results Report

> **CRITICAL HONESTY DISCLOSURE:**  
> **Real GPU Execution Status: PENDING STAGE B (Owner-Assisted Colab/Kaggle T4 Run).**  
> **Zero GPU inference latency numbers, peak VRAM measurements, image quality scores, or human-review rubric ratings have been fabricated or estimated as results in this report.**  
> This document records the frozen 75-task benchmark specification, dry-run validation results, and the exact reporting tables that will be populated exclusively from real exported Stage B artifacts (`metrics.jsonl`, `summary.json`, contact sheets, and owner human review).

---

## 1. Benchmark Architecture (Frozen vs. Dev Smoke Split)

To prevent overfitting prompt heuristics to evaluation tasks (a key lesson from Phase 2C), Phase 3A.2 enforces a strict split:

| Split File | Purpose | Task Count | Modification Policy |
|---|---|---|---|
| `xira/vision-lab/benchmarks/dev_smoke_tasks.json` | Fast bounded T4 verification & pipeline debugging | **4 tasks** (1 T2I, 1 Edit, 1 Control, 1 Enhance) | Mutable for development smoke tests |
| `xira/vision-lab/benchmarks/frozen_75_tasks.json` | Independent frozen evaluation benchmark (`xira_vision_frozen_75_v1`) | **75 tasks** | **FROZEN** — do not tune prompts against this set |

### Frozen 75-Task Composition
1. **Text-to-Image (`40 tasks`, `t2i_01`..`t2i_40`):**
   - Photorealistic scenes (`5`), Educational concept illustrations (`5`), Scientific concepts (`5`), Cinematic scenes (`5`), Digital artwork (`4`), Product concepts (`4`), Architectural concepts (`4`), Landscapes (`4`), Object studies & original characters (`4`).
   - Deterministic fixed seeds (`1001`..`1040`) for exact reproducibility across models.
2. **Image Editing (`15 tasks`, `edit_01`..`edit_15`):**
   - Background replacement, object addition, object removal, color change, lighting change, style transformation, mask inpainting, and natural-language edits evaluated on synthetic deterministic base images (`make_synthetic_edit_base` & `make_center_mask`) so zero copyrighted third-party photos are bundled.
3. **Reference & Control (`10 tasks`, `ctrl_01`..`ctrl_10`):**
   - Edge/Canny, depth-style structure, composition, and masked spatial layout preservation tasks.
4. **Enhancement & Super-Resolution (`10 tasks`, `enh_01`..`enh_10`):**
   - `2x` / `4x` upscaling (strictly capped `<= 2048px`), compression deblocking, denoising, and sharpening restoration checks.

---

## 2. Dry-Run Local Validation (Stage A — Executed)

Command executed on canonical workspace (`python xira/vision-lab/scripts/run_vision_baseline.py --dry-run`):
- `frozen_total_tasks`: **`75`** (`40` T2I + `15` Edit + `10` Control + `10` Enhance) — **PASSED**
- `dev_smoke_tasks`: **`4`** — **PASSED**
- Notebook Python AST & JSON structure validation (`xira_vision_baseline_colab.ipynb`): **14 stages verified, 0 syntax errors** — **PASSED**
- Bundle builder & SHA-256 verification (`build_colab_bundle.py`): **`16,436 bytes`**, SHA-256 `8e95f2e6d6b8daea48f9d0a9af0321b8fa7ffea7615b83111bf935bdfaca2386`, **0 secrets / 0 model weights** — **PASSED**

---

## 3. GPU Benchmark Metrics Table (PENDING STAGE B EXECUTION)

All fields below remain explicitly **`PENDING_STAGE_B_GPU_RUN`** until real Colab/Kaggle T4 artifacts are imported and checksum-verified in Stage C:

| Model Candidate | Exact HF Revision SHA | Quantization / Precision | Resolution | Steps | Tasks Completed | Mean Latency (s) | Peak VRAM (MiB) | OOM / Failures | Output Verified |
|---|---|---|---|---|---|---|---|---|---|
| `stabilityai/sdxl-turbo` | `PENDING_STAGE_B` | FP16 | `512x512` | 4 | `PENDING` | `PENDING` | `PENDING` | `PENDING` | `PENDING` |
| `stabilityai/stable-diffusion-xl-base-1.0` | `PENDING_STAGE_B` | FP16 + slicing/tiling | `1024x1024` | 25 | `PENDING` | `PENDING` | `PENDING` | `PENDING` | `PENDING` |
| `black-forest-labs/FLUX.1-schnell` | `PENDING_STAGE_B` | 4-bit NF4 (`float16` compute) + seq CPU offload | `512x512` / `1024x1024` | 4 | `PENDING` | `PENDING` | `PENDING` | `PENDING` | `PENDING` |
| `timbrooks/instruct-pix2pix` | `PENDING_STAGE_B` | FP16 | `512x512` | 20 | `PENDING` | `PENDING` | `PENDING` | `PENDING` | `PENDING` |
| `diffusers/stable-diffusion-xl-1.0-inpainting-0.1` | `PENDING_STAGE_B` | FP16 + tiling | `768x768` | 25 | `PENDING` | `PENDING` | `PENDING` | `PENDING` | `PENDING` |
| `diffusers/controlnet-canny-sdxl-1.0` | `PENDING_STAGE_B` | FP16 + CPU offload | `768x768` | 25 | `PENDING` | `PENDING` | `PENDING` | `PENDING` | `PENDING` |
| `xinntao/Real-ESRGAN` | `PENDING_STAGE_B` | FP16 tiled | `512->1024` | 1 | `PENDING` | `PENDING` | `PENDING` | `PENDING` | `PENDING` |

---

## 4. Human Review Rubric (7 Dimensions, 1–5 Scale — PENDING STAGE B/C)

`run_vision_baseline.py` exports a blank CSV (`human_review_rubric_blank.csv`) alongside PNG contact sheets for manual inspection across:
1. `prompt_adherence` (1–5)
2. `visual_quality` (1–5)
3. `composition` (1–5)
4. `scientific_suitability` (1–5)
5. `editing_precision` (1–5)
6. `subject_consistency` (1–5)
7. `artifact_severity` (1–5, where 5 = minimal/no artifacts)

**Release Gate Verdict (Current Stage A):** **`HOLD / DISABLED IN PRODUCTION`** (`XIRA_GENERATIVE_IMAGE_ENABLED=false`, `XIRA_GENERATIVE_IMAGE_RELEASE_GATE_PASSED=false`).
