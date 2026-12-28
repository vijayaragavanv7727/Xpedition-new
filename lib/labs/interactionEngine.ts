/**
 * XPEDITION Phase 7C-R2 — Universal 3D Laboratory Interaction Engine
 *
 * Provides deterministic, conflict-free pointer/touch interaction primitives
 * shared across all 3D Virtual Laboratory experiments:
 *   - Snap-point distance solver with magnetic snap radius
 *   - Benchtop collision & boundary clamping (no floating/clipping apparatus)
 *   - Undo / Reset history stack for interactive state
 *   - Camera inspection presets (Overview, Close-Up Inspect, Scale/Meter View)
 *   - Contextual interaction prompts & accessible alternative descriptors
 */

export type LabCameraPresetId = 'overview' | 'closeup' | 'scale';

export interface LabCameraPreset {
  id: LabCameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export interface SnapPoint3D {
  id: string;
  label: string;
  position: [number, number, number];
  radius: number;
}

export interface BenchBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  benchY: number;
}

export const DEFAULT_BENCH_BOUNDS: BenchBounds = {
  minX: -0.96,
  maxX: 0.96,
  minZ: -0.38,
  maxZ: 0.38,
  benchY: 0.86,
};

/**
 * Clamps a dragged 3D object's position strictly onto the laboratory benchtop
 * so apparatus never clips through walls or falls off the table.
 */
export function clampToBench(
  x: number,
  z: number,
  bounds: BenchBounds = DEFAULT_BENCH_BOUNDS
): [number, number, number] {
  const cx = Math.max(bounds.minX, Math.min(bounds.maxX, x));
  const cz = Math.max(bounds.minZ, Math.min(bounds.maxZ, z));
  return [Number(cx.toFixed(4)), bounds.benchY, Number(cz.toFixed(4))];
}

/**
 * Evaluates whether a dragged object is within magnetic snap range of any
 * valid SnapPoint3D. Returns the matched snap point or null.
 */
export function resolveSnapPoint(
  pos: [number, number, number],
  snapPoints: SnapPoint3D[]
): SnapPoint3D | null {
  let best: SnapPoint3D | null = null;
  let bestDist = Infinity;
  for (const sp of snapPoints) {
    const dx = pos[0] - sp.position[0];
    const dz = pos[2] - sp.position[2];
    const d = Math.hypot(dx, dz);
    if (d <= sp.radius && d < bestDist) {
      bestDist = d;
      best = sp;
    }
  }
  return best;
}

/**
 * Camera inspection presets tailored per reference experiment so instrument
 * markings (rulers, protractors, burette graduations, LCDs) are always readable
 * on both desktop and mobile viewports.
 */
export function getCameraPresetsForExperiment(experimentId: string): Record<LabCameraPresetId, LabCameraPreset> {
  switch (experimentId) {
    case 'phys_01':
      return {
        overview: { id: 'overview', label: 'Overview', position: [0.25, 1.48, 1.72], target: [0, 1.16, 0] },
        closeup: { id: 'closeup', label: 'Close-Up Bob', position: [0.02, 1.18, 0.88], target: [0, 1.12, 0] },
        scale: { id: 'scale', label: 'Ruler & Protractor', position: [0.16, 1.38, 0.78], target: [0.12, 1.32, 0] },
      };
    case 'chem_01':
      return {
        overview: { id: 'overview', label: 'Overview', position: [0.3, 1.52, 1.65], target: [0, 1.18, 0] },
        closeup: { id: 'closeup', label: 'Flask & Stopcock', position: [0.08, 1.14, 0.76], target: [0.04, 1.08, 0] },
        scale: { id: 'scale', label: 'Burette Scale', position: [0.06, 1.44, 0.62], target: [0.04, 1.40, 0] },
      };
    case 'bio_01':
      return {
        overview: { id: 'overview', label: 'Overview', position: [0.35, 1.45, 1.45], target: [0, 1.08, 0] },
        closeup: { id: 'closeup', label: 'Stage & Objectives', position: [0.14, 1.16, 0.62], target: [0, 1.04, 0] },
        scale: { id: 'scale', label: 'Focus Knobs', position: [0.46, 1.12, 0.56], target: [0.04, 1.02, 0] },
      };
    case 'elec_01':
      return {
        overview: { id: 'overview', label: 'Overview', position: [0.15, 1.52, 1.48], target: [0, 0.96, 0] },
        closeup: { id: 'closeup', label: 'Breadboard Circuit', position: [0.0, 1.24, 0.68], target: [0, 0.92, 0.04] },
        scale: { id: 'scale', label: 'Meters & Supply', position: [0.22, 1.18, 0.78], target: [0.12, 0.98, -0.06] },
      };
    case 'eng_01':
      return {
        overview: { id: 'overview', label: 'Overview', position: [0.25, 1.44, 1.55], target: [0, 1.06, 0] },
        closeup: { id: 'closeup', label: 'Gear Mesh', position: [0.02, 1.14, 0.74], target: [0, 1.06, 0] },
        scale: { id: 'scale', label: 'Torque Gauge', position: [-0.26, 1.18, 0.78], target: [-0.22, 1.05, 0] },
      };
    case 'ai_01':
      return {
        overview: { id: 'overview', label: 'Overview', position: [0.2, 1.45, 1.52], target: [0, 1.1, 0] },
        closeup: { id: 'closeup', label: 'Workstation Screen', position: [0, 1.22, 0.82], target: [0, 1.16, -0.08] },
        scale: { id: 'scale', label: 'Data & Metrics', position: [0.08, 1.24, 0.74], target: [0, 1.16, -0.08] },
      };
    default:
      return {
        overview: { id: 'overview', label: 'Overview', position: [0.35, 1.55, 1.75], target: [0, 1.05, 0] },
        closeup: { id: 'closeup', label: 'Close-Up', position: [0.12, 1.22, 0.85], target: [0, 1.02, 0] },
        scale: { id: 'scale', label: 'Inspect Scale', position: [0.28, 1.26, 0.78], target: [0, 1.04, 0] },
      };
  }
}

