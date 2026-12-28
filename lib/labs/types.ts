/**
 * XPEDITION Phase 7C — Realistic 3D Virtual Laboratories & Engineering Digital Twins
 * Core Type Contracts (Shared across 3D Scene, Scientific Engine, Digital Twins,
 * Assessments, Offline Storage, and AR/VR Readiness).
 */

export type LabDepartmentId =
  | 'physics'
  | 'chemistry'
  | 'biology'
  | 'electronics'
  | 'engineering'
  | 'ai_cs';

export type LabGraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';
export type LabExecutionMode = 'guided' | 'independent' | 'demonstration';
export type LabDifficulty = 'beginner' | 'intermediate' | 'advanced';

export interface LabDepartmentMeta {
  id: LabDepartmentId;
  name: string;
  shortName: string;
  description: string;
  accentHex: string;
  wallTintHex: string;
  benchSurfaceHex: string;
  safetyBanner: string;
  experimentCount: number;
}

export interface InstrumentInteractionPoint {
  id: string;
  label: string;
  kind: 'knob' | 'switch' | 'slider' | 'placement_slot' | 'terminal' | 'eyepiece' | 'readout' | 'joint';
  localPositionMeters: [number, number, number];
  unit?: string;
  min?: number;
  max?: number;
}

export interface ScientificInstrumentDef {
  id: string;
  name: string;
  department: LabDepartmentId;
  glbModelKey: string;
  dimensionsMeters: [number, number, number]; // Real-world scale (AR/VR ready)
  measurementUnit?: string;
  measurementRange?: [number, number];
  accuracy?: string;
  interactionPoints: InstrumentInteractionPoint[];
  description: string;
}

export interface LabVariableDef {
  key: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  description: string;
}

export interface LabControlledVariable {
  label: string;
  value: string;
}

export interface LabProcedureStep {
  stepNumber: number;
  title: string;
  instruction: string;
  buddyGuidance: string;
  safetyNote?: string;
}

export interface LabAssessmentQuestion {
  id: string;
  prompt: string;
  kind: 'conceptual' | 'calculation' | 'apparatus' | 'observation' | 'misconception_check';
  options: string[];
  correctIndex: number;
  explanation: string;
  misconceptionCode?: string;
}

export interface LabExperimentDefinition {
  id: string;
  catalogNumber: number;
  title: string;
  department: LabDepartmentId;
  scientificConcept: string;
  conceptSlug: string;
  difficulty: LabDifficulty;
  modelVersion: string;
  aim: string;
  theorySummary: string;
  learningObjectives: string[];
  prerequisites: string[];
  requiredApparatusIds: string[];
  scientificEquations: string[];
  adjustableVariables: LabVariableDef[];
  controlledVariables: LabControlledVariable[];
  measurementUnits: Record<string, string>;
  measurementUncertainty: string;
  procedure: LabProcedureStep[];
  expectedObservations: string[];
  safetyRequirements: string[];
  assessmentQuestions: LabAssessmentQuestion[];
  scientificReferences: string[];
  modelLimitations: string;
  visualScenePreset:
    | 'pendulum_mechanics'
    | 'optics_bench'
    | 'electromagnetism_coil'
    | 'thermal_fluid_rig'
    | 'titration_glassware'
    | 'electrolysis_spectrometer'
    | 'microscope_biology'
    | 'circuit_breadboard'
    | 'robotics_mechanical'
    | 'ai_workstation';
  offlineCapable: true;
}

export interface LabGraphPoint {
  x: number;
  y: number;
}

export interface LabSimulationOutput {
  experimentId: string;
  valid: boolean;
  validationError?: string;
  primaryMetricLabel: string;
  primaryMetricValue: number;
  primaryMetricUnit: string;
  secondaryMetrics: Array<{ label: string; value: number | string; unit: string }>;
  graphTitle: string;
  graphXLabel: string;
  graphYLabel: string;
  graphSeries: LabGraphPoint[];
  visualState: {
    /** Normalized 0..1 visual intensity/progress driven directly by scientific equations */
    intensity: number;
    /** Optional liquid/indicator RGB hex for chemistry/biology */
    liquidColorHex?: string;
    /** Optional liquid fill level 0..1 */
    liquidLevel?: number;
    /** Optional oscillation frequency Hz or RPM */
    frequencyHz?: number;
    /** Optional angle in degrees (pendulum, refraction, robotic joint) */
    angleDeg?: number;
    /** Optional active particle effect (bubbles, sparks, rays, heat) */
    effectType?: 'none' | 'bubbles' | 'optical_rays' | 'magnetic_field' | 'current_flow' | 'heat_glow' | 'cellular_pulse';
  };
  equationTrace: string;
  uncertaintyNote: string;
  dataSourceLabel: 'simulated_virtual_laboratory';
}

export interface LabObservationRow {
  id: string;
  recordedAt: string;
  inputs: Record<string, number>;
  primaryValue: number;
  primaryUnit: string;
  note?: string;
}

export interface LabRecordExportPayload {
  experiment: LabExperimentDefinition;
  studentName: string;
  observations: LabObservationRow[];
  latestOutput: LabSimulationOutput;
  assessmentScorePct: number | null;
  generatedAt: string;
}
