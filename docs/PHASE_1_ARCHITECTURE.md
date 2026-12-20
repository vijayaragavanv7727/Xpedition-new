# XPEDITION — Phase 1 Architecture: Autonomous Universal Lesson Generation Engine

**Branch:** `phase-1/universal-lesson-engine`  
**Base Checkpoint:** `ccb11a6` (Phase 0 Migration & Security Stabilization)  
**Canonical Workspace:** `C:\Users\VIJAYA RAGAVAN\Desktop\xpedition\XPEDITION\Production`  
**Target Supabase Reference:** `trkiwjifuaaeitvyxwpb`  
**Cost Policy:** Strict zero-additional-cost (`PAID_AI_ENABLED=false`, `SARVAM_TTS_ENABLED=false`)

---

## 1. Architectural Overview

Phase 1 transforms XPEDITION from a manually authored classroom into a **universal adaptive learning platform** while keeping all 13 curated lessons (including all 10 original Neural Networks reference visuals) as zero-AI-cost first-class citizens and preserving XPEDITION's futuristic Smart Board, Buddy, and XIRA UI without redesign.

```
Student Concept Query (/learn or /class?concept=...)
  │
  ▼
1. Input Validation & Concept Understanding (lib/lessonEngine/conceptUnderstanding.ts)
   ├─ Reject abusive / prompt-injection / empty queries
   ├─ Detect genuine ambiguity ("mercury", "java", "python", "trees", "cell", "matrix", "induction")
   │    └─► Return interactive Clarification Picker (never silently guess)
   ├─ Normalize case, typos (Levenshtein), abbreviations (AI/ML/OOP/OS/DBMS/QC) & difficulty
   └─ Adaptive step count by complexity (5–11+ steps; never hardcoded to 10)
  │
  ▼
2. Curated First-Class Lookup (lib/concepts/lessonResolver.ts)
   └─► Match found? Load curated lesson synchronously (0 AI calls, contentOrigin='curated')
  │
  ▼
3. Shared Cache & Alias Lookup (lib/lessonEngine/lessonRepository.ts)
   ├─ Resolve concept_aliases → canonical concept_slug
   └─► Versioned cache hit (slug + difficulty + language + schema v1.0.0)? Load instantly (0 AI calls)
  │
  ▼
4. Single-Flight Request Deduplication
   ├─ In-process Map + DB partial unique index (idx_lesson_gen_runs_active_dedup)
   └─ Concurrent identical requests await the same generation run
  │
  ▼
5. Staged Serverless-Safe Generation Pipeline (lib/lessonEngine/generationPipeline.ts)
   ├─ Stage: understanding  → durable run row created
   ├─ Stage: curriculum     → Free Grounding (SourceRegistry + Wikipedia REST Summary) + Pass 1 Blueprint
   ├─ Stage: lesson_content → Pass 2 Batched Step Generation (3 steps/batch for Groq 8k TPM safety)
   ├─ Stage: visuals        → Structured VisualSpec validation (12 programmatic kinds + safe fallback)
   ├─ Stage: buddy          → Spoken narration scripts bundled with steps (0 extra AI calls)
   ├─ Stage: assessments    → Strict schema validation + max 1 targeted repair + resource derivation
   └─ Stage: ready          → Atomic Supabase upsert via SECURITY DEFINER RPC (never overwrites curated)
  │
  ▼
6. Unified Classroom Runtime (components/classroom/ClassRoute.tsx → ClassroomLayout.tsx)
   ├─ Smart Board: <ProgrammaticVisualStage key={step.id} /> for generated lessons; curated renderers intact
   ├─ Buddy: Browser Web Speech API (Play/Pause/Resume/Stop, auto-cancel on step change, safe fallback)
   ├─ XIRA: Step-grounded contextual prompt + shared non-PII quick-action cache (xira_explanation_cache)
   └─ Resources: Revision notes, definitions, formulas, flashcards, MCQs, short-answer worked solutions
```

---

## 2. Reused vs. New Modules

