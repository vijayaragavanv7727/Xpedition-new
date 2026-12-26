# XPEDITION Phase 4A.5 — Living World, Multi-Role Villagers & Environmental Animations

- **Date:** 2026-12-27
- **Core Modules:** `lib/world3d/livingWorld.ts`, `components/world3d/AnimatedVillagers3D.tsx`, `components/world3d/LivingWorldAnimations3D.tsx`
- **Tests:** `test/phase4aLivingWorld.test.ts`

---

## 1. Multi-Role Villager System (10 Activities)

Reusing the approved rigged `villager_scholar.glb` skeleton (`Walk` & `Idle` clips) with per-role tunic/cloak tinting, up to 6 active named villagers populate the settlement as the kingdom grows:
- **Roles:** `scholar` (Aria, Cedric), `artisan` (Bram), `builder` (Mira), `farmer` (Rowan), `citizen` (Elena).
- **Activities:** `walking`, `working`, `farming`, `reading`, `gathering`, `carrying`, `constructing`, `idle`, `resting` (nighttime), and `celebrating` (level-up / mission completion).
- **Obstacle-Aware Navigation:** `auditVillagerRoutes()` mathematically guarantees that zero villager waypoints enter river water (except across the Stone Arch Bridge deck) or intersect unlocked building footprints.

---

## 2. Environmental Animations & Performance Controls

- **Soaring Forest Birds:** Instanced V-wing songbirds (`6` LOW → `18` ULTRA) circling the valley & waterfall.
- **Woodland Wildlife:** Stylized grazing deer near outer meadow clearings (`MEDIUM+` quality).
- **Fluttering Royal Banners:** Animated plaza & bridge pennants.
- **Construction & Celebration Effects:** Rising golden upgrade beacon ring (`UpgradeConstructionBeacon`) + Level-Up & Grand Reward Vault particle bursts.
- **Existing Preserved Animations:** Flowing river ripples, cascading waterfall, swaying 3D grass, airy mist & chimney smoke.
- **Throttling & Accessibility:** Respects `prefers-reduced-motion`, pauses when the browser tab is hidden (`frameloop="demand"`), and scales counts by quality preset.
