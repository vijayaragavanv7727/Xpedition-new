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
import { resolveSemanticConceptContext } from './semanticConceptResolver';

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
  const semantic = resolveSemanticConceptContext({ conceptId, lesson, step });
  const hay = `${conceptId} ${semantic.canonicalTopic} ${semantic.resolvedConcept} ${semantic.subject} ${step.boardSummary || ''}`.toLowerCase();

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

  // 4. Artificial Intelligence — Artificial Neuron & Neural Networks (never match "activation energy" in Chemistry!)
  if (/\b(neural|neuron|perceptron|activation function|backprop|gradient descent|transformer|deep learning|cnn)\b/.test(hay)) {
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

  // 7. Chemistry — Chemical Reactions, Stoichiometry, Acids & Bases
  if (/\b(chemical reactions?|reactants?|stoichiometry|combustion|redox|acids?\s*(?:and|&|\-)\s*bases?|neutralization|catalys[ti]s?|exothermic|endothermic|balancing equations?)\b/.test(hay)) {
    return {
      id: 'bd_chemical_reactions',
      title: `${semantic.canonicalTopic} — Reaction Pathway`,
      category: 'process_flowchart',
      caption: 'Atoms are conserved in every chemical reaction: reactant bonds break and re-form into new products with an accompanying energy change.',
      nodes: [
        {
          id: 'n1',
          label: 'Reactants',
          sublabel: 'Starting Substances',
          role: 'input',
          detail: 'Initial chemical species with specific atomic arrangements and stored bond energy.',
        },
        {
          id: 'n2',
          label: 'Activation & Bond Breaking',
          sublabel: 'Transition State (Eₐ)',
          role: 'process',
          detail: 'Colliding reactant molecules overcome activation energy so existing chemical bonds break.',
        },
        {
          id: 'n3',
          label: 'Atom Rearrangement',
          sublabel: 'Mass Conserved',
          role: 'decision',
          detail: 'The exact same count of every element recombines into new bonds; total mass remains unchanged.',
        },
        {
          id: 'n4',
          label: 'Products + ΔH',
          sublabel: 'New Substances',
          role: 'output',
          detail: 'Newly formed chemical products plus net heat released (exothermic) or absorbed (endothermic).',
        },
      ],
      feedbackLabel: 'Reversible equilibrium (when applicable)',
    };
  }

  // 8. Biology — Human Heart & Blood Circulation
  if (/\b(human heart|blood circulation|circulatory|cardiac|pulmonary|systemic|ventricle|atrium)\b/.test(hay)) {
    return {
      id: 'bd_heart_circulation',
      title: 'Double Circulation Pathway (Human Heart)',
      category: 'process_flowchart',
      caption: 'Oxygen-poor blood is pumped to the lungs by the right heart; oxygen-rich blood is pumped to the body by the left heart.',
      nodes: [
        {
          id: 'n1',
          label: 'Right Atrium & Ventricle',
          sublabel: 'Deoxygenated Blood',
          role: 'input',
          detail: 'Receives CO₂-rich blood via vena cavae and pumps it toward the lungs.',
        },
        {
          id: 'n2',
          label: 'Lungs (Alveoli)',
          sublabel: 'Gas Exchange',
          role: 'process',
          detail: 'Blood releases CO₂ and binds fresh O₂ onto hemoglobin in pulmonary capillaries.',
        },
        {
          id: 'n3',
          label: 'Left Atrium & Ventricle',
          sublabel: 'High-Pressure Pump',
          role: 'decision',
          detail: 'Thick muscular left ventricle drives oxygenated blood into the aorta.',
        },
        {
          id: 'n4',
          label: 'Systemic Tissues',
          sublabel: 'O₂ Delivery',
          role: 'output',
          detail: 'Capillaries deliver O₂ and nutrients to body cells before returning blood to the right atrium.',
        },
      ],
      feedbackLabel: 'Continuous closed double loop',
    };
  }

  // 9. Biology — Cell Division / Mitosis / DNA
  if (/\b(mitosis|meiosis|cell division|cell cycle|dna replication|transcription|translation)\b/.test(hay)) {
    return {
      id: 'bd_cell_genetics',
      title: `${semantic.canonicalTopic} — Cellular Sequence`,
      category: 'process_flowchart',
      caption: 'Genetic information is accurately copied and distributed so daughter cells inherit intact instructions.',
      nodes: [
        {
          id: 'n1',
          label: 'DNA Template / Interphase',
          sublabel: 'Genetic Blueprint',
          role: 'input',
          detail: 'Chromosomal DNA is replicated accurately before division or gene expression begins.',
        },
        {
          id: 'n2',
          label: 'Alignment & Pairing',
          sublabel: 'Spindle / Polymerase',
          role: 'process',
          detail: 'Chromosomes or complementary bases align along the cellular apparatus with checkpoint verification.',
        },
        {
          id: 'n3',
          label: 'Separation / Synthesis',
          sublabel: 'Proofreading Check',
          role: 'decision',
          detail: 'Sister chromatids separate or new polynucleotide/polypeptide chains elongate accurately.',
        },
        {
          id: 'n4',
          label: 'Daughter Cells / Protein',
          sublabel: 'Functional Output',
          role: 'output',
          detail: 'Produces genetically intact daughter cells or folded functional proteins.',
        },
      ],
    };
  }

  // 10. Physics — Electric Circuits, Mechanics, Optics, Thermodynamics
  if (/\b(electric circuit|ohm|resistor|voltage|current|newton|projectile|optics|refraction|lens|thermodynamics|entropy|heat engine|wave)\b/.test(hay)) {
    return {
      id: 'bd_physics_system',
      title: `${semantic.canonicalTopic} — Physical Causal Chain`,
      category: 'process_flowchart',
      caption: step.keyPrinciple || lesson.learningObjective,
      nodes: [
        {
          id: 'n1',
          label: 'Physical Source / Input',
          sublabel: semantic.scientificTerminology[0] || semantic.subject,
          role: 'input',
          detail: `Initial physical conditions, forces, voltage, or wave source driving ${semantic.canonicalTopic}.`,
        },
        {
          id: 'n2',
          label: 'Physical Interaction',
          sublabel: semantic.scientificTerminology[1] || 'System Response',
          role: 'process',
          detail: step.boardSummary || lesson.definition || `Energy or momentum transfers through the physical system.`,
        },
        {
          id: 'n3',
          label: 'Governing Physical Law',
          sublabel: step.formulaSnippet ? step.formulaSnippet.slice(0, 22) : 'Conservation Rule',
          role: 'decision',
          detail: step.keyPrinciple || lesson.learningObjective,
        },
        {
          id: 'n4',
          label: 'Measurable State',
          sublabel: 'Observable Output',
          role: 'output',
          detail: step.realWorldAnalogy || `Predictable physical behavior observed in ${semantic.canonicalTopic}.`,
        },
      ],
    };
  }

  // 11. Universal Content-Grounded Causal Diagram (NEVER generic "Foundation -> Core Mechanism -> Key Principle -> Outcome" or "Overview")
  const subjectLower = semantic.subject.toLowerCase();
  const domainLabels = /chem/.test(subjectLower)
    ? { inRole: 'Starting Species / State', procRole: 'Molecular / Energy Change', ruleRole: 'Chemical Law', outRole: 'Resulting Substances' }
    : /bio|life|anatomy|botany/.test(subjectLower)
    ? { inRole: 'Biological Inputs', procRole: 'Cellular / Organ Process', ruleRole: 'Biological Regulation', outRole: 'Physiological Result' }
    : /phys|astro|engin/.test(subjectLower)
    ? { inRole: 'Initial Conditions', procRole: 'Physical Interaction', ruleRole: 'Governing Law', outRole: 'Measurable Effect' }
    : /comp|prog|ai|data|soft/.test(subjectLower)
    ? { inRole: 'Input Data / State', procRole: 'Algorithmic Transform', ruleRole: 'Constraint / Complexity', outRole: 'Computed Output' }
    : /math|stat|calc/.test(subjectLower)
    ? { inRole: 'Given Quantities', procRole: 'Mathematical Operation', ruleRole: 'Theorem / Identity', outRole: 'Evaluated Solution' }
    : { inRole: 'Key Drivers & Context', procRole: 'Central Development', ruleRole: 'Underlying Cause', outRole: 'Historical / Real Impact' };

  const t0 = semantic.scientificTerminology[0] || semantic.canonicalTopic;
  const t1 = semantic.scientificTerminology[1] || domainLabels.procRole;
  const t2 = semantic.scientificTerminology[2] || domainLabels.ruleRole;

  return {
    id: `bd_${conceptId || 'concept'}`,
    title: `${semantic.canonicalTopic} — Process & Relationship Map`,
    category: 'concept_block',
    caption: step.keyPrinciple || semantic.learningObjective,
    nodes: [
      {
        id: 'n1',
        label: domainLabels.inRole,
        sublabel: t0.slice(0, 24),
        role: 'input',
        detail:
          lesson.prerequisites && lesson.prerequisites.length > 0
            ? `Starts from ${lesson.prerequisites.join(', ').replace(/_/g, ' ')} in ${semantic.subject}.`
            : `Initial conditions and concepts required to analyze ${semantic.canonicalTopic}.`,
      },
      {
        id: 'n2',
        label: semantic.canonicalTopic.length > 26 ? `${semantic.canonicalTopic.slice(0, 24)}…` : semantic.canonicalTopic,
        sublabel: t1.slice(0, 24),
        role: 'process',
        detail: step.boardSummary || lesson.definition || semantic.learningObjective,
      },
      {
        id: 'n3',
        label: domainLabels.ruleRole,
        sublabel: t2.slice(0, 24),
        role: 'decision',
        detail: step.keyPrinciple || semantic.learningObjective,
      },
      {
        id: 'n4',
        label: domainLabels.outRole,
        sublabel: semantic.subject,
        role: 'output',
        detail: step.realWorldAnalogy || `Applied real-world behavior of ${semantic.canonicalTopic}.`,
      },
    ],
  };
}
