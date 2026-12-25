/**
 * XIRA Vision — Intelligent Visual Planner & Quality Validator
 *
 * Automatically determines the best educational modality, programmatic kind,
 * key objects, relationships, labels, accessibility metadata, and deterministic
 * quality audit for any learning step across arbitrary educational domains.
 */

import type {
  ComparisonSpecData,
  DataStructureSpecData,
  DecisionTreeSpecData,
  FlowchartSpecData,
  HierarchySpecData,
  LabeledComponentSpecData,
  LayeredArchitectureSpecData,
  MathGraphSpecData,
  NetworkDiagramSpecData,
  ProcessDiagramSpecData,
  ProgrammaticVisualKind,
  ProgrammaticVisualSpec,
  StepTransformationSpecData,
  TimelineSpecData,
} from '../../visualEngine/types';
import { validateVisualSpec } from '../../visualEngine/visualSpecValidator';
import type { VisualModality, VisualPlan, VisualProviderId, VisualQualityCheckItem, VisualQualityReport } from './types';

export interface PlanStepVisualInput {
  conceptSlug: string;
  conceptName: string;
  subject: string;
  stepId: string;
  stepNumber: number;
  stepTitle: string;
  learningObjective?: string;
  conciseTheory?: string;
  keyIdea?: string;
  difficulty?: 'beginner' | 'intermediate' | 'advanced';
  isCurated?: boolean;
  existingVisualSpec?: ProgrammaticVisualSpec;
  formulaSnippet?: string;
}

