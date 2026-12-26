# XPEDITION Phase 4 — Complete Optimization Architecture

> **Branch:** `phase-4/performance-optimization` | **Base Checkpoint:** `ae1565c`  
> **UI/UX Policy:** Zero visual redesign, zero theme changes, zero layout/navigation changes, zero new game mechanics.  
> **AI & Billing Policy:** ₹0 additional expenditure; all disabled AI flags (`PAID_AI_ENABLED`, `SARVAM_TTS_ENABLED`, `COMFYUI_ENABLED`, `XIRA_SLM_ENABLED`, `XIRA_SLM_RELEASE_GATE_PASSED`, `XIRA_GENERATIVE_IMAGE_ENABLED`, `XIRA_GENERATIVE_IMAGE_RELEASE_GATE_PASSED`) remain `false`.

---

## 1. Next.js & JavaScript Bundle Optimization (Phase 4.2)

| File | Optimization Implemented | Mechanism |
|---|---|---|
| `app/layout.tsx` | Removed global `<link rel="preload" href="/world/buildings/learning-camp.png" as="image" />` | Eliminates ~1,057 KB of wasted PNG preload transfer on every non-World route (`/login`, `/home`, `/learn`, `/class/*`, `/xira`, `/premium`, `/profile`). |
| `components/ui/BuddySpeech.tsx` | Replaced static `import { BuddyScene } from '@/components/buddy/BuddyScene'` with `next/dynamic(..., { ssr: false })` | Breaks the `@/components/ui` barrel leak that previously pulled `three` (~160 kB gzipped / ~650 kB raw) into `/class/*`, `/learn/*`, `/xira`, `/quest`, `/teach`, and `/premium`. |
| `app/learn/[conceptId]/page.tsx` | Replaced static `import { downloadNotesPdf, downloadFlashcardsPdf } from '@/lib/pdf'` with click-time `await import('@/lib/pdf')` + added `AbortController` fetch cleanup | Removes `jspdf` (~250+ kB) from `/learn/[conceptId]` initial load and cancels stale `/api/lesson` requests on rapid route switching. |
| `app/session-summary/page.tsx` | Removed dead static `import { downloadNotesPdf, downloadFlashcardsPdf } from '@/lib/pdf'` | Eliminates unused `jspdf` bundle weight on `/session-summary`. |
| `components/classroom/ClassroomLayout.tsx` | Lazy-loaded `ClassroomToolsModal` (`1,125 lines`) via `next/dynamic` (mounted only when `activeTool !== null`) and click-time `await import('@/lib/learningObjectsDownloads')` | Cuts initial Classroom JS, avoids rendering closed modal subtrees on every step transition, and clears notice timers cleanly on unmount. |
| `components/classroom/SmartBoard.tsx` | Lazy-loaded `SmartBoardVisualRenderer` (`1,493 lines`) and `ProgrammaticVisualStage` (`1,023 lines`) via `next/dynamic`; imported `StickyNote` directly from `@/components/learning-objects/StickyNote` | Prevents curated Neural Networks steps from loading unused SVG/simulation/3D/KaTeX bundles and breaks the `@/components/learning-objects` KaTeX barrel leak. |
| `components/classroom/SmartBoardVisualRenderer.tsx` | Lazy-loaded all 5 heavy specialized visual renderers (`PeriodicTableRenderer`, `PolymorphismDispatchRenderer`, `SemanticLessonRenderer`, `HeartCirculationRenderer`, `NeuralNetworkClassroomScene`) & dropped unused import | Ensures each curated concept downloads only its own visual chunk. |
| `components/classroom/visuals/ProgrammaticVisualStage.tsx` | Lazy-loaded `InteractiveMathGraphView`, `InteractiveChartView`, `ScientificSimulationView` (19 simulations), `Procedural3DStage`, and `KaTeXRenderer` via `next/dynamic` | Simple SVG flowcharts/diagrams no longer pay for 19 simulations, Three.js, or KaTeX on mount. |
| `next.config.mjs` | Added `compress: true` and `experimental.optimizePackageImports: ['lucide-react']` | Shrinks icon imports across all routes while preserving all security headers and CSP verbatim. |

---

## 2. React Rendering Optimization (Phase 4.3)

