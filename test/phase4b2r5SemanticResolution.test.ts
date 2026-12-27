import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isGenericLessonHeading,
  resolveSemanticConceptContext,
} from '../lib/classroom/semanticConceptResolver';
import { buildEnrichedStageContent } from '../lib/classroom/teachingContentEnricher';
import { buildConceptBlockDiagram } from '../lib/classroom/blockDiagramEngine';
import { planStepMultimediaQueries } from '../lib/xira/vision/multimedia/queryPlanner';
import { classifyMultimediaIntent } from '../lib/xira/vision/multimedia/multimediaRouter';
import type { ClassroomLesson, ClassroomLessonStep } from '../components/classroom/types';

const GENERIC_HEADINGS = [
  'Overview',
  'Introduction',
  'Fundamentals',
  'Core Mechanism',
  'Worked Example',
  'Summary',
  'Part 1',
  'Step 1',
  'Core Foundations',
  'Synthesis & Checkpoint',
];

const FIFTY_TOPICS: Array<{ slug: string; topic: string; subject: string; summary: string }> = [
  // Chemistry (8)
  { slug: 'chemical_reactions', topic: 'Chemical Reactions', subject: 'Chemistry', summary: 'Reactants undergo bond breaking and atom rearrangement to form new products while conserving mass.' },
  { slug: 'acids_and_bases', topic: 'Acids and Bases', subject: 'Chemistry', summary: 'Acids donate protons and bases accept protons, shifting solution pH and neutralization equilibrium.' },
  { slug: 'molecular_geometry', topic: 'Molecular Geometry', subject: 'Chemistry', summary: 'VSEPR electron pair repulsion determines 3D bond angles like 104.5 degrees in water.' },
  { slug: 'atomic_structure', topic: 'Atomic Structure', subject: 'Chemistry', summary: 'Protons and neutrons form the nucleus while quantized electrons occupy surrounding energy shells.' },
  { slug: 'periodic_table', topic: 'Periodic Table', subject: 'Chemistry', summary: 'Elements arranged by atomic number exhibit recurring valence electron and electronegativity trends.' },
  { slug: 'stoichiometry', topic: 'Stoichiometry', subject: 'Chemistry', summary: 'Balanced chemical equations relate molar ratios of reactants and products quantitatively.' },
  { slug: 'electrochemistry', topic: 'Electrochemistry', subject: 'Chemistry', summary: 'Redox electron transfer between anode and cathode converts chemical energy into electrical potential.' },
  { slug: 'catalysis', topic: 'Catalysis', subject: 'Chemistry', summary: 'Catalysts lower activation energy through an alternative pathway without being consumed.' },
  // Biology (8)
  { slug: 'photosynthesis', topic: 'Photosynthesis', subject: 'Biology', summary: 'Chloroplasts absorb sunlight to split water and fix CO2 into glucose.' },
  { slug: 'cellular_respiration', topic: 'Cellular Respiration', subject: 'Biology', summary: 'Mitochondria oxidize glucose through glycolysis, Krebs cycle, and electron transport to generate ATP.' },
  { slug: 'mitosis', topic: 'Mitosis', subject: 'Biology', summary: 'Replicated chromosomes align and separate into two genetically identical daughter cells.' },
  { slug: 'human_heart', topic: 'Human Heart', subject: 'Biology', summary: 'Four chambers drive pulmonary oxygenation and systemic arterial blood circulation.' },
  { slug: 'dna_replication', topic: 'DNA Replication', subject: 'Biology', summary: 'Helicase unwinds the double helix and DNA polymerase synthesizes complementary strands.' },
  { slug: 'enzymes', topic: 'Enzymes', subject: 'Biology', summary: 'Protein catalysts bind substrates at an active site to accelerate biochemical reactions.' },
  { slug: 'osmosis', topic: 'Osmosis', subject: 'Biology', summary: 'Water diffuses across a semipermeable membrane from lower to higher solute concentration.' },
  { slug: 'nervous_system', topic: 'Nervous System', subject: 'Biology', summary: 'Neurons transmit action potentials and synaptic neurotransmitters across reflex and brain circuits.' },
  // Physics (8)
  { slug: 'electromagnetic_induction', topic: 'Electromagnetic Induction', subject: 'Physics', summary: 'Changing magnetic flux through a solenoid induces electromotive force following Faraday and Lenz laws.' },
  { slug: 'newtons_laws', topic: "Newton's Laws of Motion", subject: 'Physics', summary: 'Net force accelerates mass inversely according to F = ma while action-reaction pairs conserve momentum.' },
  { slug: 'projectile_motion', topic: 'Projectile Motion', subject: 'Physics', summary: 'Constant horizontal velocity combines with vertical gravitational acceleration to trace a parabola.' },
  { slug: 'ohms_law', topic: "Ohm's Law", subject: 'Physics', summary: 'Electrical current in a resistive circuit equals voltage divided by resistance.' },
  { slug: 'optics_refraction', topic: 'Optics Refraction', subject: 'Physics', summary: 'Light bends when entering a medium with a different refractive index according to Snell law.' },
  { slug: 'thermodynamics', topic: 'Thermodynamics', subject: 'Physics', summary: 'Heat, work, internal energy, and entropy govern energy conversion in thermal systems.' },
  { slug: 'wave_interference', topic: 'Wave Interference', subject: 'Physics', summary: 'Overlapping coherent waves combine constructively or destructively based on phase difference.' },
  { slug: 'doppler_effect', topic: 'Doppler Effect', subject: 'Physics', summary: 'Relative motion between a wave source and observer shifts the perceived frequency.' },
  // Mathematics (7)
  { slug: 'linear_regression', topic: 'Linear Regression', subject: 'Mathematics', summary: 'Ordinary least squares minimizes squared vertical residuals to fit a linear predictor.' },
  { slug: 'quadratic_equations', topic: 'Quadratic Equations', subject: 'Mathematics', summary: 'Parabolas of degree two have roots governed by the discriminant b^2 - 4ac.' },
  { slug: 'derivatives', topic: 'Calculus Derivatives', subject: 'Mathematics', summary: 'Derivatives measure instantaneous rate of change and tangent line slope.' },
  { slug: 'integration', topic: 'Calculus Integration', subject: 'Mathematics', summary: 'Definite integrals accumulate infinitesimal slices to compute signed area under a curve.' },
  { slug: 'trigonometry', topic: 'Trigonometry', subject: 'Mathematics', summary: 'Sine, cosine, and tangent ratios relate right-triangle angles and unit-circle coordinates.' },
  { slug: 'probability_distributions', topic: 'Probability Distributions', subject: 'Mathematics', summary: 'Normal and binomial distributions quantify likelihood across random outcomes.' },
  { slug: 'matrices', topic: 'Linear Algebra Matrices', subject: 'Mathematics', summary: 'Matrices represent linear transformations and systems of simultaneous equations.' },
  // Computer Science, AI & Programming (9)
  { slug: 'neural_networks', topic: 'Neural Networks', subject: 'Artificial Intelligence', summary: 'Layered artificial neurons compute weighted sums, biases, and non-linear activations.' },
  { slug: 'convolutional_neural_networks', topic: 'Convolutional Neural Networks', subject: 'Artificial Intelligence', summary: 'Spatial convolution filters extract hierarchical edges, textures, and object features.' },
  { slug: 'decision_trees', topic: 'Decision Trees', subject: 'Artificial Intelligence', summary: 'Recursive feature splits maximize information gain to classify tabular data.' },
  { slug: 'sorting_algorithms', topic: 'Sorting Algorithms', subject: 'Computer Science', summary: 'Comparison algorithms reorder arrays with distinct time and space complexities.' },
  { slug: 'binary_search', topic: 'Binary Search', subject: 'Computer Science', summary: 'Repeatedly halving a sorted interval locates targets in logarithmic O(log n) steps.' },
  { slug: 'recursion', topic: 'Recursion', subject: 'Programming', summary: 'A function solves a problem by calling itself on smaller subproblems until reaching a base case.' },
  { slug: 'python_oop', topic: 'Python Object-Oriented Programming', subject: 'Programming', summary: 'Classes encapsulate attributes and methods while subclasses support inheritance and polymorphism.' },
  { slug: 'operating_systems', topic: 'Operating Systems', subject: 'Computer Science', summary: 'The kernel schedules CPU processes, manages virtual memory, and coordinates device I/O.' },
  { slug: 'tcp_ip_networking', topic: 'TCP/IP Networking', subject: 'Computer Science', summary: 'Layered protocols segment packets, route across networks, and guarantee reliable delivery.' },
  // History, Geography, Astronomy & Economics (10)
  { slug: 'solar_system', topic: 'Solar System', subject: 'Astronomy', summary: 'Gravity binds terrestrial and gas-giant planets into Keplerian orbits around the Sun.' },
  { slug: 'black_holes', topic: 'Black Holes', subject: 'Astronomy', summary: 'Extreme spacetime curvature inside the event horizon traps matter and light.' },
  { slug: 'plate_tectonics', topic: 'Plate Tectonics', subject: 'Geography', summary: 'Mantle convection drives lithospheric plates to diverge, collide, and subduct.' },
  { slug: 'water_cycle', topic: 'Water Cycle', subject: 'Geography', summary: 'Solar energy drives evaporation, condensation, precipitation, and runoff across Earth.' },
  { slug: 'volcanoes', topic: 'Volcanoes', subject: 'Geography', summary: 'Pressurized magma ascends through crustal vents to erupt lava, ash, and gases.' },
  { slug: 'ecosystems', topic: 'Ecosystems', subject: 'Biology', summary: 'Producers, consumers, and decomposers transfer energy and cycle nutrients across trophic levels.' },
  { slug: 'french_revolution', topic: 'French Revolution', subject: 'History', summary: 'Fiscal crisis and social inequality dismantled absolute monarchy in late 18th-century France.' },
  { slug: 'industrial_revolution', topic: 'Industrial Revolution', subject: 'History', summary: 'Steam power and mechanized factories transformed agrarian economies into urban industry.' },
  { slug: 'supply_and_demand', topic: 'Supply and Demand', subject: 'Economics', summary: 'Market prices adjust toward equilibrium where quantity supplied equals quantity demanded.' },
  { slug: 'four_stroke_engine', topic: 'Four-Stroke Engine', subject: 'Engineering', summary: 'Intake, compression, power combustion, and exhaust strokes convert fuel into rotational torque.' },
];

