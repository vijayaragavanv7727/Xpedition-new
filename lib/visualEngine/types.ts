/**
 * XPEDITION Phase 1 + Phase 2D — Dynamic Educational Visual Engine Types (VisualSpecV2)
 *
 * Strongly typed, backward-compatible visual specifications rendered strictly through
 * predefined safe React/SVG/Canvas/Three.js components (zero arbitrary AI-generated
 * HTML, JavaScript, or shader execution).
 */

import type { StepMultimediaBundle } from '../xira/vision/multimedia/multimediaTypes';
import type {
  GeneratedImageArtifact,
  GenerativeProviderState,
} from '../xira/vision/generative/generativeTypes';

export type ProgrammaticVisualKind =
  | 'flowchart'
  | 'process_diagram'
  | 'hierarchy'
  | 'timeline'
  | 'comparison'
  | 'math_graph'
  | 'network_diagram'
  | 'decision_tree'
  | 'data_structure'
  | 'layered_architecture'
  | 'labeled_component'
  | 'step_transformation'
  | 'interactive_chart'
  | 'scientific_simulation'
  | 'procedural_3d';

export interface VisualNode {
  id: string;
  label: string;
  sublabel?: string;
  group?: string;
  accent?: 'cyan' | 'violet' | 'emerald' | 'amber' | 'rose' | 'slate';
}

export interface VisualEdge {
  from: string;
  to: string;
  label?: string;
}

export interface FlowchartSpecData {
  nodes: VisualNode[];
  edges: VisualEdge[];
  direction?: 'horizontal' | 'vertical';
}

export interface ProcessStage {
  step: number;
  title: string;
  detail: string;
  formula?: string;
}

export interface ProcessDiagramSpecData {
  stages: ProcessStage[];
  cyclic?: boolean;
}

export interface HierarchyNode {
  id: string;
  label: string;
  detail?: string;
  parentId?: string | null;
}

export interface HierarchySpecData {
  rootLabel: string;
  nodes: HierarchyNode[];
}

export interface TimelineEvent {
  period: string;
  title: string;
  detail: string;
}

export interface TimelineSpecData {
  events: TimelineEvent[];
}

export interface ComparisonRow {
  dimension: string;
  left: string;
  right: string;
}

export interface ComparisonSpecData {
  leftTitle: string;
  rightTitle: string;
  rows: ComparisonRow[];
}

export type MathFunctionFamily =
  | 'linear'
  | 'quadratic'
  | 'polynomial'
  | 'trigonometric'
  | 'exponential'
  | 'logarithmic'
  | 'derivative'
  | 'gradient_descent'
  | 'activation';

export interface MathGraphSeries {
  label: string;
  points: Array<{ x: number; y: number }>;
  accent?: 'cyan' | 'violet' | 'emerald' | 'amber';
}

export interface MathGraphSpecData {
  xLabel: string;
  yLabel: string;
  equationLatex?: string;
  xRange: [number, number];
  yRange: [number, number];
  series: MathGraphSeries[];
  annotations?: Array<{ x: number; y: number; label: string }>;
  /** Phase 2D deterministic interactive plotting extensions (100% optional for v1 compat). */
  functionFamily?: MathFunctionFamily;
  expression?: string;
  params?: Record<string, number>;
  showDerivative?: boolean;
  showGradientSteps?: boolean;
}

export type InteractiveChartType =
  | 'bar'
  | 'line'
  | 'scatter_regression'
  | 'probability_normal'
  | 'probability_binomial'
  | 'probability_poisson'
  | 'confusion_matrix';

export interface InteractiveChartSpecData {
  chartType: InteractiveChartType;
  xLabel: string;
  yLabel: string;
  categories?: string[];
  values?: number[];
  points?: Array<{ x: number; y: number; label?: string }>;
  /** Distribution parameters (e.g., mean, stdDev, n, p, lambda) */
  distributionParams?: Record<string, number>;
  /** Confusion matrix [TP, FP, FN, TN] */
  confusionMatrix?: {
    tp: number;
    fp: number;
    fn: number;
    tn: number;
    positiveLabel?: string;
    negativeLabel?: string;
  };
  unit?: string;
}

export type ScientificSimulationPreset =
  // Computer Science & AI
  | 'cs_sorting'
  | 'cs_binary_search'
  | 'cs_stack_queue'
  | 'cs_graph_traversal'
  | 'cs_neural_forward'
  | 'cs_gradient_descent'
  // Physics
  | 'physics_projectile'
  | 'physics_newtons_laws'
  | 'physics_kinematics'
  | 'physics_wave_interference'
  | 'physics_pendulum'
  | 'physics_circuit_ohm'
  | 'physics_em_induction'
  // Chemistry
  | 'chem_atomic_bohr'
  | 'chem_molecular_bonding'
  // Biology
  | 'bio_cell_structure'
  | 'bio_blood_circulation'
  | 'bio_dna_replication'
  | 'bio_photosynthesis'
  // Engineering
  | 'eng_gear_torque'
  | 'eng_electrical_power';

export interface ScientificSimulationSpecData {
  preset: ScientificSimulationPreset;
  domain: 'computer_science' | 'physics' | 'chemistry' | 'biology' | 'engineering' | 'artificial_intelligence';
  summary: string;
  simplificationNote: string;
  initialParams: Record<string, number>;
  units?: Record<string, string>;
}

