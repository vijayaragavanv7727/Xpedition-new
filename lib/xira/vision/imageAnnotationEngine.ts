/**
 * XIRA Vision — Non-Destructive Educational Image Annotation & Storytelling Engine (Phase 4B.2-R4)
 *
 * Scientific Accuracy Invariant:
 *   - NEVER fabricates fake (x, y) pixel coordinates on unmapped external photographs.
 *   - For external Wikimedia/Openverse/NASA images, generates verified structured
 *     educational legends (`mode: 'legend'`) mapping numbered concept structures to
 *     their scientific roles, storytelling stage, and Buddy narration cues.
 *   - Students can toggle educational annotations ON/OFF without altering the original image.
 */

import type { MultimediaResourceV1 } from './multimedia/multimediaTypes';
import { isGenericLessonHeading } from '../../classroom/semanticConceptResolver';

export interface EducationalAnnotationItem {
  number: number;
  label: string;
  role: string;
  detail: string;
  buddyCue: string;
}

export interface EducationalImageAnnotationSpec {
  mode: 'legend';
  storyStageTitle: string;
  educationalCaption: string;
  items: EducationalAnnotationItem[];
  buddySummaryScript: string;
  accuracyNotice: string;
}

interface ConceptLegendTemplate {
  match: RegExp;
  storyStageTitle: string;
  items: EducationalAnnotationItem[];
}

