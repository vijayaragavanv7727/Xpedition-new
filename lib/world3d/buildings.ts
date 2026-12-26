/**
 * XPEDITION World — Stage 4A.4 Complete 21-Family Modular Building System
 *
 * Defines all 21 required medieval fantasy building families + Chapter 8 Ancient Ruins
 * landmark, 4 meaningful architectural tiers (Basic -> Developed -> Advanced -> Legendary),
 * deterministic non-overlapping placement anchors, footprints, collision verification
 * against rivers/cliffs/pathways/other buildings, interaction points, and lazy-loading
 * GLB asset paths.
 */

import {
  BRIDGE_CENTER_X,
  BRIDGE_CENTER_Z,
  WATER_LEVEL,
  WORLD_HALF,
  distanceToRiverCenter,
  riverHalfWidth,
  samplePathwayWeight,
  sampleTerrainHeight,
} from './terrain';

export type BuildingTier = 1 | 2 | 3 | 4;

export type BuildingCategory =
  | 'camp'
  | 'civic'
  | 'residential'
  | 'craft'
  | 'agriculture'
  | 'academic'
  | 'research'
  | 'defense'
  | 'commerce'
  | 'infrastructure'
  | 'royal'
  | 'monument'
  | 'landmark';

export type KingdomRegionId =
  | 'founding_clearing'
  | 'west_meadows'
  | 'north_ridge'
  | 'east_highlands'
  | 'lost_territories'
  | 'royal_citadel';

export interface BuildingTierUpgradeSpec {
  tier: BuildingTier;
  label: 'Basic' | 'Developed' | 'Advanced' | 'Legendary';
  coinCost: number;
  crystalCost: number;
  minPlayerLevel: number;
  architecturalChanges: string;
  /** Real 3D modular Blender upgrade-kit GLBs mounted onto the building at this tier */
  attachedKitPaths: string[];
  /** Non-uniform subtle structural plinth/height reinforcement, NEVER mere uniform scaling */
  kitScale: number;
}

export interface KingdomBuildingDefinition {
  id: string;
  familyIndex: number; // 1..21 (22 = Ch8 Ancient Ruins landmark)
  name: string;
  subtitle: string;
  category: BuildingCategory;
  assetId: string;
  runtimePath: string;
  regionId: KingdomRegionId;
  unlockChapter: number;
  unlockLevel: number;
  maxTier: BuildingTier;
  anchor: [number, number]; // world [x, z]
  rotationY: number;
  footprintRadius: number;
  interactionPointOffset: [number, number, number];
  focusOffset: [number, number, number];
  focusTargetOffset: [number, number, number];
  learningRoute: string;
  learningActionLabel: string;
  description: string;
  chimneyWorldOffset?: [number, number, number];
  /** True for bridge (spans river intentionally) */
  spansWater?: boolean;
  tiers: BuildingTierUpgradeSpec[];
}

export const TIER_KIT_PATHS = {
  tier2: '/world3d/models/kingdom/tier2_upgrade_kit.glb',
  tier3: '/world3d/models/kingdom/tier3_upgrade_kit.glb',
  tier4: '/world3d/models/kingdom/tier4_upgrade_kit.glb',
} as const;

