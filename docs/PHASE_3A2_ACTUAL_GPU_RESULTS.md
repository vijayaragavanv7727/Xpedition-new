# XPEDITION Phase 3A.2 — Actual Colab T4 GPU Experimental Results & Visual Audit

> **Status:** Stage C Artifact Verification & Visual Evaluation Complete  
> **Archive Preserved Immutable:** `xira/vision-lab/outputs/xira-vision-baseline-results (1).zip`  
> **Verified Size:** `1,967,642 bytes` (exact match)  
> **Verified SHA-256:** `900d4065d89ab9b8a2bde4ad0af0eafe2fc6542c4aefaac4e6ef9b5d459d457f` (exact match)  
> **ZIP Integrity & Security:** CRC `PASS` across all 16 entries, 0 path traversal attempts, 0 executables, 0 API keys/secrets leaked, 0 missing output files, 11/11 PNGs pass magic-byte + IHDR checks.

---

## 1. Execution Environment & Exact Totals

### Verified Colab Runtime
- **GPU:** NVIDIA Tesla T4 (16 GB VRAM)
- **Software Versions:** Python `3.13.18`, PyTorch `2.14.1+cu130`, Diffusers `0.35.2`, Transformers `4.57.6`, Accelerate `1.5.2`

### Honest Verified Totals (Never Overstated)
- **7** successful saved experiment records in `experiment_metrics.jsonl`
- **5** genuine pretrained generative-model outputs across **3** executed pretrained generative models (`SDXL Turbo`, `InstructPix2Pix`, `ControlNet Canny SDXL`)
- **2** conventional CPU Pillow Lanczos + UnsharpMask interpolation outputs (**NOT** neural super-resolution)
- **Full 75-task benchmark:** **NOT completed** (bounded smoke subset only)
- **Owner human-review scores (`1–5`):** **PENDING OWNER REVIEW** (blank rubric preserved; never fabricated)

---

## 2. Verified Pinned Hugging Face Model Revisions

Captured verbatim from `model_revisions_manifest.json` and `experiment_metrics.jsonl`:

| Model ID | Official Hugging Face Repo | Exact Revision SHA | License | Stage B Execution Outcome |
|---|---|---|---|---|
| `sdxl-turbo` | `stabilityai/sdxl-turbo` | `71153311d3dbb46851df1931d3ca6e939de83304` | Stability AI Community License (`<$1M` annual revenue) | **2/2 smoke tasks succeeded** (`dev_01`, `dev_02`) |
| `sdxl-base-1.0` | `stabilityai/stable-diffusion-xl-base-1.0` | `462165984030d82259a11f4367a4eed129e94a7b` | CreativeML Open RAIL++-M | **Incomplete** (shared Stage 6/7 subprocess exited `-9` after SDXL Turbo) |
| `flux-1-schnell-nf4` | `black-forest-labs/FLUX.1-schnell` | `169573f54945f633efbe126a40a5676b4228363c` | Apache 2.0 | **Skipped by flag** (`RUN_FLUX_NF4_PROBE=False`; NF4 unimplemented) |
| `instruct-pix2pix` | `timbrooks/instruct-pix2pix` | `31519b5cb02a7fd89b906d88731cd4d6a7bbf88d` | MIT (inherits SD 1.5 CreativeML Open RAIL-M) | **2/2 smoke tasks succeeded** (`edit_01`, `edit_02`; `safety_checker=None` in run) |
| `controlnet-canny-sdxl` | `diffusers/controlnet-canny-sdxl-1.0` | `eb115a19a10d14909256db740ed109532ab1483c` | CreativeML Open RAIL++-M | **`partial_success_with_subprocess_termination`** (1/2 saved before exit `-9`) |
| `enhance-lanczos-baseline` | `local_pillow_lanczos_reference` | `pillow_deterministic` | HPND (Pillow) | **2/2 conventional CPU tasks** (Real-ESRGAN NOT executed) |

---

## 3. Reconstructed Per-Record Metrics Table

| Model | Task | Output Type | Resolution | Steps | Seed | Latency (s) | Peak Allocated VRAM | Output PNG SHA-256 (prefix) |
|---|---|---|---|---|---|---|---|---|
| `sdxl-turbo` | `dev_01` | Generative T2I | `512x512` | 4 | 42 | **35.779s** (cold) | **5083.4 MiB** | `510f451ce40a71b6` (`358,536 B`) |
| `sdxl-turbo` | `dev_02` | Generative T2I | `512x512` | 4 | 43 | **8.064s** (warm) | **5083.4 MiB** | `c197aa59dee32429` (`416,619 B`) |
| `instruct-pix2pix` | `edit_01` | Generative Edit | `512x512` | 20 | 2001 | **7.988s** | **2022.0 MiB** | `cb3cc5948b5527d0` (`402,641 B`) |
| `instruct-pix2pix` | `edit_02` | Generative Edit | `512x512` | 20 | 2002 | **6.353s** | **2021.8 MiB** | `d22f1e38c3e69497` (`169,601 B`) |
| `controlnet-canny-sdxl` | `ctrl_01` | Generative Control | `768x768` | 20 | 3001 | **49.706s** | **7719.4 MiB** | `9006139c4ec40031` (`588,563 B`) |
| `enhance-lanczos-baseline` | `enh_01` | Conventional CPU | `256->512` | 1 | 0 | **0.0186s** | `0.0 MiB` (CPU) | `8cad425f4d45008e` (`10,361 B`) |
| `enhance-lanczos-baseline` | `enh_02` | Conventional CPU | `256->512` | 1 | 0 | **0.0178s** | `0.0 MiB` (CPU) | `8cad425f4d45008e` (`10,361 B`) |

