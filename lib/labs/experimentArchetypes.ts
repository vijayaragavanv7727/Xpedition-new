/**
 * XPEDITION Phase 7C-R2 Gate 2 — Complete 100-Experiment Interactive Archetype Registry
 *
 * Maps EVERY ONE of the 100 experiments across all 6 departments to its exact
 * scientifically appropriate interactive 3D apparatus rig, camera inspection presets,
 * primary interactive action, and measurement instrumentation.
 */

import type { LabCameraPreset, LabCameraPresetId } from './interactionEngine';

export type InteractiveArchetypeId =
  | 'physics_pendulum'          // phys_01, phys_02
  | 'physics_mechanics_track'   // phys_03..phys_10
  | 'physics_thermal_fluid'     // phys_11..phys_16, eng_07
  | 'physics_optics_wave'       // phys_17..phys_23, eng_15
  | 'physics_em_coil'           // phys_24..phys_25, eng_08, eng_09
  | 'chemistry_glassware'       // chem_01..chem_14, chem_18, chem_20
  | 'chemistry_electro_spectro' // chem_15..chem_17, chem_19
  | 'biology_microscope_assay'  // bio_01..bio_15
  | 'electronics_circuit_bench' // elec_01..elec_15
  | 'engineering_gear_rig'      // eng_01
  | 'engineering_robotics_mech' // eng_02..eng_06, eng_10..eng_14
  | 'ai_computational_bench';   // ai_01..ai_10

export interface ExperimentInteractionSpec {
  archetype: InteractiveArchetypeId;
  primaryActionLabel: string;
  secondaryActionLabel: string;
  interactionInstruction: string;
  cameraPresets: Record<LabCameraPresetId, LabCameraPreset>;
}

