/**
 * XPEDITION World — The Kingdom of Knowledge (Phase 4A.3)
 * First Realistic 3D Settlement Configuration, Graphics Presets & Camera Presets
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
 * Genuine Real-Time 3D Graphics Quality Presets.
 * Every playable level renders real 3D geometry — NEVER 2.5D sprites or static backgrounds.
 */
export const GRAPHICS_PRESETS: Record<GraphicsQuality, GraphicsPresetConfig> = {
  low: {
    id: 'low',
    label: 'Low (3D)',
    description: 'Optimized genuine 3D for integrated GPUs & mobile browsers (1x DPR, LOD1 forest)',
    maxDpr: 1.0,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    terrainSegments: 72,
    oakTreeCount: 44,
    pineTreeCount: 54,
    boulderCount: 22,
    grassClusterCount: 140,
    useForestLod1: true,
    waterfallParticleCount: 28,
    chimneySmokeCount: 12,
    waterWaveDetail: 1,
    fogFar: 92,
  },
  medium: {
    id: 'medium',
    label: 'Medium (3D)',
    description: 'Balanced 3D detail, soft shadows, dense forest & animated water',
    maxDpr: 1.25,
    shadowsEnabled: true,
    shadowMapSize: 1536,
    terrainSegments: 96,
    oakTreeCount: 68,
    pineTreeCount: 84,
    boulderCount: 34,
    grassClusterCount: 320,
    useForestLod1: false,
    waterfallParticleCount: 48,
    chimneySmokeCount: 20,
    waterWaveDetail: 2,
    fogFar: 105,
  },
  high: {
    id: 'high',
    label: 'High (3D)',
    description: 'Full LOD0 architecture, crisp 2048px shadows & lush forest canopy',
    maxDpr: 1.5,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    terrainSegments: 120,
    oakTreeCount: 92,
    pineTreeCount: 112,
    boulderCount: 44,
    grassClusterCount: 520,
    useForestLod1: false,
    waterfallParticleCount: 72,
    chimneySmokeCount: 28,
    waterWaveDetail: 3,
    fogFar: 115,
  },
  ultra: {
    id: 'ultra',
    label: 'Ultra (3D)',
    description: 'Maximum resolution, maximum forest density & full environmental animation',
    maxDpr: 2.0,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    terrainSegments: 128,
    oakTreeCount: 112,
    pineTreeCount: 136,
    boulderCount: 56,
    grassClusterCount: 720,
    useForestLod1: false,
    waterfallParticleCount: 96,
    chimneySmokeCount: 36,
    waterWaveDetail: 3,
    fogFar: 125,
  },
};

/**
 * First Realistic 3D Settlement — All 4 Interactive Original Medieval Landmarks.
 * Coordinates are grounded directly onto `sampleTerrainHeight(x, z)`.
 */
