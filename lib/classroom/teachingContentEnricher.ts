/**
 * XPEDITION Phase 4B.2-R1 — Rich 6-Stage Educational Teaching Content Enricher
 *
 * Transforms any lesson step (curated or dynamically generated across any subject)
 * into structured, genuinely educational explanations with:
 * - Highlighted domain keywords
 * - Verified mathematical formulas (LaTeX)
 * - Numbered component breakdowns
 * - Step-by-step worked numerical examples
 * - Common misconception callouts
 * - Distinct content across all 6 stages (Concept, Visual, Experiment, Example, Application, Summary)
 * - Synchronized Buddy narration script per stage
 */

import type { ClassroomLesson, ClassroomLessonStep } from '@/components/classroom/types';
import { resolveSemanticConceptContext } from './semanticConceptResolver';

export type LearningFrameworkStage =
  | 'concept'
  | 'visual'
  | 'experiment'
  | 'example'
  | 'application'
  | 'summary';

export interface EnrichedTeachingBlock {
  stageTitle: string;
  intro: string;
  whyItMatters: string;
  keyPoints: Array<{ term: string; explanation: string }>;
  formulaLatex?: string;
  formulaCaption?: string;
  workedExampleTitle?: string;
  workedExampleSteps?: string[];
  keyPrinciple: string;
  commonMistake?: string;
  keywords: string[];
  narrationScript: string;
}

const UNIVERSAL_KEYWORDS = [
  'Input', 'Inputs', 'Weight', 'Weights', 'Bias', 'Activation Function', 'Weighted Sum',
  'Neural Network', 'Neuron', 'Backpropagation', 'Gradient Descent', 'Loss Function',
  'Lone Pair', 'Lone Pairs', 'Bonding Pair', 'Bonding Pairs', 'Bond Angle', 'Covalent Bond',
  'Electron', 'Electrons', 'VSEPR', 'Tetrahedral', 'Bent Geometry',
  'Slope', 'Intercept', 'Residual', 'Residuals', 'Best-Fit Line', 'Linear Regression',
  'Photosynthesis', 'Chlorophyll', 'ATP', 'Glucose', 'Polymorphism', 'Encapsulation',
  'Inheritance', 'Electromagnetic Induction', 'Magnetic Flux', 'Velocity', 'Acceleration',
];