const ARCHETYPE_CAMERA_PRESETS: Record<InteractiveArchetypeId, Record<LabCameraPresetId, LabCameraPreset>> = {
  physics_pendulum: {
    overview: { id: 'overview', label: 'Overview', position: [0.25, 1.48, 1.72], target: [0, 1.16, 0] },
    closeup: { id: 'closeup', label: 'Close-Up Bob', position: [0.02, 1.18, 0.88], target: [0, 1.12, 0] },
    scale: { id: 'scale', label: 'Ruler & Protractor', position: [0.16, 1.38, 0.78], target: [0.12, 1.32, 0] },
  },
  physics_mechanics_track: {
    overview: { id: 'overview', label: 'Overview', position: [0.24, 1.48, 1.68], target: [0, 1.06, 0] },
    closeup: { id: 'closeup', label: 'Cart / Spring', position: [0.04, 1.16, 0.84], target: [0, 1.04, 0] },
    scale: { id: 'scale', label: 'Ruler & Force LCD', position: [-0.24, 1.18, 0.82], target: [-0.18, 1.04, 0] },
  },
  physics_thermal_fluid: {
    overview: { id: 'overview', label: 'Overview', position: [0.26, 1.50, 1.66], target: [0, 1.08, 0] },
    closeup: { id: 'closeup', label: 'Vessel & Sample', position: [0.04, 1.16, 0.78], target: [0, 1.05, 0] },
    scale: { id: 'scale', label: 'Digital Sensor', position: [0.34, 1.14, 0.74], target: [0.26, 1.02, 0] },
  },
  physics_optics_wave: {
    overview: { id: 'overview', label: 'Overview', position: [0.18, 1.46, 1.66], target: [0, 1.08, 0] },
    closeup: { id: 'closeup', label: 'Optical Element', position: [0.02, 1.16, 0.76], target: [0, 1.06, 0] },
    scale: { id: 'scale', label: 'Optical Rail & LCD', position: [-0.28, 1.18, 0.78], target: [-0.18, 1.06, 0] },
  },
  physics_em_coil: {
    overview: { id: 'overview', label: 'Overview', position: [0.22, 1.46, 1.62], target: [0, 1.06, 0] },
    closeup: { id: 'closeup', label: 'Coil & Magnet', position: [0.02, 1.15, 0.74], target: [0, 1.04, 0] },
    scale: { id: 'scale', label: 'Galvanometer LCD', position: [0.34, 1.14, 0.74], target: [0.24, 1.02, 0] },
  },
  chemistry_glassware: {
    overview: { id: 'overview', label: 'Overview', position: [0.3, 1.52, 1.65], target: [0, 1.18, 0] },
    closeup: { id: 'closeup', label: 'Flask & Valve', position: [0.08, 1.14, 0.76], target: [0.04, 1.08, 0] },
    scale: { id: 'scale', label: 'Graduated Scale', position: [0.06, 1.44, 0.62], target: [0.04, 1.40, 0] },
  },
  chemistry_electro_spectro: {
    overview: { id: 'overview', label: 'Overview', position: [0.26, 1.48, 1.62], target: [0, 1.06, 0] },
    closeup: { id: 'closeup', label: 'Cell / Cuvette', position: [0.04, 1.14, 0.74], target: [0, 1.04, 0] },
    scale: { id: 'scale', label: 'Analyzer LCD', position: [0.36, 1.14, 0.74], target: [0.26, 1.02, 0] },
  },
  biology_microscope_assay: {
    overview: { id: 'overview', label: 'Overview', position: [0.35, 1.45, 1.45], target: [0, 1.08, 0] },
    closeup: { id: 'closeup', label: 'Stage & Objectives', position: [0.14, 1.16, 0.62], target: [0, 1.04, 0] },
    scale: { id: 'scale', label: 'Focus Knobs', position: [0.46, 1.12, 0.56], target: [0.04, 1.02, 0] },
  },
  electronics_circuit_bench: {
    overview: { id: 'overview', label: 'Overview', position: [0.15, 1.52, 1.48], target: [0, 0.96, 0] },
    closeup: { id: 'closeup', label: 'Breadboard Circuit', position: [0.0, 1.24, 0.68], target: [0, 0.92, 0.04] },
    scale: { id: 'scale', label: 'Meters & Supply', position: [0.22, 1.18, 0.78], target: [0.12, 0.98, -0.06] },
  },
  engineering_gear_rig: {
    overview: { id: 'overview', label: 'Overview', position: [0.25, 1.44, 1.55], target: [0, 1.06, 0] },
    closeup: { id: 'closeup', label: 'Gear Mesh', position: [0.02, 1.14, 0.74], target: [0, 1.06, 0] },
    scale: { id: 'scale', label: 'Torque Gauge', position: [-0.26, 1.18, 0.78], target: [-0.22, 1.05, 0] },
  },
  engineering_robotics_mech: {
    overview: { id: 'overview', label: 'Overview', position: [0.28, 1.48, 1.62], target: [0, 1.10, 0] },
    closeup: { id: 'closeup', label: 'Actuator / Arm', position: [0.04, 1.18, 0.80], target: [0, 1.08, 0] },
    scale: { id: 'scale', label: 'Telemetry LCD', position: [-0.30, 1.16, 0.78], target: [-0.24, 1.04, 0] },
  },
  ai_computational_bench: {
    overview: { id: 'overview', label: 'Overview', position: [0.2, 1.45, 1.52], target: [0, 1.1, 0] },
    closeup: { id: 'closeup', label: 'Workstation Screen', position: [0, 1.22, 0.82], target: [0, 1.16, -0.08] },
    scale: { id: 'scale', label: 'Data & Metrics', position: [0.08, 1.24, 0.74], target: [0, 1.16, -0.08] },
  },
};

export function resolveExperimentArchetype(experimentId: string): InteractiveArchetypeId {
  if (experimentId === 'phys_01' || experimentId === 'phys_02') return 'physics_pendulum';
  if (/^phys_0[3-9]$|^phys_10$/.test(experimentId)) return 'physics_mechanics_track';
  if (/^phys_1[1-6]$/.test(experimentId) || experimentId === 'eng_07') return 'physics_thermal_fluid';
  if (/^phys_1[7-9]$|^phys_2[0-3]$/.test(experimentId) || experimentId === 'eng_15') return 'physics_optics_wave';
  if (experimentId === 'phys_24' || experimentId === 'phys_25' || experimentId === 'eng_08' || experimentId === 'eng_09') {
    return 'physics_em_coil';
  }
  if (experimentId === 'chem_15' || experimentId === 'chem_16' || experimentId === 'chem_17' || experimentId === 'chem_19') {
    return 'chemistry_electro_spectro';
  }
  if (experimentId.startsWith('chem_')) return 'chemistry_glassware';
  if (experimentId.startsWith('bio_')) return 'biology_microscope_assay';
  if (experimentId.startsWith('elec_')) return 'electronics_circuit_bench';
  if (experimentId === 'eng_01') return 'engineering_gear_rig';
  if (experimentId.startsWith('eng_')) return 'engineering_robotics_mech';
  if (experimentId.startsWith('ai_')) return 'ai_computational_bench';
  return 'physics_mechanics_track';
}