test('Phase 4B.2-R5: All 50 diverse topics resolve generic headings to real concepts with zero generic placeholders', () => {
  assert.equal(FIFTY_TOPICS.length, 50);

  for (const h of GENERIC_HEADINGS) {
    assert.equal(isGenericLessonHeading(h), true, `Expected "${h}" to be detected as generic heading`);
  }

  for (let i = 0; i < FIFTY_TOPICS.length; i++) {
    const t = FIFTY_TOPICS[i];
    const genericHeading = GENERIC_HEADINGS[i % GENERIC_HEADINGS.length];

    const lesson: ClassroomLesson = {
      id: `lesson_${t.slug}`,
      conceptId: t.slug,
      topicTitle: t.topic,
      subject: t.subject,
      difficulty: 'intermediate',
      estimatedMinutes: 15,
      hasFormulas: false,
      learningObjective: `Explain and apply ${t.topic} in ${t.subject}.`,
      definition: t.summary,
      steps: [],
    };
    const step: ClassroomLessonStep = {
      id: 'step_1',
      stepNumber: 1,
      title: genericHeading,
      boardTitle: genericHeading,
      boardSummary: t.summary,
      keyPrinciple: `Core scientific rule governing ${t.topic}.`,
      buddyDialogue: `Let us explore ${t.topic}.`,
      buddyState: 'EXPLAINING',
      visualType: 'scientific_diagram',
    };
    lesson.steps = [step];

    // 1. Semantic resolution
    const sem = resolveSemanticConceptContext({ conceptId: t.slug, lesson, step, teachingStage: 'concept' });
    assert.equal(sem.wasGenericHeading, true);
    assert.equal(sem.canonicalTopic, t.topic);
    assert.ok(sem.resolvedConcept.includes(t.topic), `Resolved concept must include "${t.topic}", got "${sem.resolvedConcept}"`);
    assert.notEqual(sem.displayHeading.toLowerCase(), genericHeading.toLowerCase());
    assert.ok(sem.visualSearchKeywords.every((kw) => !/\boverview\b|\bpart 1\b/i.test(kw)));

    // 2. Teaching content enrichment — NEVER "Understanding Overview..."
    const enriched = buildEnrichedStageContent(t.slug, lesson, step, 'concept');
    assert.ok(!/Understanding (Overview|Introduction|Fundamentals|Part 1|Summary)\b/i.test(enriched.whyItMatters));
    assert.ok(!enriched.narrationScript.startsWith(`${genericHeading}.`), `Narration must not start with bare generic heading "${genericHeading}"`);

    // 3. Block diagram — NEVER generic "Foundation -> Core Mechanism -> Key Principle -> Outcome" or "Overview — Concept Mechanism"
    const diagram = buildConceptBlockDiagram(t.slug, lesson, step);
    assert.ok(!/^overview\b/i.test(diagram.title), `Diagram title must not start with Overview: ${diagram.title}`);
    assert.ok(
      !(diagram.nodes[0]?.label === 'Foundation' && diagram.nodes[3]?.label === 'Outcome'),
      `Banned generic Foundation->Outcome diagram appeared for ${t.topic}`
    );

    // 4. Multimedia query planner — NEVER includes generic heading as query
    const intent = classifyMultimediaIntent({
      conceptSlug: t.slug,
      conceptName: sem.canonicalTopic,
      subject: sem.subject,
      stepId: step.id,
      stepNumber: 1,
      stepTitle: genericHeading,
    });
    const planned = planStepMultimediaQueries(
      {
        conceptSlug: t.slug,
        conceptName: sem.canonicalTopic,
        subject: sem.subject,
        stepId: step.id,
        stepNumber: 1,
        stepTitle: genericHeading,
      },
      intent
    );
    assert.ok(planned.imageQueries.length >= 1);
    assert.ok(!/\boverview\b|\bpart 1\b|\bstep 1\b/i.test(planned.primaryQuery), `Primary query leaked generic heading: ${planned.primaryQuery}`);
  }

  // Specific check for Chemical Reactions + "Overview" (reproducing the owner's exact screenshot case!)
  const chemLesson: ClassroomLesson = {
    id: 'lesson_chem_rxn',
    conceptId: 'chemical_reactions',
    topicTitle: 'Chemical Reactions',
    subject: 'Chemistry',
    difficulty: 'intermediate',
    estimatedMinutes: 15,
    hasFormulas: false,
    learningObjective: 'Explain how reactants rearrange bonds to form products while conserving atoms.',
    definition: 'A chemical reaction transforms reactants into products through bond breaking and formation.',
    steps: [
      {
        id: 'step_1',
        stepNumber: 1,
        title: 'Overview',
        boardTitle: 'Overview',
        boardSummary: 'Chemical reactions rearrange atoms from reactants into products while conserving mass.',
        keyPrinciple: 'Total atoms of each element are conserved from reactants to products.',
        buddyDialogue: 'Let us explore chemical reactions!',
        buddyState: 'EXPLAINING',
        visualType: 'scientific_diagram',
      },
    ],
  };
  const chemDiag = buildConceptBlockDiagram('chemical_reactions', chemLesson, chemLesson.steps[0]);
  assert.equal(chemDiag.nodes[0].label, 'Reactants');
  assert.ok(chemDiag.nodes.some((n) => /Products/i.test(n.label)));
});
