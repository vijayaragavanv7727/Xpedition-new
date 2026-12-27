/**
 * XPEDITION Phase 3A.1 — Milestone 3A.1.1 & 3A.1.9: Multimedia Intent Classification & Adaptive Router
 *
 * Determines the most educationally effective visual modalities and provider order
 * for ANY educational concept (curated, unseen, multi-subject, English or Tamil),
 * factoring in:
 *   - Subject & mechanism (motion, real-world experiment, deterministic math, 3D geometry, anatomy)
 *   - Lesson step stage (introduce -> phenomenon/demo, explain -> diagram/animation, interact -> simulation)
 *   - Phase 3 Adaptive Context (beginner/intermediate/advanced, mastery state, active misconceptions)
 */

import type {
  EducationalDifficulty,
  MultimediaIntentDecision,
  MultimediaIntentInput,
  MultimediaMediaType,
  MultimediaProviderId,
} from './multimediaTypes';

const ABSTRACT_LOW_VISUAL_RE =
  /\b(deontology|existentialism|epistemology|ethics|philosophy|metaphysics|utilitarianism|stoicism|justice|moral|rhetoric|hermeneutics|ontology|jurisprudence)\b/i;

const DETERMINISTIC_MATH_RE =
  /\b(calculus|derivative|integral|quadratic|parabola|polynomial|trigonometr|sine|cosine|unit circle|probability|normal distribution|binomial|poisson|regression|linear equation|matrix|eigenvalue|logarithm|exponential|gradient descent|activation functions?|confusion matrix|bayes|statistics|fourier|limit)\b/i;

