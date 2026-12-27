/**
 * XPEDITION Phase 2D — Deterministic Concept-Aware VisualSpecV2 Synthesizer
 *
 * Selects and synthesizes validated, mathematically/scientifically accurate
 * VisualSpecV2 specifications for arbitrary supported educational topics across
 * Mathematics, Physics, Chemistry, Biology, Computer Science, AI/ML, Data Science,
 * Engineering, and History/Geography — with ZERO extra AI API calls and safe
 * educational fallback for abstract/unsupported topics.
 */

import { sampleMathFunctionFamily } from '../../visualEngine/mathSampler';
import type {
  InteractiveChartSpecData,
  MathFunctionFamily,
  Procedural3DScenePreset,
  ProgrammaticVisualSpec,
  ScientificSimulationPreset,
  VisualSpecV2,
} from '../../visualEngine/types';
import { buildSafeFallbackVisualSpec, validateVisualSpec } from '../../visualEngine/visualSpecValidator';

export interface SynthesizeVisualInput {
  conceptSlug: string;
  conceptName: string;
  subject: string;
  stepId: string;
  stepNumber: number;
  stepTitle: string;
  learningObjective?: string;
  conciseTheory?: string;
  keyIdea?: string;
  formulaSnippet?: string;
  isCurated?: boolean;
}

export interface VisualSynthesisMatch {
  matched: boolean;
  tier:
    | 'deterministic_math_chart'
    | 'interactive_simulation'
    | 'procedural_3d'
    | 'structured_svg'
    | 'verified_image_preferred'
    | 'accessible_fallback';
  spec: VisualSpecV2;
  allowReferencePhoto: boolean;
  reason: string;
}

function baseEnvelope(input: SynthesizeVisualInput) {
  return {
    specVersion: '2.0' as const,
    conceptIdentity: {
      conceptSlug: input.conceptSlug,
      conceptName: input.conceptName,
      subject: input.subject,
      learningObjective: input.learningObjective,
    },
    fallbackSpec: buildSafeFallbackVisualSpec({
      title: input.stepTitle,
      conceptName: input.conceptName,
      keyIdea: input.keyIdea || input.stepTitle,
      summary: input.conciseTheory || input.learningObjective || input.stepTitle,
    }),
  };
}

function buildMathVisual(
  input: SynthesizeVisualInput,
  family: MathFunctionFamily,
  title: string,
  xRange: [number, number],
  yRange: [number, number],
  defaults: Record<string, number>,
  sliderDefs: NonNullable<ProgrammaticVisualSpec['numericParameters']>,
  extra?: { showDerivative?: boolean; showGradientSteps?: boolean; xLabel?: string; yLabel?: string }
): VisualSpecV2 {
  const sampled = sampleMathFunctionFamily({
    family,
    xRange,
    values: defaults,
    showDerivative: extra?.showDerivative,
    showGradientSteps: extra?.showGradientSteps,
  });
  return {
    ...baseEnvelope(input),
    kind: 'math_graph',
    providerId: 'programmatic_svg',
    title,
    caption: input.keyIdea || `Interactive deterministic ${family.replace(/_/g, ' ')} visualization.`,
    altText: `Deterministic interactive mathematical graph for ${title} showing ${sampled.equationLatex}.`,
    explanation: input.conciseTheory || `Adjust parameters to explore how ${title} responds in real time.`,
    sceneDescription: `2D Cartesian plot of ${sampled.equationLatex} over x in [${xRange[0]}, ${xRange[1]}].`,
    educationalLabels: sampled.series.map((s) => s.label),
    numericParameters: sliderDefs,
    interactionControls: Object.entries(sliderDefs).map(([key, def]) => ({
      id: `ctrl_${key}`,
      kind: 'slider',
      label: def.label,
      paramKey: key,
    })),
    animationStages: sampled.series.map((s, idx) => ({
      id: `series_${idx}`,
      label: s.label,
      highlightTarget: s.label,
      narrationCue: `Observe curve ${s.label} across the coordinate axes.`,
    })),
    narrationSync: sampled.series.map((s, idx) => ({
      cueIndex: idx,
      targetId: `series_${idx}`,
      spokenFocus: `Focus on ${s.label}.`,
    })),
    data: {
      xLabel: extra?.xLabel || 'x',
      yLabel: extra?.yLabel || 'f(x)',
      equationLatex: sampled.equationLatex,
      xRange,
      yRange,
      series: sampled.series,
      annotations: sampled.annotations,
      functionFamily: family,
      params: defaults,
      showDerivative: extra?.showDerivative,
      showGradientSteps: extra?.showGradientSteps,
    },
  };
}

function buildSimVisual(
  input: SynthesizeVisualInput,
  preset: ScientificSimulationPreset,
  domain: 'computer_science' | 'physics' | 'chemistry' | 'biology' | 'engineering' | 'artificial_intelligence',
  title: string,
  simplificationNote: string,
  initialParams: Record<string, number>,
  sliderDefs: NonNullable<ProgrammaticVisualSpec['numericParameters']>,
  stages: string[]
): VisualSpecV2 {
  return {
    ...baseEnvelope(input),
    kind: 'scientific_simulation',
    providerId: 'interactive_simulation',
    title,
    caption: input.keyIdea || `Interactive deterministic ${domain.replace(/_/g, ' ')} simulation.`,
    altText: `Interactive educational simulation for ${title} with safe adjustable parameters.`,
    explanation: input.conciseTheory || simplificationNote,
    sceneDescription: `Deterministic interactive simulation (${preset}) for ${input.conceptName}.`,
    educationalLabels: stages,
    numericParameters: sliderDefs,
    interactionControls: Object.entries(sliderDefs).map(([k, def]) => ({
      id: `sim_${k}`,
      kind: 'slider',
      label: def.label,
      paramKey: k,
    })),
    animationStages: stages.map((label, i) => ({
      id: `sim_stage_${i}`,
      label,
      highlightTarget: label,
      narrationCue: `Stage ${i + 1}: ${label}.`,
    })),
    narrationSync: stages.map((label, i) => ({
      cueIndex: i,
      targetId: `sim_stage_${i}`,
      spokenFocus: label,
    })),
    data: {
      preset,
      domain,
      summary: input.conciseTheory || input.keyIdea || title,
      simplificationNote,
      initialParams,
      units: Object.fromEntries(Object.entries(sliderDefs).map(([k, v]) => [k, v.unit || ''])),
    },
  };
}

