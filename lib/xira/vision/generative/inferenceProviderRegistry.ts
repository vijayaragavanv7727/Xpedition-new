/**
 * XPEDITION Phase 3A.2 — Milestone 3A.2.11: Modular Generative Inference Provider Registry
 *
 * Strictly separates developer experimental inference from production inference,
 * exposes explicit provider states (`disabled`, `unconfigured`, `unavailable`,
 * `experimental`, `verified`, `quota_exhausted`), and NEVER masquerades a stock,
 * Wikimedia, or placeholder image as an AI-generated XIRA image.
 */

import {
  PHASE_3A2_MODEL_CATALOG,
  XIRA_VISION_CAPABILITY_GATES,
  type ControlImageRequest,
  type EditImageRequest,
  type EnhanceImageRequest,
  type GeneratedImageArtifact,
  type GenerativeCapabilityMode,
  type GenerativeModelCandidate,
  type GenerativeProviderState,
  type ImagineRequest,
} from './generativeTypes';

export interface ProviderExecutionResult {
  ok: boolean;
  providerId: string;
  providerState: GenerativeProviderState;
  artifact?: GeneratedImageArtifact;
  errorCode?: string;
  errorMessage?: string;
  fallbackSuggestion?: string;
}

export interface GenerativeInferenceProvider {
  readonly providerId: string;
  readonly isProductionEligible: boolean;
  readonly supportedCapabilities: readonly GenerativeCapabilityMode[];
  getState(): GenerativeProviderState;
  getSupportedModels(): readonly GenerativeModelCandidate[];
  imagine(req: ImagineRequest, enhancedPrompt: string, negativePrompt: string): Promise<ProviderExecutionResult>;
  edit(req: EditImageRequest): Promise<ProviderExecutionResult>;
  control(req: ControlImageRequest): Promise<ProviderExecutionResult>;
  enhance(req: EnhanceImageRequest): Promise<ProviderExecutionResult>;
}

/**
 * Default production provider under Phase 3A.2 Stage A:
 * Keeps generative GPU inference honestly disabled until:
 *   1. Real GPU benchmark verification passes (Stage B/C), AND
 *   2. An authorized sustainable hosting provider is explicitly enabled.
 * Never returns stock/placeholder images pretending they were generated.
 */
export class DisabledProductionGenerativeProvider implements GenerativeInferenceProvider {
  readonly providerId = 'xira_generative_production_gate';
  readonly isProductionEligible = false;
  readonly supportedCapabilities: readonly GenerativeCapabilityMode[] = [
    'imagine',
    'edit',
    'control',
    'enhance',
    'educational_illustration',
  ];

  getState(): GenerativeProviderState {
    if (process.env.XIRA_GENERATIVE_IMAGE_ENABLED !== 'true') {
      return 'disabled';
    }
    if (process.env.XIRA_GENERATIVE_IMAGE_RELEASE_GATE_PASSED !== 'true') {
      return 'unconfigured';
    }
    if (!process.env.XIRA_GENERATIVE_ENDPOINT_URL?.trim()) {
      return 'unconfigured';
    }
    return 'unavailable';
  }

  getSupportedModels(): readonly GenerativeModelCandidate[] {
    return PHASE_3A2_MODEL_CATALOG.filter((m) => m.commercialUsePolicy !== 'excluded_non_commercial');
  }

  private buildHonestUnavailable(capability: GenerativeCapabilityMode): ProviderExecutionResult {
    const state = this.getState();
    return {
      ok: false,
      providerId: this.providerId,
      providerState: state,
      errorCode: state === 'disabled' ? 'GENERATIVE_PROVIDER_DISABLED' : 'GENERATIVE_PROVIDER_UNAVAILABLE',
      errorMessage:
        `XIRA ${capability} inference is currently ${state} (XIRA_GENERATIVE_IMAGE_ENABLED=${process.env.XIRA_GENERATIVE_IMAGE_ENABLED === 'true'}, ` +
        `XIRA_GENERATIVE_IMAGE_RELEASE_GATE_PASSED=${process.env.XIRA_GENERATIVE_IMAGE_RELEASE_GATE_PASSED === 'true'}). ` +
        'No stock or placeholder image was substituted.',
      fallbackSuggestion:
        'Use XPEDITION deterministic visual engines (math graphs, simulations, 3D) or verified online educational media (YouTube, Wikimedia, NASA, Openverse, PhET).',
    };
  }

  async imagine(): Promise<ProviderExecutionResult> {
    return this.buildHonestUnavailable('imagine');
  }
  async edit(): Promise<ProviderExecutionResult> {
    return this.buildHonestUnavailable('edit');
  }
  async control(): Promise<ProviderExecutionResult> {
    return this.buildHonestUnavailable('control');
  }
  async enhance(): Promise<ProviderExecutionResult> {
    return this.buildHonestUnavailable('enhance');
  }
}

export class GenerativeProviderRegistry {
  private providers = new Map<string, GenerativeInferenceProvider>();
  private activeProviderId: string;

  constructor(defaultProvider: GenerativeInferenceProvider = new DisabledProductionGenerativeProvider()) {
    this.providers.set(defaultProvider.providerId, defaultProvider);
    this.activeProviderId = defaultProvider.providerId;
  }

  register(provider: GenerativeInferenceProvider): void {
    this.providers.set(provider.providerId, provider);
  }

  setActiveProvider(providerId: string): boolean {
    if (!this.providers.has(providerId)) return false;
    this.activeProviderId = providerId;
    return true;
  }

  getActiveProvider(): GenerativeInferenceProvider {
    return this.providers.get(this.activeProviderId)!;
  }

  getStatusSnapshot() {
    const active = this.getActiveProvider();
    return {
      activeProviderId: active.providerId,
      providerState: active.getState(),
      productionEnabled:
        process.env.XIRA_GENERATIVE_IMAGE_ENABLED === 'true' &&
        process.env.XIRA_GENERATIVE_IMAGE_RELEASE_GATE_PASSED === 'true' &&
        active.isProductionEligible,
      paidAiEnabled: process.env.PAID_AI_ENABLED === 'true',
      comfyUiEnabled: process.env.COMFYUI_ENABLED === 'true',
      supportedCapabilities: [...active.supportedCapabilities],
      capabilityGates: XIRA_VISION_CAPABILITY_GATES,
      candidateModels: PHASE_3A2_MODEL_CATALOG,
    };
  }
}

export const defaultGenerativeProviderRegistry = new GenerativeProviderRegistry();
