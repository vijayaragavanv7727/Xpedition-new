/**
 * XPEDITION Phase 3 — Milestone 3.3: Concept Knowledge Graph & Prerequisite Engine
 *
 * Extends `lib/concepts/conceptRegistry.ts` with structured educational prerequisite
 * edges across Python, Computer Science, AI/ML, Mathematics, Physics, Chemistry,
 * and Biology. Guarantees:
 *   - Acyclic DAG integrity verified via DFS cycle detection
 *   - Transitive prerequisite ordering (foundational gaps surfaced first)
 *   - Honest cold handling for unknown/generated concepts (never fabricates
 *     low-confidence prerequisites)
 */

import { listCanonicalConcepts, normalizeConceptId } from '../concepts/conceptRegistry';
import type {
  ConceptMasteryRecord,
  KnowledgeGraphNode,
  PrerequisiteCheckResult,
  PrerequisiteGap,
} from './types';

export const DEFAULT_PREREQUISITE_THRESHOLD = 0.65;

const CORE_GRAPH_SEED: KnowledgeGraphNode[] = [
  // Python Programming progression
  {
    conceptSlug: 'python_variables',
    title: 'Python Variables & Data Types',
    subject: 'Programming',
    domain: 'Computer Science',
    difficulty: 'beginner',
    prerequisites: [],
    relatedConcepts: ['python_conditions', 'arrays_and_lists'],
    learningObjectives: ['Assign values to variables', 'Distinguish assignment (=) from equality (==)'],
    estimatedMinutes: 8,
    isCurated: false,
  },
  {
    conceptSlug: 'python_conditions',
    title: 'Python Conditionals & Boolean Logic',
    subject: 'Programming',
    domain: 'Computer Science',
    difficulty: 'beginner',
    prerequisites: ['python_variables'],
    relatedConcepts: ['python_loops'],
    learningObjectives: ['Evaluate if/elif/else branches using ==, !=, <, >'],
    estimatedMinutes: 10,
    isCurated: false,
  },
  {
    conceptSlug: 'python_loops',
    title: 'Python Loops & Iteration',
    subject: 'Programming',
    domain: 'Computer Science',
    difficulty: 'beginner',
    prerequisites: ['python_conditions'],
    relatedConcepts: ['python_functions', 'python_debugging_basics'],
    learningObjectives: ['Iterate over sequences with for/while loops', 'Accumulate totals across iterations'],
    estimatedMinutes: 12,
    isCurated: false,
  },
  {
    conceptSlug: 'python_functions',
    title: 'Python Functions & Scope',
    subject: 'Programming',
    domain: 'Computer Science',
    difficulty: 'intermediate',
    prerequisites: ['python_loops'],
    relatedConcepts: ['python_oop', 'recursion_basics'],
    learningObjectives: ['Define reusable functions with parameters and return values'],
    estimatedMinutes: 12,
    isCurated: false,
  },
  {
    conceptSlug: 'python_oop',
    title: 'Object-Oriented Programming in Python',
    subject: 'Programming',
    domain: 'Computer Science',
    difficulty: 'intermediate',
    prerequisites: ['python_functions'],
    relatedConcepts: ['polymorphism'],
    learningObjectives: ['Encapsulate state and behavior in classes', 'Apply inheritance and polymorphism'],
    estimatedMinutes: 15,
    isCurated: false,
  },

  // Mathematics -> Calculus -> AI/ML progression
  {
    conceptSlug: 'algebra_basics',
    title: 'Algebraic Expressions & Linear Equations',
    subject: 'Mathematics',
    domain: 'Mathematics',
    difficulty: 'beginner',
    prerequisites: [],
    relatedConcepts: ['functions_basics'],
    learningObjectives: ['Isolate variables and manipulate linear equations accurately'],
    estimatedMinutes: 10,
    isCurated: false,
  },
  {
    conceptSlug: 'functions_basics',
    title: 'Mathematical Functions & Graphs',
    subject: 'Mathematics',
    domain: 'Mathematics',
    difficulty: 'beginner',
    prerequisites: ['algebra_basics'],
    relatedConcepts: ['quadratic_equation', 'calculus_derivatives'],
    learningObjectives: ['Map inputs to outputs and interpret slopes on coordinate axes'],
    estimatedMinutes: 10,
    isCurated: false,
  },
  {
    conceptSlug: 'quadratic_equation',
    title: 'Quadratic Equations & Parabolas',
    subject: 'Mathematics',
    domain: 'Mathematics',
    difficulty: 'intermediate',
    prerequisites: ['functions_basics'],
    relatedConcepts: ['calculus_derivatives', 'projectile_motion'],
    learningObjectives: ['Compute vertex, discriminant, and real roots of ax^2 + bx + c = 0'],
    estimatedMinutes: 12,
    isCurated: true,
  },
  {
    conceptSlug: 'calculus_derivatives',
    title: 'Derivatives & Instantaneous Rate of Change',
    subject: 'Mathematics',
    domain: 'Mathematics',
    difficulty: 'intermediate',
    prerequisites: ['quadratic_equation'],
    relatedConcepts: ['gradient_descent', 'kinematics_motion'],
    learningObjectives: ['Apply power rule and interpret derivative as tangent slope'],
    estimatedMinutes: 15,
    isCurated: true,
  },
  {
    conceptSlug: 'gradient_descent',
    title: 'Gradient Descent Optimization',
    subject: 'Artificial Intelligence',
    domain: 'Machine Learning',
    difficulty: 'advanced',
    prerequisites: ['calculus_derivatives'],
    relatedConcepts: ['backpropagation', 'linear_regression'],
    learningObjectives: ['Update parameters opposite the loss gradient scaled by learning rate'],
    estimatedMinutes: 14,
    isCurated: false,
  },

  // Probability -> Statistics -> Machine Learning -> Neural Networks
  {
    conceptSlug: 'probability_basics',
    title: 'Probability & Independent Events',
    subject: 'Data Science',
    domain: 'Mathematics',
    difficulty: 'beginner',
    prerequisites: ['algebra_basics'],
    relatedConcepts: ['statistics_basics'],
    learningObjectives: ['Compute joint and conditional probabilities without base-rate fallacy'],
    estimatedMinutes: 10,
    isCurated: false,
  },
  {
    conceptSlug: 'statistics_basics',
    title: 'Descriptive Statistics & Correlation',
    subject: 'Data Science',
    domain: 'Mathematics',
    difficulty: 'intermediate',
    prerequisites: ['probability_basics'],
    relatedConcepts: ['linear_regression', 'machine_learning_basics'],
    learningObjectives: ['Compute mean/variance and distinguish correlation from causation'],
    estimatedMinutes: 12,
    isCurated: false,
  },
  {
    conceptSlug: 'linear_regression',
    title: 'Linear Regression & Ordinary Least Squares',
    subject: 'Data Science',
    domain: 'Machine Learning',
    difficulty: 'intermediate',
    prerequisites: ['statistics_basics', 'functions_basics'],
    relatedConcepts: ['machine_learning_basics', 'gradient_descent'],
    learningObjectives: ['Fit a best-fit line minimizing squared residuals and interpret R^2'],
    estimatedMinutes: 14,
    isCurated: true,
  },
  {
    conceptSlug: 'machine_learning_basics',
    title: 'Machine Learning & Generalization',
    subject: 'Artificial Intelligence',
    domain: 'Machine Learning',
    difficulty: 'intermediate',
    prerequisites: ['statistics_basics', 'linear_regression'],
    relatedConcepts: ['neural_network_basics', 'gradient_descent'],
    learningObjectives: ['Distinguish training accuracy from test generalization and identify overfitting'],
    estimatedMinutes: 14,
    isCurated: false,
  },
  {
    conceptSlug: 'neural_network_basics',
    title: 'Neural Networks Fundamentals',
    subject: 'Artificial Intelligence',
    domain: 'Deep Learning',
    difficulty: 'intermediate',
    prerequisites: ['machine_learning_basics'],
    relatedConcepts: ['activation_functions', 'forward_propagation', 'backpropagation'],
    learningObjectives: ['Understand neurons, weights, biases, and layered feature extraction'],
    estimatedMinutes: 16,
    isCurated: true,
  },
  {
    conceptSlug: 'activation_functions',
    title: 'Neural Network Activation Functions',
    subject: 'Artificial Intelligence',
    domain: 'Deep Learning',
    difficulty: 'intermediate',
    prerequisites: ['neural_network_basics'],
    relatedConcepts: ['forward_propagation'],
    learningObjectives: ['Explain why non-linear activations (ReLU, Sigmoid) enable complex decision boundaries'],
    estimatedMinutes: 12,
    isCurated: false,
  },
  {
    conceptSlug: 'forward_propagation',
    title: 'Forward Propagation in Neural Networks',
    subject: 'Artificial Intelligence',
    domain: 'Deep Learning',
    difficulty: 'intermediate',
    prerequisites: ['activation_functions'],
    relatedConcepts: ['backpropagation'],
    learningObjectives: ['Compute weighted sums z = Wx + b and layer activations through a network'],
    estimatedMinutes: 12,
    isCurated: false,
  },
  {
    conceptSlug: 'backpropagation',
    title: 'Backpropagation & Chain Rule',
    subject: 'Artificial Intelligence',
    domain: 'Deep Learning',
    difficulty: 'advanced',
    prerequisites: ['forward_propagation', 'gradient_descent'],
    relatedConcepts: ['calculus_derivatives'],
    learningObjectives: ['Propagate output loss gradients backward using the chain rule to update weights'],
    estimatedMinutes: 16,
    isCurated: false,
  },

  // Computer Science & Algorithms
  {
    conceptSlug: 'arrays_and_lists',
    title: 'Arrays, Indexing & Sequential Access',
    subject: 'Computer Science',
    domain: 'Data Structures',
    difficulty: 'beginner',
    prerequisites: ['python_loops'],
    relatedConcepts: ['binary_search', 'sorting_algorithms'],
    learningObjectives: ['Access indexed elements in O(1) and iterate linearly in O(n)'],
    estimatedMinutes: 10,
    isCurated: false,
  },
  {
    conceptSlug: 'binary_search',
    title: 'Binary Search Algorithm',
    subject: 'Computer Science',
    domain: 'Algorithms',
    difficulty: 'intermediate',
    prerequisites: ['arrays_and_lists'],
    relatedConcepts: ['sorting_algorithms'],
    learningObjectives: ['Halve sorted search intervals to locate elements in O(log n)'],
    estimatedMinutes: 12,
    isCurated: true,
  },
  {
    conceptSlug: 'sorting_algorithms',
    title: 'Sorting Algorithms & Time Complexity',
    subject: 'Computer Science',
    domain: 'Algorithms',
    difficulty: 'intermediate',
    prerequisites: ['arrays_and_lists'],
    relatedConcepts: ['binary_search'],
    learningObjectives: ['Compare Bubble Sort O(n^2) with divide-and-conquer sorting'],
    estimatedMinutes: 14,
    isCurated: false,
  },
  {
    conceptSlug: 'hash_tables',
    title: 'Hash Tables & Collision Handling',
    subject: 'Computer Science',
    domain: 'Data Structures',
    difficulty: 'intermediate',
    prerequisites: ['arrays_and_lists'],
    relatedConcepts: ['binary_search'],
    learningObjectives: ['Distinguish O(1) average lookup from O(n) worst-case collision lookup'],
    estimatedMinutes: 12,
    isCurated: false,
  },

  // Physics, Chemistry, Biology
  {
    conceptSlug: 'kinematics_motion',
    title: 'Kinematics: Velocity vs Acceleration',
    subject: 'Physics',
    domain: 'Mechanics',
    difficulty: 'beginner',
    prerequisites: ['algebra_basics'],
    relatedConcepts: ['newtons_laws', 'projectile_motion'],
    learningObjectives: ['Distinguish velocity (rate of position change) from acceleration (rate of velocity change)'],
    estimatedMinutes: 10,
    isCurated: false,
  },
  {
    conceptSlug: 'newtons_laws',
    title: "Newton's Laws of Motion",
    subject: 'Physics',
    domain: 'Mechanics',
    difficulty: 'intermediate',
    prerequisites: ['kinematics_motion'],
    relatedConcepts: ['projectile_motion'],
    learningObjectives: ['Apply F = ma and identify net force versus constant velocity'],
    estimatedMinutes: 12,
    isCurated: false,
  },
  {
    conceptSlug: 'projectile_motion',
    title: 'Projectile Motion',
    subject: 'Physics',
    domain: 'Mechanics',
    difficulty: 'intermediate',
    prerequisites: ['kinematics_motion', 'quadratic_equation'],
    relatedConcepts: ['newtons_laws'],
    learningObjectives: ['Decompose 2D launch velocity and compute apex height, flight time, and range'],
    estimatedMinutes: 14,
    isCurated: true,
  },
  {
    conceptSlug: 'periodic_table',
    title: 'The Periodic Table & Electron Shells',
    subject: 'Chemistry',
    domain: 'General Chemistry',
    difficulty: 'beginner',
    prerequisites: [],
    relatedConcepts: ['molecular_bonding'],
    learningObjectives: ['Relate group number to valence electrons and periodic trends'],
    estimatedMinutes: 12,
    isCurated: true,
  },
  {
    conceptSlug: 'molecular_bonding',
    title: 'Chemical Bonding & Molecular Geometry',
    subject: 'Chemistry',
    domain: 'General Chemistry',
    difficulty: 'intermediate',
    prerequisites: ['periodic_table'],
    relatedConcepts: [],
    learningObjectives: ['Predict covalent vs ionic bonding and simple VSEPR shapes'],
    estimatedMinutes: 14,
    isCurated: true,
  },
  {
    conceptSlug: 'cell_structure',
    title: 'Cell Structure & Organelles',
    subject: 'Biology',
    domain: 'Cell Biology',
    difficulty: 'beginner',
    prerequisites: [],
    relatedConcepts: ['photosynthesis'],
    learningObjectives: ['Identify chloroplasts, mitochondria, nucleus, and cell membrane roles'],
    estimatedMinutes: 10,
    isCurated: false,
  },
  {
    conceptSlug: 'photosynthesis',
    title: 'Photosynthesis',
    subject: 'Biology',
    domain: 'Plant Biology',
    difficulty: 'intermediate',
    prerequisites: ['cell_structure'],
    relatedConcepts: [],
    learningObjectives: ['Trace light reactions and Calvin cycle converting CO2 + H2O into glucose + O2'],
    estimatedMinutes: 12,
    isCurated: false,
  },
];