const CONCEPT_LEGEND_TEMPLATES: readonly ConceptLegendTemplate[] = [
  {
    match: /\b(photosynthesis|chloroplast|thylakoid|calvin cycle|stomata)\b/i,
    storyStageTitle: 'Chloroplast & Photosynthesis Pathway',
    items: [
      {
        number: 1,
        label: 'Outer & Inner Membrane',
        role: 'Chloroplast Boundary',
        detail: 'Double-membrane envelope enclosing the chloroplast and regulating metabolite exchange with the plant cell.',
        buddyCue: 'Notice the double membrane wrapping the chloroplast to protect the photosynthetic machinery inside.',
      },
      {
        number: 2,
        label: 'Thylakoid & Grana Stacks',
        role: 'Light-Dependent Reactions',
        detail: 'Chlorophyll-rich flattened discs where sunlight splits H₂O, releases O₂ gas, and generates ATP & NADPH.',
        buddyCue: 'Inside the stacked thylakoid grana, chlorophyll absorbs sunlight and splits water to release oxygen.',
      },
      {
        number: 3,
        label: 'Stroma Fluid',
        role: 'Calvin Cycle (Carbon Fixation)',
        detail: 'Enzyme-rich fluid surrounding the grana where ATP and NADPH convert atmospheric CO₂ into glucose (C₆H₁₂O₆).',
        buddyCue: 'In the surrounding stroma, the Calvin cycle uses ATP and NADPH to fix carbon dioxide into glucose.',
      },
      {
        number: 4,
        label: 'Inputs & Outputs',
        role: '6CO₂ + 6H₂O + Light → C₆H₁₂O₆ + 6O₂',
        detail: 'Water enters via roots, CO₂ enters via leaf stomata, and oxygen exits while sugars fuel plant growth.',
        buddyCue: 'Together, sunlight, water, and carbon dioxide drive glucose production and release breathable oxygen.',
      },
    ],
  },
  {
    match: /\b(electromagnetic induction|faraday|lenz|magnetic flux|solenoid|dynamo|generator)\b/i,
    storyStageTitle: 'Faraday Induction Apparatus & Flux',
    items: [
      {
        number: 1,
        label: 'Magnetic Field Source',
        role: 'Bar Magnet / Electromagnet',
        detail: 'Generates magnetic field lines (B) whose flux through the conductor changes during relative motion.',
        buddyCue: 'Look at the magnetic source creating flux lines that thread through the nearby conducting coil.',
      },
      {
        number: 2,
        label: 'Conducting Coil (Solenoid)',
        role: 'N-Turn Flux Linkage',
        detail: 'Multiple wire loops multiply the induced voltage proportionally to turn count N: ε = −N(dΦ/dt).',
        buddyCue: 'Each loop of the coil intercepts the changing magnetic field, multiplying the induced voltage.',
      },
      {
        number: 3,
        label: 'Induced Current & Lenz Opposition',
        role: 'Closed-Loop Response',
        detail: 'When the circuit is closed, induced current flows in a direction whose own field opposes the flux change.',
        buddyCue: 'By Lenz law, the induced current always creates a magnetic field opposing the motion that caused it.',
      },
    ],
  },
  {
    match: /\b(human heart|blood circulation|circulatory|cardiac|pulmonary|systemic|atrium|ventricle)\b/i,
    storyStageTitle: 'Double Circulation & Heart Chambers',
    items: [
      {
        number: 1,
        label: 'Right Atrium & Right Ventricle',
        role: 'Deoxygenated Pulmonary Pump',
        detail: 'Receives oxygen-poor blood from the body via vena cavae and pumps it to the lungs via the pulmonary artery.',
        buddyCue: 'The right side of the heart collects deoxygenated blood and sends it to the lungs for fresh oxygen.',
      },
      {
        number: 2,
        label: 'Left Atrium & Left Ventricle',
        role: 'Oxygenated Systemic Pump',
        detail: 'Receives oxygen-rich blood from the lungs and pumps it through the thick-walled left ventricle into the aorta.',
        buddyCue: 'The muscular left ventricle pumps oxygenated blood through the aorta to nourish the entire body.',
      },
      {
        number: 3,
        label: 'One-Way Heart Valves',
        role: 'Backflow Prevention',
        detail: 'Tricuspid, pulmonary, mitral, and aortic valves enforce unidirectional blood flow during every cardiac cycle.',
        buddyCue: 'Notice how one-way valves keep blood moving forward without leaking backward between beats.',
      },
    ],
  },
  {
    match: /\b(dna|double helix|nucleotide|base pair|replication)\b/i,
    storyStageTitle: 'DNA Double Helix Architecture',
    items: [
      {
        number: 1,
        label: 'Sugar-Phosphate Backbones',
        role: 'Antiparallel Rails (5′→3′)',
        detail: 'Alternating deoxyribose sugars and phosphate groups form the two outer structural strands.',
        buddyCue: 'The two outer ribbons are antiparallel sugar-phosphate backbones running in opposite chemical directions.',
      },
      {
        number: 2,
        label: 'Complementary Base Pairs',
        role: 'A–T and G–C Rungs',
        detail: 'Adenine pairs with Thymine (2 hydrogen bonds) and Guanine pairs with Cytosine (3 hydrogen bonds).',
        buddyCue: 'Inside the helix, complementary base pairs—A with T and G with C—lock the two strands together.',
      },
    ],
  },
  {
    match: /\b(water molecule|h2o|molecular geometry|vsepr|covalent|chemical bond|atomic structure|bohr)\b/i,
    storyStageTitle: 'Molecular & Atomic Structure Guide',
    items: [
      {
        number: 1,
        label: 'Central Atom & Valence Shell',
        role: 'Electron Domain Center',
        detail: 'Outer valence electrons determine bonding capacity, polarity, and three-dimensional repulsion geometry.',
        buddyCue: 'Focus on the central atom and how its valence electrons arrange themselves to minimize repulsion.',
      },
      {
        number: 2,
        label: 'Bonding Pairs & Angles',
        role: '3D Molecular Geometry',
        detail: 'Shared electron pairs form directional covalent bonds whose exact angles dictate molecular polarity.',
        buddyCue: 'The bond angle and electronegativity difference determine whether the molecule is polar or nonpolar.',
      },
    ],
  },
  {
    match: /\b(chemical reaction|reactant|stoichiometry|combustion|redox|acid[\s-]+base|neutralization|catalyst|exothermic|endothermic)\b/i,
    storyStageTitle: 'Chemical Reaction Pathway & Conservation',
    items: [
      {
        number: 1,
        label: 'Reactants (Starting Substances)',
        role: 'Initial Molecular State',
        detail: 'Starting molecules whose chemical bonds hold stored potential energy before collision.',
        buddyCue: 'Start by identifying the reactants—the original chemical substances entering the reaction.',
      },
      {
        number: 2,
        label: 'Activation Energy & Bond Rearrangement',
        role: 'Transition State',
        detail: 'Energy overcomes the activation barrier so existing bonds break and atoms rearrange.',
        buddyCue: 'Notice how bonds break and atoms rearrange without creating or destroying any matter.',
      },
      {
        number: 3,
        label: 'Products & Energy Change (ΔH)',
        role: 'Final Substances',
        detail: 'New chemical bonds form products while releasing heat (exothermic) or absorbing heat (endothermic).',
        buddyCue: 'Compare the resulting products with the reactants—every atom is conserved across the equation.',
      },
    ],
  },
  {
    match: /\b(solar system|planet|orbit|astronomy|nasa|galaxy|black hole)\b/i,
    storyStageTitle: 'Astronomical Observation Guide',
    items: [
      {
        number: 1,
        label: 'Gravitational Structure',
        role: 'Orbital Dynamics',
        detail: 'Gravity governs orbital velocity, planetary spacing, and tidal interactions across astronomical scales.',
        buddyCue: 'Observe how gravitational attraction organizes the structure and orbital motion shown in this image.',
      },
      {
        number: 2,
        label: 'Observation Context',
        role: 'Verified Space Imagery',
        detail: 'Captured or curated by space agencies and astronomical archives; verify scale bars and spectral notes.',
        buddyCue: 'Remember that space imagery often compresses vast distances so key structures remain clearly visible.',
      },
    ],
  },
];

