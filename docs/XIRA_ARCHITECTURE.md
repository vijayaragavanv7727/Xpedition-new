# XIRA AI — Architecture Reference (v0.1 Developer Preview)

**Product Identity:** XIRA AI — Multimodal Educational Intelligence  
**Version:** `0.1.0-preview` (`X-XIRA-API-Version: v1`)  
**Release Classification:** **Developer Preview** (not a foundation model trained from scratch; not yet a fine-tuned production SLM)  
**First Application Powered by XIRA:** XPEDITION (`https://xpedition-new.vercel.app`)

---

## 1. Product Boundaries & Attribution

XIRA AI v0.1 Developer Preview cleanly separates:
1. **Proprietary XPEDITION / XIRA Application Intelligence (`lib/xira/`):** capability routing, educational visual planning, 12 deterministic programmatic visual renderers, SSRF-safe OER media validation, BM25 educational RAG, deterministic safe math/calculus/matrix verification, lesson-isolated working memory, visual-synchronized narration planning, and adaptive scaffolding interfaces.
2. **Third-Party Free-Tier Inference Providers (`lib/ai/orchestrator.ts`):** Groq Free Tier (primary) and Google Gemini Free Tier (fallback, `thinkingBudget: 0`), protected by `PAID_AI_ENABLED=false`, daily request/token caps, circuit breakers, and PII scrubbing.
3. **Optional Open-Weight SLM Adapter (`xira/model-lab/` + `lib/xira/slmAdapter.ts`):** Base model `Qwen/Qwen2.5-1.5B-Instruct` (**Apache 2.0**), currently `pipeline_ready_untrained`, cleanly pluggable via `XIRA_SLM_ENABLED=true` + `XIRA_SLM_ENDPOINT`.

---

## 2. Logical Subsystem Map

| Subsystem | Source Module(s) | Responsibility |
|---|---|---|
| **XIRA Core** | `lib/xira/core.ts`, `lib/xira/types.ts`, `lib/xira/modelRegistry.ts`, `lib/xira/slmAdapter.ts` | Unified facade, capability-based routing (`lightweight` / `standard` / `deep` / `deterministic`), model registry, optional SLM adapter, graceful degradation. |
| **XIRA Learn** | `lib/lessonEngine/conceptUnderstanding.ts`, `generationPipeline.ts`, `lessonSchema.ts`, `lessonRepository.ts` | Concept normalization, ambiguity picker, curated 0-AI preservation, staged 3-step batched generation, strict validation & resource derivation. |
| **XIRA Vision** | `lib/xira/vision/visualPlanner.ts`, `wikimediaProvider.ts`, `imageGenAdapter.ts`, `visualOrchestrator.ts`, `components/classroom/visuals/ProgrammaticVisualStage.tsx` | Typed `VisualPlan`, 12 enhanced React/SVG/KaTeX renderers (walkthrough Play/Pause, reduced-motion, component focus), SSRF-safe CC/PD Wikimedia Commons retrieval, honest optional ComfyUI/FLUX adapter, visual quality audit & caching. |
| **XIRA Knowledge** | `lib/xira/knowledge/ragEngine.ts`, `lib/lessonEngine/sourceGrounding.ts`, `lib/intelligence/sources/sourceDiscovery.ts` | Public OER-only ingestion (rejects private student data), overlapping sentence chunking, SHA-256 deduplication, BM25 lexical retrieval + pluggable embedding interface, prompt-injection boundary wrapping, citation allowlist validation. |
| **XIRA Reason** | `lib/xira/reason/mathEngine.ts` | Zero-`eval`, zero-code-execution recursive-descent arithmetic, linear/quadratic equation solver, symbolic polynomial derivative, matrix multiplication verifier, and physics/ML/CS formula verifier. |
| **XIRA Voice** | `lib/xira/voice.ts`, `lib/audio/buddySpeechController.ts` | Visual-synchronized Buddy narration cue planner for zero-cost Browser Web Speech API (`SARVAM_TTS_ENABLED=false`). |
| **XIRA Memory** | `lib/xira/memory.ts` | Bounded, PII-scrubbed working context strictly isolated per `(userId, conceptSlug)` so lessons never leak into each other. |
| **XIRA Adaptive** | `lib/xira/adaptive.ts` | Non-intrusive Phase 3 personalization foundation (difficulty/depth scaffolding from accuracy & misconception signals, decoupled from shared caches). |
| **XIRA API** | `app/api/xira/v1/[capability]/route.ts` | Reusable versioned REST interface (`status`, `models`, `chat`, `explain`, `curriculum`, `lesson`, `visual-plan`, `knowledge`, `assessment`, `narration`, `reason`). |
| **XIRA Model Lab** | `xira/model-lab/` | Isolated Python dataset builder, validator, QLoRA training script, Colab/Kaggle T4 notebook, and held-out deterministic evaluator. |

---

## 3. Intelligent Visual Selection Priority

1. **Curated Assets (`curated_assets`):** All 10 original Neural Networks visuals + 12 authored classroom visuals are protected from overwrite at both cache and database RPC layers.
2. **Validated Cache (`xira_visual_assets`):** SHA-256 content-hashed reusable visual plans/specs.
3. **Programmatic SVG/KaTeX (`programmatic_svg`):** Deterministic, accessible, responsive diagrams for STEM accuracy.
4. **Licensed OER Reference (`wikimedia_commons`):** Optional toggleable photo/diagram from `commons.wikimedia.org` / `upload.wikimedia.org` ONLY with verified CC0 / Public Domain / CC BY / CC BY-SA license and full attribution.
5. **Optional AI Image Generation (`optional_comfyui_flux`):** Disabled by default (`COMFYUI_ENABLED=false`, `PAID_AI_ENABLED=false`); `FLUX.1-dev` excluded due to non-commercial weight license; `FLUX.1-schnell` (Apache 2.0) supported only via explicitly configured external ComfyUI host.
6. **Safe Explanatory Fallback (`safe_fallback`):** Guaranteed valid `process_diagram` synthesized from verified step theory.
