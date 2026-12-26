# XPEDITION Phase 3A.2 — Generative Image Benchmark Design & Measured Smoke Results

> **Honesty Disclosure:**  
> - **Executed Scope:** Stage B Colab Tesla T4 smoke experiments produced **7 saved records** (**5 genuine generative-model outputs** across 3 pretrained models + **2 conventional CPU Lanczos outputs**).  
> - **Full 75-Task Frozen Benchmark:** **NOT executed** (preserved intact in `xira/vision-lab/benchmarks/frozen_75_tasks.json` for future isolated runs).  
> - **Owner Human-Review Rubric (`1–5` scale):** **PENDING OWNER REVIEW** (blank CSV preserved; zero fabricated scores).  
> - **Archive Verified:** `xira-vision-baseline-results (1).zip` (`1,967,642 bytes`, SHA-256 `900d4065d89ab9b8a2bde4ad0af0eafe2fc6542c4aefaac4e6ef9b5d459d457f`).

---

## 1. Benchmark Architecture (Frozen 75-Task vs. Dev Smoke Split)

| Split File | Purpose | Task Count | Stage B Actual Coverage |
|---|---|---:|---|
| `xira/vision-lab/benchmarks/dev_smoke_tasks.json` | Bounded T4 development smoke | 4 T2I | `2/4` (`dev_01`, `dev_02` on `sdxl-turbo`) |
| `xira/vision-lab/benchmarks/frozen_75_tasks.json` (`xira_vision_frozen_75_v1`) | Independent frozen evaluation | 75 (`40` T2I + `15` Edit + `10` Control + `10` Enhance) | `2/15` Edit (`edit_01..02`), `1/10` Control (`ctrl_01`), `2/10` Conventional Enhance (`enh_01..02`), `0/40` Frozen T2I |

---

## 2. Measured Stage B Tesla T4 Metrics Table

| Model Candidate | Verified HF Revision SHA | Precision / Offload | Resolution | Steps | Completed Tasks | Measured Latency (s) | Peak Allocated VRAM | Outcome / Errors |
|---|---|---|---|---|---|---|---|---|
| `stabilityai/sdxl-turbo` | `71153311d3dbb46851df1931d3ca6e939de83304` | FP16 + CPU offload + VAE tiling | `512x512` | 4 | **2/2** (`dev_01`, `dev_02`) | **35.779s** cold / **8.064s** warm | **5083.4 MiB** | Succeeded (shared subprocess later exited `-9` on SDXL Base) |
| `stabilityai/stable-diffusion-xl-base-1.0` | `462165984030d82259a11f4367a4eed129e94a7b` | FP16 + CPU offload + VAE tiling | `1024x1024` | 25 | **0** | N/A | N/A | Incomplete — shared Stage 6/7 subprocess exited `-9` |
| `black-forest-labs/FLUX.1-schnell` | `169573f54945f633efbe126a40a5676b4228363c` | 4-bit NF4 (unimplemented) | N/A | N/A | **0** | N/A | N/A | Skipped by flag (`RUN_FLUX_NF4_PROBE=False`) |
| `timbrooks/instruct-pix2pix` | `31519b5cb02a7fd89b906d88731cd4d6a7bbf88d` | FP16 + CPU offload | `512x512` | 20 | **2/2** (`edit_01`, `edit_02`) | **7.988s** / **6.353s** | **2022.0 / 2021.8 MiB** | Executed cleanly; visual audit found foreground leakage/bleaching |
| `diffusers/controlnet-canny-sdxl-1.0` | `eb115a19a10d14909256db740ed109532ab1483c` | FP16 + CPU offload + VAE tiling | `768x768` | 20 | **1/2** (`ctrl_01`) | **49.706s** | **7719.4 MiB** | `partial_success_with_subprocess_termination` (exit `-9` before `ctrl_02`) |
| `enhance-lanczos-baseline` (Pillow CPU) | `pillow_deterministic` | CPU interpolation (non-neural) | `256->512` | 1 | **2/2** (`enh_01`, `enh_02`) | **0.0186s** / **0.0178s** | **0.0 MiB** (CPU) | Executed cleanly; Real-ESRGAN NOT executed |
| `xinntao/Real-ESRGAN` | `unexecuted_stage_b` | N/A (unimplemented) | N/A | N/A | **0** | N/A | N/A | Unsupported / not executed |

---

## 3. Visual Audit & Human Review Rubric Status

- **Agent Visual Inspection:** Completed across all 7 exported PNGs + 3 inputs (detailed findings in `docs/PHASE_3A2_ACTUAL_GPU_RESULTS.md`, Section 5).
- **Complete Owner-Review Contact Sheet:** Generated at `xira/vision-lab/outputs/stage_c_audit/stage_c_complete_contact_sheet.png` (`877,112 bytes`).
- **Owner Human-Review Scores (`prompt_adherence`, `visual_quality`, `composition`, `scientific_suitability`, `editing_precision`, `subject_consistency`, `artifact_severity`):** **Blank / Pending owner evaluation** — never fabricated.
- **Release Gate Verdict:** **`HOLD / DISABLED IN PRODUCTION`** (`XIRA_GENERATIVE_IMAGE_ENABLED=false`, `XIRA_GENERATIVE_IMAGE_RELEASE_GATE_PASSED=false`).