function inferBestProgrammaticKind(input: PlanStepVisualInput): {
  kind: ProgrammaticVisualKind;
  modality: VisualModality;
  allowReferencePhoto: boolean;
  requiresDeterministicMath: boolean;
  interaction: string;
} {
  if (input.isCurated) {
    return {
      kind: 'process_diagram',
      modality: 'curated_asset',
      allowReferencePhoto: false,
      requiresDeterministicMath: false,
      interaction: 'Explore the curated step illustration and labeled annotations on the Smart Board.',
    };
  }

  if (input.existingVisualSpec?.kind) {
    const k = input.existingVisualSpec.kind;
    return {
      kind: k,
      modality: 'programmatic_diagram',
      allowReferencePhoto: k === 'labeled_component' || k === 'timeline',
      requiresDeterministicMath: k === 'math_graph',
      interaction:
        k === 'math_graph'
          ? 'Inspect plotted coordinates, axis scaling, and curve slope.'
          : k === 'labeled_component'
          ? 'Click each labeled pin to inspect component roles.'
          : 'Step through stages or pause/resume visual highlights.',
    };
  }

  const text = `${input.conceptName} ${input.subject} ${input.stepTitle} ${input.conciseTheory || ''}`.toLowerCase();

  // Mathematical curves, optimization, physics laws & kinematics
  if (
    input.formulaSnippet ||
    /\b(gradient descent|derivative|integral|calculus|parabola|function graph|newton|force|motion|velocity|acceleration|wave|sine|cosine|loss curve|sigmoid|relu|activation)\b/.test(
      text
    )
  ) {
    return {
      kind: 'math_graph',
      modality: 'programmatic_diagram',
      allowReferencePhoto: false,
      requiresDeterministicMath: true,
      interaction: 'Inspect deterministic plotted curve values, axes, and key inflection annotations.',
    };
  }

  // Layered architectures (OS, TCP/IP, OSI, DBMS, Database Normalization, cloud)
  if (/\b(architecture|osi|tcp\/ip|operating system|kernel|database|dbms|schema|1nf|2nf|3nf|abstraction|stack layer|cloud)\b/.test(text)) {
    return {
      kind: 'layered_architecture',
      modality: 'programmatic_diagram',
      allowReferencePhoto: false,
      requiresDeterministicMath: false,
      interaction: 'Inspect each architectural layer and its responsibilities.',
    };
  }

  // Matrix / algebraic / algorithmic step-by-step transformations
  if (/\b(matrix|multiplication|convolution|encryption|hash|transformation|backpropagation|compile)\b/.test(text)) {
    return {
      kind: 'step_transformation',
      modality: 'programmatic_diagram',
      allowReferencePhoto: false,
      requiresDeterministicMath: /\b(matrix|multiplication|derivative|algebra)\b/.test(text),
      interaction: 'Compare before, operation, and after states across each transformation stage.',
    };
  }

  // Neural networks & computer network topologies
  if (/\b(neural network|perceptron|topology|mesh|star network|ring network|bus network|computer network|graph theory|routing)\b/.test(text)) {
    return {
      kind: 'network_diagram',
      modality: 'programmatic_diagram',
      allowReferencePhoto: false,
      requiresDeterministicMath: false,
      interaction: 'Trace signal flow across layers and node connections.',
    };
  }

  // Algorithms & data structures (binary search, arrays, trees, queues, stacks)
  if (/\b(binary search|array|linked list|stack|queue|hash table|heap|sorting|pointer|index|interval)\b/.test(text)) {
    return {
      kind: 'data_structure',
      modality: 'programmatic_diagram',
      allowReferencePhoto: false,
      requiresDeterministicMath: false,
      interaction: 'Trace highlighted elements, pointers, and search intervals step by step.',
    };
  }

  // Decision trees / branching conditionals / classification
  if (/\b(decision tree|branch|if-else|conditional|boolean|classification rule|triage)\b/.test(text)) {
    return {
      kind: 'decision_tree',
      modality: 'programmatic_diagram',
      allowReferencePhoto: false,
      requiresDeterministicMath: false,
      interaction: 'Follow yes/no decision branches to inspect each outcome leaf.',
    };
  }

  // Hierarchies / taxonomies / OOP inheritance / ER breakdown
  if (/\b(inheritance|object-oriented|oop|taxonomy|hierarchy|class diagram|entity|normalization|1nf|2nf|3nf)\b/.test(text)) {
    return {
      kind: 'hierarchy',
      modality: 'programmatic_diagram',
      allowReferencePhoto: false,
      requiresDeterministicMath: false,
      interaction: 'Inspect parent-child structural relationships.',
    };
  }

  // Comparisons / trade-offs
  if (/\b(vs\.?|versus|compare|comparison|difference between|trade-off|pros and cons)\b/.test(text)) {
    return {
      kind: 'comparison',
      modality: 'programmatic_diagram',
      allowReferencePhoto: false,
      requiresDeterministicMath: false,
      interaction: 'Compare properties side by side across each dimension.',
    };
  }

  // Timelines / history / evolution
  if (/\b(history|timeline|century|revolution|era|evolution|chronology|milestone)\b/.test(text)) {
    return {
      kind: 'timeline',
      modality: 'programmatic_diagram',
      allowReferencePhoto: true,
      requiresDeterministicMath: false,
      interaction: 'Step chronologically through key historical milestones.',
    };
  }

  // Anatomy, biology organs/cells, astronomy/solar system, mechanical engines
  if (
    /\b(heart|digestive|stomach|chloroplast|cell|organ|solar system|planet|orbit|engine|combustion|piston|cylinder|circuit|motor|atom)\b/.test(
      text
    )
  ) {
    return {
      kind: 'labeled_component',
      modality: 'programmatic_diagram',
      allowReferencePhoto: true,
      requiresDeterministicMath: false,
      interaction: 'Select labeled anatomical, astronomical, or mechanical pins to inspect each part.',
    };
  }

  // Biological/chemical/engineering cycles & workflows
  if (/\b(photosynthesis|respiration|cycle|workflow|pipeline|stage|phase|step)\b/.test(text)) {
    return {
      kind: 'process_diagram',
      modality: 'programmatic_diagram',
      allowReferencePhoto: /\b(photosynthesis|chloroplast|plant|cell|organ|planet|engine)\b/.test(text),
      requiresDeterministicMath: false,
      interaction: 'Step through each sequential or cyclic stage on the Smart Board.',
    };
  }

  return {
    kind: 'flowchart',
    modality: 'programmatic_diagram',
    allowReferencePhoto: false,
    requiresDeterministicMath: false,
    interaction: 'Trace directional nodes and edges across the mechanism.',
  };
}