- **`ClassroomLayout.tsx`:** Memoized `completion`, `handleCloseTool`, `handleReviewCards`, and `flashNotice` so `React.memo(SmartBoard)` avoids unnecessary re-renders when download notices or unrelated UI states update.
- **`WorldStage.tsx`:** Wrapped `BuildingEntity`, `CharacterEntity`, and `AnimalEntity` in `React.memo` so selecting a building or toggling the detail sheet does not re-render all 15 grounded World sprites; fixed the `useMemo` dependency warning on `learnerEntity`.
- **`SmartBoardMultimediaView.tsx` & `SmartBoardGeneratedImageView.tsx`:** Stabilized `useEffect` dependency arrays to eliminate redundant teardown/re-registration cycles.

---

## 3. XIRA AI, Universal Lesson Engine & Adaptive Learning (Phases 4.4, 4.5, 4.10)

- **XIRA Core (`lib/xira/core.ts`):**
  - Added **per-user in-flight single-flight deduplication** (`inFlightExplain`) so concurrent identical requests from the same learner trigger exactly **1** upstream provider call.
  - Added **bounded LRU explanation cache** (max `200` entries, `5-minute` TTL) with **strict private-vs-public key separation**: public non-personalized prompts (`pub::...`) can be reused across learners, while any prompt with lesson history or an `adaptiveProfile` is strictly isolated under `priv::${userId}::...` (zero cross-user leakage).
- **Universal Lesson Engine (`lib/lessonEngine/conceptUnderstanding.ts`, `lessonRepository.ts`):**
  - Added bounded LRU memoization (`MAX = 256`, defensive-copy return) on deterministic `understandConceptQuery(...)`.
  - Preserved `UniversalLessonPipeline` single-flight deduplication (`this.inFlight`) and versioned cache keys (`conceptSlug:difficulty:language:schemaVersion`).
  - Added explicit `invalidateCachedLesson(cacheKey)` and `pruneExpiredLocalCache(nowMs)` helpers for stale-cache recovery.
- **Adaptive Learning Engine (`lib/adaptive/knowledgeGraph.ts`):**
  - Memoized transitive prerequisite depth lookups (`transitivePrereqCache`, invalidated automatically on `addPrerequisiteEdge`) and replaced O(N) `queue.shift()` BFS with an O(1) index pointer while preserving BKT mastery formulas, DAG cycle rejection, and evidence requirements bit-for-bit.

---

## 4. Visual Intelligence, Multimedia, Buddy & Existing World Game (Phases 4.7–4.9)

- **Procedural 3D (`Procedural3DStage.tsx`):** Added `IntersectionObserver` offscreen rendering suspension on top of existing `document.visibilitychange` hidden-tab pause, bounded DPR `[1, 1.5]`, reduced-motion pause, Three.js geometry/material disposal, and automatic WebGL context-loss 2D fallback.
- **Buddy Speech (`lib/audio/buddySpeechController.ts`):** Reset `buddyPausedByMultimedia = false` on `stopBuddySpeech` to prevent stale auto-resume across lesson transitions; preserved non-overlapping YouTube/Buddy audio coordination.
- **Existing COC World (`components/world/WorldStage.tsx`):** Added `loading="lazy"` + `decoding="async"` on entity sprites, `decoding="async"` on terrain base, and `document.visibilitychange` animation suspension (`[&_*]:[animation-play-state:paused]`) when the tab is backgrounded — preserving 100% of existing COC artwork, positions, and unlock stages.

---

## 5. PostgreSQL Indexing & Cache Retention (Phase 4.6)

- Added strictly additive, reversible **Migration `007`** (`supabase/migrations/20261227_007_phase4_performance_indexes.sql`) + rollback (`supabase/rollback_phase4_performance.sql`) adding 9 targeted composite/expiration indexes across `classroom_sessions`, `learner_evidence_events`, `learner_concept_mastery`, `xira_multimedia_resources`, `xira_explanation_cache`, `xira_public_generated_visuals`, `xira_generative_image_jobs`, and `xira_private_image_uploads`, plus a `service_role`-only bounded `xp_prune_expired_caches_v1()` maintenance RPC (verified in real Docker PostgreSQL 16 via `EXPLAIN ANALYZE`).
