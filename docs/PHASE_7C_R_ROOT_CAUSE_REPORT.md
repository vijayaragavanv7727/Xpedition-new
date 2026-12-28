# XPEDITION — Phase 7C-R Root Cause Report

**Date:** 2026-12-28  
**Branch:** `phase-4b/audit-and-precision`  
**Rollback Checkpoint:** `rollback-pre-phase-7cr` (`f439548`)  

---

## 1. Issue #1 — Universal Topic Search & Classroom Routing Failure

- **Reported Symptom (Physical Android):** Selecting topics such as `Database Management Systems (DBMS & SQL)` or `Data Structures & Algorithms (DSA)` displayed: *"We could not open this class. The concept id in the link is not valid."*
- **Confirmed Root Cause:**
  1. `TopicSearchAutocomplete.tsx` and `LearningJourneyView.tsx` passed raw human-readable display titles directly into `/class?concept=<displayName>` whenever an autocomplete suggestion did not have a static catalogue `conceptId`.
  2. `lib/concepts/conceptRegistry.ts` (`normalizeConceptId()`) strictly enforced `/^[a-z0-9_]+$/`, returning `""` for any topic containing `(`, `)`, `&`, `+`, `#`, or punctuation.
  3. `lib/concepts/lessonResolver.ts` returned `reason: 'invalid_id'` instead of `'unknown_concept'`.
  4. `components/classroom/ClassRoute.tsx` only invoked the Universal Lesson Engine when `resolution.reason === 'unknown_concept'`, immediately showing `ClassLessonUnavailable` for `invalid_id`.
- **Implemented Fix:**
  - Created centralized router `lib/concepts/topicRouter.ts` separating Display Names from Canonical Concept IDs (`resolveTopicRoute`, `toStableConceptSlug`, `buildClassroomHref`, `validateRawTopicInput`).
  - Preserves technical tokens (`C++` → `cpp`, `C#` → `csharp`, `AI & DS` → `ai_and_ds`, `&` → `_and_`), handles parentheses, hyphens, abbreviations, and Unicode, resolves catalogue concepts & aliases synchronously, and routes valid unseen topics cleanly through `/class?concept=<stableSlug>&q=<displayName>` into the Universal Lesson Engine while strictly rejecting XSS, SQLi, path traversal, control characters, and malformed inputs.
  - Updated `app/class/page.tsx`, `app/class/[conceptId]/page.tsx`, `components/classroom/ClassRoute.tsx`, and `components/learningJourney/LearningJourneyView.tsx`.

---

## 2. Issue #2 — XPEDITION World Blank / Black Screen (~2 Minutes on Physical Android)

- **Reported Symptom (Physical Android):** World HUD and bottom navigation appeared, while the 3D canvas remained blank/black for ~2 minutes.
- **Confirmed Root Causes:**
  1. **Monolithic `<Suspense fallback={null}>`:** In `components/world3d/KingdomWorld3D.tsx`, all 7 heavy 3D subsystems (`TerrainAndWater3D`, `ForestInstanced3D`, `SettlementBuildings3D`, `AnimatedVillagers3D`, `LivingWorldAnimations3D`, `WeatherEffects3D`, `SunlitAtmosphereMotes`) were wrapped in one `<Suspense fallback={null}>`. Whenever ANY GLB or CC0 texture suspended on mobile network/GPU, React Three Fiber unmounted the entire 3D scene (rendering a blank screen).
  2. **Eager Top-Level `useGLTF.preload()`:** 9 GLB files were preloaded at module import time before WebGL even initialized.
  3. **Unconditional 1K HDRI PMREM Decoding:** `<Environment files="/world3d/env/kingdom_daylight_1k.hdr" />` ran RGBELoader + PMREMGenerator even on constrained Android WebView devices, stalling shader/GPU initialization.
  4. **Mobile Low Preset Overhead:** `low` preset still enabled `1024px` shadow maps and `powerPreference: 'high-performance'`, plus there was no visible progressive loading UI, watchdog, or Safe 3D Graphics Mode recovery.