function buildStandardTiers(
  baseCoin: number,
  baseLevel: number,
  maxTier: BuildingTier,
  kitScale: number,
  crystalT3 = 0,
  crystalT4 = 2
): BuildingTierUpgradeSpec[] {
  const all: BuildingTierUpgradeSpec[] = [
    {
      tier: 1,
      label: 'Basic',
      coinCost: 0,
      crystalCost: 0,
      minPlayerLevel: baseLevel,
      architecturalChanges: 'Founding stone & timber structure with royal-blue roofing.',
      attachedKitPaths: [],
      kitScale,
    },
    {
      tier: 2,
      label: 'Developed',
      coinCost: baseCoin,
      crystalCost: 0,
      minPlayerLevel: Math.min(100, baseLevel + 4),
      architecturalChanges: 'Adds beveled ashlar buttresses, gilded capstones & fluttering royal banners.',
      attachedKitPaths: [TIER_KIT_PATHS.tier2],
      kitScale,
    },
    {
      tier: 3,
      label: 'Advanced',
      coinCost: Math.round(baseCoin * 2.2),
      crystalCost: crystalT3,
      minPlayerLevel: Math.min(100, baseLevel + 10),
      architecturalChanges: 'Adds twin flanking royal-blue corner turret spires & glowing courtyard braziers.',
      attachedKitPaths: [TIER_KIT_PATHS.tier2, TIER_KIT_PATHS.tier3],
      kitScale,
    },
    {
      tier: 4,
      label: 'Legendary',
      coinCost: Math.round(baseCoin * 4.0),
      crystalCost: crystalT4,
      minPlayerLevel: Math.min(100, baseLevel + 18),
      architecturalChanges: 'Adds four gilded sapphire-crystal obelisks & ceremonial golden perimeter halo.',
      attachedKitPaths: [TIER_KIT_PATHS.tier2, TIER_KIT_PATHS.tier3, TIER_KIT_PATHS.tier4],
      kitScale,
    },
  ];
  return all.slice(0, maxTier);
}

/**
 * Complete registry of all 21 required building families + Chapter 8 Ancient Ruins landmark.
 * Placement coordinates are mathematically verified to avoid river channels, cliffs,
 * cobblestone pathways, and overlapping footprints.
 */
