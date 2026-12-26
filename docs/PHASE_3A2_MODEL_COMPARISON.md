# XPEDITION Phase 3A.2 — Pretrained Generative Image Model Comparison

> **Research Date:** Phase 3A.2 Stage A  
> **Strategy:** Baseline-First Pretrained Open-Weight Evaluation (No Fine-Tuning / No LoRA Training / No Foundation Training)  
> **Target Experimentation Hardware:** NVIDIA Tesla T4 (16 GB VRAM, Turing SM 7.5 — FP16 Tensor Cores, **no native BF16**) on Google Colab / Kaggle free/existing allowances.  
> **Revision Pinning Policy:** Exact Hugging Face commit SHA revisions are recorded automatically during Stage B GPU execution (`get_hf_revision(repo_id)` in `run_vision_baseline.py`).

---

## 1. Candidate Model Matrix

| Model ID (Catalog) | Official Repository | Role | Params | Verified License | Commercial Use | VRAM (T4 16 GB) | Sys RAM | Download Size | Resolutions | Steps | Quantization / T4 Opts | Expected T4 Speed (Est.) | T4 Fit |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `sdxl-base-1.0` | `stabilityai/stable-diffusion-xl-base-1.0` | Text-to-Image | ~3.5B (2.6B UNet + dual CLIP) | CreativeML Open RAIL++-M | Allowed (ethical use clauses) | 8–12 GB (FP16 + slicing/tiling) | 12–16 GB | ~6.9 GB (`fp16` variant) | `768x768`, `1024x1024`, `768x512`, `512x768`, `1024x576`, `576x1024` | 15–40 (def: 25) | Native FP16 + attention slicing + VAE tiling + CPU offload | ~14–28s @ `1024x1024` | **Primary T4 Baseline** |
| `flux-1-schnell-nf4` | `black-forest-labs/FLUX.1-schnell` | Text-to-Image | 12B rectified flow + T5-XXL | **Apache 2.0** | Allowed | ~12–15 GB (4-bit NF4 + seq offload; ~24 GB full) | 16–24 GB (tight on 12.7 GB Colab CPU RAM) | ~23.8 GB unquantized (~7–10 GB NF4) | `512x512`, `768x768`, `1024x1024`, `1024x576`, `576x1024` | 1–8 (def: 4) | 4-bit NF4 (`bitsandbytes`, `bnb_4bit_compute_dtype=float16`) + sequential CPU offload | ~25–65s @ `512–1024px` | **Conditional (Quantized Stage)** |
| `sdxl-turbo` | `stabilityai/sdxl-turbo` | Text-to-Image (Fast Smoke) | ~3.5B | Stability AI Community License | **Conditional (< \$1M annual revenue)** | 7–10 GB FP16 | 12 GB | ~6.9 GB (`fp16`) | `512x512` (strict native) | 1–4 (def: 4) | Native FP16 + VAE tiling | ~2–5s @ `512x512` | **Fast Smoke Baseline** |
| `sd-1.5-baseline` | `stable-diffusion-v1-5/stable-diffusion-v1-5` | Text-to-Image (Lightweight) | ~0.98B | CreativeML Open RAIL-M | Allowed (ethical use clauses) | 4–6 GB FP16 | 8 GB | ~4.2 GB | `512x512` | 15–40 (def: 25) | Native FP16 + attention slicing | ~4–8s @ `512x512` | **Lightweight Reference** |
| `instruct-pix2pix` | `timbrooks/instruct-pix2pix` | Image Editing (Natural Language) | ~0.98B (SD 1.5 backbone) | MIT (inherits SD 1.5 RAIL-M restrictions) | Allowed (ethical use clauses) | 5–7 GB FP16 | 8–12 GB | ~4.3 GB | `512x512` | 10–35 (def: 20) | Native FP16 + attention slicing | ~5–9s @ `512x512` | **Primary Edit Baseline** |
| `sdxl-inpainting-0.1` | `diffusers/stable-diffusion-xl-1.0-inpainting-0.1` | Image Editing (Mask Inpainting) | ~3.5B | CreativeML Open RAIL++-M | Allowed (ethical use clauses) | 9–13 GB FP16 | 12–16 GB | ~6.9 GB | `768x768`, `1024x1024` | 15–35 (def: 25) | Native FP16 + attention slicing + VAE tiling | ~16–30s @ `1024x1024` | **Mask-Preserving Edit Baseline** |
| `flux-kontext-dev-excluded` | `black-forest-labs/FLUX.1-Kontext-dev` | Image Editing | 12B | **FLUX.1 [dev] Non-Commercial License** | **EXCLUDED (Non-Commercial)** | ~24 GB full (~14–16 GB 4-bit) | 24 GB | ~24 GB | `1024x1024` | 10–28 | 4-bit experimental | N/A | **EXCLUDED (License & VRAM)** |
| `controlnet-canny-sdxl` | `diffusers/controlnet-canny-sdxl-1.0` | Reference & Control (Edge-Guided) | ~1.2B adapter (+ SDXL base) | CreativeML Open RAIL++-M | Allowed (ethical use clauses) | 11–14.5 GB FP16 (with CPU offload) | 12–16 GB | ~2.5 GB adapter | `768x768`, `1024x1024` | 15–35 (def: 25) | FP16 + sequential CPU offload + VAE tiling | ~22–38s @ `1024x1024` | **Control Baseline** |
| `real-esrgan-x2plus` | `xinntao/Real-ESRGAN` | Super-Resolution Enhancement | ~16.7M (RRDBNet) | **BSD 3-Clause** | Allowed | 1–3 GB FP16 (tiled) | 4 GB | ~67 MB | `512->1024/2048` (strict `<= 2048px` cap) | 1 pass | FP16 tiled inference | ~0.8–2.5s | **Enhancement Baseline** |

