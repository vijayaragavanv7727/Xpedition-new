# XPEDITION Phase 3A.2 — Stage B Owner-Assisted GPU Execution Guide (Colab / Kaggle T4)

> **Purpose:** Execute real GPU baseline image generation, quantization, editing, control, and super-resolution benchmarks on an NVIDIA Tesla T4 (16 GB VRAM) at **₹0 additional expenditure** using existing free/included Google Colab or Kaggle GPU quota.  
> **Hardware Constraint:** Never run diffusion models on the owner's 16 GB RAM integrated-GPU Windows laptop.  
> **ToS Compliance:** Colab and Kaggle are used strictly for temporary offline experimentation — **never** as a permanent public inference server.

---

## 1. Verified Upload Artifacts (Sanitized — Zero Secrets, Zero Weights)

| Artifact | Exact Local Path | Verified Size | Verified SHA-256 |
|---|---|---|---|
| **Colab Notebook** | `C:\Users\VIJAYA RAGAVAN\Desktop\xpedition\XPEDITION\Production\xira\vision-lab\notebooks\xira_vision_baseline_colab.ipynb` | 14-stage notebook | AST-validated locally |
| **Sanitized Bundle ZIP** | `C:\Users\VIJAYA RAGAVAN\Desktop\xpedition\XPEDITION\Production\xira\vision-lab\bundles\xira-vision-baseline-colab-bundle.zip` | **16,436 bytes (16.05 KB)** | `8e95f2e6d6b8daea48f9d0a9af0321b8fa7ffea7615b83111bf935bdfaca2386` |

### Bundle Contents Verification (6 Files Only)
- `requirements-colab-t4.txt`
- `scripts/run_vision_baseline.py`
- `benchmarks/frozen_75_tasks.json` (75 frozen evaluation prompts across 4 task suites)
- `benchmarks/dev_smoke_tasks.json` (4 fast bounded smoke tasks)
- `notebooks/xira_vision_baseline_colab.ipynb`
- `BUNDLE_MANIFEST.json` (internal per-file SHA-256 manifest)

Excluded by design: `.env.local`, API keys, Supabase credentials, Git history, SLM archives, and large pretrained model weights.

---

## 2. Recommended Runtime & Expected Resource Consumption

- **Runtime:** Google Colab **T4 GPU** (`Runtime -> Change runtime type -> T4 GPU`) or Kaggle **GPU T4 x1**.
- **Default Execution Mode (`RUN_MODE = "smoke"`):**
  - Runs bounded verification across SDXL Turbo (`512x512`), SDXL Base 1.0 (`1024x1024`), optional 4-bit NF4 FLUX.1-schnell (`512x512`), InstructPix2Pix (`512x512`), SDXL Mask Inpainting (`768x768`), ControlNet Canny SDXL (`768x768`), and Real-ESRGAN/super-resolution enhancement.
  - **Estimated Runtime:** ~12–20 minutes on a single T4 session (well within standard free Colab/Kaggle session limits).
  - **Disk Usage:** Models download into `/content/hf_cache` sequentially; Stage 10+ cleans GPU VRAM between stages. Ensure >= 35 GB free ephemeral Colab disk if enabling FLUX.1-schnell NF4 (Stage 6 is safely skipped or catches OOM without aborting earlier stages).
- **Optional Expanded Mode (`RUN_MODE = "full"`):**
  - Runs the full frozen 75-task benchmark (`40 T2I + 15 Edit + 10 Control + 10 Enhance`). Because JSONL checkpointing saves after every image, interrupted sessions resume cleanly from the last completed `run_key`.
  - **Estimated Runtime:** ~45–65 minutes across 1–2 T4 sessions.
- **Google Drive Backup:** Disabled by default (`ENABLE_DRIVE_BACKUP = False`). Only set to `True` if you explicitly want automatic backup to your Google Drive.

---

## 3. Step-by-Step Execution Instructions (14 Notebook Stages)

1. Open [Google Colab](https://colab.research.google.com/) (or Kaggle Notebooks).
2. Click **File -> Upload notebook** and select:
   `C:\Users\VIJAYA RAGAVAN\Desktop\xpedition\XPEDITION\Production\xira\vision-lab\notebooks\xira_vision_baseline_colab.ipynb`
3. Select **Runtime -> Change runtime type -> T4 GPU -> Save**.
4. Run **Stage 1 (Runtime & GPU Verification)** — confirms `NVIDIA Tesla T4`, CUDA version, and PyTorch availability.
5. Run **Stage 2 (Disk & RAM Check)** — logs available `/content` disk space and CPU RAM (alerts if RAM < 14 GB before attempting 4-bit FLUX.1-schnell).
6. Run **Stage 3 (Upload & Extract Sanitized Bundle)** — when prompted by the file picker, upload:
   `xira-vision-baseline-colab-bundle.zip` (`16,436 bytes`).
   Verify the printed SHA-256 matches `8e95f2e6d6b8daea48f9d0a9af0321b8fa7ffea7615b83111bf935bdfaca2386`.
7. Run **Stage 4 (Install Verified Dependencies)** — installs pinned `diffusers`, `transformers`, `accelerate`, `safetensors`, `bitsandbytes`, `opencv-python-headless`, `pillow`, and `huggingface_hub`.
8. Run **Stage 5 (Text-to-Image Baseline Benchmark)** — executes `SDXL Turbo` (`512x512`) and `SDXL Base 1.0` (`1024x1024`) sequentially with attention slicing, VAE tiling, and explicit VRAM cleanup.
9. Run **Stage 6 (Quantized T4 Comparison — FLUX.1-schnell 4-bit NF4)** — tests 4-bit NF4 (`float16` compute dtype) + sequential CPU offload. If Colab CPU RAM (~12.7 GB) or disk is tight, OOM is logged cleanly into `metrics.jsonl` without failing the notebook.
10. Run **Stage 7 (Image Editing Baseline)** — executes `InstructPix2Pix` and `SDXL 1.0 Mask Inpainting` on synthetic deterministic test images (zero copyrighted external photos).
11. Run **Stage 8 (Reference & Control Baseline)** — executes `ControlNet Canny SDXL 1.0` on deterministic edge maps.
12. Run **Stage 9 (Enhancement & Super-Resolution Baseline)** — executes super-resolution upscaling (`512px -> 1024px`) with strict `<= 2048px` output cap and latency/VRAM logging.
13. Run **Stage 10–12 (Metrics Summary, Contact Sheets & Blank Human-Review Rubric)** — generates:
    - `metrics.jsonl` (per-image latency, peak VRAM MiB, HF repo SHA, license, seed, status/errors)
    - `summary.json` (aggregated hardware & stage report)
    - `contact_sheets/*.png` (visual side-by-side grids for human review)
    - `human_review_rubric_blank.csv` (blank 1–5 scoring sheet across 7 dimensions — never auto-filled)
14. Run **Stage 13–14 (Safe Archive Export & Download)** — bundles outputs into `xira-vision-baseline-results.zip` with SHA-256 checksum and triggers browser download.

---

## 4. Returning Artifacts for Stage C Audit

After downloading `xira-vision-baseline-results.zip`, place it locally at:
`C:\Users\VIJAYA RAGAVAN\Desktop\xpedition\XPEDITION\Production\xira\vision-lab\outputs\xira-vision-baseline-results.zip`
(which is gitignored so large images/archives never enter Git commits) and notify the agent to execute **Stage C — Artifact Verification, Honest Benchmark Reporting & Release Gate Evaluation**.