function build3DVisual(
  input: SynthesizeVisualInput,
  scenePreset: Procedural3DScenePreset,
  domain: 'chemistry' | 'biology' | 'physics' | 'engineering' | 'astronomy',
  title: string,
  geometrySummary: string,
  simplificationNote: string,
  hotspots: Array<{ id: string; label: string; detail: string }>
): VisualSpecV2 {
  return {
    ...baseEnvelope(input),
    kind: 'procedural_3d',
    providerId: 'procedural_3d',
    title,
    caption: input.keyIdea || geometrySummary,
    altText: `Interactive low-poly 3D educational model of ${title} with deterministic 2D fallback.`,
    explanation: geometrySummary,
    sceneDescription: geometrySummary,
    educationalLabels: hotspots.map((h) => h.label),
    animationStages: hotspots.map((h, i) => ({
      id: h.id,
      label: h.label,
      highlightTarget: h.id,
      narrationCue: `${h.label}: ${h.detail}`,
    })),
    narrationSync: hotspots.map((h, i) => ({
      cueIndex: i,
      targetId: h.id,
      spokenFocus: `${h.label} — ${h.detail}`,
    })),
    data: {
      scenePreset,
      domain,
      geometrySummary,
      simplificationNote,
      hotspots,
    },
  };
}

/**
 * Concept-aware Phase 2D router following the preferred hierarchy:
 *  1. Exact deterministic math / interactive chart
 *  2. Interactive scientific/CS simulation
 *  3. Validated procedural 3D model (only when 3D geometry clarifies structure)
 *  4. Structured SVG diagram
 *  5. Verified Wikimedia educational image (history, monuments, specimens)
 *  6. Accessible textual/process fallback (unsupported or abstract concepts)
 */
