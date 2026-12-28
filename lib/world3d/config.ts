/**
 * XPEDITION World — The Kingdom of Knowledge (Phase 4A.3-R)
 * Visual Quality Presets, Interactive Landmarks & 7 Curated Camera Presets
 */

import {
  BRIDGE_CENTER_X,
  BRIDGE_CENTER_Z,
  sampleTerrainHeight,
} from './terrain';
import type {
  CameraPresetId,
  CameraPresetSpec,
  GraphicsPresetConfig,
  GraphicsQuality,
  SettlementBuildingSpec,
} from './types';

export const WORLD_TITLE = 'XPEDITION WORLD — THE KINGDOM OF KNOWLEDGE';
export const WORLD_TAGLINE = 'Every lesson builds your legacy.';
export const SETTLEMENT_SEED = 42041;

/**
 * Four Genuine Real-Time 3D Graphics Quality Presets with meaningful visual &
 * performance differentiation across DPR, shadow resolution, terrain normal maps,
 * foliage density, LOD selection, and atmospheric effects.
 */
export const GRAPHICS_PRESETS: Record<GraphicsQuality, GraphicsPresetConfig> = {
  low: {
    id: 'low',
    label: 'Low (3D)',
    description: 'Optimized mobile/Android WebView genuine 3D (1x DPR, LOD1 trees, lean flora, fast lighting)',
    maxDpr: 1.0,
    shadowsEnabled: false,
    shadowMapSize: 512,
    envIntensity: 0.36,
    enableTerrainNormalMaps: false,
    enableAtmosphereMotes: false,
    terrainSegments: 64,
    oakTreeCount: 24,
    birchTreeCount: 14,
    pineTreeCount: 28,
    bushCount: 28,
    fernCount: 32,
    boulderCount: 20,
    grassClusterCount: 120,
    useForestLod1: true,
    waterfallParticleCount: 16,
    chimneySmokeCount: 8,
    waterWaveDetail: 1,
    fogNear: 74,
    fogFar: 195,
  },
  medium: {
    id: 'medium',
    label: 'Medium (3D)',
    description: 'Balanced 3D with CC0 PBR terrain normals, multi-species forest & sky IBL',
    maxDpr: 1.25,
    shadowsEnabled: true,
    shadowMapSize: 1536,
    envIntensity: 0.42,
    enableTerrainNormalMaps: true,
    enableAtmosphereMotes: false,
    terrainSegments: 96,
    oakTreeCount: 44,
    birchTreeCount: 26,
    pineTreeCount: 54,
    bushCount: 60,
    fernCount: 84,
    boulderCount: 36,
    grassClusterCount: 360,
    useForestLod1: false,
    waterfallParticleCount: 34,
    chimneySmokeCount: 16,
    waterWaveDetail: 2,
    fogNear: 78,
    fogFar: 205,
  },
  high: {
    id: 'high',
    label: 'High (3D)',
    description: 'Rich LOD0 architecture, 2048px soft shadows, dense forest understory & sunlit motes',
    maxDpr: 1.5,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    envIntensity: 0.46,
    enableTerrainNormalMaps: true,
    enableAtmosphereMotes: true,
    terrainSegments: 120,
    oakTreeCount: 62,
    birchTreeCount: 38,
    pineTreeCount: 74,
    bushCount: 92,
    fernCount: 132,
    boulderCount: 48,
    grassClusterCount: 580,
    useForestLod1: false,
    waterfallParticleCount: 48,
    chimneySmokeCount: 22,
    waterWaveDetail: 3,
    fogNear: 82,
    fogFar: 215,
  },
  ultra: {
    id: 'ultra',
    label: 'Ultra (3D)',
    description: 'Maximum visual quality: 2x DPR, dense multi-species forest, flowers, ferns & full PBR',
    maxDpr: 2.0,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    envIntensity: 0.50,
    enableTerrainNormalMaps: true,
    enableAtmosphereMotes: true,
    terrainSegments: 136,
    oakTreeCount: 78,
    birchTreeCount: 48,
    pineTreeCount: 94,
    bushCount: 128,
    fernCount: 180,
    boulderCount: 58,
    grassClusterCount: 820,
    useForestLod1: false,
    waterfallParticleCount: 62,
    chimneySmokeCount: 28,
    waterWaveDetail: 3,
    fogNear: 86,
    fogFar: 225,
  },
};

