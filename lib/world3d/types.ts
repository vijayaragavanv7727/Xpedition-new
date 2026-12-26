/**
 * XPEDITION World — The Kingdom of Knowledge (Phase 4A.3-R)
 * Core Real-Time 3D Engine Types
 */

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

export type CameraPresetId =
  | 'aerial'
  | 'ground'
  | 'closeup'
  | 'forest'
  | 'waterfall'
  | 'villager'
  | 'mobile';

export interface GraphicsPresetConfig {
  id: GraphicsQuality;
  label: string;
  description: string;
  maxDpr: number;
  shadowsEnabled: boolean;
  shadowMapSize: number;
  envIntensity: number;
  enableTerrainNormalMaps: boolean;
  enableAtmosphereMotes: boolean;
  terrainSegments: number;
  oakTreeCount: number;
  birchTreeCount: number;
  pineTreeCount: number;
  bushCount: number;
  fernCount: number;
  boulderCount: number;
  grassClusterCount: number;
  useForestLod1: boolean;
  waterfallParticleCount: number;
  chimneySmokeCount: number;
  waterWaveDetail: number;
  fogNear: number;
  fogFar: number;
}

export interface SettlementBuildingSpec {
  id: string;
  name: string;
  subtitle: string;
  category: 'academy' | 'workshop' | 'residential' | 'infrastructure';
  assetId: string;
  tier: 1 | 2 | 3 | 4;
  tierLabel: string;
  position: [number, number, number];
  rotationY: number;
  scale: number;
  footprintRadius: number;
  focusOffset: [number, number, number];
  focusTargetOffset: [number, number, number];
  learningRoute: string;
  learningActionLabel: string;
  description: string;
  architecturalNotes: string;
  unlockedAtChapter: number;
  chimneyWorldOffset?: [number, number, number];
}

export interface CameraPresetSpec {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export interface World3DDiagnostics {
  fps: number;
  avgFrameMs: number;
  p50FrameMs: number;
  p95FrameMs: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  jsHeapMb: number | null;
  webglRenderer: string;
  quality: GraphicsQuality;
  assetCountLoaded: number;
}