### 2.1 Existing Systems Extended & Reused
- **Curated Lesson Resolver:** `lib/concepts/lessonResolver.ts`, `lib/concepts/canonicalRegistry.ts`, `lib/classroom/neuralNetworkLesson.ts` (all 13 curated lessons and 10 Neural Networks images remain untouched first-class content).
- **Security & Auth Guards:** `lib/security/serverAuth.ts` (`requireServerAuth`), `lib/security/rateLimiter.ts` (`enforceRateLimits`), `lib/security/requestGuard.ts` (`readJsonBodyWithLimit`), `lib/security/piiScrubber.ts` (`scrubPii`, `wrapUntrustedInput`, `UNTRUSTED_INPUT_SECURITY_RULE`).
- **Source Discovery:** `lib/sources/sourceRegistry.ts`, `lib/sources/sourceDiscovery.ts`.
- **Classroom Runtime & Shell:** `components/classroom/ClassroomLayout.tsx`, `components/classroom/SmartBoard.tsx`, `components/classroom/BuddyTeacherStage.tsx`, `components/classroom/ClassroomXiraAssistant.tsx`, `components/classroom/ClassRoute.tsx`, `lib/classroom/classRuntime.ts`.
- **XIRA Chat API:** `app/api/chat/route.ts` (upgraded to accept full active-step context and use `xira_explanation_cache` for non-PII quick actions).

### 2.2 New Phase 1 Modules Created
| Module | Responsibility |
|---|---|
| `lib/ai/orchestrator.ts` | Unified zero-cost AI provider abstraction (`Groq` primary → `Gemini Free Tier` fallback), health checks, configurable models, timeouts, bounded retries + exponential backoff, 429 rate-limit detection, circuit breaker, single-flight dedup, daily request/token quota caps, PII scrubbing, Gemini 2.5 `thinkingBudget: 0` fast JSON mode. |
| `lib/lessonEngine/conceptUnderstanding.ts` | Query validation, prompt-injection & abuse filtering, typo tolerance, abbreviation expansion, ambiguity clarification options, curated match detection, and complexity-driven step count estimation. |
| `lib/lessonEngine/lessonSchema.ts` | Canonical `UniversalLessonV1` TypeScript schema, strict runtime validator (XSS/SQL/shell scan, MCQ integrity check, server-allowlist citation filter), automatic resource derivation, and lossless `toClassroomLesson()` adapter. |
| `lib/lessonEngine/sourceGrounding.ts` | Zero-cost source grounding combining `SourceRegistry`, `SourceDiscovery`, and Wikipedia REST Summary API (3.5s timeout, polite `User-Agent`) to produce server-verified URL allowlists. |
| `lib/lessonEngine/lessonRepository.ts` | Durable Supabase persistence & caching layer (`concepts`, `concept_aliases`, `generated_lesson_versions`, `lesson_generation_runs`, `learner_lesson_progress`, `xira_explanation_cache`) with bounded in-memory fallback when local DB credentials are absent. |
| `lib/lessonEngine/generationPipeline.ts` | Serverless-safe staged pipeline (`understanding` → `curriculum` → `lesson_content` → `visuals` → `buddy` → `assessments` → `ready`) with 3-step batching, single-flight dedup, and 1 bounded non-truncating repair pass. |
| `lib/visualEngine/types.ts` | Strongly typed discriminated union for 12 programmatic educational visual kinds. |
| `lib/visualEngine/visualSpecValidator.ts` | Runtime structural & mathematical validator + XSS guard + `buildSafeFallbackVisualSpec()`. |
| `lib/visualEngine/visualRegistry.ts` | Extensible `VisualProviderRegistry` interface prepared for Phase 2 hybrid providers (Wikimedia Commons / optional ComfyUI) without modifying classroom components. |
| `components/classroom/visuals/ProgrammaticVisualStage.tsx` | Safe, accessible, responsive React + SVG + CSS + KaTeX renderer for all 12 visual kinds matching XPEDITION's Smart Board aesthetic. |
| `lib/audio/buddySpeechController.ts` | Browser Web Speech API narration controller (`play`, `pause`, `resume`, `stop`, voice availability detection, language mapping, automatic step-change cancellation, safe non-browser degradation). |
| `app/api/classroom/generate/route.ts` | Hardened `POST /api/classroom/generate` route (auth, rate limit, body limit, fail-closed `503` without Supabase). |
| `app/api/classroom/generate/[runId]/route.ts` | Hardened `GET /api/classroom/generate/[runId]` status/recovery polling route scoped to the authenticated learner. |
| `app/api/classroom/progress/route.ts` | Hardened `GET/POST /api/classroom/progress` route reading/writing private `learner_lesson_progress` rows. |
| `supabase/migrations/20261220_002_phase1_universal_lessons.sql` | Additive PostgreSQL/Supabase migration creating 6 normalized tables, indexes, partial dedup index, strict RLS policies, and `SECURITY DEFINER` RPCs. |

---

## 3. Programmatic Educational Visual Engine (12 Renderers)

No arbitrary AI-generated JavaScript, raw HTML, or inline `<script>` is ever executed. Instead, the pipeline produces a strict JSON `ProgrammaticVisualSpec`, validated by `validateVisualSpec()` and rendered through pure React/SVG/KaTeX components in `ProgrammaticVisualStage.tsx`:

1. `flowchart` — Directed nodes and labeled edges (horizontal or vertical layout)
2. `process_diagram` — Sequential or cyclic multi-stage mechanism with formula callouts
3. `hierarchy` — Parent-child taxonomy/tree breakdown
4. `timeline` — Chronological milestone cards and progression axis
5. `comparison` — Structured side-by-side multi-dimension comparison table
6. `math_graph` — Validated SVG Cartesian coordinate plot with finite-number range checks, curve paths, annotations, and KaTeX equation display
7. `network_diagram` — Multi-layer node-link topology diagram
8. `decision_tree` — Branching yes/no outcome tree
9. `data_structure` — Array, stack, queue, linked list, tree, or hash table cell view with highlights and pointers
10. `layered_architecture` — Stacked system architecture layers with component chips
11. `labeled_component` — Interactive callout pins on scientific/engineering diagrams (`cell`, `system_box`, `circuit`, `organ`, `wave`, `atom`, `generic`)
12. `step_transformation` — Explicit `before → operation → after` transformation cards

Unsupported or malformed visual payloads safely degrade to a validated `process_diagram` synthesized from the step's verified theory and worked example — never a broken visual or random unrelated image.

---

## 4. Database Persistence, Caching & RLS Architecture

Migration: `supabase/migrations/20261220_002_phase1_universal_lessons.sql` (strictly additive — zero destructive drops or edits to existing tables).

| Table | Visibility / Ownership | Purpose |
|---|---|---|
| `concepts` | Shared read (authenticated); write via `SECURITY DEFINER` RPC only | Canonical concept registry (`origin` = `'curated'` \| `'generated'`), subject, domain, complexity score. |
| `concept_aliases` | Shared read (authenticated); write via RPC only | Maps alternate phrasings/abbreviations/typos to canonical `concept_slug`. |
| `generated_lesson_versions` | Shared read (`status = 'ready'` for authenticated); write via RPC only | Versioned validated `UniversalLessonV1` JSON payload, `cache_key`, provider usage metadata, schema version. |
| `lesson_generation_runs` | Private to `auth.uid() = user_id` | Durable stage tracking (`understanding`..`ready`/`failed`), partial state for recovery, partial unique index `idx_lesson_gen_runs_active_dedup` preventing simultaneous duplicate runs for the same `cache_key`. |
| `learner_lesson_progress` | Private to `auth.uid() = user_id` | Per-learner active step, completed step IDs, check results, notes, and completion state — completely decoupled from shared educational content. |
| `xira_explanation_cache` | Shared read (authenticated); write via RPC only | Caches reusable non-PII XIRA quick-action explanations (`why`, `simpler`, `example`, `hint`, `deeper`) keyed by `(concept_slug, step_id, action_type, language)` to minimize repeated AI calls. |

**Curated Protection Guarantee:** `xp_upsert_generated_lesson(...)` explicitly checks `concepts.origin` and refuses to overwrite any row where `origin = 'curated'`.

---

## 5. Free-Tier Sustainability & Zero-Cost Controls

- **Provider Priority:** Groq free tier (`GROQ_MODEL`, default chain `openai/gpt-oss-120b` → `openai/gpt-oss-20b` → `groq/compound`) first; Gemini free tier (`GEMINI_MODEL`, default chain `gemini-2.5-flash` with `thinkingBudget: 0` → `gemini-2.0-flash`) second.
- **Paid Killswitch:** `PAID_AI_ENABLED=false` (hard default) blocks all paid adapters (`OpenAI`, paid TTS). `SARVAM_TTS_ENABLED=false` keeps Sarvam disabled unless explicitly opted in.
- **Per-Day Quota Guardrails:** Configurable `AI_DAILY_REQUEST_LIMIT` (default `500`) and `AI_DAILY_TOKEN_LIMIT` (default `450000`) enforced inside `AiOrchestrator` before outbound HTTP calls.
- **Groq 8k TPM Protection:** Curriculum blueprint runs in Pass 1 (~1.5k tokens); lesson steps run in compact 3-step batches (~1.8k tokens/batch) so outputs fit without truncation and stay within Groq's free-tier TPM sliding window.
- **Deduplication & Shared Reuse:** Curated concepts use `0` AI calls; cached generated concepts use `0` AI calls across all authorized learners; concurrent requests share 1 in-flight run; Buddy scripts, notes, definitions, flashcards, and MCQs are derived from the single validated lesson without separate per-toolbar AI calls.
