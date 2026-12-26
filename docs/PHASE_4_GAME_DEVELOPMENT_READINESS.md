# XPEDITION Phase 4 — Technical Readiness & Recommendations for Next Game-Development Phase

> **Status:** Advisory Architecture Blueprint Only — **ZERO new game mechanics, buildings, characters, storylines, or theme changes were implemented in Phase 4.**  
> **Preserved Baseline:** Existing 2.5D COC-inspired World stage (`/world`) remains visually and functionally identical, now memoized, async-decoded, and hidden-tab paused.

---

## 1. Current World Implementation Audit (`components/world/WorldStage.tsx`)

| Area | Current State (Post-Phase 4) | Observed Constraint for Future Expansion |
|---|---|---|
| **Rendering Engine** | Layered DOM `<img>` sprites positioned by `(groundX%, groundY%)` with isometric `zIndex` sorting inside a `16:9` container | Works smoothly for 15 static/idle sprites (`~268` DOM nodes, `96.7 kB` route JS), but scaling to 40+ animated buildings/NPCs/particles in DOM will increase compositor layer memory on integrated Intel GPUs. |
| **Asset Format & Size** | Uncompressed PNG sprites in `public/world/` (`land-base.png` + building/character/animal PNGs -> `~2.13 MB` total image transfer on `/world`) | Converting terrain and sprite assets to lossy/lossless **WebP/AVIF** + responsive `srcSet` sizes in the future game phase can cut World image transfer by ~60–75% without changing art direction. |
| **Animation Loop** | Pure CSS `animate-world-idle` / `animate-float-slow`, now suspended on `document.hidden` and `prefers-reduced-motion` | Safe for battery/thermals on laptops; future interactive camera pan/zoom or pathfinding should use a single `requestAnimationFrame` loop with frame-delta clamping and offscreen culling. |
| **State & Persistence** | Reads `getStoreData()` client mastery snapshot & `HIGH_WATER_KEY` in `localStorage` | Future server-authoritative progression should sync exclusively from `learner_concept_mastery` (Migration `004`) via a single batched read endpoint so rewards/unlocks can never be spoofed client-side. |

---

## 2. Recommended Engineering Standards for the Upcoming Game Phase

1. **Sprite Atlas & WebP/AVIF Pipeline:**
   - Maintain a strict per-asset texture budget (`<= 256 KB` per building WebP, `<= 400 KB` for 16:9 terrain WebP, `<= 64 KB` per character sprite) so total `/world` transfer stays under `1.5 MB` even with expanded regions.
   - Use CSS sprite sheets or a single lightweight `<canvas>` / PixiJS layer ONLY if entity count exceeds 30+ simultaneously animated actors; avoid heavy 3D WebGL scenes for World so 16 GB iGPU laptops maintain smooth 60 FPS.
2. **Server-Authoritative Mastery-Gated Progression:**
   - Bind all future World unlocks, upgrades, and quest milestones strictly to server-verified `learner_concept_mastery` (BKT `verified_attempts >= 1`) and `xp_record_engagement_evidence_v1` — never award buildings or currencies from clicks, dwell time, or video playback alone.
3. **Strict Route Isolation:**
   - Keep World game code and assets strictly code-split under `/world` (never preload World assets in root `app/layout.tsx` and never import World modules into `/class` or `/learn`).
4. **Hardware & Accessibility Guardrails:**
   - Cap canvas DPR at `[1, 1.5]`, automatically pause all animations/timers when `document.hidden === true`, honor `prefers-reduced-motion: reduce`, and keep zero-overflow responsive layouts at `390x844` mobile, `768x1024` tablet, and `1920x1080` desktop.
5. **Single Batched World Hydration Query:**
   - When persisting World buildings/decorations in Supabase `world_state`, fetch `world_state` + summary mastery counts in **1** parallel/RPC call on `/world` entry and debounce non-critical camera/selection saves (`>= 1000 ms`) to prevent database write storms.