> **Important Note on Latency Estimates:** The T4 latency figures in the table above are hardware-based pre-execution engineering estimates only. Actual measured latency, peak VRAM (`torch.cuda.max_memory_allocated`), success/OOM rates, and qualitative visual review scores will be captured in Stage B and documented in `docs/PHASE_3A2_BENCHMARK_REPORT.md` only after real T4 execution.

---

## 2. Explicit Model Exclusions & Rationale

1. **`black-forest-labs/FLUX.1-Kontext-dev` — EXCLUDED:** Governed by the FLUX.1 [dev] Non-Commercial License, prohibiting commercial/production deployment without a paid commercial license, and requires ~24 GB unquantized VRAM / 24 GB system RAM. Excluded in `PHASE_3A2_MODEL_CATALOG` (`commercialUsePolicy: 'excluded_non_commercial'`) and automatically filtered out by `DisabledProductionGenerativeProvider.getSupportedModels()`.
2. **Unquantized `FLUX.1-schnell` FP16/BF16 — EXCLUDED FOR T4:** 12B transformer + T5-XXL exceeds 16 GB VRAM when unquantized, and T4 Turing lacks native BF16 hardware support. Only evaluated in **4-bit NF4 (`float16` compute dtype) + sequential CPU offload** mode, with explicit OOM handling if Colab CPU RAM (~12.7 GB) is exceeded.
3. **Multi-Model Co-Residency — EXCLUDED:** Never load two diffusion pipelines concurrently on T4. `run_vision_baseline.py` enforces strict sequential loading with `del pipe; gc.collect(); torch.cuda.empty_cache(); torch.cuda.ipc_collect()` between every model stage.

---

## 3. Safety & Scientific Accuracy Limitations Across All Diffusion Models

- **Embedded Text & Equations:** Even top open-weight diffusion models distort chemical equations, mathematical axes, and small scientific labels. XIRA Prompt Intelligence strips embedded text requests in educational mode and overlays deterministic React/SVG callouts instead.
- **Anatomical & Exact Quantitative Fidelity:** Diffusion models must not be used for human anatomy diagrams, mathematical function plots, circuit schematics with exact values, or curated Neural Networks step visuals. These remain strictly routed to Phase 2D deterministic renderers and Phase 3A.1 verified scientific media.
- **Super-Resolution Hallucination:** Real-ESRGAN synthesizes plausible high-frequency texture rather than recovering ground-truth original pixels; every enhanced output must carry an explicit `methodDisclosure`.
- **Edit Leakage:** Global image-to-image editors (`InstructPix2Pix`) can slightly alter unedited background details; strict region preservation requires mask-based inpainting (`SDXL Inpainting 0.1`) with explicit disclosure.
