# XPEDITION Phase 4A.13 — Premium Asset Manifest

- **Core Settlement Manifest:** `public/world3d/manifest.json` (`11` core GLBs + `8` LOD1s, `5.25 MB` LOD0, `10.80 MB` total Ch.1 core incl. 1K Sky HDRI + terrain PBR WebPs)
- **Kingdom Expansion Manifest:** `public/world3d/kingdom_manifest.json` (`21` modular Ch.1–10 building & tier-upgrade GLBs, `8.37 MB` lazy-loaded on chapter unlock)
- **Shared Architectural PBR Atlas (`Phase 4A.13`):** `9` shared `512×512` CC0 WebP textures in `public/world3d/textures/` (`arch_stone_{diff,nor}`, `arch_plaster_cream_diff`, `arch_plaster_nor`, `arch_roof_royal_blue_diff`, `arch_roof_slate_diff`, `arch_roof_tiles_nor`, `arch_dark_timber_diff`, `arch_oak_diff`) totaling only **`311.0 KB`**!
- **Original Concept Art Reference Sheets:** `xira/world-graphics-lab/references/` (`concept_academy_of_knowledge.jpg`, `concept_royal_castle_citadel.jpg`, `concept_kingdom_settlement_overview.jpg`)
- **All Assets Validated:** `100%` binary glTF 2.0 headers + SHA-256 checksums + editable `.blend` sources verified by `test/phase4aSettlement3d.test.ts` and `test/phase4aBuildingSystem.test.ts`.