export class ConceptKnowledgeGraph {
  private nodes = new Map<string, KnowledgeGraphNode>();

  constructor() {
    for (const node of CORE_GRAPH_SEED) {
      this.nodes.set(node.conceptSlug, {
        ...node,
        prerequisites: [...node.prerequisites],
        relatedConcepts: [...node.relatedConcepts],
        learningObjectives: [...node.learningObjectives],
      });
    }

    // Merge remaining canonical registry concepts without overwriting enriched seed prerequisites
    for (const c of listCanonicalConcepts()) {
      if (this.nodes.has(c.id)) continue;
      const validPrereqs = c.prerequisites.filter((p) => p !== c.id);
      this.nodes.set(c.id, {
        conceptSlug: c.id,
        title: c.title,
        subject: c.subject,
        domain: c.metadata?.category || c.subject,
        difficulty:
          c.metadata?.level === 'Advanced'
            ? 'advanced'
            : c.metadata?.level === 'Beginner'
              ? 'beginner'
              : 'intermediate',
        prerequisites: validPrereqs,
        relatedConcepts: [],
        learningObjectives: [c.learningObjective],
        estimatedMinutes: c.metadata?.estimatedMinutes || 10,
        isCurated: c.lessonSource === 'authored',
      });
    }

    const cycleCheck = this.validateAcyclic();
    if (!cycleCheck.acyclic) {
      throw new Error(`[ConceptKnowledgeGraph] Cycle detected in seed graph: ${cycleCheck.cyclePath.join(' -> ')}`);
    }
  }

