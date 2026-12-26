# XPEDITION Phase 3A.2 — Final Capability Matrix & Production Release Gates

> **Engineering Verdict:** **Phase 3A.2 Engineering-Complete with Documented Experimental Limitations**  
> **Production Generative Inference Verdict:** **HOLD / DISABLED (`XIRA_GENERATIVE_IMAGE_ENABLED=false`, `XIRA_GENERATIVE_IMAGE_RELEASE_GATE_PASSED=false`)**  
> **Ownership Disclosure:** XIRA did **NOT** train or own the underlying pretrained diffusion models (`SDXL Turbo`, `SDXL Base 1.0`, `InstructPix2Pix`, `ControlNet Canny SDXL`). XIRA's proprietary contribution is its 11-module visual orchestration, prompt intelligence, deterministic-first educational routing, binary/EXIF/SSRF safety architecture, job & privacy isolation, and Smart Board provenance integration. No ChatGPT/Gemini image quality parity is claimed.

---

## 1. Separate Capability Lifecycle Matrix (Stage D.2)

Enforced programmatically in `lib/xira/vision/generative/generativeTypes.ts` (`XIRA_VISION_CAPABILITY_GATES`) and exposed via `DisabledProductionGenerativeProvider` / `/api/xira/v1/vision-gen`:

| Capability | Provisional Dev Baseline | Infra Implemented | Actual Inference Demonstrated | Visual Quality Evaluated (Agent) | Owner Human Review | Experimental Capability | Production Verified | Unsupported / Unavailable |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| **Non-Generative XIRA Vision** (Phase 2D Math/Sim/3D + Phase 3A.1 YouTube/Wikimedia/NASA/Openverse) | Existing verified renderers & live OER/YouTube providers | **YES** | **YES** | **YES** | **YES** | No | **YES** | No |
| **XIRA Imagine (T2I)** | `sdxl-turbo` (`71153311d3db`, `512x512`) | **YES** | **YES** (2 smoke tasks) | **YES** | Pending | **YES** | **NO** | No |
| **XIRA Edit** | `instruct-pix2pix` (`31519b5cb02a`, `512x512`) | **YES** | **YES** (2 smoke tasks) | **YES** (defects found) | Pending | **YES** | **NO** | No |
| **XIRA Control** | `controlnet-canny-sdxl` (`eb115a19a10d`, `768x768`, partial) | **YES** | **YES** (1/2 partial) | **YES** (attr swap found) | Pending | **YES** | **NO** | No |
| **XIRA Enhance (Conventional)** | `enhance-lanczos-baseline` (Pillow CPU) | **YES** | **YES** (CPU only) | **YES** | Pending | **YES** | **NO** | No |
| **XIRA Enhance (Neural SR)** | None (`Real-ESRGAN` not implemented/executed) | **NO** | **NO** | **NO** | Pending | **NO** | **NO** | **YES** |
| **FLUX.1-schnell 4-bit NF4** | None (skipped / unimplemented in T4 runner) | **NO** | **NO** | **NO** | Pending | **NO** | **NO** | **YES** |

---

## 2. Explicit Production Release Blockers (Why Generative Stays Disabled)

1. **No Sustainable Zero-Cost Production GPU Host:** Google Colab and Kaggle are temporary experimentation environments only (never authorized permanent public inference servers). Hugging Face Inference Providers require paid PRO/credits. Cloudflare Workers AI free tier (10,000 Neurons/day) remains disabled by default under zero-external-account-activation policy.
2. **Incomplete Benchmark Coverage:** Only 5 generative outputs across 3 models + 2 conventional Lanczos outputs were executed in Stage B smoke testing; the frozen 75-task benchmark and `SDXL Base 1.0` (`1024x1024`) were not completed.
3. **Observed Visual Quality Caveats:**
   - `InstructPix2Pix` leaked background color into foreground objects (`edit_01`) and bleached foreground colors (`edit_02`); mask-based inpainting (`SDXL Inpainting 0.1`) is required for strict unedited-region preservation.
   - `ControlNet Canny SDXL` preserved geometry well but swapped sphere/cube materials (`ctrl_01`) and exited `-9` before `ctrl_02`.
   - `SDXL Turbo` is natively capped at `512x512` and produced an exterior solar panel view rather than an internal cutaway.
4. **Safety & Licensing Gates:**
   - Live user-facing diffusion requires a multimodal image-output safety classifier alongside XPEDITION's lexical/binary/EXIF guards.
   - `SDXL Turbo` is governed by the Stability AI Community License (`<$1M` annual revenue threshold for free commercial use).
   - `FLUX.1-Kontext-dev` remains permanently excluded (`Non-Commercial License`).
5. **Pending Owner Human Review:** Owner 1–5 rubric ratings on `stage_c_complete_contact_sheet.png` have not yet been filled (never fabricated).

---

## 3. Preserved Feature Flags (Strictly Unchanged)

- `PAID_AI_ENABLED=false`
- `SARVAM_TTS_ENABLED=false`
- `COMFYUI_ENABLED=false`
- `XIRA_SLM_ENABLED=false`
- `XIRA_SLM_RELEASE_GATE_PASSED=false`
- `XIRA_GENERATIVE_IMAGE_ENABLED=false`
- `XIRA_GENERATIVE_IMAGE_RELEASE_GATE_PASSED=false`
