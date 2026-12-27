/**
 * XPEDITION Phase 4B.2-R2 — Concept Block Diagram & Process Flowchart Engine
 *
 * Strictly distinguishes:
 *  - Concept Block Diagram / Process Flowchart / System Architecture Diagram
 *    (explains HOW the current concept works — inputs, stages, outputs, feedback)
 *  - Lesson Roadmap (never used as a substitute for a concept diagram)
 *
 * Pure structured data only — zero arbitrary HTML or AI script execution.
 */

import type { ClassroomLesson, ClassroomLessonStep } from '@/components/classroom/types';

export type BlockDiagramCategory =
  | 'concept_block'
  | 'process_flowchart'
  | 'system_architecture';

export interface BlockDiagramNode {
  id: string;
  label: string;
  sublabel?: string;
  role: 'input' | 'process' | 'decision' | 'output';
  detail: string;
}

export interface ConceptBlockDiagramSpec {
  id: string;
  title: string;
  category: BlockDiagramCategory;
  caption: string;
  nodes: BlockDiagramNode[];
  feedbackLabel?: string;
}

/**
 * Synthesizes a scientifically accurate supplementary block diagram / process flowchart
 * for the active concept and step.
 */
export function buildConceptBlockDiagram(
  conceptId: string,
  lesson: ClassroomLesson,
  step: ClassroomLessonStep
): ConceptBlockDiagramSpec {
  const hay = `${conceptId} ${lesson.topicTitle} ${step.title} ${lesson.subject}`.toLowerCase();

  // 1. Biology — Photosynthesis
  if (/\b(photosynthesis|chloroplast|calvin cycle|thylakoid|light[\s-]dependent)\b/.test(hay)) {
    return {
      id: 'bd_photosynthesis',
      title: 'Photosynthesis Process Flow (Chloroplast)',
      category: 'process_flowchart',
      caption: 'Oxygen (O₂) is released during water splitting in the thylakoid; CO₂ is fixed into glucose during the Calvin cycle in the stroma.',
      nodes: [
        {
          id: 'n1',
          label: 'Sunlight + H₂O',
          sublabel: 'Thylakoid Input',
          role: 'input',
          detail: 'Chlorophyll absorbs light energy while water molecules (H₂O) are split (photolysis), releasing O₂ gas.',
        },
        {
          id: 'n2',
          label: 'Light-Dependent Reactions',
          sublabel: 'Thylakoid Membrane',
          role: 'process',
          detail: 'Electrons flow through Photosystems II & I, generating energy-carrying ATP and NADPH.',
        },
        {
          id: 'n3',
          label: 'ATP + NADPH + CO₂',
          sublabel: 'Energy & Carbon',
          role: 'decision',
          detail: 'ATP and NADPH power carbon fixation as atmospheric CO₂ enters the chloroplast stroma.',
        },
        {
          id: 'n4',
          label: 'Calvin Cycle',
          sublabel: 'Chloroplast Stroma',
          role: 'process',
          detail: 'RuBisCO fixes CO₂ through light-independent enzyme steps to synthesize 3-carbon sugar precursors.',
        },
        {
          id: 'n5',
          label: 'Glucose (C₆H₁₂O₆)',
          sublabel: 'Carbohydrate Output',
          role: 'output',
          detail: 'Stored chemical energy used by the plant for growth and cellular respiration; O₂ exits via stomata.',
        },
      ],
    };
  }

  // 2. Physics — Electromagnetic Induction
  if (/\b(electromagnetic induction|faraday|lenz|magnetic flux|induced emf|magnet.*coil)\b/.test(hay)) {
    return {
      id: 'bd_em_induction',
      title: 'Electromagnetic Induction Causal Flow',
      category: 'process_flowchart',
      caption: 'Faraday’s Law: ε = −N (dΦ/dt). Induced current only flows when magnetic flux changes over time.',
      nodes: [
        {
          id: 'n1',
          label: 'Relative Motion / Changing B',
          sublabel: 'Magnet & Coil',
          role: 'input',
          detail: 'Moving a magnet toward/away from a coil or varying magnetic field strength initiates induction.',
        },
        {
          id: 'n2',
          label: 'Changing Magnetic Flux',
          sublabel: 'ΔΦ / Δt ≠ 0',
          role: 'process',
          detail: 'The number of magnetic field lines passing through the coil area changes over time.',
        },
        {
          id: 'n3',
          label: 'Induced EMF (ε)',
          sublabel: 'ε = −N dΦ/dt',
          role: 'decision',
          detail: 'Voltage is induced proportionally to coil turns (N) and rate of flux change; minus sign encodes Lenz’s Law.',
        },
        {
          id: 'n4',
          label: 'Induced Current (I)',
          sublabel: 'Closed Circuit',
          role: 'output',
          detail: 'Current flows in a closed conducting loop in a direction that opposes the original flux change.',
        },
      ],
      feedbackLabel: 'Lenz’s Law opposing field',
    };
  }

  // 3. Chemistry — Molecular Geometry / Water H2O
  if (/\b(molecular|vsepr|covalent|water|h2o|bent geometry|bond angle)\b/.test(hay)) {
    return {
      id: 'bd_vsepr',
      title: 'VSEPR Molecular Geometry Derivation',
      category: 'concept_block',
      caption: 'Tetrahedral electron-domain geometry (4 domains) compresses to a 104.5° bent molecular shape in H₂O due to 2 lone pairs.',
      nodes: [
        {
          id: 'n1',
          label: 'Valence Electrons',
          sublabel: 'O (6) + 2 H (2)',
          role: 'input',
          detail: 'Count total valence electrons around the central atom (8 electrons = 4 pairs in water).',
        },
        {
          id: 'n2',
          label: 'Electron Domains',
          sublabel: '2 Bonding + 2 Lone',
          role: 'process',
          detail: 'Identify shared bonding pairs (O–H) and unshared lone pairs on oxygen.',
        },
        {
          id: 'n3',
          label: 'VSEPR Repulsion',
          sublabel: 'LP–LP > LP–BP > BP–BP',
          role: 'decision',
          detail: 'Bulky lone pairs push bonding pairs closer together than the ideal 109.5° tetrahedral angle.',
        },
        {
          id: 'n4',
          label: 'Bent Geometry',
          sublabel: '∠H–O–H ≈ 104.5°',
          role: 'output',
          detail: 'Resulting polar bent molecular shape responsible for hydrogen bonding.',
        },
      ],
    };
  }

  // 4. Artificial Intelligence — Artificial Neuron & Neural Networks
  if (/\b(neural|neuron|perceptron|activation|backprop|gradient|transformer|deep learning|cnn)\b/.test(hay)) {
    return {
      id: 'bd_neuron',
      title: 'Artificial Neuron Signal Architecture',
      category: 'system_architecture',
      caption: 'Each neuron computes z = Σ(wᵢxᵢ) + b and applies a non-linear activation function to produce its output.',
      nodes: [
        {
          id: 'n1',
          label: 'Inputs (x₁, x₂, ...)',
          sublabel: 'Feature Vector',
          role: 'input',
          detail: 'Raw data or activations coming from the previous layer.',
        },
        {
          id: 'n2',
          label: 'Weighted Sum + Bias',
          sublabel: 'z = Σwᵢxᵢ + b',
          role: 'process',
          detail: 'Each input is scaled by its learned weight wᵢ and shifted by bias b.',
        },
        {
          id: 'n3',
          label: 'Activation Function',
          sublabel: 'ReLU / Sigmoid',
          role: 'decision',
          detail: 'Applies non-linearity so stacked layers can model complex decision boundaries.',
        },
        {
          id: 'n4',
          label: 'Output (y)',
          sublabel: 'Next Layer / Prediction',
          role: 'output',
          detail: 'Passed forward to downstream neurons or compared against the target via a loss function.',
        },
      ],
      feedbackLabel: 'Backpropagation weight update',
    };
  }

  // 5. Mathematics — Linear Regression
  if (/\b(linear regression|best[\s-]fit|least squares|residual|ols)\b/.test(hay)) {
    return {
      id: 'bd_regression',
      title: 'Linear Regression Modeling Pipeline',
      category: 'process_flowchart',
      caption: 'Minimizing squared residuals finds the unique slope (m) and intercept (c) for the best-fit line.',
      nodes: [
        {
          id: 'n1',
          label: 'Input Dataset',
          sublabel: 'Pairs (xᵢ, yᵢ)',
          role: 'input',
          detail: 'Observed feature values xᵢ paired with true numeric targets yᵢ.',
        },
        {
          id: 'n2',
          label: 'Linear Model',
          sublabel: 'ŷ = m·x + c',
          role: 'process',
          detail: 'Computes predicted output ŷ for every input x using current slope m and intercept c.',
        },
        {
          id: 'n3',
          label: 'Error / Residuals',
          sublabel: 'eᵢ = yᵢ − ŷᵢ',
          role: 'decision',
          detail: 'Measures vertical prediction error and computes Mean Squared Error (MSE).',
        },
        {
          id: 'n4',
          label: 'Optimal Fit',
          sublabel: 'Min MSE (m*, c*)',
          role: 'output',
          detail: 'Produces the best-fit line for making predictions on new unseen inputs.',
        },
      ],
      feedbackLabel: 'Parameter optimization',
    };
  }

  // 6. Programming — Object-Oriented Programming (Python OOP / Polymorphism)
  if (/\b(oop|object[\s-]oriented|polymorphism|class.*object|inheritance|encapsulation|python)\b/.test(hay)) {
    return {
      id: 'bd_oop',
      title: 'Object-Oriented Execution Architecture',
      category: 'system_architecture',
      caption: 'A class defines structure and behavior; instantiating it creates independent objects with their own state.',
      nodes: [
        {
          id: 'n1',
          label: 'Class Blueprint',
          sublabel: 'Attributes & Methods',
          role: 'input',
          detail: 'Defines shared data fields and methods in one reusable template.',
        },
        {
          id: 'n2',
          label: 'Object Creation',
          sublabel: '__init__(self, ...)',
          role: 'process',
          detail: 'Allocates a distinct instance in memory and initializes its attributes.',
        },
        {
          id: 'n3',
          label: 'Instance State',
          sublabel: 'self.data',
          role: 'decision',
          detail: 'Encapsulates object-specific values isolated from other instances.',
        },
        {
          id: 'n4',
          label: 'Method Execution',
          sublabel: 'Dynamic Dispatch',
          role: 'output',
          detail: 'Invokes behavior on the instance (supporting polymorphic overrides in subclasses).',
        },
      ],
    };
  }

  // 7. Universal Concept-Specific Block Diagram (Never a generic Step 1/2/3 roadmap)
  return {
    id: `bd_${conceptId || 'concept'}`,
    title: `${step.title} — Concept Mechanism`,
    category: 'concept_block',
    caption: step.keyPrinciple || lesson.learningObjective,
    nodes: [
      {
        id: 'n1',
        label: 'Foundation',
        sublabel: lesson.subject,
        role: 'input',
        detail:
          lesson.prerequisites && lesson.prerequisites.length > 0
            ? `Builds on: ${lesson.prerequisites.join(', ').replace(/_/g, ' ')}`
            : `Core starting conditions in ${lesson.subject}.`,
      },
      {
        id: 'n2',
        label: step.title.length > 26 ? `${step.title.slice(0, 24)}…` : step.title,
        sublabel: 'Core Mechanism',
        role: 'process',
        detail: step.boardSummary || lesson.definition || lesson.learningObjective,
      },
      {
        id: 'n3',
        label: 'Key Principle',
        sublabel: 'Governing Rule',
        role: 'decision',
        detail: step.keyPrinciple || lesson.learningObjective,
      },
      {
        id: 'n4',
        label: 'Outcome',
        sublabel: 'Applied Result',
        role: 'output',
        detail: step.realWorldAnalogy || `Applied understanding of ${lesson.topicTitle}.`,
      },
    ],
  };
}