export function getExperimentInteractionSpec(experimentId: string): ExperimentInteractionSpec {
  const archetype = resolveExperimentArchetype(experimentId);
  const cameraPresets = ARCHETYPE_CAMERA_PRESETS[archetype];

  switch (archetype) {
    case 'physics_pendulum':
      return {
        archetype,
        primaryActionLabel: 'Release / Hold Bob',
        secondaryActionLabel: 'Start / Stop Stopwatch',
        interactionInstruction: 'Drag the brass bob to set angle, release to oscillate, and time cycles with the stopwatch.',
        cameraPresets,
      };
    case 'physics_mechanics_track':
      return {
        archetype,
        primaryActionLabel: 'Launch / Release Trial',
        secondaryActionLabel: 'Start / Stop Timer',
        interactionInstruction: 'Drag the mass/cart on the track or click Launch Trial to observe motion and measure with the 3D ruler & sensor.',
        cameraPresets,
      };
    case 'physics_thermal_fluid':
      return {
        archetype,
        primaryActionLabel: 'Engage Sample / Valve',
        secondaryActionLabel: 'Toggle Heater / Flow',
        interactionInstruction: 'Drag the sample/probe into the vessel or toggle the heater/flow valve and read the digital sensor LCD.',
        cameraPresets,
      };
    case 'physics_optics_wave':
      return {
        archetype,
        primaryActionLabel: 'Toggle Laser / Source',
        secondaryActionLabel: 'Slide Optical Carriage',
        interactionInstruction: 'Drag the optical carriage along the graduated rail and toggle the laser source to measure angles & focal distances.',
        cameraPresets,
      };
    case 'physics_em_coil':
      return {
        archetype,
        primaryActionLabel: 'Move Magnet / Energize Coil',
        secondaryActionLabel: 'Toggle Flux Sweep',
        interactionInstruction: 'Drag the magnet/probe through the copper solenoid coil or toggle excitation to read induced EMF / magnetic flux.',
        cameraPresets,
      };
    case 'chemistry_glassware':
      return {
        archetype,
        primaryActionLabel: 'Position Flask Under Burette',
        secondaryActionLabel: 'Add Drop / Open Valve',
        interactionInstruction: 'Drag the glassware onto the glowing snap target, open the stopcock/reagent control, and observe pH/colour changes.',
        cameraPresets,
      };
    case 'chemistry_electro_spectro':
      return {
        archetype,
        primaryActionLabel: 'Insert Cuvette / Electrode',
        secondaryActionLabel: 'Energize Cell / Beam',
        interactionInstruction: 'Snap the cuvette or electrode into the cell holder, activate the source, and read the digital analyzer LCD.',
        cameraPresets,
      };
    case 'biology_microscope_assay':
      return {
        archetype,
        primaryActionLabel: 'Place Slide on Stage',
        secondaryActionLabel: 'Rotate Objective Turret',
        interactionInstruction: 'Drag or snap the specimen slide onto the stage, rotate objective lenses, and adjust Coarse/Fine focus & Stage X/Y.',
        cameraPresets,
      };
    case 'electronics_circuit_bench':
      return {
        archetype,
        primaryActionLabel: 'Connect Circuit Wire',
        secondaryActionLabel: 'Flip Power Switch ON/OFF',
        interactionInstruction: 'Click the amber jumper terminal to complete the circuit, flip the toggle switch ON, and read the 3D Multimeter LCD.',
        cameraPresets,
      };
    case 'engineering_gear_rig':
      return {
        archetype,
        primaryActionLabel: 'Mount Driven Gear',
        secondaryActionLabel: 'Start / Stop Drive Motor',
        interactionInstruction: 'Click the driven gear to mount onto the output shaft, run the drive motor, and read torque & RPM on the digital gauge.',
        cameraPresets,
      };
    case 'engineering_robotics_mech':
      return {
        archetype,
        primaryActionLabel: 'Run Actuator / Cycle',
        secondaryActionLabel: 'Apply / Release Load',
        interactionInstruction: 'Activate the mechanical/robotic actuator or adjust joint/load parameters and monitor live telemetry on the 3D gauge.',
        cameraPresets,
      };
    case 'ai_computational_bench':
      return {
        archetype,
        primaryActionLabel: 'Run Training / Algorithm Step',
        secondaryActionLabel: 'Add Sample / Perturb Input',
        interactionInstruction: 'Use the interactive computational canvas to modify dataset/parameters, run algorithm steps, and inspect live metrics.',
        cameraPresets,
      };
  }
}