export const KINGDOM_BUILDINGS: readonly KingdomBuildingDefinition[] = [
  // ======================== CHAPTER 1 (Levels 1–10): AWAKENING ========================
  {
    id: 'academy-hall',
    familyIndex: 8,
    name: 'Academy of Knowledge',
    subtitle: 'Ch.1 Landmark • Grand Scholar Hall',
    category: 'academic',
    assetId: 'academy_hall',
    runtimePath: '/world3d/models/academy_hall.glb',
    regionId: 'founding_clearing',
    unlockChapter: 1,
    unlockLevel: 1,
    maxTier: 4,
    anchor: [0.0, -6.4],
    rotationY: 0.0,
    footprintRadius: 4.8,
    interactionPointOffset: [0, 0, 5.0],
    focusOffset: [-5.8, 5.4, 11.4],
    focusTargetOffset: [0.5, 3.6, -0.4],
    learningRoute: '/learn',
    learningActionLabel: 'Enter Academy Lessons',
    description: 'The scholarly heart of your kingdom. Every verified concept you master strengthens its cloister halls and observatory spire.',
    chimneyWorldOffset: [-2.85, 8.05, -1.35],
    tiers: buildStandardTiers(80, 1, 4, 1.05, 1, 3),
  },
  {
    id: 'founders-camp',
    familyIndex: 1,
    name: "Founder's Camp",
    subtitle: 'Ch.1 • Starting Expedition Pavilion',
    category: 'camp',
    assetId: 'founders_camp',
    runtimePath: '/world3d/models/kingdom/founders_camp.glb',
    regionId: 'founding_clearing',
    unlockChapter: 1,
    unlockLevel: 1,
    maxTier: 2,
    anchor: [6.8, 9.6],
    rotationY: -0.45,
    footprintRadius: 3.1,
    interactionPointOffset: [0, 0, 3.4],
    focusOffset: [-5.5, 4.2, 6.8],
    focusTargetOffset: [0, 1.6, 0],
    learningRoute: '/learn',
    learningActionLabel: 'Start First Lesson',
    description: 'Where every learner begins their XPEDITION journey with campfire warmth, banners, and expedition supplies.',
    tiers: buildStandardTiers(45, 1, 2, 0.72),
  },
  {
    id: 'scholar-cottage',
    familyIndex: 3,
    name: "Scholar's Cottage",
    subtitle: 'Ch.1 • Living Settlement Quarters',
    category: 'residential',
    assetId: 'scholar_cottage',
    runtimePath: '/world3d/models/scholar_cottage.glb',
    regionId: 'founding_clearing',
    unlockChapter: 1,
    unlockLevel: 2,
    maxTier: 4,
    anchor: [-5.8, 10.8],
    rotationY: Math.PI * 0.78,
    footprintRadius: 3.5,
    interactionPointOffset: [0, 0, -3.6],
    focusOffset: [6.8, 4.4, -7.2],
    focusTargetOffset: [0.0, 2.0, 0.0],
    learningRoute: '/home',
    learningActionLabel: 'View Daily Streak',
    description: 'Home to your kingdom’s scholars and villagers. Sustaining daily verified learning streaks expands residential quarters.',
    chimneyWorldOffset: [2.15, 5.65, 1.02],
    tiers: buildStandardTiers(60, 2, 4, 0.78, 1, 2),
  },
  {
    id: 'craftsman-workshop',
    familyIndex: 4,
    name: 'Artisan Guildhall & Forge',
    subtitle: 'Ch.1 • Applied Skills & Smithy',
    category: 'craft',
    assetId: 'craftsman_workshop',
    runtimePath: '/world3d/models/craftsman_workshop.glb',
    regionId: 'founding_clearing',
    unlockChapter: 1,
    unlockLevel: 3,
    maxTier: 4,
    anchor: [-11.6, 1.4],
    rotationY: Math.PI * 0.32,
    footprintRadius: 4.1,
    interactionPointOffset: [4.2, 0, 0.8],
    focusOffset: [7.5, 4.8, 8.2],
    focusTargetOffset: [0.0, 2.4, 0.0],
    learningRoute: '/class/neural-networks',
    learningActionLabel: 'Practice in Classroom',
    description: 'Where theory turns into hands-on mastery. Complete guided interactive assessments to earn coins and forge upgrades.',
    chimneyWorldOffset: [1.95, 5.95, -3.55],
    tiers: buildStandardTiers(70, 3, 4, 0.92, 1, 2),
  },
  {
    id: 'stone-arch-bridge',
    familyIndex: 15,
    name: 'Riverwatch Stone Bridge',
    subtitle: 'Ch.1 • Eastern Crossing Masonry',
    category: 'infrastructure',
    assetId: 'stone_arch_bridge',
    runtimePath: '/world3d/models/stone_arch_bridge.glb',
    regionId: 'founding_clearing',
    unlockChapter: 1,
    unlockLevel: 5,
    maxTier: 2,
    anchor: [BRIDGE_CENTER_X, BRIDGE_CENTER_Z],
    rotationY: 0.0,
    footprintRadius: 4.4,
    interactionPointOffset: [-4.5, 0, 0],
    focusOffset: [-6.8, 4.6, 8.8],
    focusTargetOffset: [0.0, 1.3, 0.0],
    learningRoute: '/xira',
    learningActionLabel: 'Ask XIRA Guide',
    description: 'A lantern-lit medieval stone arch spanning the forest river, connecting the founding clearing to the eastern highlands.',
    spansWater: true,
    tiers: buildStandardTiers(90, 5, 2, 0.9),
  },

  // ======================== CHAPTER 2 (Levels 11–20): SETTLEMENT ========================
  {
    id: 'town-hall',
    familyIndex: 2,
    name: 'Town Hall',
    subtitle: 'Ch.2 • Civic Charter & Guild Center',
    category: 'civic',
    assetId: 'town_hall',
    runtimePath: '/world3d/models/kingdom/town_hall.glb',
    regionId: 'west_meadows',
    unlockChapter: 2,
    unlockLevel: 11,
    maxTier: 4,
    anchor: [-18.5, -6.5],
    rotationY: 0.42,
    footprintRadius: 4.4,
    interactionPointOffset: [3.2, 0, 3.8],
    focusOffset: [7.5, 6.0, 10.5],
    focusTargetOffset: [0, 3.2, 0],
    learningRoute: '/home',
    learningActionLabel: 'Review Progress',
    description: 'Coordinates your growing settlement, tracking weekly missions, civic growth, and scholar milestones.',
    tiers: buildStandardTiers(120, 11, 4, 1.0, 1, 3),
  },
  {
    id: 'farmstead',
    familyIndex: 5,
    name: 'Sunlit Farmstead',
    subtitle: 'Ch.2 • Golden Wheat Terraces',
    category: 'agriculture',
    assetId: 'farmstead',
    runtimePath: '/world3d/models/kingdom/farmstead.glb',
    regionId: 'west_meadows',
    unlockChapter: 2,
    unlockLevel: 13,
    maxTier: 3,
    anchor: [-22.5, 5.5],
    rotationY: 0.35,
    footprintRadius: 4.1,
    interactionPointOffset: [3.4, 0, 2.5],
    focusOffset: [7.5, 5.0, 8.5],
    focusTargetOffset: [0, 1.8, 0],
    learningRoute: '/learn',
    learningActionLabel: 'Cultivate Skills',
    description: 'Sustains your thriving village with terraced golden grain fields tended by diligent settlement farmers.',
    tiers: buildStandardTiers(95, 13, 3, 0.88, 1, 2),
  },
  {
    id: 'granary',
    familyIndex: 6,
    name: 'Stone Granary Silo',
    subtitle: 'Ch.2 • Harvest & Revision Reserve',
    category: 'agriculture',
    assetId: 'granary',
    runtimePath: '/world3d/models/kingdom/granary.glb',
    regionId: 'west_meadows',
    unlockChapter: 2,
    unlockLevel: 16,
    maxTier: 3,
    anchor: [-16.8, 14.2],
    rotationY: 0.72,
    footprintRadius: 3.1,
    interactionPointOffset: [2.4, 0, -2.4],
    focusOffset: [6.8, 5.2, 7.2],
    focusTargetOffset: [0, 2.5, 0],
    learningRoute: '/learn',
    learningActionLabel: 'Complete Reviews',
    description: 'Preserves long-term knowledge just like spaced-repetition reviews protect mastered concepts from decay.',
    tiers: buildStandardTiers(100, 16, 3, 0.74, 1, 2),
  },

  // ======================== CHAPTER 3 (Levels 21–30): SCHOLARS ========================
  {
    id: 'library-hall',
    familyIndex: 7,
    name: 'Rotunda Library',
    subtitle: 'Ch.3 • Archive of Verified Knowledge',
    category: 'academic',
    assetId: 'library_hall',
    runtimePath: '/world3d/models/kingdom/library_hall.glb',
    regionId: 'north_ridge',
    unlockChapter: 3,
    unlockLevel: 21,
    maxTier: 4,
    anchor: [-11.5, -20.2],
    rotationY: 0.22,
    footprintRadius: 4.3,
    interactionPointOffset: [0, 0, 4.6],
    focusOffset: [-6.5, 6.2, 10.5],
    focusTargetOffset: [0, 3.2, 0],
    learningRoute: '/learn',
    learningActionLabel: 'Explore Concepts',
    description: 'An octagonal domed archive storing flashcards, notes, and verified mastery across every subject.',
    tiers: buildStandardTiers(150, 21, 4, 0.98, 2, 4),
  },
  {
    id: 'training-arena',
    familyIndex: 11,
    name: 'Scholar Training Arena',
    subtitle: 'Ch.3 • Assessment & Mastery Trials',
    category: 'academic',
    assetId: 'training_arena',
    runtimePath: '/world3d/models/kingdom/training_arena.glb',
    regionId: 'west_meadows',
    unlockChapter: 3,
    unlockLevel: 26,
    maxTier: 4,
    anchor: [-27.5, -1.8],
    rotationY: 0.55,
    footprintRadius: 4.7,
    interactionPointOffset: [4.5, 0, 1.5],
    focusOffset: [8.8, 6.5, 9.5],
    focusTargetOffset: [0, 2.2, 0],
    learningRoute: '/learn',
    learningActionLabel: 'Take Assessment',
    description: 'Open-air medieval amphitheater where learners test mastery and resolve misconceptions through verified quizzes.',
    tiers: buildStandardTiers(160, 26, 4, 1.06, 2, 4),
  },

  // ======================== CHAPTER 4 (Levels 31–40): STRONGHOLD ========================
  {
    id: 'watchtower',
    familyIndex: 13,
    name: 'Highland Watchtower',
    subtitle: 'Ch.4 • Beacon of Discipline',
    category: 'defense',
    assetId: 'watchtower',
    runtimePath: '/world3d/models/kingdom/watchtower.glb',
    regionId: 'north_ridge',
    unlockChapter: 4,
    unlockLevel: 31,
    maxTier: 4,
    anchor: [4.2, -21.8],
    rotationY: -0.15,
    footprintRadius: 3.1,
    interactionPointOffset: [0, 0, 3.4],
    focusOffset: [-6.0, 7.2, 10.2],
    focusTargetOffset: [0, 4.2, 0],
    learningRoute: '/home',
    learningActionLabel: 'Guard Your Streak',
    description: 'A crenellated stone watchtower whose beacon burns brightly while your verified learning streak stands strong.',
    tiers: buildStandardTiers(180, 31, 4, 0.78, 2, 4),
  },
  {
    id: 'defensive-gatehouse',
    familyIndex: 14,
    name: 'Kingdom Gatehouse & Walls',
    subtitle: 'Ch.4 • Fortified Northern Bastion',
    category: 'defense',
    assetId: 'defensive_gatehouse',
    runtimePath: '/world3d/models/kingdom/defensive_gatehouse.glb',
    regionId: 'north_ridge',
    unlockChapter: 4,
    unlockLevel: 35,
    maxTier: 4,
    anchor: [-22.5, -20.5],
    rotationY: 0.35,
    footprintRadius: 5.5,
    interactionPointOffset: [0, 0, 5.2],
    focusOffset: [7.5, 7.2, 13.0],
    focusTargetOffset: [0, 3.4, 0],
    learningRoute: '/learn',
    learningActionLabel: 'Master Stronghold Trials',
    description: 'Twin stone gate towers and crenellated battlements marking the transformation from village to fortified kingdom.',
    tiers: buildStandardTiers(220, 35, 4, 1.15, 2, 5),
  },

  // ======================== CHAPTER 5 (Levels 41–50): PROSPERITY ========================
  {
    id: 'marketplace-square',
    familyIndex: 12,
    name: 'Grand Marketplace',
    subtitle: 'Ch.5 • Civic Trade & Fountain Square',
    category: 'commerce',
    assetId: 'marketplace_square',
    runtimePath: '/world3d/models/kingdom/marketplace_square.glb',
    regionId: 'east_highlands',
    unlockChapter: 5,
    unlockLevel: 41,
    maxTier: 4,
    anchor: [24.2, 5.2],
    rotationY: -0.45,
    footprintRadius: 4.4,
    interactionPointOffset: [-4.2, 0, 0],
    focusOffset: [-8.5, 6.2, 9.5],
    focusTargetOffset: [0, 2.0, 0],
    learningRoute: '/learn',
    learningActionLabel: 'Earn Kingdom Coins',
    description: 'Bustling medieval timber stalls and stone fountain celebrating prosperous coin earnings from verified study.',
    tiers: buildStandardTiers(240, 41, 4, 1.0, 2, 5),
  },

  // ======================== CHAPTER 6 (Levels 51–60): DISCOVERY ========================
  {
    id: 'research-lab',
    familyIndex: 9,
    name: 'Research Laboratory',
    subtitle: 'Ch.6 • Applied Science & Discovery Hall',
    category: 'research',
    assetId: 'research_lab',
    runtimePath: '/world3d/models/kingdom/research_lab.glb',
    regionId: 'east_highlands',
    unlockChapter: 6,
    unlockLevel: 51,
    maxTier: 4,
    anchor: [28.5, -6.8],
    rotationY: -0.58,
    footprintRadius: 4.3,
    interactionPointOffset: [-4.0, 0, 1.8],
    focusOffset: [-8.5, 6.2, 10.0],
    focusTargetOffset: [0, 3.0, 0],
    learningRoute: '/xira',
    learningActionLabel: 'Research with XIRA',
    description: 'Skylit medieval laboratory where learners explore deep STEM concepts and earn rare Knowledge Crystals.',
    tiers: buildStandardTiers(280, 51, 4, 0.96, 3, 6),
  },
  {
    id: 'observatory-tower',
    familyIndex: 10,
    name: 'Royal Observatory',
    subtitle: 'Ch.6 • Celestial Astrolabe Spire',
    category: 'research',
    assetId: 'observatory_tower',
    runtimePath: '/world3d/models/kingdom/observatory_tower.glb',
    regionId: 'east_highlands',
    unlockChapter: 6,
    unlockLevel: 55,
    maxTier: 4,
    anchor: [32.5, -14.8],
    rotationY: -0.75,
    footprintRadius: 3.6,
    interactionPointOffset: [-3.2, 0, 2.8],
    focusOffset: [-8.0, 8.8, 12.0],
    focusTargetOffset: [0, 5.2, 0],
    learningRoute: '/learn',
    learningActionLabel: 'Chart New Subjects',
    description: 'A soaring astronomical dome with brass telescope charting multi-disciplinary mastery across your kingdom.',
    tiers: buildStandardTiers(310, 55, 4, 0.86, 3, 6),
  },
  {
    id: 'crystal-tower',
    familyIndex: 20,
    name: 'Crystal Spire',
    subtitle: 'Ch.6 • Knowledge Crystal Beacon',
    category: 'monument',
    assetId: 'crystal_tower',
    runtimePath: '/world3d/models/kingdom/crystal_tower.glb',
    regionId: 'east_highlands',
    unlockChapter: 6,
    unlockLevel: 58,
    maxTier: 4,
    anchor: [25.5, 16.5],
    rotationY: -0.35,
    footprintRadius: 3.2,
    interactionPointOffset: [-3.0, 0, -2.0],
    focusOffset: [-7.5, 8.5, 10.8],
    focusTargetOffset: [0, 5.4, 0],
    learningRoute: '/learn',
    learningActionLabel: 'Earn Knowledge Crystals',
    description: 'Fluted ashlar spire cradling a luminous sapphire Knowledge Crystal forged from sustained mastery milestones.',
    tiers: buildStandardTiers(340, 58, 4, 0.82, 4, 8),
  },

  // ======================== CHAPTER 7 (Levels 61–70): KINGDOM ========================
  {
    id: 'royal-castle',
    familyIndex: 16,
    name: 'Royal Castle of Knowledge',
    subtitle: 'Ch.7 • Sovereign Citadel Keep',
    category: 'royal',
    assetId: 'royal_castle',
    runtimePath: '/world3d/models/kingdom/royal_castle.glb',
    regionId: 'royal_citadel',
    unlockChapter: 7,
    unlockLevel: 61,
    maxTier: 4,
    anchor: [-3.5, -31.0],
    rotationY: 0.08,
    footprintRadius: 6.4,
    interactionPointOffset: [0, 0, 6.8],
    focusOffset: [-10.5, 11.5, 17.5],
    focusTargetOffset: [0, 5.5, 0],
    learningRoute: '/learn',
    learningActionLabel: 'Lead Your Kingdom',
    description: 'Four-towered medieval keep crowning the northern highlands—the unmistakable emblem of a scholar sovereign.',
    tiers: buildStandardTiers(420, 61, 4, 1.35, 5, 10),
  },
  {
    id: 'royal-council-hall',
    familyIndex: 17,
    name: 'Royal Council Hall',
    subtitle: 'Ch.7 • Colonnaded Hall of Wisdom',
    category: 'royal',
    assetId: 'royal_council_hall',
    runtimePath: '/world3d/models/kingdom/royal_council_hall.glb',
    regionId: 'royal_citadel',
    unlockChapter: 7,
    unlockLevel: 66,
    maxTier: 4,
    anchor: [-18.5, -31.5],
    rotationY: 0.28,
    footprintRadius: 5.0,
    interactionPointOffset: [0, 0, 5.4],
    focusOffset: [8.5, 7.5, 13.5],
    focusTargetOffset: [0, 3.6, 0],
    learningRoute: '/xira',
    learningActionLabel: 'Convene with XIRA',
    description: 'Stepped stone podium and gilded colonnade honoring deep cross-subject synthesis and mastery.',
    tiers: buildStandardTiers(390, 66, 4, 1.12, 4, 8),
  },

  // ======================== CHAPTER 8 (Levels 71–80): LOST TERRITORIES ========================
  {
    id: 'ancient-ruins-arch',
    familyIndex: 22,
    name: 'Ancient Lore Ruins',
    subtitle: 'Ch.8 • Lost Territories Expedition Site',
    category: 'landmark',
    assetId: 'ancient_ruins_arch',
    runtimePath: '/world3d/models/kingdom/ancient_ruins_arch.glb',
    regionId: 'lost_territories',
    unlockChapter: 8,
    unlockLevel: 71,
    maxTier: 2,
    anchor: [33.5, 10.5],
    rotationY: -0.95,
    footprintRadius: 4.2,
    interactionPointOffset: [-3.8, 0, 1.5],
    focusOffset: [-8.5, 5.8, 9.5],
    focusTargetOffset: [0, 2.4, 0],
    learningRoute: '/learn',
    learningActionLabel: 'Unlock Lost Knowledge',
    description: 'Original mossy granite arches and a luminous sapphire obelisk hidden in the newly unlocked eastern wilds.',
    tiers: buildStandardTiers(360, 71, 2, 0.95, 3, 5),
  },

  // ======================== CHAPTER 9 (Levels 81–90): GOLDEN AGE ========================
  {
    id: 'grand-academy',
    familyIndex: 18,
    name: 'Grand Imperial Academy',
    subtitle: 'Ch.9 • Triple-Wing University Citadel',
    category: 'academic',
    assetId: 'grand_academy',
    runtimePath: '/world3d/models/kingdom/grand_academy.glb',
    regionId: 'royal_citadel',
    unlockChapter: 9,
    unlockLevel: 81,
    maxTier: 4,
    anchor: [-34.5, -16.5],
    rotationY: 0.62,
    footprintRadius: 6.5,
    interactionPointOffset: [5.5, 0, 3.8],
    focusOffset: [11.5, 10.5, 16.0],
    focusTargetOffset: [0, 5.2, 0],
    learningRoute: '/learn',
    learningActionLabel: 'Enter Grand Academy',
    description: 'Monumental triple-wing domed citadel symbolizing the Golden Age of your learning mastery.',
    tiers: buildStandardTiers(520, 81, 4, 1.38, 6, 12),
  },
  {
    id: 'knowledge-monument',
    familyIndex: 19,
    name: 'Monument of Eternal Knowledge',
    subtitle: 'Ch.9 • Golden Astrolabe Pavilion',
    category: 'monument',
    assetId: 'knowledge_monument',
    runtimePath: '/world3d/models/kingdom/knowledge_monument.glb',
    regionId: 'east_highlands',
    unlockChapter: 9,
    unlockLevel: 85,
    maxTier: 3,
    anchor: [29.5, 25.5],
    rotationY: -0.65,
    footprintRadius: 3.9,
    interactionPointOffset: [-3.5, 0, -2.5],
    focusOffset: [-8.0, 6.8, 10.5],
    focusTargetOffset: [0, 3.5, 0],
    learningRoute: '/home',
    learningActionLabel: 'Inspect Achievements',
    description: 'A gilded four-column pavilion suspending a radiant sapphire crystal in tribute to relentless scholarship.',
    tiers: buildStandardTiers(480, 85, 3, 0.92, 5, 10),
  },

  // ======================== CHAPTER 10 (Levels 91–100): ETERNAL KINGDOM ========================
  {
    id: 'grand-reward-vault',
    familyIndex: 21,
    name: 'Grand Reward Vault',
    subtitle: 'Ch.10 • Eternal Kingdom Treasury',
    category: 'royal',
    assetId: 'grand_reward_vault',
    runtimePath: '/world3d/models/kingdom/grand_reward_vault.glb',
    regionId: 'royal_citadel',
    unlockChapter: 10,
    unlockLevel: 95,
    maxTier: 4,
    anchor: [10.5, -31.5],
    rotationY: -0.25,
    footprintRadius: 5.0,
    interactionPointOffset: [0, 0, 5.4],
    focusOffset: [-8.5, 7.8, 13.2],
    focusTargetOffset: [0, 4.0, 0],
    learningRoute: '/home',
    learningActionLabel: 'View Eternal Legacy',
    description: 'Fortified golden-domed treasury housing your kingdom’s highest academic honors and Level 100 Eternal Crown.',
    tiers: buildStandardTiers(650, 95, 4, 1.15, 8, 15),
  },
];

