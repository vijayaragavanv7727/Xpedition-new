# XPEDITION Phase 3A.2 — Sustainable Generative Image Hosting Assessment

> **Constraint:** ₹0 additional expenditure during development and initial launch; no credit cards, no surprise overage billing, no ToS violations, and no heavyweight model execution on the owner's local laptop.  
> **Stage C/D Update:** Stage B Colab T4 empirical measurements (`5083.4 MiB` peak VRAM / `8.06s` warm for SDXL Turbo `512x512`; `7719.4 MiB` / `49.71s` for ControlNet Canny SDXL `768x768`; `2022 MiB` / `6.35–7.99s` for InstructPix2Pix `512x512`; and `-9` subprocess terminations under shared heavy-model runs) confirm that T4-class GPUs with `>=14–16 GB` host RAM are required per isolated model worker. No authorized zero-cost permanent public GPU host exists; production generative inference MUST stay disabled (`XIRA_GENERATIVE_IMAGE_ENABLED=false`).

---

## 1. Hosting Option Comparison

| Hosting Option | Cost / Free Tier Reality (Verified) | Hardware / Capability | Production Eligibility | Key Constraints & Risks |
|---|---|---|---|---|
| **Owner's Windows Laptop (16 GB RAM, Integrated Intel Graphics)** | ₹0 | CPU / iGPU only | **DISQUALIFIED** | Cannot run SDXL/FLUX/ControlNet at interactive latency; downloading 10–25 GB model weights violates workspace policy and degrades dev usability. |
| **Google Colab / Kaggle (T4 16 GB VRAM)** | ₹0 (existing free / included allowance) | NVIDIA Tesla T4 (16 GB VRAM) | **EXPERIMENTATION ONLY (NOT PRODUCTION)** | Ephemeral sessions with idle/time limits; running a permanent public API server violates Colab/Kaggle Terms of Service. Ideal exclusively for Stage B offline benchmarking. |
| **Cloudflare Workers AI** | Free tier: **10,000 Neurons / day** (no surprise overages on free plan; card-free Workers account available) | Hosts `@cf/black-forest-labs/flux-1-schnell` and SDXL variants | **DISABLED BY DEFAULT (Optional Future Small-Quota Sandbox)** | Image diffusion consumes Neurons rapidly (~50–150 images/day ceiling across all users combined); insufficient for unrestricted ChatGPT/Gemini-style usage. Kept disabled under Phase 0/3A.2 zero-external-account-activation policy unless explicitly enabled by owner. |
| **Hugging Face Inference Providers (Serverless)** | Legacy free serverless tier phased out; requires PRO (\$9/mo) or prepaid credits | Managed multi-provider GPU endpoints | **DISQUALIFIED UNDER ₹0 POLICY** | Requires paid subscription or credit balance; violates strict zero-expenditure constraint. |
| **ComfyUI (Self-Hosted GPU Node)** | ₹0 software (requires external GPU hardware) | Full workflow flexibility (SDXL, ControlNet, Inpainting, ESRGAN) | **OPTIONAL / DISABLED (`COMFYUI_ENABLED=false`)** | Architecture preserves modular provider hook if an authorized GPU machine becomes available later, but remains disabled by default. |
| **Dedicated Serverless GPU (Modal, RunPod, Replicate, Cloud GPU)** | Pay-per-second GPU billing (requires payment method) | Production-grade T4/L4/A10G/H100 autoscaling | **FUTURE PAID SCALE PATH ONLY** | Viable only after XPEDITION obtains dedicated funding/budget and owner explicitly authorizes paid infrastructure. |

---

## 2. Strategic Recommendation & Production Posture

1. **Keep Production Generative Image Inference Disabled (`XIRA_GENERATIVE_IMAGE_ENABLED=false`):**  
   No legitimate, ToS-compliant, unlimited zero-cost public GPU hosting provider exists today for multi-user SDXL/FLUX image generation and editing. Pretending otherwise or wiring fragile unofficial tunnels to Colab/Kaggle would break reliability and violate provider policies.
2. **Serve Live Learners at ₹0 via Verified Non-Generative Engines:**  
   XPEDITION already delivers an accurate, rich visual classroom at ₹0 GPU cost through:
   - **13 curated lessons + 10 preserved Neural Networks visuals**
   - **12+ programmatic visual renderers, 19 scientific simulations, and 8 procedural 3D models** (Phase 2D)
   - **Verified live YouTube educational videos, Wikimedia Commons diagrams/GIFs, NASA space imagery, Openverse OER media, and PhET interactive labs** (Phase 3A.1)
3. **Clean Modular Activation Path When Ready:**  
   Because `GenerativeInferenceProvider`, `GenerativeImageJobManager`, `imageSafetyGuard`, `SmartBoardGeneratedImageView`, and Migration `006` are fully built and tested behind `XIRA_GENERATIVE_IMAGE_ENABLED` and `XIRA_GENERATIVE_IMAGE_RELEASE_GATE_PASSED`, plugging in an authorized GPU endpoint later (whether Cloudflare Workers AI bounded free tier with owner approval, an authorized GPU ComfyUI server, or a funded serverless GPU provider) requires **zero UI redesign and zero core architecture rewrite** — only implementing a single `GenerativeInferenceProvider` adapter and passing the Stage B/C quality + multimodal safety gates.