function extractLabelsFromSpec(spec?: ProgrammaticVisualSpec): string[] {
  if (!spec) return [];
  switch (spec.kind) {
    case 'flowchart':
      return (spec.data as FlowchartSpecData).nodes.map((n) => n.label);
    case 'process_diagram':
      return (spec.data as ProcessDiagramSpecData).stages.map((s) => s.title);
    case 'hierarchy': {
      const d = spec.data as HierarchySpecData;
      return [d.rootLabel, ...d.nodes.map((n) => n.label)];
    }
    case 'timeline':
      return (spec.data as TimelineSpecData).events.map((e) => `${e.period}: ${e.title}`);
    case 'comparison': {
      const d = spec.data as ComparisonSpecData;
      return [d.leftTitle, d.rightTitle, ...d.rows.map((r) => r.dimension)];
    }
    case 'math_graph': {
      const d = spec.data as MathGraphSpecData;
      return [d.xLabel, d.yLabel, ...d.series.map((s) => s.label)];
    }
    case 'network_diagram':
      return ((spec.data as NetworkDiagramSpecData).layers || []).map((l) => l.name);
    case 'decision_tree':
      return (spec.data as DecisionTreeSpecData).nodes.map((n) => n.questionOrOutcome);
    case 'data_structure':
      return (spec.data as DataStructureSpecData).items.map((i) => (i.key ? `${i.key}=${i.value}` : i.value));
    case 'layered_architecture':
      return (spec.data as LayeredArchitectureSpecData).layers.map((l) => l.name);
    case 'labeled_component':
      return (spec.data as LabeledComponentSpecData).parts.map((p) => p.name);
    case 'step_transformation':
      return (spec.data as StepTransformationSpecData).stages.map((s) => s.label);
    case 'interactive_chart':
      return spec.educationalLabels && spec.educationalLabels.length >= 2
        ? spec.educationalLabels
        : ['X Axis', 'Y Axis', spec.title];
    case 'scientific_simulation':
      return spec.educationalLabels && spec.educationalLabels.length >= 2
        ? spec.educationalLabels
        : [spec.title, 'Interactive Parameters'];
    case 'procedural_3d':
      return spec.educationalLabels && spec.educationalLabels.length >= 2
        ? spec.educationalLabels
        : [spec.title, '3D Educational Model'];
    default:
      return [];
  }
}

export function planStepVisual(input: PlanStepVisualInput): VisualPlan {
  const inferred = inferBestProgrammaticKind(input);
  const existingLabels = extractLabelsFromSpec(input.existingVisualSpec);
  const requiredLabels =
    existingLabels.length > 0
      ? existingLabels.slice(0, 12)
      : [input.conceptName, input.stepTitle, ...(input.formulaSnippet ? [input.formulaSnippet] : [])];

  const selectedProvider: VisualProviderId = input.isCurated ? 'curated_assets' : 'programmatic_svg';
  const conceptToVisualize = `${input.conceptName}: ${input.stepTitle}`.slice(0, 140);
  const altText =
    input.existingVisualSpec?.altText ||
    `Educational ${inferred.kind.replace(/_/g, ' ')} illustrating ${input.stepTitle} for ${input.conceptName}.`;

  return {
    planVersion: '1.0.0',
    conceptSlug: input.conceptSlug,
    conceptName: input.conceptName,
    stepId: input.stepId,
    stepNumber: input.stepNumber,
    conceptToVisualize,
    keyObjects: requiredLabels.slice(0, 8),
    scientificRelationships: [
      input.keyIdea || input.learningObjective || `Core relationship for ${input.stepTitle}`,
      ...(input.formulaSnippet ? [`Mathematical relation: ${input.formulaSnippet}`] : []),
    ],
    preferredModality: inferred.modality,
    recommendedProgrammaticKind: inferred.kind,
    requiredLabels,
    difficulty: input.difficulty || 'intermediate',
    expectedInteraction: inferred.interaction,
    accessibility: {
      altText,
      reducedMotionSafe: true,
      screenReaderSummary: `${conceptToVisualize}. ${input.conciseTheory || input.keyIdea || ''}`.trim().slice(0, 320),
    },
    selectedProvider,
    allowReferencePhoto: inferred.allowReferencePhoto,
    requiresDeterministicMath: inferred.requiresDeterministicMath,
    disclaimer: input.isCurated
      ? undefined
      : 'Programmatic instructional diagram generated from validated structured specifications.',
  };
}

