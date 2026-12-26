# XPEDITION Phase 4A.13.7 — Premium 21-Family Buildings & 4-Tier Visual Upgrade System

- **Stable Gameplay Compatibility:** All 21 building IDs, placement anchors, footprints, collision audits (`auditKingdomBuildingPlacements()` === `[]`), and student save states from `dd93618` remain 100% unchanged.
- **Stylized PBR Architectural Polish:** Every building in Chapters 1–10 now renders through `useSharedKingdomMaterials()` with:
  - **Stylized Ground-Base Ambient Occlusion** (darkening lowest masonry/timber courses for grounded medieval weight).
  - **Subtle Fresnel Rim Lift** (lifting royal-blue ceramic roof tiles, gilded ridge finials, and limestone towers against the emerald forest backdrop).
  - **Unified Day-to-Night Leaded Glass** (`emissiveIntensity: 0.06` daytime reflective dark glass → `2.31` nighttime warm amber candlelight across all 22 landmarks simultaneously).
  - **Real 3D Modular Tier-Upgrade Kits (`tier2/3/4_upgrade_kit.glb`):** Attaches stone buttresses & banners (Tier 2), flanking royal-blue corner turret spires & braziers (Tier 3), and gilded sapphire-crystal obelisks & halo (Tier 4), sharing the exact same GPU material palette.
