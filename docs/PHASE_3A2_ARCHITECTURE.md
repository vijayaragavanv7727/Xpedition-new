# XPEDITION Phase 3A.2 — XIRA Vision Advanced Generative Image Intelligence Architecture

> **Status:** Stage C & D Complete (Engineering-Complete with Documented Experimental Limitations)  
> **Branch:** `phase-3a2/generative-image-intelligence` | **Starting Checkpoint:** `f52c230` (`phase-3a1/intelligent-multimedia-retrieval`)  
> **Production Policy:** `XIRA_GENERATIVE_IMAGE_ENABLED=false` and `XIRA_GENERATIVE_IMAGE_RELEASE_GATE_PASSED=false` remain strictly enforced. Stage B Colab T4 smoke inference demonstrated 5 generative outputs (3 models) + 2 conventional Lanczos outputs; production hosting and full 75-task/safety gates remain unsatisfied.

---

## 1. Architectural Purpose & Baseline-First Strategy

Phase 3A.2 extends XIRA Vision from verified educational multimedia retrieval (Phase 3A.1) and deterministic scientific rendering (Phase 2D) into a complete **11-module visual intelligence architecture** capable of supporting generative image creation (`XIRA Imagine`), natural-language & mask editing (`XIRA Edit`), reference-guided conditioning (`XIRA Control`), super-resolution & restoration (`XIRA Enhance`), and provenance/safety verification (`XIRA Vision Verify`).

Guided directly by the Phase 2C XIRA SLM regression audit (where fine-tuned v0.1 and v0.2 LoRA adapters underperformed frozen `Qwen2.5-1.5B-Instruct` by `-6.7pp` and `-21.4pp` respectively):
- **Pretrained weights remain immutable** (`baseline-first strategy`).
- **Zero foundation training or LoRA fine-tuning** is performed in Phase 3A.2.
- **No model weights** are downloaded onto the owner's 16 GB RAM integrated-GPU Windows laptop.
- **Generative diffusion complements — never replaces** — XPEDITION's deterministic math graphs, interactive physics/CS simulations, procedural 3D models, curated Neural Networks artwork, or verified online educational media (YouTube, Wikimedia Commons, NASA, Openverse, PhET).

---

## 2. Unified 11-Module XIRA Vision Routing Architecture

Implemented in `lib/xira/vision/generative/visionRouter.ts` (`routeXiraVisionRequest`), building directly on Phase 3A.1 `classifyMultimediaIntent` (`lib/xira/vision/multimedia/multimediaRouter.ts`):

| Module | Subsystem | Primary Responsibility | GPU Cost |
|---|---|---|---|
| **XIRA Vision Search** | Phase 3A.1 | Verified educational photos/diagrams (Wikimedia, NASA, Openverse) | ₹0 |
| **XIRA Vision Video** | Phase 3A.1 | Verified embeddable educational & lab experiment videos (YouTube Data API v3) | ₹0 |
| **XIRA Vision Motion** | Phase 3A.1 | Scientific animated GIFs & motion visuals (Wikimedia) | ₹0 |
| **XIRA Vision Diagram** | Phase 2D | Deterministic SVG/Canvas math graphs, charts, confusion matrices, curated NN visuals | ₹0 |
| **XIRA Vision Simulate** | Phase 2D | 19 interactive Physics/CS/Chemistry/Biology/Engineering simulations | ₹0 |
| **XIRA Vision 3D** | Phase 2D | 8 procedural Three.js / WebGL 3D scenes with automatic WebGL context-loss fallback | ₹0 |
| **XIRA Imagine** | Phase 3A.2 | Original educational concept illustrations & general text-to-image generation | Remote GPU (Gated) |
| **XIRA Edit** | Phase 3A.2 | Natural-language editing, image-to-image, mask inpainting, outpainting | Remote GPU (Gated) |
| **XIRA Control** | Phase 3A.2 | Edge/depth/pose/composition/style reference-guided generation (ControlNet) | Remote GPU (Gated) |
| **XIRA Enhance** | Phase 3A.2 | Tiled super-resolution (`2x`/`4x`, capped `<= 2048px`), denoise, deblock, sharpen | Remote GPU (Gated) |
| **XIRA Vision Verify** | Phase 3A.2 | Lexical safety filter, binary magic-byte inspection, decompression-bomb guard, EXIF stripping, SSRF guard, provenance disclosure | ₹0 (Server CPU) |