export function getBuildingById(id: string): KingdomBuildingDefinition | undefined {
  return KINGDOM_BUILDINGS.find((b) => b.id === id);
}

export function getUnlockedBuildingsForLevel(level: number): KingdomBuildingDefinition[] {
  return KINGDOM_BUILDINGS.filter((b) => b.unlockLevel <= level);
}

export function getBuildingWorldPosition(def: KingdomBuildingDefinition): [number, number, number] {
  if (def.spansWater) {
    return [def.anchor[0], 1.32, def.anchor[1]];
  }
  const y = sampleTerrainHeight(def.anchor[0], def.anchor[1]) - 0.06;
  return [def.anchor[0], y, def.anchor[1]];
}

export function getNextUpgradeSpec(
  def: KingdomBuildingDefinition,
  currentTier: BuildingTier
): BuildingTierUpgradeSpec | null {
  if (currentTier >= def.maxTier) return null;
  return def.tiers.find((t) => t.tier === currentTier + 1) ?? null;
}

export interface BuildingPlacementAuditIssue {
  buildingId: string;
  issue: string;
}

/**
 * Deterministic geometry & collision validator ensuring NO building overlaps rivers,
 * falls outside world bounds, blocks cobblestone pathways, or intersects another building.
 */
export function auditKingdomBuildingPlacements(): BuildingPlacementAuditIssue[] {
  const issues: BuildingPlacementAuditIssue[] = [];

  for (let i = 0; i < KINGDOM_BUILDINGS.length; i++) {
    const a = KINGDOM_BUILDINGS[i];
    const [ax, az] = a.anchor;

    if (Math.abs(ax) > WORLD_HALF - 6 || Math.abs(az) > WORLD_HALF - 6) {
      issues.push({ buildingId: a.id, issue: `Outside safe world boundary: (${ax}, ${az})` });
    }

    if (!a.spansWater) {
      const y = sampleTerrainHeight(ax, az);
      if (y < WATER_LEVEL + 0.35) {
        issues.push({ buildingId: a.id, issue: `Placed in or too close to water (y=${y})` });
      }
      if (az > -17.5 && distanceToRiverCenter(ax, az) < riverHalfWidth(az) + a.footprintRadius * 0.45) {
        issues.push({ buildingId: a.id, issue: `Overlaps river channel at (${ax}, ${az})` });
      }
      const pathW = samplePathwayWeight(ax, az);
      if (pathW > 0.78) {
        issues.push({ buildingId: a.id, issue: `Blocks cobblestone pathway (weight=${pathW.toFixed(2)})` });
      }
    }

    for (let j = i + 1; j < KINGDOM_BUILDINGS.length; j++) {
      const b = KINGDOM_BUILDINGS[j];
      const dist = Math.hypot(ax - b.anchor[0], az - b.anchor[1]);
      const minSep = (a.footprintRadius + b.footprintRadius) * 0.92;
      if (dist < minSep) {
        issues.push({
          buildingId: a.id,
          issue: `Footprint overlap with ${b.id} (dist=${dist.toFixed(2)}m < min=${minSep.toFixed(2)}m)`,
        });
      }
    }
  }

  return issues;
}
