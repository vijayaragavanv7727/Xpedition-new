# XPEDITION Phase 3A.1 — XIRA Vision Universal Multimedia Retrieval Architecture

- **Date:** 2026-12-26
- **Branch:** `phase-3a1/intelligent-multimedia-retrieval` (from Phase 3 checkpoint `d73c37c`)
- **Scope:** Universal educational multimedia intent routing, multi-provider retrieval, transparent 12-signal ranking, quota-aware metadata caching, Smart Board playback (inside `ProgrammaticVisualStage`), Buddy audio coordination, Phase 3 adaptive mastery integration, and future Phase 3A.2 generative image interface readiness.

---

## 1. End-to-End Pipeline

```mermaid
flowchart TD
  A["Student Concept Request"] --> B["XIRA Core (lib/xira/core.ts)"]
  B --> C["Concept Understanding + Phase 3 Adaptive Context (server-side, zero PII)"]
  C --> D["Multimedia Intent Router (multimediaRouter.ts)"]
  D --> E["PII-Free Semantic Query Planner (queryPlanner.ts)"]
  E --> F["Quota-Aware Cache + Coalescer + Circuit Breaker (quotaCache.ts)"]
  F --> G["Multi-Provider Router (providers.ts)"]
  G --> G1["Provider A: Wikimedia Commons (Images, SVG, GIF, WebM/OGV)"]
  G --> G2["Provider B: YouTube Official Data API v3 (Optional / Fixture)"]
  G --> G3["Provider C: NASA Image & Video Library (Live No-Key)"]
  G --> G4["Provider D: Openverse API (Live Open-Licensed)"]
  G --> G5["Provider E: Curated OER (PhET, OpenStax, MIT OCW)"]
  G --> G6["Provider F: XPEDITION Deterministic Visual Engine"]
  G1 & G2 & G3 & G4 & G5 & G6 --> H["12-Signal Transparent Relevance Ranker & Safety Filter (relevanceRanker.ts)"]
  H --> I["Step-Level Deduplicated Orchestrator (multimediaOrchestrator.ts)"]
  I --> J["ProgrammaticVisualStage -> Lazy SmartBoardMultimediaView"]
  J --> K["Buddy Speech Controller Audio Coordination (buddySpeechController.ts)"]
```

---

## 2. Core Modules

| Module | File | Responsibility |
|---|---|---|
| Schema & Phase 3A.2 Interface | `lib/xira/vision/multimedia/multimediaTypes.ts` | Strongly typed `MultimediaResourceV1` (24 metadata fields; explicit `'unknown'`/`null` for unverified fields) and disabled `GenerativeImageProviderV2` interface for Phase 3A.2. |
| Security & SSRF Guard | `lib/xira/vision/multimedia/securityUrlGuard.ts` | HTTPS-only enforcement, private/loopback/metadata IP blocking, provider host allowlists, `isAuthorizedEmbedUrl` (`youtube-nocookie.com/embed/{id}`, `phet.colorado.edu/sims/html/...`), manual redirect checking, and 2 MB JSON cap. |
| Intent Classifier & Adaptive Router | `lib/xira/vision/multimedia/multimediaRouter.ts` | Classifies motion, real-world experiment, deterministic math, 3D geometry, space/history/CS/abstract intent for English and Tamil concepts, incorporating Phase 3 mastery state & active misconceptions. |
| Query Planner | `lib/xira/vision/multimedia/queryPlanner.ts` | Deterministic, bounded (1–3 queries/step), PII-scrubbed query generation with Tamil-to-English scientific mapping and synonym expansion (zero extra LLM calls). |
| Provider Adapters (A–F) | `lib/xira/vision/multimedia/providers.ts` | Wikimedia Commons extended, optional YouTube Data API v3 + fixture helper, NASA Library with third-party credit detection, Openverse CC0/PDM/BY/BY-SA, curated PhET/OpenStax/MIT OCW, and XPEDITION deterministic engine. |
| Relevance & Quality Ranker | `lib/xira/vision/multimedia/relevanceRanker.ts` | 12 weighted educational signals, clickbait/stock/unsafe/wrong-subject rejection rules, explainable `selectionReasonCodes`, explicit `metadataRelevanceOnly` honesty flag. |
| Quota Cache & Circuit Breaker | `lib/xira/vision/multimedia/quotaCache.ts` | Public-only shared metadata cache, provider-specific TTLs (YouTube ≤ 6h, Wikimedia/NASA 24h, Openverse 12h), negative caching, concurrent request coalescing, daily quota caps, circuit breaker (3 failures), stale-on-error recovery. |
| Step/Lesson Orchestrator | `lib/xira/vision/multimedia/multimediaOrchestrator.ts` | Step-level multimedia selection with cross-step URL deduplication and guaranteed deterministic fallback. |
| Smart Board Playback | `components/classroom/visuals/SmartBoardMultimediaView.tsx` | Lazy-loaded (`next/dynamic`) inside `ProgrammaticVisualStage.tsx` only; click-to-play official YouTube IFrame & PhET embeds, HTML5 video controls/speed/replay, reduced-motion GIF pause, error fallback, mandatory attribution bar. |
| Buddy Coordination | `lib/audio/buddySpeechController.ts` | Event-driven `xpedition:multimedia-playback-state` pausing Buddy narration when audio-bearing media starts and resuming only when appropriate on `ended`. |
| API & Persistence | `app/api/xira/v1/[capability]/route.ts`, `supabase/migrations/20261226_005_phase3a1_multimedia_cache.sql` | Authenticated `POST /api/xira/v1/multimedia` and additive Migration `005` (`xira_multimedia_resources` + `xira_multimedia_provider_quota` + `xp_upsert_multimedia_resource_v1` RPC). |

---

## 3. Privacy, Cache Isolation & Phase 3 Adaptive Integration

- **Strict Cache Separation:** `MultimediaQuotaCache` and `public.xira_multimedia_resources` are keyed strictly by public `(provider, normalized_query)` / `resource_id` — NEVER by `userId` or private student profile data.
- **Zero PII in External Requests:** `planStepMultimediaQueries` runs `scrubPii()` and strips email addresses, `user_*` tokens, and `student id` markers before any external request.
- **Adaptive Personalization Without Contamination:** `XiraCoreEngine.resolveStepMultimedia()` reads the authenticated learner's Phase 3 `ConceptMasteryRecord` and active misconceptions strictly server-side to guide intent ranking (`mastered` skips redundant introductory videos; active misconceptions prioritize alternative interactive/diagrammatic visuals; watching media NEVER inflates verified BKT mastery).
- **CSP Hardening (`next.config.mjs`):** Strict HTTPS host allowlist for `img-src`, `media-src`, and `frame-src` (`youtube-nocookie.com`, `youtube.com`, `phet.colorado.edu`) with zero wildcards.

---

## 4. Phase 3A.2 Generative Image Compatibility

`DisabledPhase3A2GenerativeImageProvider` (`lib/xira/vision/multimedia/multimediaTypes.ts`) establishes the typed `GenerativeImageProviderV2` contract (`text_to_image`, `image_edit`, `image_to_image`, `inpainting`, `image_enhancement`, `educational_illustration`, `forbidEmbeddedText: true`) while remaining strictly disabled (`isEnabled() === false`, returns `disabled_phase_3a1`) so zero GPU models or paid APIs are activated in Phase 3A.1.