### Deterministic-First Routing Invariants
1. **Exact Mathematics (`deterministicMathRequired`)**: Always routed to `xira_vision_diagram` (`shouldInvokeGpuGenerative = false`). Diffusion models are never invoked to plot equations, derivatives, confusion matrices, or statistical distributions.
2. **Curated Lessons & Verified Human Anatomy**: Neural Networks (`forward propagation`, `activation function`, `backpropagation`) and human anatomy (`human heart`, `blood circulation`, `brain anatomy`, `skeleton`) are routed strictly to preserved curated visuals or verified scientific media (`shouldInvokeGpuGenerative = false`).
3. **Interactive Simulations**: Physics/algorithmic mechanisms (e.g., projectile motion, sorting algorithms, wave interference) prefer `xira_vision_simulate` + `xira_vision_video` unless the user explicitly asks for an original illustration.
4. **Original Creative & User-Upload Tasks**: Requests with `wantsOriginalGeneration`, imaginative/creative scenes, uploaded image edits, reference-guided conditioning, or upscaling route to `xira_imagine` / `xira_edit` / `xira_control` / `xira_enhance`, returning an honest `disabled`/`unavailable` status + deterministic fallback suggestion whenever no verified GPU inference endpoint is active.

---

## 3. Core Phase 3A.2 TypeScript Modules

| File | Responsibility |
|---|---|
| `lib/xira/vision/generative/generativeTypes.ts` | Strongly typed contracts for all 9 candidate models (`PHASE_3A2_MODEL_CATALOG`), 7 bounded resolution presets (`512x512` to `1024x1024`), Imagine/Edit/Control/Enhance requests, `GeneratedImageArtifact` (`isAiGenerated: true`, `methodDisclosure`, `educationalDisclaimer`, `programmaticCallouts`), and explicit `GenerativeProviderState` enum (`disabled`, `unconfigured`, `unavailable`, `experimental`, `verified`, `quota_exhausted`). |
| `lib/xira/vision/generative/imageSafetyGuard.ts` | Lexical safety checks (CSAM, NCII/deepfakes, biometric/ID forgery, self-harm/gore, `<script>`/code execution injection), binary magic-byte validator (`PNG`/`JPEG`/`WebP` only — rejects renamed `.svg`/HTML payloads), raw binary header dimension parser (PNG `IHDR`, JPEG `SOF`, WebP `VP8`/`VP8L`/`VP8X`) blocking decompression bombs (`> 4096px`, `> 16 MP`, or `> 8 MB`), JPEG `APP1`/`COM` EXIF GPS stripper, and SSRF URL validator. |
| `lib/xira/vision/generative/promptIntelligence.ts` | Zero-extra-LLM-cost deterministic prompt planner preserving `originalPrompt` and `enhancedPrompt` side by side, extracting user-protected constraints (`keep ...`, `preserve ...`, `without ...`), grounding educational prompts in verified lesson facts, enforcing `strictly no embedded text, no numbers, no formulas, no labels` in educational mode (so deterministic SVG overlays remain legible), and flagging exact mathematical prompts for deterministic renderers. |
| `lib/xira/vision/generative/visionRouter.ts` | Unified 11-module XIRA Vision Router integrating Phase 2D, Phase 3A.1, and Phase 3A.2. |
| `lib/xira/vision/generative/inferenceProviderRegistry.ts` | Modular `GenerativeInferenceProvider` interface + `DisabledProductionGenerativeProvider` default gate. Guarantees stock, Wikimedia, or placeholder images are **never** returned masquerading as AI-generated images. |
| `lib/xira/vision/generative/imageJobManager.ts` | `GenerativeImageJobManager` providing unique `imgjob_*` IDs, `(userId, idempotencyKey)` deduplication, bounded concurrency (`maxConcurrent = 2`), per-user daily cap (`15/day`), timeout & cancellation handling, strict **private vs. public cache separation**, and short-lived (`<= 15 min`) user-scoped temporary upload tokens (`tmp_upload_*`) with cross-user access rejection and expiry purge. |
| `lib/xira/vision/generative/exportedArtifactRegistry.ts` | Stage D.1 immutable research artifact metadata registry preserving exact Stage B archive SHA-256 (`900d4065d89a...`), per-file SHA-256s, latencies, peak VRAMs, and honest separation between 5 generative outputs and 2 conventional Lanczos outputs. Explicitly returns `null` for arbitrary user prompts and NEVER simulates a live inference provider. |

