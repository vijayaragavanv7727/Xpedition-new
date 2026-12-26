# XPEDITION Phase 4A.13.8 — Premium Characters, 8 Archetypes & Environmental Motion

- **Modules:** `lib/world3d/livingWorld.ts`, `components/world3d/AnimatedVillagers3D.tsx`, `components/world3d/LivingWorldAnimations3D.tsx`
- **8 Original Character Archetypes (Shared Rigged `villager_scholar.glb` Skeleton):**
  1. `scholar` (Aria — royal-blue robe & scroll)
  2. `teacher` (Professor Alden — indigo-gold academic mantle)
  3. `builder` (Mira — slate-gold mason tunic & crate)
  4. `farmer` (Rowan — emerald tunic & wheat sheaf)
  5. `craftsman` (Bram — warm amber-leather apron)
  6. `researcher` (Dr. Lyra — sapphire-teal cloak)
  7. `merchant` (Toby — burgundy-gold trader coat)
  8. `resident` (Elena — sea-teal village tunic & lantern)
- **Obstacle-Free Navigation Verified:** `auditVillagerRoutes(100)` guarantees `0` building collisions and `0` river-water entries across all 8 archetypes (`test/phase4aLivingWorld.test.ts` 4/4 PASS).
- **Enhanced Wildlife & Feedback:** Added instanced fluttering **golden meadow butterflies** (`MeadowButterflies3D`), soaring forest birds (`6..18`), grazing woodland deer, fluttering royal-blue banners, rising golden construction/upgrade beacons, and celebration bursts—all distance-throttled and `prefers-reduced-motion` compliant.