- **Implemented Fix:**
  - Removed eager top-level `useGLTF.preload()` calls; deferred preloading into progressive Stage 3/4 timers after Canvas mount.
  - Split rendering into **5 independent progressive stages** with separate `<Suspense>` boundaries:
    - Stage 1: WebGL Canvas, camera, sky, natural lighting, `FirstFrameProbe`.
    - Stage 2: `<TerrainAndWater3D>` with an instant genuine 3D `<ProceduralBaseTerrain3D />` Suspense fallback (renders 3D green terrain & river on Frame 1!).
    - Stage 3: `<SettlementBuildings3D>` (independent Suspense).
    - Stage 4: `<ForestInstanced3D>` & `<AnimatedVillagers3D>` (independent Suspense).
    - Stage 5: Optional 1K HDRI `<Environment>` (skipped in Low / Safe mode; preserved in Medium / High / Ultra), animations, weather, and motes.
  - Upgraded `detectInitialGraphicsQuality()` in `lib/world3d/config.ts` to auto-select genuine 3D `low` mode (`shadowsEnabled: false`, `maxDpr: 1.0`, `powerPreference: 'default'`) on Android WebView / mobile UAs / `<= 4` GB RAM / `<= 4` cores while preserving desktop High & Ultra quality.
  - Added visible Stage 1–5 loading progress overlay, 10-second stall watchdog with **Retry 3D** and **Safe 3D Mode**, and upgraded WebGL context-loss recovery controls.

---

## 3. Issue #3 — Slow Page Navigation Across Home, Learn, Profile, Passport, World, Laboratory

- **Confirmed Root Causes:**
  1. Redundant `supabase.auth.getSession()` and API calls executed on every page mount without a shared user-scoped cache.
  2. Next.js default `<Link>` prefetching on `/world` could pull heavy 3D chunks during unrelated navigation.
- **Implemented Fix:**
  - Added `lib/cache/userSessionCache.ts`: user-scoped 60s SWR session cache (`getCachedAuthUser`) and 45s single-flight JSON cache (`fetchUserCachedJson`) with automatic `SIGNED_OUT` cache clearing.
  - Wired into `app/(app)/home/page.tsx` and set `prefetch={false}` on `/world` navigation links in `components/home/HomeNavigation.tsx`.

---

## 4. Issue #4 — "Preparing Assessments" Blocking Classroom Entry

- **Confirmed Root Cause:** `ClassRoute.tsx` displayed a blocking 6-stage loader whose final simulated timer stage sat on `"Preparing assessments"` while waiting for monolithic lesson generation.
- **Implemented Fix:**
  - Added `lib/classroom/assessmentPrepService.ts` and `app/api/classroom/assessments/route.ts` with versioned caching, single-flight deduplication, deterministic validated questions, and server-side answer integrity (stripping `correctOptionId` from client responses).
  - Updated `ClassRoute.tsx` stage progression so Classroom opens as soon as essential lesson content and visuals are ready, while optional assessments prepare asynchronously in the background.

---

## 5. Issue #5 — Critical Laboratory Runtime Failure (ALL 100 Experiments)

- **Reported Symptom:** Opening any experiment from `/laboratory` crashed into `app/(app)/error.tsx`: *"Something broke on our side. An error occurred rendering this dashboard section."*
- **Confirmed Root Cause (Captured via Playwright Console Stack Trace):**
  - `components/labs3d/VirtualLabScene3D.tsx` mounted `<Environment preset="studio" />` from `@react-three/drei`.
  - That preset fetched `studio_small_03_1k.hdr` from `https://raw.githack.com/pmndrs/drei-assets/...`.
  - XPEDITION's strict Content Security Policy (`connect-src 'self' blob: https://*.supabase.co wss://*.supabase.co https://accounts.google.com`) rightly blocked the untrusted external CDN request.
  - `useEnvironment` rejected its Suspense promise with `Error: Could not load studio_small_03_1k.hdr: Failed to fetch`, which bubbled out of `<Canvas>` into `app/(app)/error.tsx` on **all 100 experiments**.
  - Secondary findings resolved simultaneously: `<ContactShadows>` lacked `frames={1}` (re-baking shadow passes 60×/sec), `LabWorkspace` initialized `quality` to `'medium'` before mobile `useEffect` switched to `'low'`, `chem_16` and `ai_07` had non-aligned HTML5 range slider bounds, and premature `Offline Ready` badges appeared before download verification.
- **Implemented Fix:**
  - Replaced `<Environment preset="studio" />` with 100% local procedural GPU `<Environment resolution={256} frames={1}>` using overhead daylight `<Lightformer>` panels (zero external CDN requests, zero CSP violations).
  - Added per-model `LabAssetBoundary` error boundary + independent `<Suspense>`, baked `<ContactShadows frames={1} resolution={256} />`, initialized `LabWorkspace` mobile-first (`'low'`), aligned `chem_16` & `ai_07` slider steps, and replaced `Offline Ready` with `Available to Download` in `VirtualLaboratoryDashboard.tsx`.
- **Real 100-Experiment Playwright Verification:**
  - **100/100** `/laboratory/[experimentId]` routes opened with `canvasReady: true`, `hasErrorBoundary: false`, and `0` page errors (median load `3,974 ms`, p95 `4,852 ms` under software SwiftShader).
  - Real 3D screenshots visually verified across all 6 departments (`phys_01`, `chem_01`, `bio_01`, `elec_01`, `eng_01`, `ai_01`).
