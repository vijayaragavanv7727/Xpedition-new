/**
 * XPEDITION Phase 3A.2 — Milestone 3A.2.9: Unified XIRA Vision Router
 *
 * Extends Phase 3A.1 `classifyMultimediaIntent` across ALL 11 XIRA Vision modules:
 *   - XIRA Vision Search / Video / Motion / Diagram / Simulate / 3D (existing verified engines)
 *   - XIRA Imagine / Edit / Control / Enhance / Verify (Phase 3A.2 generative capabilities)
 *
 * Strict Policy:
 *   1. NEVER invokes GPU diffusion when deterministic math, interactive simulation,
 *      curated Neural Networks visuals, or verified online educational media is superior.
 *   2. Routes original creative/imaginary scenes, user-uploaded edits, reference-guided
 *      generation, and enhancement to the corresponding generative capability.
 *   3. Always provides an honest non-generative alternative when generative inference is
 *      disabled or unavailable.
 */

import { classifyMultimediaIntent } from '../multimedia/multimediaRouter';
import type { MultimediaIntentDecision } from '../multimedia/multimediaTypes';
import type { GenerativeProviderState } from './generativeTypes';

export type XiraVisionModule =
  | 'xira_vision_search'
  | 'xira_vision_video'
  | 'xira_vision_motion'
  | 'xira_vision_diagram'
  | 'xira_vision_simulate'
  | 'xira_vision_3d'
  | 'xira_imagine'
  | 'xira_edit'
  | 'xira_control'
  | 'xira_enhance'
  | 'xira_vision_verify';

export interface UnifiedVisionRoutingInput {
  query: string;
  conceptSlug?: string;
  subject?: string;
  stepTitle?: string;
  hasUploadedImage?: boolean;
  hasEditInstruction?: boolean;
  hasReferenceImage?: boolean;
  hasMask?: boolean;
  wantsEnhancement?: boolean;
  wantsOriginalGeneration?: boolean;
  generativeProviderState?: GenerativeProviderState;
}

export interface UnifiedVisionRoutingDecision {
  selectedModule: XiraVisionModule;
  secondaryModules: XiraVisionModule[];
  shouldInvokeGpuGenerative: boolean;
  generativeStatus: GenerativeProviderState;
  fallbackModule: XiraVisionModule;
  multimediaIntent?: MultimediaIntentDecision;
  reasonCode: string;
  explanation: string;
}

const IMAGINATIVE_OR_CREATIVE_RE =
  /\b(imaginary|futuristic\s+laboratory|sci[- ]?fi|fantasy|fictional\s+(character|world|city)|concept\s+art|visual\s+analogy\s+scene|generate\s+an?\s+image|create\s+an?\s+illustration|cyberpunk|watercolor\s+scene|digital\s+artwork|architectural\s+concept|product\s+concept)\b/i;

const CURATED_PROTECTED_RE = /\b(neural\s+network|forward\s+propagation|activation\s+function|backpropagation)\b/i;
const STRICT_VERIFIED_ANATOMY_RE = /\b(human\s+heart|human\s+anatomy|blood\s+circulation|brain\s+anatomy|skeleton|organ\s+diagram)\b/i;