  getNode(rawSlug: string): KnowledgeGraphNode | null {
    const slug = normalizeConceptId(rawSlug);
    if (!slug) return null;
    const node = this.nodes.get(slug);
    return node
      ? {
          ...node,
          prerequisites: [...node.prerequisites],
          relatedConcepts: [...node.relatedConcepts],
          learningObjectives: [...node.learningObjectives],
        }
      : null;
  }

  listNodes(): KnowledgeGraphNode[] {
    return Array.from(this.nodes.values()).map((n) => ({
      ...n,
      prerequisites: [...n.prerequisites],
      relatedConcepts: [...n.relatedConcepts],
      learningObjectives: [...n.learningObjectives],
    }));
  }

  /**
   * Validates that the entire graph (or a candidate edge addition) is strictly acyclic (DAG).
   */
  validateAcyclic(candidateEdge?: { conceptSlug: string; prerequisiteSlug: string }): {
    acyclic: boolean;
    cyclePath: string[];
  } {
    const adj = new Map<string, string[]>();
    for (const [slug, node] of this.nodes.entries()) {
      adj.set(slug, [...node.prerequisites]);
    }
    if (candidateEdge) {
      const c = normalizeConceptId(candidateEdge.conceptSlug);
      const p = normalizeConceptId(candidateEdge.prerequisiteSlug);
      if (!c || !p) return { acyclic: false, cyclePath: [c || 'invalid', p || 'invalid'] };
      if (c === p) return { acyclic: false, cyclePath: [c, c] };
      const existing = adj.get(c) ?? [];
      if (!existing.includes(p)) adj.set(c, [...existing, p]);
      if (!adj.has(p)) adj.set(p, []);
    }

    const state = new Map<string, 0 | 1 | 2>(); // 0=unvisited, 1=visiting, 2=visited
    const stack: string[] = [];

    const dfs = (u: string): string[] | null => {
      state.set(u, 1);
      stack.push(u);
      for (const v of adj.get(u) ?? []) {
        const st = state.get(v) ?? 0;
        if (st === 1) {
          const idx = stack.indexOf(v);
          return [...stack.slice(idx), v];
        }
        if (st === 0) {
          const cyc = dfs(v);
          if (cyc) return cyc;
        }
      }
      stack.pop();
      state.set(u, 2);
      return null;
    };

    for (const slug of adj.keys()) {
      if ((state.get(slug) ?? 0) === 0) {
        const cyc = dfs(slug);
        if (cyc) return { acyclic: false, cyclePath: cyc };
      }
    }
    return { acyclic: true, cyclePath: [] };
  }