---

## 4. API Integration (`XIRA v1`)

Extended `app/api/xira/v1/[capability]/route.ts` and `lib/xira/types.ts` with the authenticated capability **`vision-gen`** (reusing existing Phase 0–3 auth, input validation, and per-learner rate-limiting middleware):

- `action: "status"` — Returns current provider state, disabled flags (`PAID_AI_ENABLED`, `COMFYUI_ENABLED`, `XIRA_GENERATIVE_IMAGE_ENABLED`), and supported capabilities.
- `action: "models"` — Returns the candidate model catalog with verified licenses, commercial-use policies, and T4 hardware metadata.
- `action: "route"` — Evaluates the unified 11-module router without invoking GPU compute.
- `action: "prompt_plan"` — Runs deterministic prompt structuring and safety validation.
- `action: "imagine"` / `"edit"` — Submits an idempotent job via `defaultGenerativeImageJobManager`, enforcing safety, upload ownership, and returning honest `provider_unavailable` when disabled.
- `action: "job_status"` / `"cancel_job"` — Strictly scoped to the authenticated `userId`.

---

## 5. Smart Board Integration (Zero UI/UX Redesign)

To strictly preserve XPEDITION's existing classroom layout, Buddy robot, Smart Board shell, XIRA panel, bottom controls, and COC World theme:
- **Zero edits** were made to `SmartBoard.tsx`, `app/learn/`, `app/world/`, `app/page.tsx`, or any global styling/theme files.
- `components/classroom/visuals/SmartBoardGeneratedImageView.tsx` was added as a **lazy-loaded** component (`React.lazy` + `Suspense`) rendered exclusively inside `ProgrammaticVisualStage.tsx` when a visual spec contains `generatedImage` or `generativeStatus`.
- Displays:
  - Explicit **`AI-Generated Visual`** provenance badge, model ID, license, resolution, seed, and method/educational disclaimer.
  - Programmatic React callout overlay pins (`programmaticCallouts`) rendered cleanly above text-free illustrations.
  - Honest disabled/unavailable state panel (`AI Visual Unavailable`) with a one-click **`Return to Deterministic Visual`** button that never blocks lesson progress.
  - Automatic `onError` image fallback into deterministic visuals on broken URLs.

---

## 6. Database Schema & RLS Security (Migration `006`)

Added strictly additive migration `supabase/migrations/20261226_006_phase3a2_generative_image_jobs.sql` (and rollback `supabase/rollback_phase3a2_generative.sql`) — **NOT applied to live Supabase**, verified locally on real Docker PostgreSQL 16:

1. `public.xira_generative_image_jobs` — Per-user private job ledger with `UNIQUE (user_id, idempotency_key)`, strict `user_id = auth.uid()` SELECT-only RLS (blocking direct client INSERT/UPDATE/DELETE tampering), and validated `SECURITY DEFINER` RPC `xp_cancel_generative_image_job_v1(p_job_id)` with `search_path = public, pg_temp` and `REVOKE ALL FROM PUBLIC, anon`.
2. `public.xira_private_image_uploads` — Short-lived private upload metadata enforcing `CHECK (expires_at <= created_at + INTERVAL '15 minutes')`, `size_bytes <= 8388608`, `width/height BETWEEN 32 AND 4096`, and owner-only SELECT (unexpired) & DELETE RLS.
3. `public.xira_public_generated_visuals` — Strictly public educational generated cache (never stores private user prompts) enforcing HTTPS-only non-private-IP SSRF URL CHECK, `CHECK (is_ai_generated = TRUE)`, non-empty `educational_disclaimer`, and authenticated-only unexpired SELECT RLS (`anon` sees `0` rows).

---

## 7. Security & Honest Limitations

- **Automated Safety Limitation:** Deterministic lexical filters block obvious harmful categories and script/injection payloads at zero cost, but live production generative deployment additionally requires a multimodal image-output safety classifier (e.g., CLIP/SigLIP NSFW & policy classifier) on the inference backend before returning generated pixels.
- **No Fake Progress:** Until Stage B real GPU experiments finish and a sustainable hosting option is authorized, `XIRA_GENERATIVE_IMAGE_ENABLED` remains `false`.