const INTERACTIVE_SIM_RE =
  /\b(projectile|pendulum|wave interference|doppler|sorting|bubble sort|merge sort|quicksort|binary search|stack|queue|bfs|dfs|graph traversal|circuit|ohm|kirchhoff|faraday|electromagnetic induction|gear|torque|newton'?s law|forward propagation|backpropagation|pendulum|harmonic|refraction|lens|optics)\b/i;

const REAL_WORLD_EXPERIMENT_RE =
  /\b(electromagnetic induction|faraday|lenz|chemical reaction|titration|combustion|electrolysis|acid|base|redox|experiment|lab|pendulum|doppler|newton|magnet|coil|induction|catalyst|fermentation|microscop|cell division|mitosis|meiosis|internal combustion|turbine|robotics|robot|volcano|earthquake|erosion|glacier)\b/i;

const MOTION_ANIMATION_RE =
  /\b(blood circulation|heart|cardiac|photosynthesis|mitosis|meiosis|dna replication|transcription|translation|cell division|internal combustion|engine|piston|four-stroke|doppler|wave|electromagnetic|induction|orbit|planetary|eclipse|plate tectonics|water cycle|carbon cycle|nitrogen cycle|sorting|traversal|propagation|robotics|kinematics|oscillation|resonance)\b/i;

const THREE_D_STRUCTURE_RE =
  /\b(molecule|molecular|h2o|water molecule|methane|co2|covalent|ionic|chemical bonding|vsepr|atomic structure|atom|orbital|crystal|lattice|dna|double helix|solar system|planet|saturn|jupiter|cell structure|organelle|heart anatomy|brain|skeleton|robot arm|gearbox|turbine)\b/i;

const SPACE_ASTRONOMY_RE =
  /\b(astronomy|space|planet|solar system|galaxy|nebula|black hole|exoplanet|saturn|jupiter|mars|moon|lunar|eclipse|asteroid|comet|rocket|satellite|iss|hubble|james webb|telescope|supernova|star|constellation|orbit|spacecraft|apollo|cosmos|universe|earth from space|climate satellite)\b/i;

const HISTORY_GEOGRAPHY_RE =
  /\b(history|revolution|empire|civilization|ancient|medieval|renaissance|treaty|war|monument|historical architecture|geography|mountain|river|delta|desert|rainforest|tectonic|biome|climate|continent|glacier|volcano|ecosystem|deforestation|pollution|renewable energy|watershed|monsoon|karst|ocean acidification|coral)\b/i;

const CS_ARCHITECTURE_RE =
  /\b(operating system|virtual memory|paging|deadlock|cpu|scheduler|process|thread|tcp|http|dns|networking|database|sql|b-tree|hash table|compiler|neural network|transformer|attention|blockchain|cryptography|encryption|kubernetes|docker|distributed system|cache|pipeline)\b/i;

// Tamil educational keywords -> English semantic hints so intent classification works identically for Tamil queries
const TAMIL_CONCEPT_HINTS: Array<[RegExp, string]> = [
  [/ஒளிச்சேர்க்கை/u, 'photosynthesis biology plant'],
  [/மின்காந்த|தூண்டல்/u, 'electromagnetic induction physics experiment'],
  [/நியூட்டன்|இயக்க/u, 'newtons laws physics motion'],
  [/இரத்த|சுழற்சி|இதயம்/u, 'blood circulation heart anatomy biology'],
  [/வேதி|பிணைப்பு|மூலக்கூறு/u, 'chemical bonding molecular geometry chemistry'],
  [/கணிதம்|வகைக்கெழு|தொகையீடு|இருபடி/u, 'calculus quadratic mathematics graph'],
  [/சூரிய|கோள்|விண்வெளி|நட்சத்திரம்/u, 'solar system planet astronomy space'],
  [/கணினி|நரம்பியல்|நிரல்/u, 'computer science neural network algorithm'],
];

export function detectLanguageFromQuery(text: string, explicit?: string): MultimediaIntentDecision['language'] {
  if (explicit === 'tamil' || explicit === 'tanglish' || explicit === 'english') return explicit;
  if (/[\u0B80-\u0BFF]/.test(text)) return 'tamil';
  return 'english';
}

export function classifyMultimediaIntent(input: MultimediaIntentInput): MultimediaIntentDecision {
  const rawCombined = `${input.conceptName} ${input.subject} ${input.stepTitle} ${input.learningObjective || ''} ${input.conciseTheory || ''}`;
  let enriched = rawCombined;
  for (const [re, hint] of TAMIL_CONCEPT_HINTS) {
    if (re.test(rawCombined)) enriched += ` ${hint}`;
  }

  const language = detectLanguageFromQuery(rawCombined, input.language);
  const difficulty: EducationalDifficulty = input.difficulty || 'intermediate';
  const stage = (input.stepStage || '').toLowerCase();
  const hasMisconception = Boolean(input.preferAlternativeVisual || (input.activeMisconceptions && input.activeMisconceptions.length > 0));
  const isMastered = input.masteryState === 'mastered';

  const isAbstractOrLowVisual = ABSTRACT_LOW_VISUAL_RE.test(enriched) && !HISTORY_GEOGRAPHY_RE.test(enriched);
  const deterministicMathRequired = DETERMINISTIC_MATH_RE.test(enriched);
  const isSpace = SPACE_ASTRONOMY_RE.test(enriched);
  const isCsArch = CS_ARCHITECTURE_RE.test(enriched);
  const isHistoryGeo = !isCsArch && HISTORY_GEOGRAPHY_RE.test(enriched);
  const isLabExperiment = REAL_WORLD_EXPERIMENT_RE.test(enriched);
  const interactiveSimulationBest =
    (!isSpace && INTERACTIVE_SIM_RE.test(enriched)) || stage === 'interact' || stage === 'practice';
  const realWorldDemoBeneficial = isLabExperiment || isSpace || isHistoryGeo;
  const motionRequired = MOTION_ANIMATION_RE.test(enriched);
  const is3DStructure = THREE_D_STRUCTURE_RE.test(enriched);

  const preferredMediaTypes: MultimediaMediaType[] = [];
  const preferredProviders: MultimediaProviderId[] = [];
  const reasonCodes: string[] = [];

  const pushType = (t: MultimediaMediaType) => {
    if (!preferredMediaTypes.includes(t)) preferredMediaTypes.push(t);
  };
  const pushProvider = (p: MultimediaProviderId) => {
    if (!preferredProviders.includes(p)) preferredProviders.push(p);
  };

  if (isAbstractOrLowVisual) {
    pushType('text_fallback');
    pushType('scientific_diagram');
    pushProvider('xpedition_deterministic');
    reasonCodes.push('abstract_concept_prefer_structured_text_or_diagram');
  } else {
    // 1. Exact deterministic math always takes top priority for mathematical accuracy
    if (deterministicMathRequired) {
      pushType('math_graph');
      pushProvider('xpedition_deterministic');
      reasonCodes.push('deterministic_math_precision_required');
    }

    // 2. Step-stage & phenomenon-specific ordering
    if (stage === 'introduce' && isLabExperiment && !isMastered) {
      pushType('experiment_video');
      pushType('educational_video');
      pushType('gif_animation');
      reasonCodes.push('intro_stage_real_world_phenomenon_demo');
    }

    if (interactiveSimulationBest) {
      pushType('interactive_simulation');
      pushProvider('xpedition_deterministic');
      pushProvider('oer_curated');
      reasonCodes.push('interactive_simulation_effective_for_mechanism');
    }

    if (is3DStructure) {
      pushType('procedural_3d');
      pushType('educational_illustration');
      pushProvider('xpedition_deterministic');
      reasonCodes.push('spatial_3d_structure_beneficial');
    }

    if (motionRequired) {
      pushType('gif_animation');
      pushType('educational_video');
      reasonCodes.push('motion_or_process_animation_helpful');
    }

    if (isLabExperiment) {
      pushType('experiment_video');
      pushType('static_image');
      reasonCodes.push('real_world_experiment_beneficial');
    }

    if (isCsArch) {
      pushType('scientific_diagram');
      pushType('interactive_simulation');
      pushProvider('xpedition_deterministic');
      reasonCodes.push('cs_system_diagram_preferred');
    }

    if (isSpace || isHistoryGeo) {
      pushType('static_image');
      pushType('educational_illustration');
      reasonCodes.push(isSpace ? 'space_astronomy_reference_imagery' : 'historical_or_geographic_reference_photo');
    }

    // Provider selection order based on subject & media needs
    if (isSpace) {
      pushProvider('nasa_library');
      pushProvider('youtube_official');
      pushProvider('wikimedia_commons');
      pushProvider('xpedition_deterministic');
      reasonCodes.push('space_science_nasa_priority');
    } else if (deterministicMathRequired) {
      pushProvider('xpedition_deterministic');
      pushProvider('oer_curated');
      pushProvider('youtube_official');
      pushProvider('wikimedia_commons');
    } else if (realWorldDemoBeneficial || motionRequired) {
      pushProvider('youtube_official');
      pushProvider('oer_curated');
      pushProvider('wikimedia_commons');
      pushProvider('openverse');
      pushProvider('xpedition_deterministic');
    } else {
      pushProvider('xpedition_deterministic');
      pushProvider('youtube_official');
      pushProvider('wikimedia_commons');
      pushProvider('oer_curated');
      pushProvider('openverse');
    }

    // Ensure safe baseline fallbacks always exist
    pushType('scientific_diagram');
    pushType('static_image');
    pushType('text_fallback');
    pushProvider('xpedition_deterministic');
  }

  // Adaptive mastery & misconception tuning (Milestone 3A.1.9)
  let adaptiveRationale = 'Standard balanced educational visual selection.';
  let skipIntroductoryVideo = false;

  if (hasMisconception) {
    // Prefer an interactive simulation or contrasting visual diagram to confront the misconception
    if (!isAbstractOrLowVisual) {
      const altFirst: MultimediaMediaType = interactiveSimulationBest ? 'interactive_simulation' : 'scientific_diagram';
      const filtered = preferredMediaTypes.filter((t) => t !== altFirst);
      preferredMediaTypes.length = 0;
      preferredMediaTypes.push(altFirst, 'gif_animation', ...filtered.filter((t) => t !== 'gif_animation'));
    }
    reasonCodes.push('adaptive_misconception_alternative_visual');
    adaptiveRationale = 'Prioritizing alternative interactive/diagrammatic visual to confront recurring misconception.';
  } else if (isMastered) {
    skipIntroductoryVideo = true;
    // Deprioritize basic introductory videos for mastered learners
    const nonIntro = preferredMediaTypes.filter((t) => t !== 'educational_video');
    preferredMediaTypes.length = 0;
    preferredMediaTypes.push(...nonIntro, 'educational_video');
    reasonCodes.push('adaptive_mastered_skip_intro_video');
    adaptiveRationale = 'Learner shows strong mastery; skipping redundant introductory videos in favor of interactive/technical models.';
  } else if (difficulty === 'beginner') {
    reasonCodes.push('adaptive_beginner_demo_and_illustration');
    adaptiveRationale = 'Beginner level: favoring intuitive visual demonstrations and clear labeled illustrations.';
  } else if (difficulty === 'advanced') {
    reasonCodes.push('adaptive_advanced_technical_model');
    adaptiveRationale = 'Advanced level: favoring deterministic mathematical models, simulations, and technical diagrams.';
  }

  const primaryMediaType = preferredMediaTypes[0] || 'text_fallback';

  return {
    conceptSlug: input.conceptSlug,
    subject: input.subject,
    difficulty,
    language,
    motionRequired,
    realWorldDemoBeneficial,
    interactiveSimulationBest,
    deterministicMathRequired,
    isAbstractOrLowVisual,
    primaryMediaType,
    preferredMediaTypes,
    preferredProviders,
    skipIntroductoryVideo,
    adaptiveRationale,
    reasonCodes,
  };
}
