# XPEDITION — Phase 2D Technical Plan: XIRA Vision

**Date:** 2026-12-21  
**Scope:** Concise technical blueprint for Phase 2D (NOT executed during Phase 2C; ₹0 additional expenditure policy preserved).

---

## 1. Strict Capability Separation

Phase 2D preserves clear architectural boundaries so each visual modality is used only where it is scientifically accurate:

| Subsystem | Role | Allowed Output Types | Never Used For |
|---|---|---|---|
| **XIRA SLM (Language & Visual Planning)** | Concept understanding, pedagogy, and emitting validated JSON `VisualPlan` specifications | Structured JSON plans (`kind`, `requiredLabels`, `prompt`) | Rendering raw HTML/JS or inventing scientific measurements |
| **Programmatic Renderers (12 Existing SVG/React/KaTeX Engines)** | Primary high-accuracy educational visuals | Mathematical graphs, algorithms, flowcharts, trees, circuits, layered architectures, interactive simulations | Photorealistic scenes |
| **Wikimedia Commons OER Retriever** | Real-world photography & peer-reviewed open diagrams | CC0 / CC-BY / CC-BY-SA / Public Domain educational assets with mandatory attribution | Copyrighted/NC media |
| **XIRA Vision (Phase 2D Raster Illustrations)** | Clean **text-free** conceptual illustrations paired with deterministic React/SVG label overlays | Biological cross-sections, physical scene metaphors, historical/geographical illustrations | Mathematical plots, formulas, or AI-rendered text labels |

---

## 2. Lightweight Model & T4 Compatibility Evaluation

| Model Candidate | License & Commercial Terms | Colab Free T4 (15.6 GB VRAM) Compatibility | Phase 2D Assessment |
|---|---|---|---|
| **SD 1.5 / Open-Licensed Educational LoRA** | CreativeML Open RAIL-M (verify specific checkpoint derivatives) | **Fits easily** (~4–6 GB VRAM for LoRA training at 512×512 with fp16 + xformers/SDPA) | **Lowest-risk T4 LoRA experiment** for clean vector-style textbook illustrations |
| **SDXL 1.0 Base (`stabilityai/stable-diffusion-xl-base-1.0`)** | CreativeML Open RAIL++-M | Tight (~11–14 GB VRAM with 8-bit AdamW + gradient checkpointing + 768/1024px) | Higher visual fidelity; feasible for inference/LoRA on T4 with strict memory tuning |
| **`black-forest-labs/FLUX.1-schnell`** | **Apache 2.0** (commercial-friendly weights) | Inference fits in 4-bit NF4 (~9–11 GB VRAM); LoRA training on 15 GB T4 is tight/slow | **Preferred Apache 2.0 inference candidate** for zero-text illustrations |
| **`black-forest-labs/FLUX.1-dev`** | Non-commercial weight license | Same VRAM constraints | **Excluded** from commercial/production routing by existing `XIRA_IMAGE_MODEL_POLICIES` |

---

## 3. Educational Image Dataset Licensing & Deterministic Overlay Pipeline

1. **Strict Licensing Gate:** Any Phase 2D image LoRA dataset must contain ONLY `CC0`, `Public Domain`, `CC-BY` (with attribution ledger), or originally authored XPEDITION illustrations — zero scraped copyrighted textbooks, zero watermarked stock images, and zero non-commercial (`NC`) assets.
2. **No-Text Illustration + Deterministic Overlay Rule:**
   - Reuse `buildEducationalImagePrompt()` in `lib/xira/vision/imageGenAdapter.ts`, which explicitly instructs *"strictly NO text, NO letters, NO numbers, NO watermarks"*.
   - Render all scientific callouts, axes, units, and bilingual labels deterministically via React/SVG overlays anchored to validated `VisualPlan` coordinates — eliminating AI spelling errors and hallucinated anatomical labels.
3. **Storage & Caching Safeguards:**
   - Store validated generated illustrations in Supabase Storage (within free-tier limits, WebP/AVIF ≤ 400 KB) keyed by canonical `(concept_slug, step_id, visual_plan_hash)` via `xp_upsert_xira_visual_asset`, preserving curated asset overwrite protection (all 10 Neural Networks visuals remain immutable).
4. **Deferred Execution:** Do not initiate image-model training until Phase 2C's `XIRA-SLM-0.2` Colab T4 experiment is completed and evaluated.
