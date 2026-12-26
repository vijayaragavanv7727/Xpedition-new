/**
 * XPEDITION Phase 3A.1 — Milestone 3A.1.2: Universal Multimedia Schema
 * + Section 19: Future Phase 3A.2 Generative Image Provider Interface
 *
 * Backward-compatible, strongly typed educational multimedia contracts.
 * Unknown metadata fields MUST remain explicitly 'unknown' or null — never fabricated.
 */

export type MultimediaMediaType =
  | 'static_image'
  | 'educational_illustration'
  | 'scientific_diagram'
  | 'educational_video'
  | 'experiment_video'
  | 'gif_animation'
  | 'interactive_simulation'
  | 'math_graph'
  | 'procedural_3d'
  | 'external_3d_resource'
  | 'text_fallback';

export type MultimediaProviderId =
  | 'wikimedia_commons'
  | 'youtube_official'
  | 'nasa_library'
  | 'openverse'
  | 'oer_curated'
  | 'xpedition_deterministic';

export type EmbeddingPermission = 'allowed' | 'external_link_only' | 'unknown';
export type CommercialUsePermission = 'allowed' | 'non_commercial' | 'unknown';
export type MultimediaVerificationStatus =
  | 'verified_live'
  | 'verified_fixture'
  | 'verified_deterministic'
  | 'external_link_only'
  | 'rejected';

export type MultimediaLanguage = 'english' | 'tanglish' | 'tamil' | 'unknown';
export type EducationalDifficulty = 'beginner' | 'intermediate' | 'advanced';

export interface VerifiedMediaSegment {
  startSeconds: number;
  endSeconds: number | null;
  source: 'verified_chapters' | 'verified_metadata';
}

export interface MultimediaAccessibilityMeta {
  altText: string;
  captionsAvailable: 'yes' | 'no' | 'unknown';
  transcriptAvailable: 'yes' | 'no' | 'unknown';
  reducedMotionSafe: boolean;
  keyboardAccessible: boolean;
}

export interface MultimediaFallbackSummary {
  mediaType: 'scientific_diagram' | 'interactive_simulation' | 'math_graph' | 'text_fallback';
  title: string;
  description: string;
}

export interface MultimediaResourceV1 {
  schemaVersion: '1.0.0';
  resourceId: string;
  conceptId: string;
  lessonStepId: string;
  mediaType: MultimediaMediaType;
  title: string;
  description: string;
  provider: MultimediaProviderId;
  originalSourceUrl: string;
  authorizedEmbedUrl: string | null;
  thumbnailUrl: string | null;
  creatorOrOrg: string;
  licenseName: string; // e.g. 'CC BY-SA 4.0', 'Public Domain (NASA)', 'Standard YouTube License', or 'unknown'
  licenseUrl: string | null;
  attributionText: string;
  embeddingPermission: EmbeddingPermission;
  commercialUsePermission: CommercialUsePermission;
  educationalRelevanceScore: number; // 0..1 metadata-based relevance estimate
  sourceTrustScore: number; // 0..1 provider/source trust signal
  difficultyLevel: EducationalDifficulty;
  language: MultimediaLanguage;
  durationSeconds: number | null;
  verifiedSegment: VerifiedMediaSegment | null;
  retrievedAt: string; // UTC ISO-8601
  expiresAt: string; // UTC ISO-8601
  refreshPolicyHours: number;
  accessibility: MultimediaAccessibilityMeta;
  verificationStatus: MultimediaVerificationStatus;
  /** Honest disclosure: external metadata relevance is NOT automated scientific peer-review. */
  metadataRelevanceOnly: boolean;
  selectionReasonCodes: string[];
  fallbackResource: MultimediaFallbackSummary;
}

export interface MultimediaIntentInput {
  conceptSlug: string;
  conceptName: string;
  subject: string;
  stepId: string;
  stepNumber?: number;
  stepTitle: string;
  stepStage?: string;
  learningObjective?: string;
  conciseTheory?: string;
  difficulty?: EducationalDifficulty;
  language?: MultimediaLanguage;
  /** Optional Phase 3 adaptive signals (stripped before any external provider query). */
  masteryState?: 'not_started' | 'emerging' | 'developing' | 'proficient' | 'mastered' | 'revision_required';
  activeMisconceptions?: string[];
  preferAlternativeVisual?: boolean;
}

