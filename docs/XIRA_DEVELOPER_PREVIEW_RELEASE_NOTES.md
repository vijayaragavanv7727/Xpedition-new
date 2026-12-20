# XIRA AI v0.1 Developer Preview — Release Notes

**Product:** XIRA AI — Multimodal Educational Intelligence  
**Version:** `0.1.0-preview` (`API v1`)  
**Release Classification:** **Developer Preview**  
**Date:** 2026-12-20

---

## Highlights

- **Independent Product Architecture (`lib/xira/`):** XIRA AI is extracted into a modular, versioned educational intelligence foundation powering XPEDITION while exposing clean interfaces for external apps (`Powered by XIRA AI`).
- **XIRA Vision:** Intelligent typed visual planner covering arbitrary educational concepts, enhanced interactive/animated/accessible 12-renderer `ProgrammaticVisualStage` (Play/Pause walkthrough, `prefers-reduced-motion`, component focus), SSRF-safe open-licensed Wikimedia Commons OER image retrieval (CC0 / Public Domain / CC BY / CC BY-SA with mandatory attribution), visual quality validator, visual asset cache with curated overwrite protection, and honest optional ComfyUI/FLUX adapter interfaces (`FLUX.1-schnell` Apache 2.0 vs excluded non-commercial `FLUX.1-dev`).
- **XIRA Knowledge (Educational RAG):** Public OER-only ingestion (blocks private student records), overlapping chunking with SHA-256 dedup, BM25 lexical retrieval + pluggable embedding interface, prompt-injection boundary wrapping, and server-allowlist citation validation.
- **XIRA Reason:** Zero-`eval`, zero-code-execution deterministic calculator for arithmetic, linear & quadratic equations, symbolic polynomial derivatives, matrix multiplication, and physics/ML/CS formulas.
- **XIRA Voice, Memory & Adaptive:** Visual-synchronized Buddy narration plans (Browser Web Speech API default, Sarvam disabled), strict `(userId, conceptSlug)` lesson-isolated working memory, and Phase 3 adaptive scaffolding interfaces.
- **XIRA v1 API (`/api/xira/v1/[capability]`):** Authenticated, rate-limited, body-limited, version-headed REST API supporting 11 capabilities.
- **XIRA Model Lab (`xira/model-lab/`):** Isolated Python pipeline with 34 manually authored, CC0-1.0, concept-disjoint verified seed records across 10 domains & 13 task types, provenance manifest, validator, QLoRA script (`Qwen/Qwen2.5-1.5B-Instruct` Apache 2.0), Colab/Kaggle T4 notebook, and held-out deterministic evaluator.

## Honest Scope & Non-Claims
- XIRA AI v0.1 is **Developer Preview**, not a foundation model trained from scratch.
- GPU QLoRA fine-tuning of the experimental SLM adapter has **not** yet been executed on this CPU-only laptop; runtime inference defaults to Groq Free Tier → Gemini Free Tier with deterministic XIRA Reason verification.
- Zero paid APIs or billing accounts were enabled (`PAID_AI_ENABLED=false`, `SARVAM_TTS_ENABLED=false`).