export const FIRST_SETTLEMENT_BUILDINGS: SettlementBuildingSpec[] = [
  {
    id: 'academy-hall',
    name: 'Academy of Knowledge',
    subtitle: 'Chapter 1 Landmark • Grand Scholar Hall',
    category: 'academy',
    assetId: 'academy_hall',
    tier: 1,
    tierLabel: 'Founding Academy',
    position: [0.0, sampleTerrainHeight(0.0, -6.4) - 0.06, -6.4],
    rotationY: 0.0,
    scale: 1.0,
    footprintRadius: 5.2,
    focusOffset: [-5.8, 5.4, 11.4],
    focusTargetOffset: [0.5, 3.6, -0.4],
    learningRoute: '/learn',
    learningActionLabel: 'Enter Academy Lessons',
    description:
      'The scholarly heart of your kingdom. Every verified concept you master strengthens its cloister halls, library wing, and observatory spire.',
    architecturalNotes:
      'L-shaped medieval masonry complex with arched columned cloister, rose-window library wing, Tudor timber overhang, octagonal observatory spire & CC0 stone/tile PBR.',
    unlockedAtChapter: 1,
    chimneyWorldOffset: [-2.85, 8.05, -1.35],
  },
  {
    id: 'craftsman-workshop',
    name: 'Artisan Guildhall & Forge',
    subtitle: 'Applied Skills & Smithy • Tier 1',
    category: 'workshop',
    assetId: 'craftsman_workshop',
    tier: 1,
    tierLabel: 'Founding Forge',
    position: [-11.6, sampleTerrainHeight(-11.6, 1.4) - 0.06, 1.4],
    rotationY: Math.PI * 0.32,
    scale: 1.0,
    footprintRadius: 4.3,
    focusOffset: [7.5, 4.8, 8.2],
    focusTargetOffset: [0.0, 2.4, 0.0],
    learningRoute: '/class/neural-networks',
    learningActionLabel: 'Practice in Classroom',
    description:
      'Where theory turns into hands-on mastery. Complete guided interactive projects and problem-solving labs to earn coins and forge kingdom upgrades.',
    architecturalNotes:
      'Asymmetric stone-and-timber guildhall with smeltery annex, tapered riverstone forge chimney, covered anvil workyard, oak quenching barrels & spoked mill wheel.',
    unlockedAtChapter: 1,
    chimneyWorldOffset: [1.95, 5.95, -3.55],
  },
  {
    id: 'scholar-cottage',
    name: "Scholar's Cottage",
    subtitle: 'Living Settlement Quarters • Tier 1',
    category: 'residential',
    assetId: 'scholar_cottage',
    tier: 1,
    tierLabel: 'Half-Timbered Cottage',
    position: [-5.8, sampleTerrainHeight(-5.8, 10.8) - 0.06, 10.8],
    rotationY: Math.PI * 0.78,
    scale: 1.0,
    footprintRadius: 3.6,
    focusOffset: [6.8, 4.4, -7.2],
    focusTargetOffset: [0.0, 2.0, 0.0],
    learningRoute: '/home',
    learningActionLabel: 'View Daily Streak',
    description:
      'Home to your kingdom’s scholars and villagers. Sustaining daily verified learning streaks expands residential quarters and welcomes new settlers.',
    architecturalNotes:
      'L-wing medieval storybook cottage with fieldstone plinth, jettied Tudor upper floor, steep royal-blue tiled cross-gable roof, covered porch & flowerboxes.',
    unlockedAtChapter: 1,
    chimneyWorldOffset: [2.15, 5.65, 1.02],
  },
  {
    id: 'stone-arch-bridge',
    name: 'Riverwatch Stone Bridge',
    subtitle: 'Eastern Crossing • Tier 1 Masonry',
    category: 'infrastructure',
    assetId: 'stone_arch_bridge',
    tier: 1,
    tierLabel: 'Arched Stone Span',
    position: [BRIDGE_CENTER_X, 1.32, BRIDGE_CENTER_Z],
    rotationY: 0.0,
    scale: 1.0,
    footprintRadius: 4.4,
    focusOffset: [-6.8, 4.6, 8.8],
    focusTargetOffset: [0.0, 1.3, 0.0],
    learningRoute: '/xira',
    learningActionLabel: 'Ask XIRA Guide',
    description:
      'A lantern-lit medieval stone arch spanning the forest river, connecting the founding clearing to the eastern highlands and future kingdom chapters.',
    architecturalNotes:
      '15-segment cambered parabolic masonry arch with cobblestone deck, weathered river cutwaters, stepped parapets & four royal-blue and gold lanterns.',
    unlockedAtChapter: 1,
  },
];

export const CAMERA_PRESETS: Record<CameraPresetId, CameraPresetSpec> = {
  aerial: {
    id: 'aerial',
    label: 'Aerial',
    position: [-14.2, 18.2, 22.8],
    target: [0.8, 2.5, -1.2],
  },
  ground: {
    id: 'ground',
    label: 'Plaza',
    position: [-2.2, 4.2, 11.8],
    target: [0.2, 3.3, -4.8],
  },
  closeup: {
    id: 'closeup',
    label: 'Academy',
    position: [-5.8, 6.2, 5.2],
    target: [0.5, 4.0, -6.4],
  },
  forest: {
    id: 'forest',
    label: 'Forest',
    position: [-13.5, 5.0, -11.5],
    target: [-23.5, 3.6, -19.5],
  },
  waterfall: {
    id: 'waterfall',
    label: 'Waterfall',
    position: [23.8, 8.8, 9.4],
    target: [14.0, 3.3, -7.8],
  },
  villager: {
    id: 'villager',
    label: 'Villager',
    position: [2.6, 3.9, 6.0],
    target: [0.2, 3.2, 2.6],
  },
  mobile: {
    id: 'mobile',
    label: 'Mobile',
    position: [-13.5, 20.8, 26.8],
    target: [0.6, 2.4, -0.8],
  },
};

export function detectInitialGraphicsQuality(): GraphicsQuality {
  if (typeof window === 'undefined') return 'medium';
  const cores = navigator.hardwareConcurrency || 4;
  const deviceMemory = (navigator as unknown as { deviceMemory?: number }).deviceMemory;
  const ua = navigator.userAgent || '';
  const isAndroidOrMobileUa = /Android|Mobile|iPhone|iPad|wv\b/i.test(ua);
  const isSmallViewport = window.innerWidth < 768;
  if (isAndroidOrMobileUa || isSmallViewport || cores <= 4 || (typeof deviceMemory === 'number' && deviceMemory <= 4)) {
    return 'low';
  }
  return 'medium';
}