  /**
   * Safely adds a validated prerequisite edge ONLY if it preserves DAG acyclicity.
   */
  addPrerequisiteEdge(conceptSlug: string, prerequisiteSlug: string): { ok: boolean; error?: string } {
    const c = normalizeConceptId(conceptSlug);
    const p = normalizeConceptId(prerequisiteSlug);
    if (!c || !p) return { ok: false, error: 'Invalid conceptSlug or prerequisiteSlug' };
    if (!this.nodes.has(c) || !this.nodes.has(p)) {
      return { ok: false, error: 'Both concepts must exist in the knowledge graph before linking.' };
    }
    const check = this.validateAcyclic({ conceptSlug: c, prerequisiteSlug: p });
    if (!check.acyclic) {
      return { ok: false, error: `Prerequisite cycle rejected: ${check.cyclePath.join(' -> ')}` };
    }
    const node = this.nodes.get(c)!;
    if (!node.prerequisites.includes(p)) {
      node.prerequisites.push(p);
      this.transitivePrereqCache.clear();
    }
    return { ok: true };
  }

  private transitivePrereqCache = new Map<string, Array<[string, number]>>();

  private getTransitivePrereqDepths(targetSlug: string): Array<[string, number]> {
    const cached = this.transitivePrereqCache.get(targetSlug);
    if (cached) return cached;
    const target = this.nodes.get(targetSlug);
    if (!target || target.prerequisites.length === 0) {
      this.transitivePrereqCache.set(targetSlug, []);
      return [];
    }
    const depthByPrereq = new Map<string, number>();
    const queue: Array<{ id: string; depth: number }> = target.prerequisites.map((id) => ({ id, depth: 1 }));
    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++];
      const prevDepth = depthByPrereq.get(cur.id);
      if (prevDepth !== undefined && prevDepth >= cur.depth) continue;
      depthByPrereq.set(cur.id, cur.depth);
      const pNode = this.nodes.get(cur.id);
      if (pNode) {
        for (const parentPrereq of pNode.prerequisites) {
          queue.push({ id: parentPrereq, depth: cur.depth + 1 });
        }
      }
    }
    const entries = Array.from(depthByPrereq.entries());
    this.transitivePrereqCache.set(targetSlug, entries);
    return entries;
  }

  /**
   * Checks direct and transitive prerequisites for a concept against a learner's mastery map.
   * For unknown/newly generated concepts, honestly reports `knownInGraph: false` without
   * fabricating unverified prerequisite chains.
   */
  checkPrerequisites(
    rawTargetSlug: string,
    masteryBySlug: Map<string, ConceptMasteryRecord>,
    requiredMastery: number = DEFAULT_PREREQUISITE_THRESHOLD
  ): PrerequisiteCheckResult {
    const slug = normalizeConceptId(rawTargetSlug);
    const target = slug ? this.nodes.get(slug) : undefined;
    if (!target) {
      return {
        targetConceptSlug: slug || String(rawTargetSlug || ''),
        knownInGraph: false,
        ready: true,
        missingPrerequisites: [],
        satisfiedPrerequisites: [],
        recommendedOrder: slug ? [slug] : [],
        note: 'Concept is not mapped in the curated knowledge graph; no unverified prerequisites were fabricated.',
      };
    }

    const prereqEntries = this.getTransitivePrereqDepths(target.conceptSlug);
    const missing: PrerequisiteGap[] = [];
    const satisfied: string[] = [];

    for (const [prereqSlug, depth] of prereqEntries) {
      const pNode = this.nodes.get(prereqSlug);
      const rec = masteryBySlug.get(prereqSlug);
      const currentMastery = rec?.pMastery ?? 0;
      const currentState = rec?.state ?? 'not_started';
      const isMet =
        (currentState === 'proficient' || currentState === 'mastered') ||
        (currentMastery >= requiredMastery && (rec?.verifiedAttempts ?? 0) >= 1);

      if (isMet) {
        satisfied.push(prereqSlug);
      } else {
        missing.push({
          conceptSlug: prereqSlug,
          title: pNode?.title || prereqSlug.replace(/_/g, ' '),
          currentMastery,
          currentState,
          requiredMastery,
          depth,
        });
      }
    }

    // Order deepest foundational prerequisites first, then lowest mastery first
    missing.sort((a, b) => b.depth - a.depth || a.currentMastery - b.currentMastery);

    const recommendedOrder = [...missing.map((m) => m.conceptSlug), target.conceptSlug];
    return {
      targetConceptSlug: target.conceptSlug,
      knownInGraph: true,
      ready: missing.length === 0,
      missingPrerequisites: missing,
      satisfiedPrerequisites: satisfied,
      recommendedOrder,
      note:
        missing.length === 0
          ? `All ${satisfied.length} mapped prerequisites are satisfied.`
          : `Found ${missing.length} weak or unstarted prerequisite(s) recommended before ${target.title}.`,
    };
  }

  /**
   * Lists concepts whose direct prerequisites are satisfied by the learner (ready to unlock next).
   */
  listReadyNextConcepts(
    masteryBySlug: Map<string, ConceptMasteryRecord>,
    preferredSubjects?: string[],
    requiredMastery: number = DEFAULT_PREREQUISITE_THRESHOLD
  ): KnowledgeGraphNode[] {
    const prefSet = new Set((preferredSubjects || []).map((s) => s.toLowerCase()));
    const candidates: KnowledgeGraphNode[] = [];

    for (const node of this.nodes.values()) {
      const rec = masteryBySlug.get(node.conceptSlug);
      if (rec && (rec.state === 'mastered' || rec.state === 'proficient')) continue;
      const check = this.checkPrerequisites(node.conceptSlug, masteryBySlug, requiredMastery);
      if (check.ready) {
        candidates.push(node);
      }
    }

    candidates.sort((a, b) => {
      const aPref = prefSet.has(a.subject.toLowerCase()) ? 1 : 0;
      const bPref = prefSet.has(b.subject.toLowerCase()) ? 1 : 0;
      if (aPref !== bPref) return bPref - aPref;
      const diffRank = { beginner: 0, intermediate: 1, advanced: 2 };
      return diffRank[a.difficulty] - diffRank[b.difficulty];
    });
    return candidates;
  }
}

