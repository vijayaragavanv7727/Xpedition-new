/**
 * XPEDITION Phase 7C.3 — Reusable Scientific Instrument Registry (60+ Instruments)
 *
 * Every instrument defines accurate real-world metric dimensions (AR/VR ready),
 * reusable GLB model key, interaction points, measurement units, and valid ranges.
 */

import type { LabDepartmentId, LabDepartmentMeta, ScientificInstrumentDef } from './types';

export const LAB_DEPARTMENTS: readonly LabDepartmentMeta[] = Object.freeze([
  {
    id: 'physics',
    name: 'Physics Laboratory',
    shortName: 'Physics',
    description: 'Mechanics, optics, waves, thermodynamics, fluids, and electromagnetism.',
    accentHex: '#0284C7',
    wallTintHex: '#F3F6FA',
    benchSurfaceHex: '#2C3440',
    safetyBanner: 'Secure optical lasers at eye-safe angles and inspect high-voltage coils before energizing.',
    experimentCount: 25,
  },
  {
    id: 'chemistry',
    name: 'Chemistry Laboratory',
    shortName: 'Chemistry',
    description: 'Titration, pH, kinetics, equilibrium, electrochemistry, calorimetry, and spectroscopy.',
    accentHex: '#0D9488',
    wallTintHex: '#F2F8F7',
    benchSurfaceHex: '#2A3336',
    safetyBanner: 'Wear safety goggles, handle acids/bases with burettes, and keep volatile solvents away from heat.',
    experimentCount: 20,
  },
  {
    id: 'biology',
    name: 'Biology Laboratory',
    shortName: 'Biology',
    description: 'Microscopy, cell biology, osmosis, photosynthesis, enzymes, genetics, and physiology.',
    accentHex: '#15803D',
    wallTintHex: '#F3F8F4',
    benchSurfaceHex: '#2F3834',
    safetyBanner: 'Focus compound microscope coarse knob slowly to protect slides; maintain sterile culture handling.',
    experimentCount: 15,
  },
  {
    id: 'electronics',
    name: 'Electronics Laboratory',
    shortName: 'Electronics',
    description: 'DC/AC circuits, Kirchhoff laws, RC/RL/RLC transients, diodes, transistors, and digital logic.',
    accentHex: '#D97706',
    wallTintHex: '#F7F6F2',
    benchSurfaceHex: '#2E323B',
    safetyBanner: 'Verify current limits on DC power supply before connecting LEDs, diodes, or microcontrollers.',
    experimentCount: 15,
  },
  {
    id: 'engineering',
    name: 'Engineering & Robotics Laboratory',
    shortName: 'Engineering',
    description: 'Mechanisms, structures, hydraulics, pumps, turbines, motors, robotics, and PID control.',
    accentHex: '#4F46E5',
    wallTintHex: '#F4F5F9',
    benchSurfaceHex: '#313540',
    safetyBanner: 'Stay clear of robotic arm workspace envelope and verify emergency stop before actuator tests.',
    experimentCount: 15,
  },
  {
    id: 'ai_cs',
    name: 'AI & Computer Science Laboratory',
    shortName: 'AI & CS',
    description: 'Interactive 3D computing workstations for ML models, optimization, neural nets, and algorithms.',
    accentHex: '#7C3AED',
    wallTintHex: '#F5F4FA',
    benchSurfaceHex: '#272A36',
    safetyBanner: 'Inspect train/validation splits and convergence rates; avoid interpreting training fit as generalization.',
    experimentCount: 10,
  },
]);

function inst(
  id: string,
  name: string,
  department: LabDepartmentId,
  glbModelKey: string,
  dims: [number, number, number],
  description: string,
  unit?: string,
  range?: [number, number]
): ScientificInstrumentDef {
  return {
    id,
    name,
    department,
    glbModelKey,
    dimensionsMeters: dims,
    measurementUnit: unit,
    measurementRange: range,
    accuracy: unit ? '±1% simulated instrument resolution' : undefined,
    interactionPoints: [
      {
        id: `${id}_primary`,
        label: `Adjust ${name}`,
        kind: unit ? 'readout' : 'knob',
        localPositionMeters: [0, dims[1] * 0.6, dims[2] * 0.3],
        unit,
        min: range?.[0],
        max: range?.[1],
      },
    ],
    description,
  };
}

