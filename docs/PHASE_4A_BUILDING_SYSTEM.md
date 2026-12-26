# XPEDITION Phase 4A.4 — Complete 21-Family Modular Building System

- **Date:** 2026-12-27
- **Generator:** `tools/blender/generate_kingdom_buildings.py` (Blender `4.5.10 LTS`)
- **Registry & Collision Validator:** `lib/world3d/buildings.ts`
- **Machine-Readable Manifests:** `public/world3d/manifest.json` (Ch.1 core) + `public/world3d/kingdom_manifest.json` (Ch.1–10 expansion + 3 modular tier-upgrade kits)
- **Additional Expenditure:** **₹0** (100% original Blender geometry + verified CC0 Poly Haven PBR)

---

## 1. Shared Modular Architectural Components

Rather than rebuilding structures from scratch, `tools/blender/generate_kingdom_buildings.py` composes structures from reusable modular Blender primitives (`tools/blender/lib/geometry_utils.py` + shared kits):
- `mod_stone_foundation` (beveled mossy plinth + ashlar base)
- `mod_corner_turret` (octagonal/10-sided stone shaft, cornice, royal-blue/slate spire, gold finial)
- `mod_crenellations` (medieval merlon battlements)
- `mod_colonnade_pillars` (fluted stone columns with mossy bases & gilded capitals)
- `mod_crystal_gem` (faceted luminous sapphire Knowledge Crystal)
- Shared `add_pitched_gable_roof`, `add_mullioned_window`, `add_arched_door`, and `add_banner`

---

## 2. All 21 Required Building Families (+ Ch.8 Ancient Ruins)

| # | Family / Building | ID | Unlock Ch. / Lv. | Max Tier | Region | GLB Path |
|---:|---|---|---|---:|---|---|
| 1 | Founder's Camp | `founders-camp` | Ch.1 / Lv.1 | 2 | Founding Clearing | `/world3d/models/kingdom/founders_camp.glb` |
| 2 | Town Hall | `town-hall` | Ch.2 / Lv.11 | 4 | West Meadows | `/world3d/models/kingdom/town_hall.glb` |
| 3 | Residential Cottage | `scholar-cottage` | Ch.1 / Lv.2 | 4 | Founding Clearing | `/world3d/models/scholar_cottage.glb` (reused) |
| 4 | Craftsman Workshop | `craftsman-workshop` | Ch.1 / Lv.3 | 4 | Founding Clearing | `/world3d/models/craftsman_workshop.glb` (reused) |
| 5 | Farm | `farmstead` | Ch.2 / Lv.13 | 3 | West Meadows | `/world3d/models/kingdom/farmstead.glb` |
| 6 | Granary | `granary` | Ch.2 / Lv.16 | 3 | West Meadows | `/world3d/models/kingdom/granary.glb` |
| 7 | Library | `library-hall` | Ch.3 / Lv.21 | 4 | North Ridge | `/world3d/models/kingdom/library_hall.glb` |
| 8 | Academy | `academy-hall` | Ch.1 / Lv.1 | 4 | Founding Clearing | `/world3d/models/academy_hall.glb` (reused) |
| 9 | Research Laboratory | `research-lab` | Ch.6 / Lv.51 | 4 | East Highlands | `/world3d/models/kingdom/research_lab.glb` |
| 10 | Observatory | `observatory-tower` | Ch.6 / Lv.55 | 4 | East Highlands | `/world3d/models/kingdom/observatory_tower.glb` |
| 11 | Training Arena | `training-arena` | Ch.3 / Lv.26 | 4 | West Meadows | `/world3d/models/kingdom/training_arena.glb` |
| 12 | Marketplace | `marketplace-square` | Ch.5 / Lv.41 | 4 | East Highlands | `/world3d/models/kingdom/marketplace_square.glb` |
| 13 | Watchtower | `watchtower` | Ch.4 / Lv.31 | 4 | North Ridge | `/world3d/models/kingdom/watchtower.glb` |
| 14 | Defensive Walls & Gates | `defensive-gatehouse` | Ch.4 / Lv.35 | 4 | North Ridge | `/world3d/models/kingdom/defensive_gatehouse.glb` |
| 15 | Stone Bridge | `stone-arch-bridge` | Ch.1 / Lv.5 | 2 | Founding Clearing | `/world3d/models/stone_arch_bridge.glb` (reused) |
| 16 | Royal Castle | `royal-castle` | Ch.7 / Lv.61 | 4 | Royal Citadel | `/world3d/models/kingdom/royal_castle.glb` |
| 17 | Royal Council Hall | `royal-council-hall` | Ch.7 / Lv.66 | 4 | Royal Citadel | `/world3d/models/kingdom/royal_council_hall.glb` |
| 18 | Grand Academy | `grand-academy` | Ch.9 / Lv.81 | 4 | Royal Citadel | `/world3d/models/kingdom/grand_academy.glb` |
| 19 | Knowledge Monument | `knowledge-monument` | Ch.9 / Lv.85 | 3 | East Highlands | `/world3d/models/kingdom/knowledge_monument.glb` |
| 20 | Crystal Tower | `crystal-tower` | Ch.6 / Lv.58 | 4 | East Highlands | `/world3d/models/kingdom/crystal_tower.glb` |
| 21 | Grand Reward Vault | `grand-reward-vault` | Ch.10 / Lv.95 | 4 | Royal Citadel | `/world3d/models/kingdom/grand_reward_vault.glb` |
| + | Ancient Lore Ruins | `ancient-ruins-arch` | Ch.8 / Lv.71 | 2 | Lost Territories | `/world3d/models/kingdom/ancient_ruins_arch.glb` |

---

## 3. Four Meaningful Architectural Upgrade Tiers

Upgrades attach genuine 3D modular Blender geometry kits (NOT uniform scaling or recoloring):
- **Tier 1 (Basic):** Founding structure in stone, timber, warm parchment plaster, and royal-blue roofing.
- **Tier 2 (Developed):** Attaches `tier2_upgrade_kit.glb` — flanking beveled ashlar buttresses, gilded capstones, and fluttering royal banners.
- **Tier 3 (Advanced):** Adds `tier3_upgrade_kit.glb` — twin flanking royal-blue corner turret spires and glowing stone courtyard braziers.
- **Tier 4 (Legendary):** Adds `tier4_upgrade_kit.glb` — four gilded sapphire-crystal obelisks and a ceremonial golden perimeter halo.

---

## 4. Lazy Loading & Placement Collision Safety

- Chapter 2–10 GLBs live in `public/world3d/models/kingdom/` and are only mounted via React `Suspense` once unlocked by the player's level—preserving the lean `10.80 MB` Level 1 download.
- `auditKingdomBuildingPlacements()` mathematically verifies zero river-channel overlaps, zero blocked cobblestone pathways, zero out-of-bounds anchors, and zero intersecting building footprints (`test/phase4aBuildingSystem.test.ts`).