export function validateVisualQuality(params: {
  plan: VisualPlan;
  spec?: ProgrammaticVisualSpec;
  isCurated?: boolean;
}): VisualQualityReport {
  const checks: VisualQualityCheckItem[] = [];
  const issues: string[] = [];

  if (params.isCurated) {
    checks.push({ name: 'curated_integrity', passed: true, detail: 'Author-verified curated classroom visual preserved.' });
    return {
      passed: true,
      score: 100,
      checks,
      issues,
      fallbackTriggered: false,
      scientificallyVerified: true,
      verificationBasis: 'curated_authored',
    };
  }

  const schemaCheck = validateVisualSpec(params.spec);
  checks.push({
    name: 'schema_and_xss_safety',
    passed: schemaCheck.valid,
    detail: schemaCheck.valid ? 'VisualSpec passed structural and XSS validation.' : schemaCheck.errors.join('; '),
  });
  if (!schemaCheck.valid) issues.push(...schemaCheck.errors);

  const sanitized = schemaCheck.sanitized;
  const labels = extractLabelsFromSpec(sanitized);

  // Label readability & non-empty check
  const labelsOk = labels.length >= 2 && labels.every((l) => l.trim().length > 0 && l.length <= 120);
  checks.push({
    name: 'label_readability',
    passed: labelsOk,
    detail: labelsOk ? `${labels.length} readable labels verified.` : 'Visual has too few or overly long labels.',
  });
  if (!labelsOk) issues.push('Visual labels failed readability or minimum label count check.');

  // Anti-clutter node count check
  const nodeCountOk = labels.length <= 24;
  checks.push({
    name: 'layout_density',
    passed: nodeCountOk,
    detail: nodeCountOk ? `Element count (${labels.length}) fits Smart Board without overlap.` : 'Excessive node count risks visual clutter.',
  });
  if (!nodeCountOk) issues.push('Visual element count exceeds Smart Board readability limit (24).');

  // Graph & coordinate structural consistency
  let structureOk = true;
  let structureDetail = 'Structural relationships validated.';
  if (sanitized?.kind === 'flowchart') {
    const fData = sanitized.data as FlowchartSpecData;
    const nodeIds = new Set(fData.nodes.map((n) => n.id));
    const badEdges = fData.edges.filter((e) => !nodeIds.has(e.from) || !nodeIds.has(e.to));
    if (badEdges.length > 0) {
      structureOk = false;
      structureDetail = `${badEdges.length} flowchart edge(s) reference missing node IDs.`;
    }
  } else if (sanitized?.kind === 'math_graph') {
    const mData = sanitized.data as MathGraphSpecData;
    const [xMin, xMax] = mData.xRange;
    const [yMin, yMax] = mData.yRange;
    const pointsValid = mData.series.every((s) =>
      s.points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))
    );
    if (!(Number.isFinite(xMin) && Number.isFinite(xMax) && xMax > xMin && yMax > yMin && pointsValid)) {
      structureOk = false;
      structureDetail = 'Math graph contains non-finite coordinates or inverted axis ranges.';
    }
  } else if (sanitized?.kind === 'labeled_component') {
    const lData = sanitized.data as LabeledComponentSpecData;
    const coordsValid = lData.parts.every(
      (p) => p.xPercent >= 4 && p.xPercent <= 96 && p.yPercent >= 4 && p.yPercent <= 96
    );
    if (!coordsValid) {
      structureOk = false;
      structureDetail = 'Component pin coordinates fall outside safe Smart Board bounds.';
    }
  }
  checks.push({ name: 'structural_consistency', passed: structureOk, detail: structureDetail });
  if (!structureOk) issues.push(structureDetail);

  // Accessibility check
  const a11yOk = Boolean(sanitized?.altText && sanitized.altText.length >= 8 && sanitized?.caption);
  checks.push({
    name: 'accessibility',
    passed: a11yOk,
    detail: a11yOk ? 'Alt text and caption present.' : 'Missing accessible altText or caption.',
  });
  if (!a11yOk) issues.push('Visual is missing accessible altText or caption.');

  const passedCount = checks.filter((c) => c.passed).length;
  const score = Math.round((passedCount / checks.length) * 100);
  const passed = schemaCheck.valid && structureOk && labelsOk;

  return {
    passed,
    score,
    checks,
    issues,
    fallbackTriggered: !passed,
    scientificallyVerified: false, // Honest: programmatic diagrams are structurally validated, not peer-reviewed empirical photos
    verificationBasis: passed ? 'deterministic_validated' : 'fallback_safe',
  };
}