---

## 4. Corrected Stage Status Audit (Stage C.3)

- **Stage 6/7 (T2I):** Original subprocess terminated with exit code `-9` after generating `sdxl-turbo::dev_01` and `dev_02`; `sdxl-base-1.0` remained incomplete. A replacement independent SDXL Turbo cell detected the existing verified records and skipped regeneration cleanly.
- **Stage 8 (FLUX.1-schnell NF4):** Explicitly skipped (`RUN_FLUX_NF4_PROBE=False`).
- **Stage 9 (InstructPix2Pix):** Completed `edit_01` and `edit_02`.
- **Stage 10 (ControlNet Canny SDXL):** Terminated with exit code `-9` before `ctrl_02`, **after** `ctrl_01` (`768x768`, `588,563 B`) and its metric record were saved. The manually created `stage10_control_status.json` (which marked `status: "deferred"`) is **preserved unchanged** as historical evidence; derived status in `xira/vision-lab/outputs/stage_c_audit/derived_stage_status.json` is corrected to **`partial_success_with_subprocess_termination`**.
- **Stage 11 (Enhancement):** Executed conventional CPU Pillow Lanczos + UnsharpMask only. **Real-ESRGAN was NOT executed.**
- **Subprocess Termination Cause Honesty:** Memory pressure is a plausible explanation for the `-9` exits, **but** available OOM counters recorded `0` kills and kernel logs were inaccessible. An OOM kill is **NOT** claimed as conclusively proven.

---

## 5. Actual Visual Quality Audit (Agent Direct Pixel Inspection — Owner Review Pending)

Complete side-by-side contact sheet generated at `xira/vision-lab/outputs/stage_c_audit/stage_c_complete_contact_sheet.png` (`877,112 bytes`, all 7 outputs + 2 unique inputs; original overwritten `contact_sheet.png` preserved unchanged).

### A. SDXL Turbo (`dev_01`, `dev_02`)
- **`dev_01` (Solar panel cutaway, dark navy backdrop, no text):**
  - *Strengths:* Strong directional golden sun lighting, clean dark navy backdrop ideal for Smart Board React overlay callouts, **zero garbled embedded text or labels**.
  - *Limitations/Artifacts:* Depicts an exterior angled photovoltaic surface rather than an internal cross-sectional "cutaway" showing silicon layers; minor metallic grid waviness and surface speckling typical of 4-step `512x512` distilled inference.
  - *Educational Suitability:* Usable as an atmospheric conceptual visual when paired with programmatic overlays and explicit disclaimer, not a technical cutaway schematic.
- **`dev_02` (Futuristic robotics workshop with holographic blueprints & warm lighting):**
  - *Strengths:* Cohesive mood, appealing cyan floor grid + warm orange console contrast, believable workshop layout in `8.064s` warm latency.
  - *Limitations/Artifacts:* Close inspection shows softened/amorphous mechanical joints and cable merges on the central robot at `512x512` (4 steps).

### B. InstructPix2Pix (`edit_01`, `edit_02` vs. `inputs/edit_base_512.png`)
- **`edit_01` (*"Replace dark navy background with bright sunlit botanical garden while keeping foreground objects unchanged"*):**
  - *Defects Found:* **Failed instruction adherence and region preservation.** Rendered a flat dark olive-green background and fuzzy green floor with a stray yellow corner flare instead of a botanical garden, AND **leaked green into the red sphere**, violating foreground preservation.
- **`edit_02` (*"Change background to warm wooden library wall with soft focus"*):**
  - *Defects Found:* **Failed instruction adherence and severely degraded foreground objects.** Produced a smooth featureless brown gradient (zero library shelves/wood texture) and **bleached both the red sphere and blue square into flat beige solids**.
- *Assessment:* Global image-to-image editing with InstructPix2Pix on simple geometric inputs is unreliable for strict background replacement; mask-based inpainting (`SDXL Inpainting 0.1`) is required before claiming region-preserving edits.

### C. ControlNet Canny SDXL (`ctrl_01` vs. `inputs/control_ref_512.png`)
- **`ctrl_01` (*"Photorealistic studio photograph of a terracotta clay sphere and brushed sapphire glass cube on walnut wood, preserving exact silhouette"*):**
  - *Strengths:* **Outstanding photorealistic studio lighting, soft contact shadows, walnut plinth texture, and near-exact geometric silhouette & composition preservation** matching `control_ref_512.png`.
  - *Defect Found:* **Classic diffusion attribute-binding swap** — rendered a **glossy sapphire-blue sphere** on the left and a **terracotta/brown wood-like cube** on the right (the exact inverse of the requested sphere/cube materials). Canny edge image was not saved in Stage B (fixed in Stage C.5 runner).

### D. Conventional Lanczos Enhancement (`enh_01`, `enh_02` vs. `inputs/enhance_lowres_256.png`)
- *Defects Found:*
  1. Hardcoded 512px pixel coordinates in Stage B `make_synthetic_edit_base(size=256)` cropped the red sphere half off-frame and pushed the blue cube completely out of frame (fixed in Stage C.5).
  2. Both `enh_01` (`2x`) and `enh_02` (`4x`) produced byte-identical `512x512` outputs (SHA-256 `8cad425f...`) because the Stage B runner hardcoded `512x512` (fixed in Stage C.5).
  3. Visually exhibits magnified blocky stair-stepping along the curved white arc and slight unsharp-mask ringing, confirming conventional interpolation cannot synthesize missing fine detail.