export type Procedural3DScenePreset =
  | 'water_molecule'
  | 'co2_molecule'
  | 'methane_molecule'
  | 'atom_bohr_3d'
  | 'dna_double_helix'
  | 'solar_system_orbits'
  | 'gear_mechanism'
  | 'plant_cell_3d';

export interface Procedural3DSpecData {
  scenePreset: Procedural3DScenePreset;
  domain: 'chemistry' | 'biology' | 'physics' | 'engineering' | 'astronomy';
  geometrySummary: string;
  simplificationNote: string;
  hotspots: Array<{ id: string; label: string; detail: string }>;
  initialParams?: Record<string, number>;
}

export interface NetworkLayer {
  name: string;
  nodes: string[];
}

export interface NetworkDiagramSpecData {
  layers?: NetworkLayer[];
  nodes?: VisualNode[];
  edges?: VisualEdge[];
}

export interface DecisionTreeNode {
  id: string;
  questionOrOutcome: string;
  yesTargetId?: string;
  noTargetId?: string;
  isLeaf?: boolean;
}

export interface DecisionTreeSpecData {
  nodes: DecisionTreeNode[];
}

export interface DataStructureSpecData {
  structureType: 'array' | 'stack' | 'queue' | 'linked_list' | 'tree' | 'hash_table';
  items: Array<{ key?: string; value: string; pointer?: string; highlight?: boolean }>;
  operationNote?: string;
}

export interface ArchitectureLayer {
  level: number;
  name: string;
  responsibility: string;
  components?: string[];
}

export interface LayeredArchitectureSpecData {
  layers: ArchitectureLayer[];
}

export interface LabeledPart {
  id: string;
  name: string;
  role: string;
  xPercent: number; // 10..90
  yPercent: number; // 10..90
}

export interface LabeledComponentSpecData {
  subjectShape: 'cell' | 'system_box' | 'circuit' | 'organ' | 'wave' | 'atom' | 'generic';
  parts: LabeledPart[];
}

export interface TransformationStage {
  label: string;
  before: string;
  operation: string;
  after: string;
}

export interface StepTransformationSpecData {
  stages: TransformationStage[];
}

export type ProgrammaticVisualData =
  | FlowchartSpecData
  | ProcessDiagramSpecData
  | HierarchySpecData
  | TimelineSpecData
  | ComparisonSpecData
  | MathGraphSpecData
  | NetworkDiagramSpecData
  | DecisionTreeSpecData
  | DataStructureSpecData
  | LayeredArchitectureSpecData
  | LabeledComponentSpecData
  | StepTransformationSpecData
  | InteractiveChartSpecData
  | ScientificSimulationSpecData
  | Procedural3DSpecData;

export interface VisualNumericParameter {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
}

export interface VisualAnimationStage {
  id: string;
  label: string;
  highlightTarget?: string;
  narrationCue?: string;
  durationMs?: number;
}

export interface VisualInteractionControl {
  id: string;
  kind: 'slider' | 'toggle' | 'step' | 'preset';
  label: string;
  paramKey?: string;
}

export interface VisualOverlayPin {
  id: string;
  label: string;
  detail: string;
  xPercent: number;
  yPercent: number;
}

export interface VisualSourceAttribution {
  provider: string;
  title: string;
  author?: string;
  license: string;
  licenseUrl?: string;
  sourceUrl?: string;
  disclaimer?: string;
}

/**
 * Backward-compatible VisualSpecV2 contract.
 * Every v1 ProgrammaticVisualSpec remains 100% valid; Phase 2D adds optional
 * concept metadata, numeric slider definitions, animation stages, narration sync,
 * Wikimedia overlay pins, source attribution, and deterministic fallback spec.
 */
export interface ProgrammaticVisualSpec {
  specVersion?: '1.0' | '2.0';
  kind: ProgrammaticVisualKind;
  title: string;
  caption: string;
  altText: string;
  explanation: string;
  data: ProgrammaticVisualData;
  providerId?:
    | 'programmatic_svg'
    | 'interactive_simulation'
    | 'procedural_3d'
    | 'wikimedia_commons'
    | 'comfyui_optional';
  conceptIdentity?: {
    conceptSlug: string;
    conceptName: string;
    subject: string;
    learningObjective?: string;
  };
  sceneDescription?: string;
  educationalLabels?: string[];
  numericParameters?: Record<string, VisualNumericParameter>;
  animationStages?: VisualAnimationStage[];
  interactionControls?: VisualInteractionControl[];
  narrationSync?: Array<{ cueIndex: number; targetId: string; spokenFocus: string }>;
  overlayPins?: VisualOverlayPin[];
  sourceAttribution?: VisualSourceAttribution;
  multimediaBundle?: StepMultimediaBundle;
  generatedImage?: GeneratedImageArtifact;
  generativeStatus?: GenerativeProviderState;
  fallbackSpec?: ProgrammaticVisualSpec;
}

export type VisualSpecV2 = ProgrammaticVisualSpec & {
  specVersion: '2.0';
};

/**
 * Extensible Visual Provider Interface.
 */
export interface VisualProviderCapability {
  id: string;
  tier: 'programmatic' | 'simulation' | 'procedural_3d' | 'reference_media' | 'optional_local_gen';
  costModel: 'free_local_client' | 'free_open_api' | 'local_hardware';
  supportsKind(kind: ProgrammaticVisualKind): boolean;
  isAvailable(): boolean;
}