function extractConceptSpecificEnrichment(
  conceptId: string,
  lesson: ClassroomLesson,
  step: ClassroomLessonStep
): Partial<EnrichedTeachingBlock> | null {
  const id = (conceptId || '').toLowerCase();
  const stepId = (step.id || '').toLowerCase();
  const title = (step.title || '').toLowerCase();

  // 1. Artificial Neuron / Neural Networks (M1)
  if (id.includes('neural_network') && (stepId.includes('m1') || title.includes('neuron'))) {
    return {
      intro:
        'An artificial neuron is the fundamental computing unit of a Neural Network. Inspired loosely by biological nerve cells, it takes numerical Inputs, evaluates how important each input is using Weights, shifts the result with a Bias, and applies an Activation Function to produce an output.',
      whyItMatters:
        'Every modern AI system—from voice assistants to medical image classifiers—is built by connecting thousands or billions of these simple neurons into layers.',
      keyPoints: [
        {
          term: 'Inputs (x₁, x₂, ...)',
          explanation: 'Numerical features representing data such as pixel brightness, temperature, or word embeddings.',
        },
        {
          term: 'Weights (w₁, w₂, ...)',
          explanation: 'Learnable multipliers that control how strongly each input influences the neuron’s decision.',
        },
        {
          term: 'Bias (b)',
          explanation: 'An adjustable offset that shifts the threshold so the neuron can activate even when inputs are small or zero.',
        },
        {
          term: 'Weighted Sum (z)',
          explanation: 'The linear combination of all weighted inputs plus the bias before non-linear transformation.',
        },
        {
          term: 'Activation Function (σ / ReLU)',
          explanation: 'A non-linear rule that transforms the weighted sum into the final output, allowing networks to learn complex patterns.',
        },
      ],
      formulaLatex: 'z = w_1 x_1 + w_2 x_2 + b \\\\ y = \\text{ReLU}(z) = \\max(0, z)',
      formulaCaption: 'Weighted sum followed by ReLU activation',
      workedExampleTitle: 'Worked Numerical Example: One Artificial Neuron',
      workedExampleSteps: [
        'Given two inputs x₁ = 2 and x₂ = 3, with learned weights w₁ = 0.5, w₂ = 0.4, and bias b = 0.3.',
        'Multiply each input by its weight: (0.5 × 2) = 1.0 and (0.4 × 3) = 1.2.',
        'Add the products and bias to find the weighted sum: z = 1.0 + 1.2 + 0.3 = 2.5.',
        'Apply the ReLU activation function: y = max(0, 2.5) = 2.5. Because z > 0, the neuron fires with strength 2.5.',
        'When thousands of neurons pass their outputs forward as inputs to the next layer, the network learns rich hierarchical features.',
      ],
      commonMistake:
        'Students often think the Bias is just an extra input. In reality, Bias is an independent threshold shift that lets the decision boundary move away from the origin.',
    };
  }

  // 2. Water Molecular Geometry (H2O — 104.5°)
  if (id.includes('molecular') || title.includes('covalent') || title.includes('water') || title.includes('bent')) {
    return {
      intro:
        'A water molecule (H₂O) is not a straight line—it has a Bent Geometry with an H–O–H Bond Angle of approximately 104.5°. This shape comes directly from Valence Shell Electron Pair Repulsion (VSEPR) around the central oxygen atom.',
      whyItMatters:
        'Water’s bent shape makes the molecule polar, enabling hydrogen bonding, high boiling point, surface tension, and life on Earth.',
      keyPoints: [
        {
          term: 'Bonding Pairs (2)',
          explanation: 'Oxygen shares two pairs of valence electrons with two hydrogen atoms, forming two O–H Covalent Bonds.',
        },
        {
          term: 'Lone Pairs (2)',
          explanation: 'Oxygen retains two unshared electron pairs that sit closer to the oxygen nucleus and occupy more angular space.',
        },
        {
          term: 'Electron-Domain vs Molecular Geometry',
          explanation: 'All four electron pairs arrange into a Tetrahedral electron geometry (ideal 109.5°), while the visible atoms form a Bent molecular shape.',
        },
        {
          term: 'Bond Angle Compression',
          explanation: 'Lone-pair–lone-pair repulsion is stronger than bonding-pair repulsion, pushing the O–H bonds closer to 104.5°.',
        },
      ],
      formulaLatex: '\\angle\\text{H–O–H} \\approx 104.5^\\circ \\\\ (\\text{compressed from } 109.5^\\circ)',
      formulaCaption: 'Lone-pair repulsion compresses the H–O–H bond angle from 109.5° to 104.5°',
      workedExampleTitle: 'Step-by-Step VSEPR Determination for H₂O',
      workedExampleSteps: [
        'Count oxygen’s valence electrons: 6 valence electrons.',
        'Add 1 shared electron from each of the 2 hydrogen atoms → 8 electrons (4 electron pairs total).',
        'Identify 2 Bonding Pairs (O–H) and 2 Lone Pairs on oxygen (AX₂E₂ notation).',
        'Start from the 4-domain Tetrahedral angle (109.5°) and subtract ~2.5° per lone pair → observed angle ≈ 104.5°.',
      ],
      commonMistake:
        'Never label water’s bond angle as 109.5° (that is methane CH₄ with zero lone pairs) or 180° (linear CO₂).',
    };
  }

  // 3. Linear Regression
  if (id.includes('linear_regression') || title.includes('regression')) {
    return {
      intro:
        'Linear Regression models the relationship between an input feature (x) and a continuous target (y) by finding the Best-Fit Line that minimizes prediction errors across all observed data points.',
      whyItMatters:
        'It is the foundational predictive algorithm in Data Science, economics, and engineering—and the mathematical building block of every neural network layer.',
      keyPoints: [
        {
          term: 'Slope (m)',
          explanation: 'Measures how much the predicted value y changes when the input x increases by 1 unit.',
        },
        {
          term: 'Intercept (c)',
          explanation: 'The baseline predicted value when x = 0.',
        },
        {
          term: 'Residuals (eᵢ)',
          explanation: 'The vertical distance between each actual observed point yᵢ and the line’s prediction ŷᵢ.',
        },
        {
          term: 'Ordinary Least Squares',
          explanation: 'Chooses m and c to minimize the sum of squared residuals so positive and negative errors do not cancel out.',
        },
      ],
      formulaLatex: '\\hat{y} = m x + c, \\qquad \\text{MSE} = \\frac{1}{n}\\sum_{i=1}^{n}(y_i - \\hat{y}_i)^2',
      formulaCaption: 'Best-fit line equation and Mean Squared Error objective',
      workedExampleTitle: 'Worked Example: Predicting Exam Score from Study Hours',
      workedExampleSteps: [
        'Suppose our fitted model is ŷ = 8x + 35, where x is hours studied and ŷ is predicted score.',
        'For a student who studies x = 5 hours: ŷ = 8(5) + 35 = 75 marks.',
        'If the student actually scores y = 79 marks, the residual is e = 79 − 75 = +4 marks.',
        'Squaring the residual gives 4² = 16; least squares minimizes the average squared error across all students.',
      ],
      commonMistake:
        'Correlation along a straight line does not automatically prove causation—always check for hidden confounding variables.',
    };
  }

  // 4. Biology — Photosynthesis
  if (id.includes('photosynthesis') || title.includes('photosynthesis') || title.includes('chloroplast')) {
    return {
      intro:
        'Photosynthesis is the biochemical process by which plants, algae, and cyanobacteria convert light energy into chemical energy stored in Glucose inside the Chloroplast. It happens in two linked stages: Light-Dependent Reactions in the thylakoid membranes and the Calvin Cycle in the stroma.',
      whyItMatters:
        'Photosynthesis supplies the atmospheric oxygen we breathe and forms the energy foundation of nearly every food web on Earth.',
      keyPoints: [
        {
          term: 'Light-Dependent Reactions (Thylakoid)',
          explanation: 'Chlorophyll absorbs sunlight and splits water molecules (H₂O) to release O₂ gas while generating ATP and NADPH.',
        },
        {
          term: 'Oxygen Source (Water Splitting)',
          explanation: 'Atmospheric O₂ comes specifically from splitting H₂O during photolysis—NOT directly from carbon dioxide (CO₂).',
        },
        {
          term: 'Calvin Cycle (Stroma)',
          explanation: 'Uses ATP and NADPH to fix atmospheric CO₂ into 3-carbon sugar precursors that form Glucose.',
        },
        {
          term: 'Limiting Factors',
          explanation: 'Light intensity, CO₂ concentration, and temperature jointly govern the overall rate of Photosynthesis.',
        },
      ],
      formulaLatex: '6\\text{CO}_2 + 6\\text{H}_2\\text{O} \\xrightarrow{\\text{light, chlorophyll}} \\text{C}_6\\text{H}_{12}\\text{O}_6 + 6\\text{O}_2',
      formulaCaption: 'Simplified overall photosynthesis equation (two-stage chloroplast pathway)',
      workedExampleTitle: 'Tracing Inputs & Outputs in the Chloroplast',
      workedExampleSteps: [
        'Sunlight strikes chlorophyll in the thylakoid membrane, energizing electrons.',
        'Water (H₂O) splits into protons, electrons, and O₂ gas (released through leaf stomata).',
        'ATP and NADPH move into the stroma to drive the Calvin Cycle.',
        'CO₂ enters the Calvin Cycle and is fixed into Glucose (C₆H₁₂O₆) for plant growth and respiration.',
      ],
      commonMistake:
        'Students often assume the O₂ released by plants comes from CO₂. Isotopic labeling proves O₂ comes exclusively from splitting H₂O.',
    };
  }

  // 5. Physics — Electromagnetic Induction
  if (id.includes('electromagnetic') || title.includes('induction') || title.includes('faraday')) {
    return {
      intro:
        'Electromagnetic Induction occurs whenever a changing Magnetic Flux passes through a conducting coil, inducing an electromotive force (EMF) and driving current in a closed circuit—even without a battery.',
      whyItMatters:
        'Electric generators, power transformers, wireless chargers, and induction cooktops all operate on Faraday’s Law of Electromagnetic Induction.',
      keyPoints: [
        {
          term: 'Magnetic Flux (Φ_B)',
          explanation: 'Measures the total magnetic field passing perpendicularly through a loop area: Φ_B = B · A · cos(θ).',
        },
        {
          term: 'Faraday’s Law',
          explanation: 'Induced EMF is directly proportional to the number of coil turns (N) and the rate of change of Magnetic Flux.',
        },
        {
          term: 'Lenz’s Law (Minus Sign)',
          explanation: 'The induced current always creates a magnetic field that opposes the flux change that produced it, conserving energy.',
        },
      ],
      formulaLatex: '\\varepsilon = -N \\frac{d\\Phi_B}{dt}',
      formulaCaption: 'Faraday–Lenz Law of Electromagnetic Induction',
      workedExampleTitle: 'Worked Example: Moving a Magnet Through a 200-Turn Coil',
      workedExampleSteps: [
        'A coil has N = 200 turns. Magnetic flux increases steadily from 0.002 Wb to 0.010 Wb in Δt = 0.04 s.',
        'Compute flux change: ΔΦ = 0.010 − 0.002 = 0.008 Wb.',
        'Compute rate of change: ΔΦ / Δt = 0.008 / 0.04 = 0.20 Wb/s.',
        'Apply Faraday’s Law: |ε| = 200 × 0.20 = 40 V induced across the coil terminals.',
      ],
      commonMistake:
        'A strong stationary magnet sitting motionless inside a coil induces ZERO EMF—flux must actively change over time.',
    };
  }

  return null;
}

