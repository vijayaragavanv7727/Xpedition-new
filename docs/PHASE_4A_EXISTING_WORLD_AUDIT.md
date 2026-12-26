# XPEDITION Phase 4A.1 — Existing World Implementation Audit

- **Date:** 2026-12-27
- **Branch:** `phase-4a/realistic-3d-world` (from verified Phase 4.1 checkpoint `e5b6e53`)
- **Preservation Guarantee:** The existing 2.5D World sample (`components/world/WorldStage.tsx` and `public/world/**`) is preserved untouched in the repository until the replacement realistic 3D settlement passes the owner review gate.

---

## 1. Audited Legacy World Files

| Path | Size | Role |
|---|---|---|
| `app/(app)/world/page.tsx` | 175 B | Route entry mounted inside `(app)` shell |
| `components/world/WorldStage.tsx` | 28.5 KB | Complete 2.5D CSS-layered world renderer (747 lines) |
| `public/world/terrain/land-base.png` | 451 KB | Single static 16:9 isometric forest background image |
| `public/world/buildings/*.png` (6 files) | ~7.4 MB | Flat 2D building sprites (`learning-camp`, `skill-lab`, `project-workshop`, `challenge-arena`, `career-academy`, `reward-vault`) |
| `public/world/characters/*.png` (5 files) | ~3.6 MB | Flat 2D character sprites (`learner`, `builder`, `miner`, `trainer`, `mentor`) |
| `public/world/animals/*.png` (4 files) | ~1.7 MB | Flat 2D animal sprites (`rabbit`, `deer`, `birds`, `butterflies`) |
| `supabase/schema.sql` (`game_state`, `world_state`) | SQL | Existing PostgreSQL tables with RLS enabled (`auth.uid() = user_id`) |

---

## 2. Why Legacy 2.5D Could Not Scale to Kingdom of Knowledge

1. **Static 2D Canvas:** Used a fixed `16:9` PNG (`land-base.png`) with percentage-positioned `<img>` sprites sorted by `zIndex = groundY * 10`.
2. **Zero True Camera Control:** No 360° orbit, no ground-level exploration, no close-up building inspection, no elevation parallax.
3. **Heavy Uncompressed PNG Footprint:** ~13.1 MB of static PNG sprites in `public/world/` for only 6 fixed structures.
4. **Developer-Only Stage Switcher Exposed:** Top bar exposed raw `STAGE: 0..6` toggle buttons directly to learners.
5. **Reusable Strengths Preserved:**
   - Forest clearing visual identity (warm sunlit greens, medieval timber & stone structures, blue/gold accents, eastern river, wildlife).
   - Integration with `getStoreData()` learner state and existing `public.game_state` / `public.world_state` tables.
   - Clean isolation inside `app/(app)/world/page.tsx` so non-World routes stay unaffected.