export function routeXiraVisionRequest(input: UnifiedVisionRoutingInput): UnifiedVisionRoutingDecision {
  const genState: GenerativeProviderState = input.generativeProviderState ?? 'disabled';
  const genAvailable = genState === 'verified' || genState === 'experimental';
  const text = `${input.query} ${input.stepTitle || ''}`.trim();

  // 1. Explicit Enhancement request (upscale / denoise / sharpen)
  if (input.wantsEnhancement && input.hasUploadedImage) {
    return {
      selectedModule: 'xira_enhance',
      secondaryModules: ['xira_vision_verify'],
      shouldInvokeGpuGenerative: genAvailable,
      generativeStatus: genState,
      fallbackModule: 'xira_vision_verify',
      reasonCode: genAvailable ? 'route_enhance_verified' : 'route_enhance_provider_unavailable',
      explanation: genAvailable
        ? 'Routed uploaded low-resolution image to XIRA Enhance super-resolution pipeline.'
        : 'Image enhancement requested, but no verified GPU inference provider is active; returned honest unavailable status.',
    };
  }

  // 2. Explicit Image Editing request (uploaded image + edit instruction / mask)
  if (input.hasUploadedImage && (input.hasEditInstruction || input.hasMask)) {
    return {
      selectedModule: 'xira_edit',
      secondaryModules: ['xira_vision_verify'],
      shouldInvokeGpuGenerative: genAvailable,
      generativeStatus: genState,
      fallbackModule: 'xira_vision_verify',
      reasonCode: genAvailable ? 'route_edit_verified' : 'route_edit_provider_unavailable',
      explanation: genAvailable
        ? 'Routed uploaded image with edit instructions to XIRA Edit pipeline.'
        : 'Image editing requested, but generative GPU inference is currently disabled/unavailable; never substitutes stock media.',
    };
  }

  // 3. Explicit Reference-Guided Control request
  if (input.hasReferenceImage) {
    return {
      selectedModule: 'xira_control',
      secondaryModules: ['xira_vision_verify'],
      shouldInvokeGpuGenerative: genAvailable,
      generativeStatus: genState,
      fallbackModule: 'xira_vision_diagram',
      reasonCode: genAvailable ? 'route_control_verified' : 'route_control_provider_unavailable',
      explanation: genAvailable
        ? 'Routed reference-guided visual request to XIRA Control (ControlNet/IP-Adapter).'
        : 'Reference-guided generation requested, but GPU inference is currently disabled; offering existing deterministic visual alternative.',
    };
  }

  // 4. Evaluate educational multimedia & deterministic routing first
  const mmIntent = classifyMultimediaIntent({
    conceptSlug: input.conceptSlug || text.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 60) || 'concept',
    conceptName: input.query,
    subject: input.subject || 'General',
    stepId: 'route_probe',
    stepTitle: input.stepTitle || input.query,
    stepStage: 'introduce',
  });

  // Never override deterministic math, interactive simulations, curated Neural Networks, or human anatomy with diffusion!
  if (mmIntent.deterministicMathRequired) {
    return {
      selectedModule: 'xira_vision_diagram',
      secondaryModules: ['xira_vision_simulate'],
      shouldInvokeGpuGenerative: false,
      generativeStatus: genState,
      fallbackModule: 'xira_vision_diagram',
      multimediaIntent: mmIntent,
      reasonCode: 'deterministic_math_beats_diffusion',
      explanation: 'Mathematical graphs and equations require exact deterministic rendering; GPU image generation bypassed.',
    };
  }

  if (CURATED_PROTECTED_RE.test(text) || STRICT_VERIFIED_ANATOMY_RE.test(text)) {
    return {
      selectedModule: STRICT_VERIFIED_ANATOMY_RE.test(text) ? 'xira_vision_search' : 'xira_vision_diagram',
      secondaryModules: ['xira_vision_motion', 'xira_vision_3d'],
      shouldInvokeGpuGenerative: false,
      generativeStatus: genState,
      fallbackModule: 'xira_vision_diagram',
      multimediaIntent: mmIntent,
      reasonCode: 'curated_or_verified_scientific_preferred',
      explanation: 'Curated lessons and human anatomy require scientifically verified diagrams/media rather than AI diffusion.',
    };
  }

  if (mmIntent.interactiveSimulationBest && !input.wantsOriginalGeneration) {
    return {
      selectedModule: 'xira_vision_simulate',
      secondaryModules: ['xira_vision_video', 'xira_vision_diagram'],
      shouldInvokeGpuGenerative: false,
      generativeStatus: genState,
      fallbackModule: 'xira_vision_diagram',
      multimediaIntent: mmIntent,
      reasonCode: 'interactive_simulation_and_video_preferred',
      explanation: 'Physical/algorithmic mechanisms are taught more accurately with interactive simulations and verified experiment videos.',
    };
  }

  // 5. Original imaginative / creative / explicit illustration generation
  if (input.wantsOriginalGeneration || IMAGINATIVE_OR_CREATIVE_RE.test(text)) {
    return {
      selectedModule: 'xira_imagine',
      secondaryModules: ['xira_vision_verify', 'xira_vision_search'],
      shouldInvokeGpuGenerative: genAvailable,
      generativeStatus: genState,
      fallbackModule: 'xira_vision_diagram',
      multimediaIntent: mmIntent,
      reasonCode: genAvailable ? 'route_imagine_verified' : 'route_imagine_disabled_honest_fallback',
      explanation: genAvailable
        ? 'Original conceptual/creative illustration routed to XIRA Imagine.'
        : 'Original AI image generation is suitable for this prompt, but generative inference is disabled/pending GPU verification; offering existing deterministic or OER alternatives.',
    };
  }

  // 6. Standard verified multimedia & 3D routing
  const mapped: XiraVisionModule =
    mmIntent.primaryMediaType === 'procedural_3d'
      ? 'xira_vision_3d'
      : mmIntent.primaryMediaType === 'experiment_video' || mmIntent.primaryMediaType === 'educational_video'
      ? 'xira_vision_video'
      : mmIntent.primaryMediaType === 'gif_animation'
      ? 'xira_vision_motion'
      : mmIntent.primaryMediaType === 'static_image'
      ? 'xira_vision_search'
      : 'xira_vision_diagram';

  return {
    selectedModule: mapped,
    secondaryModules: ['xira_vision_diagram', 'xira_vision_search'],
    shouldInvokeGpuGenerative: false,
    generativeStatus: genState,
    fallbackModule: 'xira_vision_diagram',
    multimediaIntent: mmIntent,
    reasonCode: 'existing_verified_vision_engine_sufficient',
    explanation: `Handled directly by existing verified XIRA Vision engine (${mapped}) at ₹0 GPU cost.`,
  };
}