/**
 * Builds rich, stage-specific teaching content for ANY concept and ANY of the 6 stages.
 */
export function buildEnrichedStageContent(
  conceptId: string,
  lesson: ClassroomLesson,
  step: ClassroomLessonStep,
  stage: LearningFrameworkStage
): EnrichedTeachingBlock {
  const semantic = resolveSemanticConceptContext({
    conceptId,
    lesson,
    step,
    teachingStage: stage,
  });
  const conceptLabel = semantic.wasGenericHeading ? semantic.canonicalTopic : semantic.resolvedConcept;
  const headingLabel = semantic.resolvedConcept;
  const mergedKeywords = Array.from(
    new Set([
      ...UNIVERSAL_KEYWORDS,
      semantic.canonicalTopic,
      ...semantic.scientificTerminology.slice(0, 8),
    ])
  );

  const specific = extractConceptSpecificEnrichment(conceptId, lesson, step);
  const baseIntro = specific?.intro || step.boardSummary || lesson.definition || lesson.learningObjective;
  const baseWhy =
    specific?.whyItMatters ||
    step.realWorldAnalogy ||
    `Mastering ${conceptLabel} builds real scientific reasoning in ${semantic.subject}, helping you explain cause-and-effect rather than memorizing isolated terms.`;

  const defaultPoints =
    specific?.keyPoints ||
    [
      {
        term: `Core Concept (${semantic.canonicalTopic})`,
        explanation:
          step.boardSummary ||
          lesson.definition ||
          `Trace how ${conceptLabel} transforms starting conditions into measurable outcomes in ${semantic.subject}.`,
      },
      {
        term: 'Governing Principle',
        explanation: step.keyPrinciple || lesson.learningObjective,
      },
      {
        term: 'Conceptual Foundation',
        explanation:
          lesson.prerequisites && lesson.prerequisites.length > 0
            ? `Builds directly on ${lesson.prerequisites.join(', ').replace(/_/g, ' ')}.`
            : `Connects core ${semantic.subject} principles directly to ${semantic.canonicalTopic}.`,
      },
    ];

  const basePrinciple = step.keyPrinciple || lesson.learningObjective;
  const baseMistake =
    specific?.commonMistake ||
    step.commonMistake ||
    `Avoid memorizing surface labels in ${conceptLabel} without tracing why each step follows logically from the underlying ${semantic.subject} rule.`;

  if (stage === 'concept') {
    const narration = [
      `${headingLabel}.`,
      baseIntro,
      `Key principle: ${basePrinciple}`,
    ].join(' ');
    return {
      stageTitle: 'The Idea & Fundamentals',
      intro: baseIntro,
      whyItMatters: baseWhy,
      keyPoints: defaultPoints,
      formulaLatex: specific?.formulaLatex,
      formulaCaption: specific?.formulaCaption,
      keyPrinciple: basePrinciple,
      commonMistake: baseMistake,
      keywords: mergedKeywords,
      narrationScript: narration,
    };
  }

  if (stage === 'visual') {
    const intro = `Study the visual representation of ${conceptLabel} carefully. Notice how every component in the diagram maps directly to the underlying principle in ${semantic.subject}.`;
    return {
      stageTitle: 'Visual Breakdown & Diagram Guide',
      intro,
      whyItMatters: baseWhy,
      keyPoints: defaultPoints.slice(0, 4),
      formulaLatex: specific?.formulaLatex,
      formulaCaption: specific?.formulaCaption,
      keyPrinciple: basePrinciple,
      keywords: mergedKeywords,
      narrationScript: `${intro} Focus on ${defaultPoints[0]?.term || conceptLabel}: ${defaultPoints[0]?.explanation || basePrinciple}`,
    };
  }

  if (stage === 'experiment') {
    const intro = `Explore cause-and-effect interactively for ${conceptLabel}. Adjust parameters or trace each stage to observe how changes alter the final outcome.`;
    return {
      stageTitle: 'Interactive Exploration & Guided Experiment',
      intro,
      whyItMatters: step.tryThis || `Testing edge cases builds genuine intuition faster than passive reading.`,
      keyPoints: defaultPoints.slice(0, 3),
      keyPrinciple: basePrinciple,
      keywords: mergedKeywords,
      narrationScript: `${intro} ${step.tryThis || basePrinciple}`,
    };
  }

  if (stage === 'example') {
    const steps = specific?.workedExampleSteps || [
      `Step 1 — Identify the starting inputs, variables, or species involved in ${conceptLabel}.`,
      `Step 2 — Apply the governing rule: ${basePrinciple}`,
      `Step 3 — Trace intermediate transformations carefully to verify conservation, units, and constraints.`,
      `Step 4 — Check the final result against real-world ${semantic.subject} intuition.`,
    ];
    return {
      stageTitle: specific?.workedExampleTitle || `Step-by-Step Worked Example — ${conceptLabel}`,
      intro: `Follow this worked walkthrough carefully to see how ${conceptLabel} works on concrete values.`,
      whyItMatters: baseWhy,
      keyPoints: defaultPoints.slice(0, 2),
      formulaLatex: specific?.formulaLatex,
      formulaCaption: specific?.formulaCaption,
      workedExampleTitle: specific?.workedExampleTitle || 'Worked Walkthrough',
      workedExampleSteps: steps,
      keyPrinciple: basePrinciple,
      commonMistake: baseMistake,
      keywords: mergedKeywords,
      narrationScript: `Let's walk through a worked example of ${conceptLabel}. ${steps.join(' ')}`,
    };
  }

  if (stage === 'application') {
    const appPoints = [
      {
        term: 'Engineering & Technology',
        explanation:
          step.realWorldAnalogy ||
          `Modern systems in ${semantic.subject} rely on ${conceptLabel} to make reliable predictions and design decisions.`,
      },
      {
        term: 'Everyday Phenomenon',
        explanation: `Whenever you encounter ${semantic.canonicalTopic} in daily life, look for how ${basePrinciple.toLowerCase()}`,
      },
      {
        term: 'Next Connection',
        explanation: `Mastering ${conceptLabel} unlocks deeper topics across ${semantic.subject} and interdisciplinary projects.`,
      },
    ];
    return {
      stageTitle: `Real-World Applications of ${conceptLabel}`,
      intro: `Here is how ${conceptLabel} moves from theory into real scientific, engineering, and everyday applications.`,
      whyItMatters: baseWhy,
      keyPoints: appPoints,
      keyPrinciple: basePrinciple,
      keywords: mergedKeywords,
      narrationScript: `Let's see how ${conceptLabel} is used in the real world. ${appPoints.map((p) => `${p.term}: ${p.explanation}`).join(' ')}`,
    };
  }

  // Summary stage
  return {
    stageTitle: `Summary & Revision — ${semantic.canonicalTopic}`,
    intro: baseIntro,
    whyItMatters: baseWhy,
    keyPoints: defaultPoints,
    formulaLatex: specific?.formulaLatex,
    formulaCaption: specific?.formulaCaption,
    keyPrinciple: basePrinciple,
    commonMistake: baseMistake,
    keywords: mergedKeywords,
    narrationScript: `Summary of ${conceptLabel}. ${basePrinciple} Common mistake to avoid: ${baseMistake}`,
  };
}
