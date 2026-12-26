# XPEDITION Phase 3A.2 — Pretrained Generative Image Model Comparison (Stage C Updated)

> **Status:** Updated with verified Stage B Colab Tesla T4 measurements, exact Hugging Face commit SHAs, visual quality audit findings, and provisional development baseline selections.  
> **Strategy:** Baseline-First Pretrained Open-Weight Evaluation (Zero fine-tuning / zero LoRA training / zero foundation training).  
> **Attribution:** XIRA does not train or own any model below; XIRA owns its orchestration, prompt intelligence, routing, safety, and classroom verification architecture.

---

## 1. Updated Candidate Model Matrix (With Real Stage B T4 Measurements)

| Model ID | Official Repo | Verified HF Revision SHA | Role | License & Commercial Policy | Measured T4 Peak VRAM | Measured T4 Latency | Stage B/C Verification State |
|---|---|---|---|---|---|---|---|
| `sdxl-turbo` | `stabilityai/sdxl-turbo` | `71153311d3dbb46851df1931d3ca6e939de83304` | Text-to-Image (**Provisional Dev Baseline**) | Stability AI Community License (**Conditional `< $1M` annual revenue**) | **5083.4 MiB** (`512x512`, FP16) | **35.779s** cold (`dev_01`) / **8.064s** warm (`dev_02`) | `smoke_verified_provisional` (2/2 tasks) |
| `sdxl-base-1.0` | `stabilityai/stable-diffusion-xl-base-1.0` | `462165984030d82259a11f4367a4eed129e94a7b` | Text-to-Image (`1024x1024`) | CreativeML Open RAIL++-M (Allowed) | Not captured | Not captured (subprocess exited `-9` in shared Stage 6/7) | `incomplete_subprocess_terminated` |
| `flux-1-schnell-nf4` | `black-forest-labs/FLUX.1-schnell` | `169573f54945f633efbe126a40a5676b4228363c` | Text-to-Image (12B) | **Apache 2.0** (Allowed) | Not executed | Not executed (`RUN_FLUX_NF4_PROBE=False`; NF4 unimplemented) | `skipped_or_unimplemented` |
| `instruct-pix2pix` | `timbrooks/instruct-pix2pix` | `31519b5cb02a7fd89b906d88731cd4d6a7bbf88d` | Image Editing (**Provisional Dev Baseline — Quality Caveats**) | MIT (inherits SD 1.5 CreativeML Open RAIL-M) | **2022.0 / 2021.8 MiB** (`512x512`, FP16) | **7.988s** (`edit_01`) / **6.353s** (`edit_02`) | `smoke_verified_provisional` (visual leakage/bleaching observed) |
| `controlnet-canny-sdxl` | `diffusers/controlnet-canny-sdxl-1.0` | `eb115a19a10d14909256db740ed109532ab1483c` | Reference Control (**Experimental — Partial**) | CreativeML Open RAIL++-M (Allowed) | **7719.4 MiB** (`768x768`, FP16) | **49.706s** (`ctrl_01`; exited `-9` before `ctrl_02`) | `partial_success_with_subprocess_termination` (1/2 tasks; attr swap observed) |
| `enhance-lanczos-baseline` | `local_pillow_lanczos_reference` | `pillow_deterministic` | Enhancement (**Provisional Conventional CPU Baseline**) | HPND (Pillow) (Allowed) | **0.0 MiB** (CPU) | **0.0186s** (`enh_01`) / **0.0178s** (`enh_02`) | `conventional_cpu_verified` (NOT neural SR) |
| `real-esrgan-x2plus` | `xinntao/Real-ESRGAN` | `unexecuted_stage_b` | Neural Super-Resolution | **BSD 3-Clause** (Allowed) | Not executed | Not executed (unimplemented in runner) | `skipped_or_unimplemented` |
| `sdxl-inpainting-0.1` | `diffusers/stable-diffusion-xl-1.0-inpainting-0.1` | `unexecuted_stage_b` | Mask Inpainting | CreativeML Open RAIL++-M (Allowed) | Not executed | Not executed | `skipped_or_unimplemented` |
| `sd-1.5-baseline` | `stable-diffusion-v1-5/stable-diffusion-v1-5` | `unexecuted_stage_b` | Lightweight T2I | CreativeML Open RAIL-M (Allowed) | Not executed | Not executed | `skipped_or_unimplemented` |
| `flux-kontext-dev-excluded` | `black-forest-labs/FLUX.1-Kontext-dev` | `excluded_non_commercial` | Image Editing | **FLUX.1 [dev] Non-Commercial License** (**EXCLUDED**) | N/A | N/A | `excluded_license_or_vram` |

---

## 2. Provisional Development Baseline Selections (Stage C.6)

| XIRA Capability | Provisional Dev Baseline | Rationale & Caveats |
|---|---|---|
| **XIRA Imagine** | `sdxl-turbo` (`512x512`) | Fastest verified T4 model (`8.064s` warm, `5083.4 MiB` VRAM), clean dark-backdrop output with zero text corruption; provisional pending `SDXL Base 1.0` `1024x1024` isolated benchmark, owner review, and `<$1M` license awareness. |
| **XIRA Edit** | `instruct-pix2pix` (`512x512`) | Executed reliably (`6.35–7.99s`, `2022 MiB`), but direct visual audit exposed foreground color leakage/bleaching on synthetic inputs and Stage B disabled `safety_checker` (re-enabled in Stage C.5). Mask-based `SDXL Inpainting` needed for strict region preservation. |
| **XIRA Control** | `controlnet-canny-sdxl` (`768x768`, experimental partial) | Strongest photorealistic visual quality and exact silhouette matching (`ctrl_01`), but `49.7s` latency, `7719.4 MiB` peak VRAM, sphere/cube material swap, and `-9` exit before `ctrl_02`. |
| **XIRA Enhance** | `enhance-lanczos-baseline` (CPU conventional) | Only verified enhancement baseline (`~0.018s` CPU); strictly labeled conventional interpolation, **never** neural super-resolution. `Real-ESRGAN` remains unsupported/unexecuted. |
