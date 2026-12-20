/**
 * XIRA Vision — Strongly Typed Visual Planning, Provider & Quality Contracts
 */

import type { ProgrammaticVisualKind, ProgrammaticVisualSpec } from '../../visualEngine/types';

export type VisualModality =
  | 'curated_asset'
  | 'programmatic_diagram'
  | 'licensed_reference_image'
  | 'interactive_simulation'
  | 'ai_illustration'
  | 'safe_fallback';

export type VisualProviderId =
  | 'curated_assets'
  | 'programmatic_svg'
  | 'wikimedia_commons'
  | 'interactive_simulation'
  | 'optional_comfyui_flux'
  | 'safe_fallback';

export interface VisualPlan {
  planVersion: '1.0.0';
  conceptSlug: string;
  conceptName: string;
  stepId: string;
  stepNumber: number;
  conceptToVisualize: string;
  keyObjects: string[];
  scientificRelationships: string[];
  preferredModality: VisualModality;
  recommendedProgrammaticKind: ProgrammaticVisualKind;
  requiredLabels: string[];
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  expectedInteraction: string;
  accessibility: {
    altText: string;
    reducedMotionSafe: boolean;
    screenReaderSummary: string;
  };
  selectedProvider: VisualProviderId;
  allowReferencePhoto: boolean;
  requiresDeterministicMath: boolean;
  disclaimer?: string;
}

export interface WikimediaImageAsset {
  provider: 'wikimedia_commons';
  title: string;
  imageUrl: string;
  thumbUrl: string;
  sourcePageUrl: string;
  author: string;
  licenseName: string;
  licenseUrl: string;
  attributionText: string;
  mimeType: string;
  width: number;
  height: number;
  sizeBytes: number;
  relevanceScore: number;
  educationalDisclaimer: string;
}

export interface VisualQualityCheckItem {
  name: string;
  passed: boolean;
  detail: string;
}

export interface VisualQualityReport {
  passed: boolean;
  score: number; // 0..100
  checks: VisualQualityCheckItem[];
  issues: string[];
  fallbackTriggered: boolean;
  scientificallyVerified: boolean;
  verificationBasis: 'curated_authored' | 'deterministic_validated' | 'oer_licensed_reference' | 'fallback_safe';
}

export interface VisualAssetCacheRecord {
  cacheKey: string;
  conceptSlug: string;
  lessonId: string;
  stepId: string;
  specVersion: string;
  provider: VisualProviderId;
  modelId?: string;
  attribution?: string;
  license: string;
  contentHash: string;
  validationStatus: 'validated' | 'fallback' | 'rejected';
  storageRef?: string;
  visualSpec?: ProgrammaticVisualSpec;
  referenceImage?: WikimediaImageAsset;
  plan?: VisualPlan;
  quality?: VisualQualityReport;
  createdAt: number;
  expiresAt: number;
}