export function synthesizeVisualSpecV2(input: SynthesizeVisualInput): VisualSynthesisMatch {
  const text = `${input.conceptName} ${input.subject} ${input.stepTitle} ${input.conciseTheory || ''} ${input.formulaSnippet || ''}`.toLowerCase();

  // --- TIER 1: Exact Deterministic Math Graphs & Charts ---
  if (/\b(linear function|slope[\s-]intercept|y\s*=\s*mx|linear equation)\b/.test(text)) {
    return {
      matched: true,
      tier: 'deterministic_math_chart',
      allowReferencePhoto: false,
      reason: 'Linear function routes to exact deterministic slope-intercept math graph.',
      spec: buildMathVisual(input, 'linear', `${input.conceptName} — Slope & Intercept`, [-6, 6], [-8, 8], { m: 1.5, b: 1 }, {
        m: { label: 'Slope (m)', value: 1.5, min: -4, max: 4, step: 0.25 },
        b: { label: 'Intercept (b)', value: 1, min: -5, max: 5, step: 0.5 },
      }),
    };
  }

  if (/\b(quadratic|parabola|discriminant|ax\^2)\b/.test(text)) {
    return {
      matched: true,
      tier: 'deterministic_math_chart',
      allowReferencePhoto: false,
      reason: 'Quadratic function routes to deterministic parabola & root solver graph.',
      spec: buildMathVisual(
        input,
        'quadratic',
        `${input.conceptName} — Parabola & Roots`,
        [-5, 7],
        [-8, 12],
        { a: 1, b: -2, c: -3 },
        {
          a: { label: 'a (curvature)', value: 1, min: -3, max: 3, step: 0.5 },
          b: { label: 'b (linear)', value: -2, min: -6, max: 6, step: 0.5 },
          c: { label: 'c (y-shift)', value: -3, min: -6, max: 6, step: 0.5 },
        },
        { showDerivative: true }
      ),
    };
  }

  if (/\b(polynomial|cubic function)\b/.test(text)) {
    return {
      matched: true,
      tier: 'deterministic_math_chart',
      allowReferencePhoto: false,
      reason: 'Polynomial function routes to deterministic cubic/polynomial plotter.',
      spec: buildMathVisual(
        input,
        'polynomial',
        `${input.conceptName} — Polynomial Curve`,
        [-4, 4],
        [-10, 10],
        { a: 0.5, b: 0, c: -2, d: 0 },
        {
          a: { label: 'a (x³)', value: 0.5, min: -2, max: 2, step: 0.25 },
          c: { label: 'c (x)', value: -2, min: -5, max: 5, step: 0.5 },
          d: { label: 'd (const)', value: 0, min: -4, max: 4, step: 0.5 },
        },
        { showDerivative: true }
      ),
    };
  }

  if (/\b(trigonometr|sine wave|cosine|sin\(x\)|cos\(x\)|harmonic oscillation)\b/.test(text) && !/\binterference\b/.test(text)) {
    return {
      matched: true,
      tier: 'deterministic_math_chart',
      allowReferencePhoto: false,
      reason: 'Trigonometric function routes to exact amplitude/frequency/phase curve.',
      spec: buildMathVisual(input, 'trigonometric', `${input.conceptName} — Sine & Cosine`, [-6.28, 6.28], [-5, 5], { amplitude: 2, frequency: 1, phase: 0 }, {
        amplitude: { label: 'Amplitude A', value: 2, min: 0.5, max: 4, step: 0.25 },
        frequency: { label: 'Frequency ω', value: 1, min: 0.5, max: 3, step: 0.25, unit: 'rad/s' },
        phase: { label: 'Phase φ', value: 0, min: -3.14, max: 3.14, step: 0.314, unit: 'rad' },
      }),
    };
  }

  if (/\b(exponential growth|exponential decay|compound growth|e\^x)\b/.test(text)) {
    return {
      matched: true,
      tier: 'deterministic_math_chart',
      allowReferencePhoto: false,
      reason: 'Exponential growth/decay routes to deterministic exponential graph.',
      spec: buildMathVisual(input, 'exponential', `${input.conceptName} — Exponential Curve`, [-3, 5], [0, 14], { a: 1, k: 0.5 }, {
        a: { label: 'Initial a', value: 1, min: 0.5, max: 3, step: 0.25 },
        k: { label: 'Rate k', value: 0.5, min: -1, max: 1, step: 0.1 },
      }),
    };
  }

  if (/\b(logarithm|ln\(x\)|log function)\b/.test(text)) {
    return {
      matched: true,
      tier: 'deterministic_math_chart',
      allowReferencePhoto: false,
      reason: 'Logarithmic function routes to deterministic domain-checked log graph.',
      spec: buildMathVisual(input, 'logarithmic', `${input.conceptName} — Logarithmic Curve`, [-2, 10], [-6, 8], { a: 2, shift: 0 }, {
        a: { label: 'Scale a', value: 2, min: 0.5, max: 4, step: 0.25 },
        shift: { label: 'Asymptote s', value: 0, min: -2, max: 3, step: 0.5 },
      }),
    };
  }

  if (/\b(derivative|tangent line|rate of change|differentiation)\b/.test(text) && !/\bgradient descent\b/.test(text)) {
    return {
      matched: true,
      tier: 'deterministic_math_chart',
      allowReferencePhoto: false,
      reason: 'Derivative concept routes to interactive tangent-slope calculator graph.',
      spec: buildMathVisual(input, 'derivative', `${input.conceptName} — Tangent & Derivative`, [-4, 4], [-6, 10], { a: 0.5, x0: 1.5 }, {
        x0: { label: 'Point x₀', value: 1.5, min: -3, max: 3, step: 0.25 },
        a: { label: 'Curvature a', value: 0.5, min: 0.25, max: 1.5, step: 0.25 },
      }),
    };
  }

  if (/\b(activation function|relu|sigmoid|tanh|leaky relu)\b/.test(text)) {
    return {
      matched: true,
      tier: 'deterministic_math_chart',
      allowReferencePhoto: false,
      reason: 'Activation functions route to deterministic multi-curve comparison graph.',
      spec: buildMathVisual(input, 'activation', `${input.conceptName} — Activation Functions`, [-4, 4], [-1.5, 4], { alpha: 0.1 }, {
        alpha: { label: 'Leaky ReLU α', value: 0.1, min: 0.02, max: 0.35, step: 0.02 },
      }),
    };
  }

  if (/\b(gradient descent|loss minimization|learning rate)\b/.test(text)) {
    return {
      matched: true,
      tier: 'deterministic_math_chart',
      allowReferencePhoto: false,
      reason: 'Gradient descent routes to deterministic step-trajectory loss optimizer.',
      spec: buildMathVisual(
        input,
        'gradient_descent',
        `${input.conceptName} — Iterative Descent`,
        [-4.5, 4.5],
        [0, 11],
        { lr: 0.25, startX: -3.5 },
        {
          lr: { label: 'Learning Rate η', value: 0.25, min: 0.05, max: 0.9, step: 0.05 },
          startX: { label: 'Initial Weight w₀', value: -3.5, min: -4, max: 4, step: 0.5 },
        },
        { xLabel: 'Weight w', yLabel: 'Loss L(w)', showGradientSteps: true }
      ),
    };
  }

  if (/\b(confusion matrix|precision and recall|f1 score|true positive|false positive)\b/.test(text)) {
    const data: InteractiveChartSpecData = {
      chartType: 'confusion_matrix',
      xLabel: 'Predicted Class',
      yLabel: 'Actual Class',
      confusionMatrix: { tp: 42, fp: 8, fn: 6, tn: 44, positiveLabel: 'Positive', negativeLabel: 'Negative' },
    };
    return {
      matched: true,
      tier: 'deterministic_math_chart',
      allowReferencePhoto: false,
      reason: 'Classification evaluation routes to interactive confusion matrix with exact precision/recall/F1.',
      spec: {
        ...baseEnvelope(input),
        kind: 'interactive_chart',
        providerId: 'programmatic_svg',
        title: `${input.conceptName} — Confusion Matrix`,
        caption: input.keyIdea || 'Adjust TP, FP, FN, TN counts to inspect exact Accuracy, Precision, Recall, and F1.',
        altText: 'Interactive 2x2 confusion matrix computing accuracy, precision, recall, and F1 score.',
        explanation: input.conciseTheory || 'Deterministic classification metrics computed directly from cell counts.',
        educationalLabels: ['True Positive (TP)', 'False Positive (FP)', 'False Negative (FN)', 'True Negative (TN)'],
        data,
      },
    };
  }

  if (/\b(linear regression|scatter plot|least squares|correlation line|ols)\b/.test(text)) {
    const data: InteractiveChartSpecData = {
      chartType: 'scatter_regression',
      xLabel: 'Study Hours (x)',
      yLabel: 'Score (y)',
      points: [
        { x: 1, y: 42 }, { x: 2, y: 50 }, { x: 3, y: 58 }, { x: 4, y: 63 },
        { x: 5, y: 74 }, { x: 6, y: 79 }, { x: 7, y: 88 }, { x: 8, y: 92 },
      ],
    };
    return {
      matched: true,
      tier: 'deterministic_math_chart',
      allowReferencePhoto: false,
      reason: 'Regression concept routes to exact OLS scatter + regression line chart.',
      spec: {
        ...baseEnvelope(input),
        kind: 'interactive_chart',
        providerId: 'programmatic_svg',
        title: `${input.conceptName} — OLS Regression`,
        caption: input.keyIdea || 'Exact ordinary least-squares fit with R² coefficient of determination.',
        altText: 'Scatter plot with computed ordinary least-squares regression line and R-squared readout.',
        explanation: input.conciseTheory || 'Minimizes sum of squared vertical residuals between points and the fitted line.',
        educationalLabels: ['Data Points', 'Best-Fit Line', 'Slope & Intercept', 'R² Goodness of Fit'],
        data,
      },
    };
  }

  if (/\b(normal distribution|gaussian|bell curve|binomial distribution|poisson distribution|probability distribution|standard deviation)\b/.test(text)) {
    const chartType = /\bbinomial\b/.test(text)
      ? 'probability_binomial'
      : /\bpoisson\b/.test(text)
      ? 'probability_poisson'
      : 'probability_normal';
    const dp: Record<string, number> =
      chartType === 'probability_binomial'
        ? { n: 10, p: 0.5 }
        : chartType === 'probability_poisson'
        ? { lambda: 4 }
        : { mean: 0, stdDev: 1 };
    const sliderDefs: NonNullable<ProgrammaticVisualSpec['numericParameters']> =
      chartType === 'probability_binomial'
        ? {
            n: { label: 'Trials n', value: 10, min: 4, max: 16, step: 1 },
            p: { label: 'Success Prob p', value: 0.5, min: 0.1, max: 0.9, step: 0.05 },
          }
        : chartType === 'probability_poisson'
        ? { lambda: { label: 'Rate λ', value: 4, min: 1, max: 10, step: 0.5 } }
        : {
            mean: { label: 'Mean μ', value: 0, min: -3, max: 3, step: 0.5 },
            stdDev: { label: 'Std Dev σ', value: 1, min: 0.5, max: 2.5, step: 0.25 },
          };
    return {
      matched: true,
      tier: 'deterministic_math_chart',
      allowReferencePhoto: false,
      reason: 'Probability distribution routes to interactive exact PMF/PDF bar chart.',
      spec: {
        ...baseEnvelope(input),
        kind: 'interactive_chart',
        providerId: 'programmatic_svg',
        title: `${input.conceptName} — Probability Distribution`,
        caption: input.keyIdea || 'Adjust distribution parameters to observe mean, spread, and skew.',
        altText: `Interactive deterministic ${chartType.replace(/_/g, ' ')} chart.`,
        explanation: input.conciseTheory || 'Exact probability density/mass values calculated deterministically.',
        numericParameters: sliderDefs,
        educationalLabels: ['Mean μ', 'Standard Deviation σ', 'Probability Mass/Density'],
        data: { chartType, xLabel: 'Outcome (x)', yLabel: 'P(x)', distributionParams: dp },
      },
    };
  }

  // --- TIER 2: Interactive Scientific & Computer Science Simulations ---
  if (/\b(bubble sort|merge sort|quick sort|insertion sort|sorting algorithm)\b/.test(text)) {
    return {
      matched: true,
      tier: 'interactive_simulation',
      allowReferencePhoto: false,
      reason: 'Sorting algorithm routes to interactive step-by-step comparison & swap simulator.',
      spec: buildSimVisual(
        input,
        'cs_sorting',
        'computer_science',
        `${input.conceptName} — Sorting Visualizer`,
        'Demonstrates pairwise comparisons and swaps on an 8-element integer array.',
        { step: 0 },
        { step: { label: 'Algorithm Step', value: 0, min: 0, max: 16, step: 1 } },
        ['Compare adjacent elements', 'Swap out-of-order pair', 'Lock sorted suffix']
      ),
    };
  }

  if (/\b(binary search|logarithmic search)\b/.test(text)) {
    return {
      matched: true,
      tier: 'interactive_simulation',
      allowReferencePhoto: false,
      reason: 'Binary search routes to interactive low/mid/high interval-halving simulation.',
      spec: buildSimVisual(
        input,
        'cs_binary_search',
        'computer_science',
        `${input.conceptName} — Interval Halving`,
        'Sorted array search halving [low, high] around mid = floor((low + high) / 2).',
        { target: 42 },
        { target: { label: 'Target Value', value: 42, min: 5, max: 95, step: 1 } },
        ['Compute mid index', 'Compare target vs mid', 'Discard half of array']
      ),
    };
  }

  if (/\b(stack|queue|lifo|fifo)\b/.test(text) && !/\b(osi|tcp|network stack|tech stack)\b/.test(text)) {
    return {
      matched: true,
      tier: 'interactive_simulation',
      allowReferencePhoto: false,
      reason: 'Stack/Queue routes to interactive Push/Pop & Enqueue/Dequeue simulator.',
      spec: buildSimVisual(
        input,
        'cs_stack_queue',
        'computer_science',
        `${input.conceptName} — LIFO vs FIFO Operations`,
        'Demonstrates O(1) push/pop (Stack) and enqueue/dequeue (Queue) ordering.',
        { mode: 0 },
        { mode: { label: '0=Stack, 1=Queue', value: 0, min: 0, max: 1, step: 1 } },
        ['Push / Enqueue item', 'Inspect top / front', 'Pop / Dequeue item']
      ),
    };
  }

  if (/\b(breadth[\s-]first|depth[\s-]first|bfs|dfs|graph traversal|dijkstra)\b/.test(text)) {
    return {
      matched: true,
      tier: 'interactive_simulation',
      allowReferencePhoto: false,
      reason: 'Graph traversal routes to interactive BFS/DFS frontier simulator.',
      spec: buildSimVisual(
        input,
        'cs_graph_traversal',
        'computer_science',
        `${input.conceptName} — Graph Traversal Frontier`,
        'Compares FIFO Queue (BFS level-order) vs LIFO Stack (DFS depth-order) on a 7-node graph.',
        { mode: 0, step: 1 },
        {
          mode: { label: '0=BFS, 1=DFS', value: 0, min: 0, max: 1, step: 1 },
          step: { label: 'Visit Step', value: 1, min: 1, max: 7, step: 1 },
        },
        ['Initialize frontier', 'Visit next node', 'Expand unvisited neighbors']
      ),
    };
  }

  if (/\b(forward propagation|single neuron|perceptron)\b/.test(text) && !input.isCurated) {
    return {
      matched: true,
      tier: 'interactive_simulation',
      allowReferencePhoto: false,
      reason: 'Forward propagation routes to interactive weighted-sum + sigmoid neuron simulator.',
      spec: buildSimVisual(
        input,
        'cs_neural_forward',
        'artificial_intelligence',
        `${input.conceptName} — Interactive Forward Pass`,
        'Computes z = w1*x1 + w2*x2 + b and activation σ(z) = 1 / (1 + e^-z).',
        { w1: 1.2, w2: -0.8, bias: 0.2 },
        {
          w1: { label: 'Weight w₁', value: 1.2, min: -3, max: 3, step: 0.2 },
          w2: { label: 'Weight w₂', value: -0.8, min: -3, max: 3, step: 0.2 },
          bias: { label: 'Bias b', value: 0.2, min: -2, max: 2, step: 0.2 },
        },
        ['Multiply inputs by weights', 'Add bias b', 'Apply activation σ(z)']
      ),
    };
  }

  if (/\b(projectile motion|parabolic trajectory|launch angle)\b/.test(text)) {
    return {
      matched: true,
      tier: 'interactive_simulation',
      allowReferencePhoto: false,
      reason: 'Projectile motion routes to deterministic ballistic trajectory simulator.',
      spec: buildSimVisual(
        input,
        'physics_projectile',
        'physics',
        `${input.conceptName} — Projectile Trajectory`,
        'Idealized vacuum kinematics (g = 9.81 m/s², negligible air drag): x(t)=v₀cosθ·t, y(t)=v₀sinθ·t - ½gt².',
        { velocity: 22, angleDeg: 45 },
        {
          velocity: { label: 'Initial Speed v₀', value: 22, min: 8, max: 40, step: 1, unit: 'm/s' },
          angleDeg: { label: 'Launch Angle θ', value: 45, min: 15, max: 80, step: 5, unit: '°' },
        },
        ['Launch components (vx, vy)', 'Apex (vy = 0)', 'Horizontal Range R']
      ),
    };
  }

  if (/\b(newton|second law|f\s*=\s*ma|force and acceleration|inertia)\b/.test(text)) {
    return {
      matched: true,
      tier: 'interactive_simulation',
      allowReferencePhoto: false,
      reason: "Newton's Laws routes to deterministic F = ma force/mass/acceleration simulator.",
      spec: buildSimVisual(
        input,
        'physics_newtons_laws',
        'physics',
        `${input.conceptName} — F = m · a Simulator`,
        'Idealized horizontal frictionless/constant-friction rigid body: a = (F_applied - F_friction) / m.',
        { force: 24, mass: 4, friction: 4 },
        {
          force: { label: 'Applied Force', value: 24, min: 0, max: 60, step: 2, unit: 'N' },
          mass: { label: 'Mass m', value: 4, min: 1, max: 15, step: 1, unit: 'kg' },
          friction: { label: 'Friction', value: 4, min: 0, max: 20, step: 2, unit: 'N' },
        },
        ['Applied Force vector', 'Net Force F_net', 'Resulting Acceleration a = F_net / m']
      ),
    };
  }

  if (/\b(velocity and acceleration|kinematics|uniform acceleration|suvat)\b/.test(text)) {
    return {
      matched: true,
      tier: 'interactive_simulation',
      allowReferencePhoto: false,
      reason: 'Kinematics routes to deterministic position/velocity/acceleration simulation.',
      spec: buildSimVisual(
        input,
        'physics_kinematics',
        'physics',
        `${input.conceptName} — Kinematics Motion`,
        'Constant 1D acceleration: v(t) = v₀ + a·t and x(t) = v₀·t + ½a·t².',
        { v0: 4, accel: 2, time: 5 },
        {
          v0: { label: 'Initial Velocity v₀', value: 4, min: 0, max: 15, step: 1, unit: 'm/s' },
          accel: { label: 'Acceleration a', value: 2, min: -4, max: 6, step: 0.5, unit: 'm/s²' },
          time: { label: 'Elapsed Time t', value: 5, min: 1, max: 10, step: 0.5, unit: 's' },
        },
        ['Initial velocity v₀', 'Velocity change a·t', 'Total displacement Δx']
      ),
    };
  }

  if (/\b(wave interference|superposition|standing wave|wave propagation|constructive interference)\b/.test(text)) {
    return {
      matched: true,
      tier: 'interactive_simulation',
      allowReferencePhoto: false,
      reason: 'Wave interference routes to deterministic 2-wave superposition simulator.',
      spec: buildSimVisual(
        input,
        'physics_wave_interference',
        'physics',
        `${input.conceptName} — Wave Superposition`,
        'Linear superposition of two 1D harmonic waves: y(x) = A₁sin(k₁x) + A₂sin(k₂x + φ).',
        { freq1: 1.5, freq2: 1.5, phaseDeg: 0 },
        {
          freq1: { label: 'Wave 1 Freq', value: 1.5, min: 0.5, max: 3.5, step: 0.25, unit: 'Hz' },
          freq2: { label: 'Wave 2 Freq', value: 1.5, min: 0.5, max: 3.5, step: 0.25, unit: 'Hz' },
          phaseDeg: { label: 'Phase Shift φ', value: 0, min: 0, max: 180, step: 15, unit: '°' },
        },
        ['Wave 1', 'Wave 2 (phase-shifted)', 'Superposition Sum (Constructive/Destructive)']
      ),
    };
  }

  if (/\b(pendulum|simple harmonic|restoring force)\b/.test(text)) {
    return {
      matched: true,
      tier: 'interactive_simulation',
      allowReferencePhoto: false,
      reason: 'Pendulum motion routes to deterministic period T = 2π√(L/g) & energy simulator.',
      spec: buildSimVisual(
        input,
        'physics_pendulum',
        'physics',
        `${input.conceptName} — Simple Pendulum`,
        'Small-angle simple pendulum approximation (massless rod, no air damping): T = 2π√(L/g).',
        { length: 2.0, gravity: 9.81, maxAngleDeg: 25 },
        {
          length: { label: 'Length L', value: 2.0, min: 0.5, max: 5.0, step: 0.25, unit: 'm' },
          gravity: { label: 'Gravity g', value: 9.81, min: 1.6, max: 24.8, step: 0.5, unit: 'm/s²' },
          maxAngleDeg: { label: 'Amplitude θ₀', value: 25, min: 5, max: 40, step: 5, unit: '°' },
        },
        ['Potential Energy Peak', 'Kinetic Energy Max (bottom)', 'Period T = 2π√(L/g)']
      ),
    };
  }

  if (/\b(ohm'?s law|electrical circuit|resistor|current flow|voltage and resistance|dc circuit)\b/.test(text)) {
    return {
      matched: true,
      tier: 'interactive_simulation',
      allowReferencePhoto: false,
      reason: 'Basic electrical circuit routes to deterministic Ohm law I = V/R & P = VI simulator.',
      spec: buildSimVisual(
        input,
        'physics_circuit_ohm',
        'physics',
        `${input.conceptName} — Ohm's Law Circuit`,
        'Ideal DC resistive loop with zero wire resistance: I = V / R and P = V · I.',
        { voltage: 12, resistance: 6 },
        {
          voltage: { label: 'Voltage V', value: 12, min: 1, max: 24, step: 1, unit: 'V' },
          resistance: { label: 'Resistance R', value: 6, min: 1, max: 24, step: 1, unit: 'Ω' },
        },
        ['Voltage Source V', 'Current Flow I = V/R', 'Power Dissipation P = V·I']
      ),
    };
  }

  if (/\b(gear|torque|mechanical advantage|pulley|lever)\b/.test(text)) {
    return {
      matched: true,
      tier: 'interactive_simulation',
      allowReferencePhoto: false,
      reason: 'Gear/Torque concept routes to deterministic gear-ratio & torque multiplication simulator.',
      spec: buildSimVisual(
        input,
        'eng_gear_torque',
        'engineering',
        `${input.conceptName} — Gear Ratio & Torque`,
        'Ideal meshing spur gears (100% mechanical efficiency): Ratio = N_out / N_in, τ_out = τ_in · Ratio, ω_out = ω_in / Ratio.',
        { inputTeeth: 12, outputTeeth: 36, inputTorque: 10 },
        {
          inputTeeth: { label: 'Driver Teeth N₁', value: 12, min: 8, max: 32, step: 2 },
          outputTeeth: { label: 'Driven Teeth N₂', value: 36, min: 12, max: 48, step: 4 },
          inputTorque: { label: 'Input Torque τ₁', value: 10, min: 2, max: 40, step: 2, unit: 'N·m' },
        },
        ['Driver Gear (ω₁, τ₁)', 'Gear Ratio N₂/N₁', 'Driven Output Torque τ₂']
      ),
    };
  }

  if (/\b(electromagnetic induction|faraday'?s? law|lenz'?s? law|magnetic flux|induced emf|induced current|solenoid|eddy current|ac generator|dynamo)\b/.test(text)) {
    return {
      matched: true,
      tier: 'interactive_simulation',
      allowReferencePhoto: true,
      reason: 'Electromagnetic induction routes to interactive Faraday Law coil/magnet/galvanometer simulator.',
      spec: buildSimVisual(
        input,
        'physics_em_induction',
        'physics',
        `${input.conceptName} — Faraday's Law Simulator`,
        'Idealized solenoid induction: ε = -N · (ΔΦ / Δt) proportional to coil turns N, magnetic field B, and relative magnet speed v.',
        { coilTurns: 6, magnetSpeed: 5, fieldStrength: 1.2 },
        {
          coilTurns: { label: 'Coil Turns (N)', value: 6, min: 2, max: 12, step: 1 },
          magnetSpeed: { label: 'Magnet Speed (v)', value: 5, min: 0, max: 10, step: 1, unit: 'm/s' },
          fieldStrength: { label: 'Field B', value: 1.2, min: 0.4, max: 2.5, step: 0.1, unit: 'T' },
        },
        ['Moving Bar Magnet (ΔΦ/Δt)', 'Solenoid Coil Flux Linkage (N·Φ)', 'Induced EMF & Galvanometer Deflection']
      ),
    };
  }

  if (/\b(photosynthesis|calvin cycle|chloroplast|light[\s-]dependent|chlorophyll|thylakoid|stroma|how plants make food)\b/.test(text)) {
    return {
      matched: true,
      tier: 'interactive_simulation',
      allowReferencePhoto: true,
      reason: 'Photosynthesis routes to interactive light/CO2/water rate & chloroplast simulator.',
      spec: buildSimVisual(
        input,
        'bio_photosynthesis',
        'biology',
        `${input.conceptName} — Chloroplast Rate Simulator`,
        'Simplified limiting-factor model (6CO₂ + 6H₂O + light → C₆H₁₂O₆ + 6O₂); rate saturates at minimum limiting input.',
        { lightIntensity: 70, co2Level: 65, waterLevel: 80 },
        {
          lightIntensity: { label: 'Light Intensity', value: 70, min: 0, max: 100, step: 5, unit: '%' },
          co2Level: { label: 'CO₂ Concentration', value: 65, min: 0, max: 100, step: 5, unit: '%' },
          waterLevel: { label: 'Water Supply', value: 80, min: 0, max: 100, step: 5, unit: '%' },
        },
        ['Thylakoid Light Reactions (ATP/NADPH + O₂)', 'Stroma Calvin Cycle (CO₂ Fixation)', 'Glucose Output']
      ),
    };
  }

  if (/\b(human heart|blood circulation|circulatory system|cardiac cycle|pulmonary circulation|systemic circulation|atrium|ventricle|cardiac output)\b/.test(text)) {
    return {
      matched: true,
      tier: 'interactive_simulation',
      allowReferencePhoto: true,
      reason: 'Human heart & blood circulation routes to interactive 4-chamber double-circulation simulator.',
      spec: buildSimVisual(
        input,
        'bio_blood_circulation',
        'biology',
        `${input.conceptName} — Double Circulation Simulator`,
        'Schematic 4-chamber heart showing deoxygenated pulmonary loop (RV → Lungs → LA) and oxygenated systemic loop (LV → Body → RA); CO = HR × SV.',
        { heartRate: 72, strokeVolume: 70 },
        {
          heartRate: { label: 'Heart Rate (HR)', value: 72, min: 45, max: 160, step: 5, unit: 'bpm' },
          strokeVolume: { label: 'Stroke Vol (SV)', value: 70, min: 50, max: 110, step: 5, unit: 'mL' },
        },
        ['Right Heart → Pulmonary Artery → Lungs', 'Oxygenation in Alveoli → Left Atrium', 'Left Ventricle → Aorta → Systemic Body']
      ),
    };
  }

  if (/\b(chemical bond|covalent bond|ionic bond|electronegativity)\b/.test(text)) {
    return {
      matched: true,
      tier: 'interactive_simulation',
      allowReferencePhoto: false,
      reason: 'Chemical bonding routes to interactive electronegativity difference & bond polarity simulator.',
      spec: buildSimVisual(
        input,
        'chem_molecular_bonding',
        'chemistry',
        `${input.conceptName} — Chemical Bond Classifier`,
        'Pauling scale classification: ΔEN < 0.4 nonpolar covalent, 0.4–1.7 polar covalent, > 1.7 ionic transfer.',
        { enA: 2.1, enB: 3.5 },
        {
          enA: { label: 'Atom A EN', value: 2.1, min: 0.7, max: 4.0, step: 0.1 },
          enB: { label: 'Atom B EN', value: 3.5, min: 0.7, max: 4.0, step: 0.1 },
        },
        ['Atom A Valence Cloud', 'Electronegativity ΔEN', 'Bond Character (Nonpolar / Polar / Ionic)']
      ),
    };
  }

  // --- TIER 3: Validated Low-Poly Procedural 3D Models (with 2D Fallback) ---
  if (/\b(water molecule|h2o|bent molecular geometry)\b/.test(text)) {
    return {
      matched: true,
      tier: 'procedural_3d',
      allowReferencePhoto: false,
      reason: 'Water molecule (H₂O) benefits from 3D 104.5° bent tetrahedral geometry.',
      spec: build3DVisual(
        input,
        'water_molecule',
        'chemistry',
        'Water Molecule (H₂O) — 3D Geometry',
        'Bent molecular geometry with 104.5° H-O-H bond angle due to two lone electron pairs on oxygen.',
        'Ball-and-stick schematic model (atomic radii scaled for visual clarity).',
        [
          { id: 'oxygen', label: 'Oxygen (δ⁻)', detail: 'Higher electronegativity (3.44) pulls shared electrons closer.' },
          { id: 'hydrogen', label: 'Hydrogens (δ⁺)', detail: 'Two covalently bonded H atoms separated by 104.5°.' },
          { id: 'angle', label: '104.5° Bond Angle', detail: 'Lone-pair repulsion compresses the ideal 109.5° tetrahedral angle.' },
        ]
      ),
    };
  }

  if (/\b(methane|ch4|tetrahedral geometry)\b/.test(text)) {
    return {
      matched: true,
      tier: 'procedural_3d',
      allowReferencePhoto: false,
      reason: 'Methane (CH₄) requires 3D visualization to distinguish 109.5° tetrahedral from flat 90° square.',
      spec: build3DVisual(
        input,
        'methane_molecule',
        'chemistry',
        'Methane (CH₄) — 3D Tetrahedral Model',
        'Symmetric sp³ tetrahedral carbon bonded to four hydrogens at 109.5° angles (zero net dipole).',
        'Ball-and-stick schematic model.',
        [
          { id: 'carbon', label: 'Central Carbon (sp³)', detail: 'Forms four equivalent single covalent C-H bonds.' },
          { id: 'tetra', label: '109.5° Tetrahedral Angles', detail: 'Maximizes separation between four bonding electron pairs (VSEPR).' },
        ]
      ),
    };
  }

  if (/\b(carbon dioxide|co2|linear molecular)\b/.test(text)) {
    return {
      matched: true,
      tier: 'procedural_3d',
      allowReferencePhoto: false,
      reason: 'CO₂ demonstrates 180° linear sp-hybridized molecular geometry in 3D.',
      spec: build3DVisual(
        input,
        'co2_molecule',
        'chemistry',
        'Carbon Dioxide (CO₂) — Linear 3D Model',
        'Linear O=C=O molecule (180° bond angle) where opposite C=O dipoles cancel symmetrically.',
        'Ball-and-stick schematic model.',
        [
          { id: 'carbon', label: 'Central Carbon (sp)', detail: 'Two double bonds (σ + π each) keep geometry strictly 180° linear.' },
          { id: 'oxygens', label: 'Symmetrical Oxygens', detail: 'Equal and opposite bond dipoles cancel, making CO₂ nonpolar overall.' },
        ]
      ),
    };
  }

  if (/\b(dna|double helix|base pair|nucleotide)\b/.test(text)) {
    return {
      matched: true,
      tier: 'procedural_3d',
      allowReferencePhoto: true,
      reason: 'DNA double helix structure is inherently three-dimensional (antiparallel sugar-phosphate backbones + base pairs).',
      spec: build3DVisual(
        input,
        'dna_double_helix',
        'biology',
        'DNA Double Helix — 3D Schematic',
        'Two antiparallel sugar-phosphate strands coiled into a right-handed helix joined by A-T and G-C hydrogen-bonded base pairs.',
        'Low-poly schematic double helix (base-pair spacing and turn pitch simplified).',
        [
          { id: 'backbone', label: 'Sugar-Phosphate Backbones', detail: 'Antiparallel 5′→3′ and 3′→5′ structural rails.' },
          { id: 'basepairs', label: 'Complementary Base Pairs', detail: 'Adenine pairs with Thymine (2 H-bonds); Guanine pairs with Cytosine (3 H-bonds).' },
        ]
      ),
    };
  }

  if (/\b(atomic structure|bohr model|electron shell|atom)\b/.test(text)) {
    return {
      matched: true,
      tier: 'procedural_3d',
      allowReferencePhoto: false,
      reason: 'Atomic shell structure benefits from interactive 3D shell orbital schematic + nucleus readout.',
      spec: build3DVisual(
        input,
        'atom_bohr_3d',
        'chemistry',
        `${input.conceptName} — 3D Bohr Shell Schematic`,
        'Central positively charged nucleus (protons + neutrons) surrounded by quantized energy shells (2, 8, 8...).',
        'Bohr shell schematic for pedagogical clarity (real electrons occupy quantum probability orbitals, not classical tracks).',
        [
          { id: 'nucleus', label: 'Nucleus (Protons + Neutrons)', detail: 'Holds >99.9% of atomic mass with net positive charge.' },
          { id: 'shells', label: 'Quantized Electron Shells', detail: 'Inner K-shell holds up to 2 electrons; outer valence shell governs bonding.' },
        ]
      ),
    };
  }

  if (/\b(solar system|planetary orbit|kepler)\b/.test(text)) {
    return {
      matched: true,
      tier: 'procedural_3d',
      allowReferencePhoto: true,
      reason: 'Solar system orbital mechanics benefits from interactive 3D concentric orbital plane.',
      spec: build3DVisual(
        input,
        'solar_system_orbits',
        'astronomy',
        'Solar System — 3D Orbital Model',
        'Heliocentric planetary orbits around the Sun; inner rocky planets orbit faster than outer gas/ice giants.',
        'Distances and radii are compressed logarithmically so all orbits remain visible inside the Smart Board.',
        [
          { id: 'sun', label: 'Sun (Central Star)', detail: 'Contains 99.86% of solar system mass, providing gravitational pull.' },
          { id: 'inner', label: 'Inner Terrestrial Orbits', detail: 'Mercury, Venus, Earth, Mars orbit rapidly near the Sun.' },
          { id: 'outer', label: 'Outer Giant Orbits', detail: 'Jupiter and Saturn have longer orbital periods (Kepler’s Third Law).' },
        ]
      ),
    };
  }

  if (/\b(plant cell|eukaryotic cell|cell structure|organelle)\b/.test(text)) {
    return {
      matched: true,
      tier: 'procedural_3d',
      allowReferencePhoto: true,
      reason: 'Cell structure benefits from interactive 3D cutaway organelle layout.',
      spec: build3DVisual(
        input,
        'plant_cell_3d',
        'biology',
        `${input.conceptName} — 3D Cell Cutaway`,
        'Eukaryotic cell displaying nucleus, mitochondria, chloroplasts/vacuole, and protective boundary membrane.',
        'Simplified low-poly cutaway schematic highlighting primary organelles.',
        [
          { id: 'nucleus', label: 'Nucleus', detail: 'Houses chromosomal DNA and regulates gene expression.' },
          { id: 'mitochondria', label: 'Mitochondria', detail: 'Generates cellular ATP through aerobic respiration.' },
          { id: 'chloroplast', label: 'Chloroplasts & Vacuole', detail: 'Captures sunlight energy and maintains turgor pressure.' },
        ]
      ),
    };
  }

  // --- TIER 5: Verified Educational Reference Imagery Preferred (History / Geography / Monuments) ---
  if (/\b(monument|pyramid|colosseum|taj mahal|parthenon|volcano|glacier|canyon|plate tectonics|world war|renaissance|ancient|geography|river delta)\b/.test(text)) {
    const fb = buildSafeFallbackVisualSpec({
      title: input.stepTitle,
      conceptName: input.conceptName,
      keyIdea: input.keyIdea || input.stepTitle,
      summary: input.conciseTheory || input.stepTitle,
    });
    return {
      matched: true,
      tier: 'verified_image_preferred',
      allowReferencePhoto: true,
      reason: 'Historical/geographical real-world subject prefers verified Wikimedia Commons reference image with structured overlay fallback.',
      spec: {
        ...baseEnvelope(input),
        ...fb,
        specVersion: '2.0',
        overlayPins: [
          { id: 'pin_1', label: input.conceptName.slice(0, 36), detail: input.keyIdea || input.stepTitle, xPercent: 32, yPercent: 35 },
          { id: 'pin_2', label: 'Key Context', detail: input.conciseTheory || input.learningObjective || input.stepTitle, xPercent: 68, yPercent: 60 },
        ],
      },
    };
  }

  // --- TIER 6: Safe Accessible Educational Fallback (Abstract / Unsupported / Ambiguous) ---
  const safeFb = buildSafeFallbackVisualSpec({
    title: input.stepTitle,
    conceptName: input.conceptName,
    keyIdea: input.keyIdea || input.stepTitle,
    summary: input.conciseTheory || input.learningObjective || input.stepTitle,
  });
  const validated = validateVisualSpec({ ...baseEnvelope(input), ...safeFb });
  return {
    matched: false,
    tier: 'accessible_fallback',
    allowReferencePhoto: false,
    reason: 'Abstract or specialized concept outside deterministic renderer presets; using structured accessible conceptual diagram.',
    spec: (validated.sanitized || { ...baseEnvelope(input), ...safeFb }) as VisualSpecV2,
  };
}
