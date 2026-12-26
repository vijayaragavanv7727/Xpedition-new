/**
 * XPEDITION Phase 3A.2 — Milestones 3A.2.5 & 3A.2.10: XIRA Prompt Intelligence &
 * Educational Image Intelligence
 *
 * Deterministically analyzes and enhances image generation/editing prompts with
 * ZERO unnecessary extra LLM API calls:
 *   - Preserves original prompt verbatim alongside structured enhanced prompt
 *   - Protects user-specified constraints without inventing unwanted objects or false science
 *   - In educational mode: derives visual constraints from verified lesson facts and enforces
 *     `no embedded text / equations / labels` so deterministic SVG/React overlays stay accurate
 */

import type { ImagineCategory, ImagineRequest } from './generativeTypes';

export interface StructuredPromptAnalysis {
  originalPrompt: string;
  enhancedPrompt: string;
  negativePrompt: string;
  mainSubject: string;
  scene: string;
  composition: string;
  lighting: string;
  perspective: string;
  visualStyle: string;
  background: string;
  requiredObjects: string[];
  protectedConstraints: string[];
  educationalIntent: boolean;
  preferDeterministicRendererInstead: boolean;
  deterministicReason?: string;
}

const EXACT_MATH_OR_FORMULA_RE =
  /\b(graph\s+of|plot\s+y\s*=|quadratic\s+equation|derivative\s+curve|confusion\s+matrix|probability\s+distribution|circuit\s+schematic\s+with\s+values|exact\s+formula|truth\s+table)\b/i;

const STYLE_HINTS: Array<{ re: RegExp; style: string; lighting: string; composition: string }> = [
  { re: /\b(photoreal|photo|dslr|camera|portrait|realistic)\b/i, style: 'natural photorealistic photography', lighting: 'soft natural directional lighting', composition: 'balanced rule-of-thirds framing' },
  { re: /\b(cinematic|film|movie|futuristic|sci[- ]?fi|laboratory)\b/i, style: 'cinematic concept art', lighting: 'volumetric key lighting with crisp contrast', composition: 'wide establishing depth composition' },
  { re: /\b(architect|building|interior|cityscape)\b/i, style: 'clean architectural visualization', lighting: 'daylight architectural illumination', composition: 'two-point architectural perspective' },
  { re: /\b(product|prototype|industrial\s+design)\b/i, style: 'studio product render', lighting: 'three-point studio softbox lighting', composition: 'centered three-quarter studio view' },
  { re: /\b(watercolor|oil\s+painting|digital\s+art|illustration|anime|comic)\b/i, style: 'refined digital illustration', lighting: 'expressive studio color lighting', composition: 'clear focal foreground and layered depth' },
];

const DEFAULT_NEGATIVE_GENERAL =
  'lowres, blurry, deformed anatomy, watermark, signature, jpeg artifacts, cropped frame, duplicate limbs';

const DEFAULT_NEGATIVE_EDUCATIONAL =
  'text, letters, numbers, equations, labels, watermarks, captions, illegible writing, cluttered background, blurry, distorted geometry';

export function extractProtectedConstraints(prompt: string): string[] {
  const constraints: string[] = [];
  const matches = prompt.match(/\b(keep|preserve|do not change|without|only|exactly\s+\w+)\s+[^,.;]{2,48}/gi);
  if (matches) {
    for (const m of matches.slice(0, 4)) {
      constraints.push(m.trim());
    }
  }
  return constraints;
}