export function buildEducationalImageAnnotation(params: {
  resource: MultimediaResourceV1;
  conceptName: string;
  subject: string;
  stepTitle: string;
  imageIndex: number;
  totalImages: number;
}): EducationalImageAnnotationSpec {
  const hay = `${params.conceptName} ${params.subject} ${params.stepTitle} ${params.resource.title} ${params.resource.description}`.toLowerCase();
  const matched = CONCEPT_LEGEND_TEMPLATES.find((t) => t.match.test(hay));

  const cleanFocus = isGenericLessonHeading(params.stepTitle)
    ? `${params.conceptName} Fundamentals`
    : params.stepTitle;

  const items: EducationalAnnotationItem[] = matched
    ? matched.items
    : [
      {
        number: 1,
        label: params.conceptName,
        role: 'Primary Visual Subject',
        detail: params.resource.description || `Educational illustration for ${params.conceptName} (${params.subject}).`,
        buddyCue: `Look closely at how this visual illustrates ${params.conceptName} in ${params.subject}.`,
      },
      {
        number: 2,
        label: cleanFocus,
        role: 'Current Lesson Focus',
        detail: `Connect the visible components in "${params.resource.title}" directly to ${cleanFocus}.`,
        buddyCue: `Connect what you see here directly to ${cleanFocus}.`,
      },
    ];

  const storyStageTitle = matched
    ? matched.storyStageTitle
    : `${params.conceptName} — Visual ${params.imageIndex + 1} of ${params.totalImages}`;

  const educationalCaption =
    params.resource.description && params.resource.description.length > 18
      ? params.resource.description
      : `${params.resource.title} illustrating ${params.conceptName} (${params.subject}).`;

  const buddySummaryScript = `Let's examine visual ${params.imageIndex + 1} of ${params.totalImages}: ${params.resource.title}. ${items[0]?.buddyCue || ''} ${items[1]?.buddyCue || ''}`.trim();

  return {
    mode: 'legend',
    storyStageTitle,
    educationalCaption,
    items,
    buddySummaryScript,
    accuracyNotice:
      'Verified educational legend (non-destructive overlay; spatial pin coordinates are never fabricated on external photographs).',
  };
}
