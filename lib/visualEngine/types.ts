/**
 * XPEDITION Phase 1 — Programmatic Educational Visual Engine Types
 *
 * Structured, validated visual specifications rendered through safe React/SVG/KaTeX
 * components (zero arbitrary AI-generated HTML/JS execution) plus an extensible
 * VisualProviderInterface prepared for Phase 2 media/reference providers.
 */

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
  | 'step_transformation';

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
  | StepTransformationSpecData;

export interface ProgrammaticVisualSpec {
  kind: ProgrammaticVisualKind;
  title: string;
  caption: string;
  altText: string;
  explanation: string;
  data: ProgrammaticVisualData;
  providerId?: 'programmatic_svg' | 'wikimedia_commons' | 'comfyui_optional';
}

/**
 * Extensible Visual Provider Interface (Phase 2 ready).
 * Phase 1 registers only the zero-cost programmatic provider; Phase 2 can
 * plug in Wikimedia Commons OER media or optional local ComfyUI cleanly.
 */
export interface VisualProviderCapability {
  id: string;
  tier: 'programmatic' | 'reference_media' | 'optional_local_gen';
  costModel: 'free_local_client' | 'free_open_api' | 'local_hardware';
  supportsKind(kind: ProgrammaticVisualKind): boolean;
  isAvailable(): boolean;
}