export const FIRST_SETTLEMENT_BUILDINGS: SettlementBuildingSpec[] = [
  {
    id: 'academy-hall',
    name: 'Academy of Knowledge',
    subtitle: 'Chapter 1 Landmark • Tier 1 Hall',
    category: 'academy',
    assetId: 'academy_hall',
    tier: 1,
    tierLabel: 'Basic Foundation',
    position: [0.0, sampleTerrainHeight(0.0, -6.2) - 0.06, -6.2],
    rotationY: 0.0,
    scale: 1.0,
    footprintRadius: 4.5,
    focusOffset: [-6.4, 5.6, 10.6],
    focusTargetOffset: [0.6, 3.2, 0.0],
    learningRoute: '/learn',
    learningActionLabel: 'Enter Academy Lessons',
    description:
      'The scholarly heart of your kingdom. Every verified concept you master strengthens its halls, library spire, and banners of knowledge.',
    architecturalNotes:
      'Original ashlar masonry base, cantilevered Tudor oak half-timbering, royal-blue glazed tile roof, octagonal observatory tower & gold astrolabe finial.',
    unlockedAtChapter: 1,
    chimneyWorldOffset: [-2.65, 7.25, -1.25],
  },
  {
    id: 'craftsman-workshop',
    name: 'Craftsman Workshop',
    subtitle: 'Applied Skills & Forge • Tier 1',
    category: 'workshop',
    assetId: 'craftsman_workshop',
    tier: 1,
    tierLabel: 'Basic Forge',
    position: [-11.4, sampleTerrainHeight(-11.4, 1.4) - 0.06, 1.4],
    rotationY: Math.PI * 0.32,
    scale: 1.0,
    footprintRadius: 3.9,
    focusOffset: [7.2, 4.8, 7.6],
    focusTargetOffset: [0.0, 2.2, 0.0],
    learningRoute: '/class/neural-networks',
    learningActionLabel: 'Practice in Classroom',
    description:
      'Where theory turns into hands-on mastery. Complete guided interactive projects and problem-solving labs to earn coins and forge kingdom upgrades.',
    architecturalNotes:
      'Cobblestone foundation, oak-framed timber hall, external glowing hearth chimney, covered outdoor anvil & barrel bay, spoked wooden mill wheel.',
    unlockedAtChapter: 1,
    chimneyWorldOffset: [1.15, 5.55, -2.45],
  },
  {
    id: 'scholar-cottage',
    name: "Scholar's Cottage",
    subtitle: 'Living Settlement Quarters • Tier 1',
    category: 'residential',
    assetId: 'scholar_cottage',
    tier: 1,
    tierLabel: 'Timber Cottage',
    position: [-5.8, sampleTerrainHeight(-5.8, 10.6) - 0.06, 10.6],
    rotationY: Math.PI * 0.78,
    scale: 1.0,
    footprintRadius: 3.2,
    focusOffset: [6.4, 4.2, -6.8],
    focusTargetOffset: [0.0, 1.9, 0.0],
    learningRoute: '/home',
    learningActionLabel: 'View Daily Streak',
    description:
      'Home to your kingdom’s scholars and villagers. Sustaining daily verified learning streaks expands residential quarters and welcomes new settlers.',
    architecturalNotes:
      'Dressed stone base, lime-plaster upper gable with dark timber framing, royal-blue tiled roof with gold finials, covered porch & stacked firewood.',
    unlockedAtChapter: 1,
    chimneyWorldOffset: [1.98, 5.05, 0.92],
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
    footprintRadius: 4.1,
    focusOffset: [-6.5, 4.6, 8.8],
    focusTargetOffset: [0.0, 1.2, 0.0],
    learningRoute: '/xira',
    learningActionLabel: 'Ask XIRA Guide',
    description:
      'A lantern-lit medieval stone arch spanning the forest river, connecting the founding clearing to the misty eastern highlands and future kingdom chapters.',
    architecturalNotes:
      'Multi-segment parabolic masonry arch with deep riverbank abutments, crenellated stone parapets & four royal-blue and gold lantern piers.',
    unlockedAtChapter: 1,
  },
];

/** Curated interactive 3D camera viewpoints (aerial, ground, close-up, waterfall, mobile). */
export const CAMERA_PRESETS: Record<CameraPresetId, CameraPresetSpec> = {
  aerial: {
    id: 'aerial',
    label: 'Aerial Overview',
    position: [-15.5, 19.5, 25.5],
    target: [1.5, 2.5, 0.5],
  },
  ground: {
    id: 'ground',
    label: 'Village Plaza',
    position: [-1.8, 4.3, 12.2],
    target: [0.0, 3.2, -4.5],
  },
  closeup: {
    id: 'closeup',
    label: 'Academy Close-Up',
    position: [6.8, 6.4, 4.2],
    target: [0.6, 3.6, -6.2],
  },
  waterfall: {
    id: 'waterfall',
    label: 'River & Waterfall',
    position: [22.8, 9.2, 8.6],
    target: [13.4, 3.4, -8.5],
  },
  mobile: {
    id: 'mobile',
    label: 'Mobile Framing',
    position: [-14.0, 21.0, 29.0],
    target: [1.2, 2.5, 0.8],
  },
};

/** Safe default quality detection based on hardware concurrency & viewport width. */
export function detectInitialGraphicsQuality(): GraphicsQuality {
  if (typeof window === 'undefined') return 'medium';
  const cores = navigator.hardwareConcurrency || 4;
  const isSmallViewport = window.innerWidth < 768;
  if (isSmallViewport || cores <= 4) return 'low';
  return 'medium';
}