export const defaultConceptKnowledgeGraph = new ConceptKnowledgeGraph();


// ============================================================================
// XPEDITION Phase 7B.1 — Rich Typed Knowledge Graph Relationships & Interactive Map
// ============================================================================

export type KnowledgeEdgeRelation =
  | 'prerequisite'
  | 'subtopic'
  | 'related'
  | 'application'
  | 'misconception'
  | 'formula'
  | 'experiment'
  | 'assessment'
  | 'curriculum_outcome'
  | 'practical_skill';

export interface TypedKnowledgeEdge {
  from: string;
  to: string;
  relation: KnowledgeEdgeRelation;
  label: string;
  crossDisciplinary?: boolean;
}

export const PHASE_7B_TYPED_RELATIONSHIPS: readonly TypedKnowledgeEdge[] = Object.freeze([
  { from: 'calculus_derivatives', to: 'gradient_descent', relation: 'prerequisite', label: 'Derivatives power gradient updates', crossDisciplinary: true },
  { from: 'calculus_derivatives', to: 'kinematics_motion', relation: 'application', label: 'Instantaneous velocity & acceleration', crossDisciplinary: true },
  { from: 'probability_basics', to: 'machine_learning_basics', relation: 'prerequisite', label: 'Statistical inference foundation', crossDisciplinary: true },
  { from: 'neural_network_basics', to: 'activation_functions', relation: 'subtopic', label: 'Non-linearity in neural layers' },
  { from: 'kinematics_motion', to: 'velocity_acceleration_confusion', relation: 'misconception', label: 'Constant velocity vs acceleration pitfall' },
  { from: 'kinematics_motion', to: 'formula_v_u_at', relation: 'formula', label: 'v = u + a·t' },
  { from: 'photosynthesis', to: 'lab_photosynthesis_light_co2', relation: 'experiment', label: 'Light & CO2 oxygen-yield virtual lab' },
  { from: 'electromagnetic_induction', to: 'world_power_station', relation: 'application', label: 'Hydroelectric generator power station', crossDisciplinary: true },
  { from: 'python_variables', to: 'python_assignment_vs_equality', relation: 'misconception', label: 'Assignment (=) vs equality (==)' },
  { from: 'python_oop', to: 'polymorphism', relation: 'practical_skill', label: 'Extensible interface design' },
  { from: 'neural_network_basics', to: 'assess_nn_backprop', relation: 'assessment', label: 'Verified gradient & activation check' },
  { from: 'algebra_basics', to: 'outcome_linear_isolation', relation: 'curriculum_outcome', label: 'Solve linear equations accurately' },
]);