export const SCIENTIFIC_INSTRUMENTS: readonly ScientificInstrumentDef[] = Object.freeze([
  // Chemistry (14)
  inst('chem_beaker', 'Borosilicate Beaker (250 mL)', 'chemistry', 'lab_beaker', [0.075, 0.095, 0.075], 'Graduated borosilicate glass beaker for mixing and heating.', 'mL', [0, 250]),
  inst('chem_test_tube', 'Test Tube & Rack', 'chemistry', 'lab_beaker', [0.02, 0.15, 0.02], 'Borosilicate test tubes for qualitative indicator & kinetic reactions.', 'mL', [0, 25]),
  inst('chem_burette', 'Precision Burette (50 mL)', 'chemistry', 'lab_burette_stand', [0.025, 0.72, 0.025], 'Graduated titration burette with stopcock valve.', 'mL', [0, 50]),
  inst('chem_pipette', 'Volumetric Pipette (25 mL)', 'chemistry', 'lab_beaker', [0.015, 0.32, 0.015], 'High-accuracy liquid transfer pipette.', 'mL', [0, 25]),
  inst('chem_conical_flask', 'Erlenmeyer Conical Flask (250 mL)', 'chemistry', 'lab_flask', [0.085, 0.14, 0.085], 'Conical titration flask minimizing splash during swirling.', 'mL', [0, 250]),
  inst('chem_volumetric_flask', 'Volumetric Flask (500 mL)', 'chemistry', 'lab_flask', [0.10, 0.24, 0.10], 'Calibrated standard solution preparation flask.', 'mL', [0, 500]),
  inst('chem_measuring_cylinder', 'Graduated Cylinder (100 mL)', 'chemistry', 'lab_beaker', [0.035, 0.25, 0.035], 'Vertical graduated cylinder for volume measurement.', 'mL', [0, 100]),
  inst('chem_retort_stand', 'Stainless Retort Stand & Clamp', 'chemistry', 'lab_burette_stand', [0.18, 0.65, 0.14], 'Heavy base laboratory stand supporting burettes and condensers.'),
  inst('chem_balance', 'Analytical Electronic Balance', 'chemistry', 'lab_meter', [0.22, 0.09, 0.28], 'Digital precision mass scale.', 'g', [0, 500]),
  inst('chem_ph_meter', 'Digital pH Meter & Glass Electrode', 'chemistry', 'lab_meter', [0.16, 0.07, 0.18], 'Calibrated glass-electrode pH measurement console.', 'pH', [0, 14]),
  inst('chem_magnetic_stirrer', 'Magnetic Stirrer & Hot Plate', 'chemistry', 'lab_meter', [0.18, 0.08, 0.20], 'Variable-RPM magnetic stirrer with thermal plate.', '°C', [20, 150]),
  inst('chem_electrolysis_cell', 'Hoffmann Electrolysis Apparatus', 'chemistry', 'lab_burette_stand', [0.24, 0.42, 0.14], 'Dual-electrode electrolytic cell for gas collection.', 'A', [0, 5]),
  inst('chem_spectrophotometer', 'UV-Vis Spectrophotometer', 'chemistry', 'lab_oscilloscope', [0.32, 0.18, 0.28], 'Optical absorbance analyzer for Beer-Lambert measurements.', 'AU', [0, 2.5]),
  inst('chem_calorimeter', 'Insulated Coffee-Cup Calorimeter', 'chemistry', 'lab_beaker', [0.12, 0.18, 0.12], 'Thermal-insulated reaction calorimeter with thermometer.', '°C', [0, 100]),

  // Physics (14)
  inst('phys_optical_bench', 'Graduated Optical Bench (1.5 m)', 'physics', 'lab_optics_bench', [1.20, 0.18, 0.14], 'Precision rail for lens, mirror, and screen alignment.', 'cm', [0, 150]),
  inst('phys_convex_lens', 'Biconvex Optical Lens', 'physics', 'lab_optics_bench', [0.08, 0.14, 0.03], 'Crown glass converging lens on sliding mount.', 'cm', [5, 50]),
  inst('phys_concave_mirror', 'Spherical Concave Mirror', 'physics', 'lab_optics_bench', [0.09, 0.14, 0.03], 'Front-surface reflecting spherical mirror.', 'cm', [5, 50]),
  inst('phys_prism', 'Equilateral Glass Prism', 'physics', 'lab_optics_bench', [0.06, 0.06, 0.06], 'Refractive glass prism for Snell law and spectral dispersion.', 'deg', [0, 90]),
  inst('phys_pendulum', 'Precision Pendulum Assembly', 'physics', 'lab_pendulum_rig', [0.28, 0.72, 0.20], 'Low-friction pivot pendulum with adjustable length and brass bob.', 's', [0.2, 6]),
  inst('phys_spring_rig', 'Helical Spring & Slotted Masses', 'physics', 'lab_pendulum_rig', [0.20, 0.55, 0.18], 'Calibrated Hooke law spring with millimeter scale.', 'N/m', [5, 200]),
  inst('phys_force_meter', 'Digital Dynamometer / Force Sensor', 'physics', 'lab_meter', [0.06, 0.18, 0.04], 'Real-time tension and compression force transducer.', 'N', [0, 100]),
  inst('phys_motion_track', 'Low-Friction Dynamics Track', 'physics', 'lab_optics_bench', [1.10, 0.12, 0.12], 'Aluminum air/dynamics track with photogates.', 'm/s', [0, 30]),
  inst('phys_magnet', 'Alnico Bar Magnet', 'physics', 'lab_coil_rig', [0.12, 0.025, 0.025], 'Permanent dipole bar magnet for Faraday induction.', 'T', [0.01, 1.5]),
  inst('phys_coil', 'Copper Solenoid Induction Coil', 'physics', 'lab_coil_rig', [0.14, 0.14, 0.18], 'Multi-turn enameled copper solenoid.', 'turns', [10, 2000]),
  inst('phys_galvanometer', 'Center-Zero Galvanometer', 'physics', 'lab_meter', [0.14, 0.14, 0.10], 'Sensitive analog/digital induced-current meter.', 'mV', [-500, 500]),
  inst('phys_thermometer', 'Digital Platinum Thermometer', 'physics', 'lab_meter', [0.03, 0.22, 0.03], 'High-accuracy temperature probe.', '°C', [-20, 200]),
  inst('phys_wave_rig', 'String & Slit Wave Apparatus', 'physics', 'lab_optics_bench', [0.90, 0.22, 0.16], 'Standing wave vibrator and double-slit interferometer.', 'Hz', [1, 1000]),
  inst('phys_fluid_tank', 'Graduated Fluid & Venturi Rig', 'physics', 'lab_beaker', [0.35, 0.28, 0.22], 'Clear acrylic tank and Venturi tube for buoyancy and Bernoulli tests.', 'kPa', [0, 300]),

  // Biology (10)
  inst('bio_microscope', 'Compound Binocular Microscope', 'biology', 'lab_microscope', [0.22, 0.38, 0.26], '4x/10x/40x/100x compound optical microscope with fine focus.', 'x', [40, 1000]),
  inst('bio_slide', 'Prepared Glass Microscope Slide', 'biology', 'lab_microscope', [0.075, 0.002, 0.025], 'Optical glass slide with coverslip for cellular specimens.'),
  inst('bio_petri_dish', 'Sterile Petri Dish (90 mm)', 'biology', 'lab_beaker', [0.09, 0.015, 0.09], 'Transparent culture dish for osmosis and diffusion assays.'),
  inst('bio_pipette', 'Micropipette (10–1000 µL)', 'biology', 'lab_beaker', [0.02, 0.24, 0.02], 'Adjustable precision biological micropipette.', 'µL', [10, 1000]),
  inst('bio_centrifuge', 'Benchtop Microcentrifuge', 'biology', 'lab_meter', [0.24, 0.18, 0.26], 'High-speed rotor centrifuge.', 'RPM', [500, 12000]),
  inst('bio_specimen_jar', 'Aquatic Specimen Chamber', 'biology', 'lab_beaker', [0.14, 0.20, 0.14], 'Controlled light/CO2 chamber for Elodea photosynthesis.', 'bubbles/min', [0, 120]),
  inst('bio_incubator', 'Temperature-Controlled Water Bath', 'biology', 'lab_meter', [0.28, 0.22, 0.26], 'Precision thermal incubator for enzyme kinetics.', '°C', [5, 80]),
  inst('bio_heart_model', 'Anatomical 4-Chamber Heart Model', 'biology', 'lab_microscope', [0.18, 0.24, 0.16], 'Interactive systemic and pulmonary circulation model.', 'BPM', [40, 180]),
  inst('bio_cell_model', 'Eukaryotic Cell Cross-Section', 'biology', 'lab_microscope', [0.22, 0.18, 0.22], 'Organelle-labeled plant and animal cell reference.'),
  inst('bio_dna_model', 'Double-Helix DNA Molecular Model', 'biology', 'lab_microscope', [0.16, 0.38, 0.16], 'Base-pair complementary A-T / G-C helical structure.'),

  // Electronics (14)
  inst('elec_breadboard', '830-Point Solderless Breadboard', 'electronics', 'lab_breadboard', [0.17, 0.015, 0.065], 'Prototyping board with power rails and tie-points.'),
  inst('elec_resistor', 'Precision Metal-Film Resistor', 'electronics', 'lab_breadboard', [0.012, 0.004, 0.004], 'Color-coded axial resistor.', 'Ω', [10, 100000]),
  inst('elec_capacitor', 'Electrolytic / Film Capacitor', 'electronics', 'lab_breadboard', [0.01, 0.02, 0.01], 'Energy storage capacitor for RC/RLC circuits.', 'µF', [1, 4700]),
  inst('elec_inductor', 'Toroidal / Axial Inductor', 'electronics', 'lab_coil_rig', [0.02, 0.02, 0.02], 'Magnetic-flux inductor for RL/RLC resonance.', 'mH', [1, 500]),
  inst('elec_diode', 'Silicon PN-Junction Diode (1N4007)', 'electronics', 'lab_breadboard', [0.01, 0.004, 0.004], 'Unidirectional semiconductor diode (~0.7V knee).', 'V', [-20, 20]),
  inst('elec_led', 'High-Efficiency Indicator LED', 'electronics', 'lab_breadboard', [0.005, 0.012, 0.005], 'Light-emitting diode with forward current indicator.', 'mA', [0, 30]),
  inst('elec_transistor', 'NPN BJT Transistor (2N2222)', 'electronics', 'lab_breadboard', [0.006, 0.015, 0.005], 'Switching and amplification bipolar junction transistor.'),
  inst('elec_logic_ic', '74HC Digital Logic Gate IC', 'electronics', 'lab_breadboard', [0.02, 0.006, 0.008], 'TTL/CMOS AND, OR, NOT, NAND, XOR, and Flip-Flop IC.'),
  inst('elec_multimeter', 'True-RMS Digital Multimeter', 'electronics', 'lab_meter', [0.10, 0.04, 0.18], 'Measures DC/AC voltage, current, and resistance.', 'V', [0, 100]),
  inst('elec_oscilloscope', 'Dual-Channel Digital Oscilloscope', 'electronics', 'lab_oscilloscope', [0.32, 0.18, 0.16], 'Real-time time-domain waveform display.', 'Hz', [1, 100000]),
  inst('elec_func_gen', 'DDS Function Generator', 'electronics', 'lab_oscilloscope', [0.26, 0.12, 0.22], 'Generates sine, square, and triangle excitation waveforms.', 'Hz', [1, 100000]),
  inst('elec_power_supply', 'Benchtop Variable DC Power Supply', 'electronics', 'lab_meter', [0.22, 0.14, 0.24], 'Current-limited 0–30V regulated DC source.', 'V', [0, 30]),
  inst('elec_sensor', 'Analog Temperature / Light Sensor', 'electronics', 'lab_breadboard', [0.02, 0.015, 0.01], 'Environmental transducer for ADC interfacing.'),
  inst('elec_mcu', 'Microcontroller Development Board', 'electronics', 'lab_breadboard', [0.07, 0.015, 0.055], 'Digital I/O, PWM, and ADC microcontroller module.'),

  // Engineering & Robotics (12)
  inst('eng_robot_arm', '6-DOF Articulated Robotic Arm', 'engineering', 'lab_robot_arm', [0.45, 0.65, 0.45], 'Multi-joint kinematic manipulator with end-effector.', 'deg', [-180, 180]),
  inst('eng_dc_motor', 'Brushed DC Motor & Dynamometer', 'engineering', 'lab_coil_rig', [0.16, 0.14, 0.22], 'Torque-speed electromechanical test rig.', 'RPM', [0, 4000]),
  inst('eng_gears', 'Spur Gear Train Assembly', 'engineering', 'lab_robot_arm', [0.28, 0.18, 0.14], 'Interchangeable driver/driven gear ratios.', 'ratio', [0.2, 10]),
  inst('eng_pulley', 'Compound Pulley & Load Rig', 'engineering', 'lab_pendulum_rig', [0.22, 0.60, 0.16], 'Multi-sheave mechanical advantage test frame.', 'N', [0, 500]),
  inst('eng_hydraulic', 'Hydraulic Press Cylinder Rig', 'engineering', 'lab_burette_stand', [0.30, 0.48, 0.24], 'Pascal law dual-piston hydraulic force multiplier.', 'kN', [0, 200]),
  inst('eng_pump', 'Centrifugal Pump & Flow Loop', 'engineering', 'lab_beaker', [0.36, 0.26, 0.26], 'Variable-speed pump measuring head vs flow rate.', 'L/min', [0, 120]),
  inst('eng_turbine', 'Hydro/Wind Micro-Turbine Rig', 'engineering', 'lab_coil_rig', [0.30, 0.34, 0.24], 'Fluid-to-electrical power conversion bench.', 'W', [0, 500]),
  inst('eng_conveyor', 'Automated Belt Conveyor & Sensor', 'engineering', 'lab_optics_bench', [0.95, 0.24, 0.26], 'Variable-speed motorized belt with photoelectric counter.', 'm/s', [0, 2]),
  inst('eng_beam_rig', 'Cantilever & Stress-Strain Test Rig', 'engineering', 'lab_optics_bench', [0.60, 0.30, 0.20], 'Structural deflection and tensile stress testing frame.', 'mm', [0, 50]),
  inst('eng_truss', 'Planar Steel Truss Model', 'engineering', 'lab_optics_bench', [0.65, 0.32, 0.14], 'Pin-jointed truss with load cells.', 'kN', [0, 50]),
  inst('eng_pid_panel', 'Industrial PID Control Console', 'engineering', 'lab_oscilloscope', [0.34, 0.22, 0.20], 'Real-time Kp/Ki/Kd step-response controller.'),
  inst('eng_solar_panel', 'Photovoltaic Solar Array & Load', 'engineering', 'lab_optics_bench', [0.42, 0.30, 0.22], 'Tilted PV module with irradiance & IV-curve meter.', 'W', [0, 300]),

  // AI & Computer Science (6)
  inst('ai_workstation', 'Interactive AI Compute Workstation', 'ai_cs', 'lab_workstation', [0.68, 0.52, 0.42], 'Dual-display 3D laboratory workstation for ML & algorithms.'),
  inst('ai_nn_board', '3D Neural Layer Activation Display', 'ai_cs', 'lab_workstation', [0.58, 0.40, 0.14], 'Interactive weight, bias, and gradient propagation visualizer.'),
  inst('ai_data_console', 'Data Processing & Feature Console', 'ai_cs', 'lab_workstation', [0.48, 0.34, 0.32], 'Dataset scatter, clustering, and decision boundary terminal.'),
  inst('ai_algo_board', 'Algorithm Complexity & Trace Board', 'ai_cs', 'lab_workstation', [0.62, 0.42, 0.12], 'Step-by-step sorting and graph pathfinding visualizer.'),
  inst('ai_sensor_hub', 'Virtual IoT Telemetry Sensor Hub', 'ai_cs', 'lab_meter', [0.22, 0.12, 0.18], 'Simulated multi-channel telemetry feed.'),
  inst('ai_training_display', 'Loss Landscape & Gradient Monitor', 'ai_cs', 'lab_oscilloscope', [0.40, 0.26, 0.16], 'Real-time training loss, learning rate, and convergence monitor.'),
]);

export function getInstrumentById(id: string): ScientificInstrumentDef | undefined {
  return SCIENTIFIC_INSTRUMENTS.find((i) => i.id === id);
}

export function getDepartmentMeta(id: LabDepartmentId): LabDepartmentMeta {
  return LAB_DEPARTMENTS.find((d) => d.id === id) || LAB_DEPARTMENTS[0];
}