export function buildStructuredPrompt(req: ImagineRequest): StructuredPromptAnalysis {
  const originalPrompt = req.prompt.trim();
  const isEducational = req.intent === 'educational' || req.category === 'educational_illustration' || req.category === 'scientific_concept';
  const preferDeterministicRendererInstead = isEducational && EXACT_MATH_OR_FORMULA_RE.test(originalPrompt);

  const protectedConstraints = extractProtectedConstraints(originalPrompt);

  // Extract lightweight subject & objects without inventing facts
  const clauses = originalPrompt.split(/[,.;]+/).map((s) => s.trim()).filter(Boolean);
  const mainSubject = clauses[0] || originalPrompt.slice(0, 100);
  const scene = clauses[1] || (isEducational ? 'clean focused educational scene' : 'coherent natural setting');

  const matchedStyle = STYLE_HINTS.find((h) => h.re.test(`${originalPrompt} ${req.stylePreference || ''}`));
  const visualStyle = req.stylePreference?.trim()
    ? req.stylePreference.trim()
    : isEducational
    ? 'clean high-clarity educational concept illustration'
    : matchedStyle?.style || 'high-detail visual illustration';

  const lighting = matchedStyle?.lighting || (isEducational ? 'clear even studio illumination with high visual contrast' : 'balanced natural lighting');
  const composition = matchedStyle?.composition || (isEducational ? 'clear unobstructed subject framing suitable for educational callout overlays' : 'balanced focal composition');
  const perspective = /\b(top[- ]?down|aerial|bird'?s?\s+eye)\b/i.test(originalPrompt)
    ? 'aerial top-down perspective'
    : /\b(cross[- ]?section|cutaway)\b/i.test(originalPrompt)
    ? 'clean cutaway perspective'
    : /\b(close[- ]?up|macro)\b/i.test(originalPrompt)
    ? 'close-up macro perspective'
    : 'eye-level three-quarter perspective';

  const background = isEducational
    ? 'uncluttered deep-contrast educational backdrop'
    : /\bbackground\b/i.test(originalPrompt)
    ? 'user-specified background preserved'
    : 'clean contextual environment';

  const requiredObjects = (req.verifiedLessonFacts || [])
    .map((f) => f.trim().slice(0, 80))
    .filter(Boolean)
    .slice(0, 4);

  const enhancedParts: string[] = [originalPrompt];
  if (req.stylePreference?.trim() && !originalPrompt.toLowerCase().includes(req.stylePreference.trim().toLowerCase())) {
    enhancedParts.push(`Style: ${visualStyle}`);
  }
  if (isEducational) {
    if (requiredObjects.length > 0) {
      enhancedParts.push(`Grounded visual elements: ${requiredObjects.join('; ')}`);
    }
    enhancedParts.push('Clean educational visual separation, strictly no embedded text, no numbers, no formulas, no labels');
  } else if (req.qualityPreference === 'high') {
    enhancedParts.push(`${composition}, ${lighting}`);
  }

  const enhancedPrompt = enhancedParts.join('. ').slice(0, 720);
  const baseNegative = isEducational ? DEFAULT_NEGATIVE_EDUCATIONAL : DEFAULT_NEGATIVE_GENERAL;
  const negativePrompt = req.negativePrompt?.trim()
    ? `${req.negativePrompt.trim()}, ${baseNegative}`.slice(0, 360)
    : baseNegative;

  return {
    originalPrompt,
    enhancedPrompt,
    negativePrompt,
    mainSubject,
    scene,
    composition,
    lighting,
    perspective,
    visualStyle,
    background,
    requiredObjects,
    protectedConstraints,
    educationalIntent: isEducational,
    preferDeterministicRendererInstead,
    deterministicReason: preferDeterministicRendererInstead
      ? 'Exact mathematical plots, equations, and numerical schematics should use XPEDITION deterministic renderers instead of diffusion.'
      : undefined,
  };
}

export function classifyImagineCategory(prompt: string, intent: 'educational' | 'general'): ImagineCategory {
  if (intent === 'educational') {
    return /\b(atom|cell|molecule|physics|biology|chemistry|planet|engine|geology)\b/i.test(prompt)
      ? 'scientific_concept'
      : 'educational_illustration';
  }
  if (/\b(photo|photoreal|portrait|camera|street)\b/i.test(prompt)) return 'photorealistic';
  if (/\b(cinematic|sci[- ]?fi|futuristic|spaceship|cyberpunk)\b/i.test(prompt)) return 'cinematic_scene';
  if (/\b(building|architecture|bridge|interior|museum)\b/i.test(prompt)) return 'architectural_concept';
  if (/\b(product|headphones|watch|bottle|chair|gadget)\b/i.test(prompt)) return 'product_concept';
  if (/\b(mountain|forest|ocean|desert|sunset|landscape)\b/i.test(prompt)) return 'landscape';
  if (/\b(character|robot|explorer|hero|creature)\b/i.test(prompt)) return 'original_character';
  if (/\b(still life|ceramic|vase|microscope|telescope)\b/i.test(prompt)) return 'object_study';
  return 'digital_artwork';
}