export function getTypedEdgesForConcept(conceptSlug: string): TypedKnowledgeEdge[] {
  const norm = normalizeConceptId(conceptSlug);
  return PHASE_7B_TYPED_RELATIONSHIPS.filter((e) => e.from === norm || e.to === norm);
}

export function buildInteractiveKnowledgeMap(masteryBySlug: Record<string, number> = {}): {
  nodes: Array<{ id: string; title: string; subject: string; difficulty: string; masteryPct: number }>;
  edges: TypedKnowledgeEdge[];
} {
  const baseNodes = CORE_GRAPH_SEED.map((n) => ({
    id: n.conceptSlug,
    title: n.title,
    subject: n.subject,
    difficulty: n.difficulty,
    masteryPct: Math.round((masteryBySlug[n.conceptSlug] ?? 0) * 100),
  }));

  const prereqEdges: TypedKnowledgeEdge[] = [];
  for (const n of CORE_GRAPH_SEED) {
    for (const pre of n.prerequisites) {
      prereqEdges.push({
        from: pre,
        to: n.conceptSlug,
        relation: 'prerequisite',
        label: 'Prerequisite for',
      });
    }
  }

  return {
    nodes: baseNodes,
    edges: [...prereqEdges, ...PHASE_7B_TYPED_RELATIONSHIPS],
  };
}