export interface MultimediaIntentDecision {
  conceptSlug: string;
  subject: string;
  difficulty: EducationalDifficulty;
  language: MultimediaLanguage;
  motionRequired: boolean;
  realWorldDemoBeneficial: boolean;
  interactiveSimulationBest: boolean;
  deterministicMathRequired: boolean;
  isAbstractOrLowVisual: boolean;
  primaryMediaType: MultimediaMediaType;
  preferredMediaTypes: MultimediaMediaType[];
  preferredProviders: MultimediaProviderId[];
  skipIntroductoryVideo: boolean;
  adaptiveRationale: string;
  reasonCodes: string[];
}

export interface StepMultimediaBundle {
  stepId: string;
  conceptId: string;
  intent: MultimediaIntentDecision;
  primaryResource: MultimediaResourceV1 | null;
  secondaryResources: MultimediaResourceV1[];
  externalLinks: Array<{
    title: string;
    provider: MultimediaProviderId;
    url: string;
    licenseName: string;
    attributionText: string;
    reason: string;
  }>;
  queriesExecuted: string[];
  cached: boolean;
  degradedToLocalDeterministic: boolean;
  retrievalLatencyMs: number;
  providerStats: Array<{
    provider: MultimediaProviderId;
    status: 'ok' | 'empty' | 'unconfigured' | 'circuit_open' | 'quota_exceeded' | 'timeout' | 'error' | 'fixture';
    candidatesFound: number;
    latencyMs: number;
  }>;
}

// ============================================================================
// Section 19 — Future Phase 3A.2 Generative Image Compatibility Interface
// Strictly disabled during Phase 3A.1 (GENERATIVE_IMAGE_ENABLED=false).
// ============================================================================

export type GenerativeImageCapability =
  | 'text_to_image'
  | 'image_edit'
  | 'image_to_image'
  | 'inpainting'
  | 'image_enhancement'
  | 'educational_illustration';

export interface GenerativeImageRequestV2 {
  capability: GenerativeImageCapability;
  conceptId: string;
  lessonStepId: string;
  prompt: string;
  negativePrompt?: string;
  sourceImageUrl?: string;
  maskImageUrl?: string;
  aspectRatio?: '16:9' | '4:3' | '1:1';
  forbidEmbeddedText: true;
}

export interface GenerativeImageResponseV2 {
  ok: boolean;
  status: 'disabled_phase_3a1' | 'generated' | 'cached' | 'unavailable' | 'policy_blocked';
  providerId: string;
  capability: GenerativeImageCapability;
  resource?: MultimediaResourceV1;
  reason?: string;
}

export interface GenerativeImageProviderV2 {
  readonly providerId: string;
  readonly supportedCapabilities: readonly GenerativeImageCapability[];
  readonly enabledByDefault: false;
  isEnabled(): boolean;
  execute(req: GenerativeImageRequestV2): Promise<GenerativeImageResponseV2>;
}

/** Disabled Phase 3A.2 placeholder ensuring clean interface readiness with zero GPU/cost impact. */
export class DisabledPhase3A2GenerativeImageProvider implements GenerativeImageProviderV2 {
  readonly providerId = 'xira_generative_image_v2_placeholder';
  readonly supportedCapabilities: readonly GenerativeImageCapability[] = [
    'text_to_image',
    'image_edit',
    'image_to_image',
    'inpainting',
    'image_enhancement',
    'educational_illustration',
  ];
  readonly enabledByDefault = false as const;

  isEnabled(): boolean {
    return false;
  }

  async execute(req: GenerativeImageRequestV2): Promise<GenerativeImageResponseV2> {
    return {
      ok: false,
      status: 'disabled_phase_3a1',
      providerId: this.providerId,
      capability: req.capability,
      reason: 'Generative image models are intentionally disabled in Phase 3A.1 (reserved for Phase 3A.2).',
    };
  }
}

export const defaultFutureGenerativeImageProvider = new DisabledPhase3A2GenerativeImageProvider();