export const REFERENCE_EXPERIMENT_IDS = new Set([
  'phys_01',
  'chem_01',
  'bio_01',
  'elec_01',
  'eng_01',
  'ai_01',
]);

export function isReferenceInteractiveExperiment(experimentId: string): boolean {
  return REFERENCE_EXPERIMENT_IDS.has(experimentId);
}

/**
 * Shared interactive runtime state passed between LabWorkspace and the
 * 6 interactive 3D department reference scenes.
 */
export interface InteractiveLabState {
  // Physics (Simple Pendulum)
  pendulumReleased: boolean;
  pendulumManualAngleDeg: number;
  stopwatchRunning: boolean;
  stopwatchElapsedSec: number;
  oscillationCount: number;

  // Chemistry (Acid-Base Titration)
  flaskSnapped: boolean;
  flaskPos: [number, number, number];
  stopcockState: 'closed' | 'drop' | 'stream';

  // Biology (Compound Microscope)
  slideSnapped: boolean;
  slidePos: [number, number, number];
  specimenId: 'onion' | 'cheek' | 'chloroplast';
  stageX: number; // -1..1
  stageY: number; // -1..1
  coarseFocus: number; // 0..100 (optimal ~52)

  // Electronics (Ohm's Law)
  switchClosed: boolean;
  wiresConnected: {
    powerToSwitch: boolean;
    switchToResistor: boolean;
    resistorToMeter: boolean;
    meterToGround: boolean;
  };

  // Engineering (Gear Ratio)
  drivenGearMounted: boolean;
  drivenGearPos: [number, number, number];
  motorRunning: boolean;

  // AI & CS (Linear Regression)
  datasetPoints: Array<{ x: number; y: number }>;
}

export function createInitialInteractiveLabState(): InteractiveLabState {
  return {
    pendulumReleased: false,
    pendulumManualAngleDeg: 14,
    stopwatchRunning: false,
    stopwatchElapsedSec: 0,
    oscillationCount: 0,

    flaskSnapped: false,
    flaskPos: [-0.36, 0.86, 0.14],
    stopcockState: 'closed',

    slideSnapped: false,
    slidePos: [-0.34, 0.86, 0.12],
    specimenId: 'onion',
    stageX: 0,
    stageY: 0,
    coarseFocus: 48,

    switchClosed: false,
    wiresConnected: {
      powerToSwitch: true,
      switchToResistor: true,
      resistorToMeter: false,
      meterToGround: true,
    },

    drivenGearMounted: true,
    drivenGearPos: [0.16, 1.06, 0],
    motorRunning: true,

    datasetPoints: [
      { x: 1, y: 2.9 },
      { x: 2, y: 5.2 },
      { x: 3, y: 6.8 },
      { x: 4, y: 9.1 },
      { x: 5, y: 11.2 },
      { x: 6, y: 12.8 },
    ],
  };
}

/**
 * Deterministic OLS calculation for interactive AI Linear Regression dataset.
 */
export function computeLinearRegressionMetrics(
  points: Array<{ x: number; y: number }>,
  slopeM: number,
  interceptB: number
): { mse: number; rmse: number; r2: number; optimalM: number; optimalB: number } {
  if (!points.length) return { mse: 0, rmse: 0, r2: 1, optimalM: 1, optimalB: 0 };
  const n = points.length;
  const meanX = points.reduce((s, p) => s + p.x, 0) / n;
  const meanY = points.reduce((s, p) => s + p.y, 0) / n;
  let num = 0;
  let den = 0;
  let ssRes = 0;
  let ssTot = 0;
  for (const p of points) {
    num += (p.x - meanX) * (p.y - meanY);
    den += (p.x - meanX) ** 2;
    const pred = slopeM * p.x + interceptB;
    ssRes += (p.y - pred) ** 2;
    ssTot += (p.y - meanY) ** 2;
  }
  const mse = ssRes / n;
  const rmse = Math.sqrt(mse);
  const r2 = ssTot > 1e-6 ? Math.max(-2, 1 - ssRes / ssTot) : 1;
  const optimalM = den > 1e-6 ? num / den : slopeM;
  const optimalB = meanY - optimalM * meanX;
  return {
    mse: Number(mse.toFixed(4)),
    rmse: Number(rmse.toFixed(4)),
    r2: Number(r2.toFixed(4)),
    optimalM: Number(optimalM.toFixed(3)),
    optimalB: Number(optimalB.toFixed(3)),
  };
}
