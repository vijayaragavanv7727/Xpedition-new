/**
 * XPEDITION Phase 7C.8 — Engineering Digital Twins Engine (6 Virtual Systems)
 *
 * Initial Simulated Digital Twins:
 *   1. Electrical Generator (Hydro/Electromagnetic Power Station)
 *   2. Water Distribution System (Pumped Pressurized Pipe Network)
 *   3. Robotic Manufacturing Cell (6-DOF Arm + Pick-and-Place Throughput)
 *   4. Solar Power System (PV Array + Inverter + Battery Storage)
 *   5. Greenhouse Environmental System (Light + CO2 + Thermal + Humidity Control)
 *   6. Automated Conveyor System (Motorized Belt + Photoelectric Sorting)
 *
 * STRICT TRANSPARENCY DISCLOSURE:
 * All systems below are explicitly labeled `simulationKind: 'simulated_digital_twin'`
 * (virtual engineering system models driven by deterministic physics equations, NOT
 * connected to physical IoT hardware). Optional `ExternalTelemetryAdapter` is defined
 * for future real-world sensor integration.
 */

export type DigitalTwinId =
  | 'twin_electrical_generator'
  | 'twin_water_distribution'
  | 'twin_robotic_cell'
  | 'twin_solar_power'
  | 'twin_greenhouse'
  | 'twin_conveyor';

export type TwinFaultId =
  | 'none'
  | 'overheating'
  | 'sensor_drift'
  | 'mechanical_load_spike'
  | 'pipe_leak_or_drop'
  | 'voltage_sag';

export interface TwinParameterDef {
  key: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
}

export interface DigitalTwinDefinition {
  id: DigitalTwinId;
  title: string;
  department: 'physics' | 'engineering' | 'biology' | 'electronics';
  linkedConceptSlug: string;
  linkedWorldMappingId?: string;
  description: string;
  parameters: TwinParameterDef[];
  supportedFaults: TwinFaultId[];
  simulationDisclosure: string;
}

export interface TwinSensorReading {
  sensorId: string;
  label: string;
  value: number;
  unit: string;
  status: 'nominal' | 'warning' | 'critical';
}

export interface DigitalTwinTelemetrySnapshot {
  twinId: DigitalTwinId;
  simulationKind: 'simulated_digital_twin';
  timestamp: string;
  faultInjected: TwinFaultId;
  healthScorePct: number;
  operatingState: 'optimal' | 'degraded' | 'fault_alarm';
  efficiencyPct: number;
  primaryOutputLabel: string;
  primaryOutputValue: number;
  primaryOutputUnit: string;
  sensors: TwinSensorReading[];
  diagnostics: string[];
}

/** Optional future real-world IoT telemetry adapter contract (not active in Phase 7C) */
export interface ExternalTelemetryAdapter {
  providerName: string;
  connectedPhysicalAssetId: string | null;
  fetchLatestSensors: () => Promise<TwinSensorReading[]>;
}

const SIM_DISCLOSURE =
  'Simulated Digital Twin: Driven strictly by deterministic engineering equations with virtual sensors. No physical equipment is connected.';

export const DIGITAL_TWIN_SYSTEMS: readonly DigitalTwinDefinition[] = Object.freeze([
  {
    id: 'twin_electrical_generator',
    title: 'Electrical Generator Digital Twin',
    department: 'physics',
    linkedConceptSlug: 'electromagnetic_induction',
    linkedWorldMappingId: 'k2r_em_induction_power_station',
    description: 'Synchronous electromagnetic generator modeling rotor RPM, field excitation, and electrical load.',
    parameters: [
      { key: 'rpm', label: 'Rotor Speed', unit: 'RPM', min: 300, max: 3000, step: 100, defaultValue: 1500 },
      { key: 'excitation_pct', label: 'Magnetic Field Excitation', unit: '%', min: 20, max: 100, step: 5, defaultValue: 80 },
      { key: 'load_kw', label: 'Grid Load Demand', unit: 'kW', min: 10, max: 250, step: 10, defaultValue: 120 },
    ],
    supportedFaults: ['none', 'overheating', 'mechanical_load_spike', 'voltage_sag'],
    simulationDisclosure: SIM_DISCLOSURE,
  },
  {
    id: 'twin_water_distribution',
    title: 'Water Distribution System Twin',
    department: 'engineering',
    linkedConceptSlug: 'fluid_mechanics',
    linkedWorldMappingId: 'k2r_fluid_mechanics_water_distribution',
    description: 'Pressurized municipal water distribution network with pump RPM, valve opening, and head-loss monitoring.',
    parameters: [
      { key: 'pump_rpm', label: 'Main Pump Speed', unit: 'RPM', min: 600, max: 2800, step: 100, defaultValue: 1800 },
      { key: 'valve_pct', label: 'Distribution Valve', unit: '%', min: 10, max: 100, step: 5, defaultValue: 75 },
    ],
    supportedFaults: ['none', 'pipe_leak_or_drop', 'overheating', 'sensor_drift'],
    simulationDisclosure: SIM_DISCLOSURE,
  },
  {
    id: 'twin_robotic_cell',
    title: 'Robotic Manufacturing Cell Twin',
    department: 'engineering',
    linkedConceptSlug: 'robotics_basics',
    linkedWorldMappingId: 'k2r_robotics_automated_manufacturing',
    description: 'Automated 6-DOF robotic assembly cell tracking cycle time, joint torque, and throughput.',
    parameters: [
      { key: 'speed_pct', label: 'Arm Velocity Scale', unit: '%', min: 20, max: 100, step: 5, defaultValue: 75 },
      { key: 'payload_kg', label: 'Part Payload', unit: 'kg', min: 0.5, max: 15, step: 0.5, defaultValue: 4.0 },
    ],
    supportedFaults: ['none', 'mechanical_load_spike', 'overheating', 'sensor_drift'],
    simulationDisclosure: SIM_DISCLOSURE,
  },
  {
    id: 'twin_solar_power',
    title: 'Solar Power Microgrid Twin',
    department: 'electronics',
    linkedConceptSlug: 'solar_energy',
    description: 'Photovoltaic array, MPPT inverter, and battery state-of-charge telemetry model.',
    parameters: [
      { key: 'irradiance', label: 'Solar Irradiance', unit: 'W/m²', min: 0, max: 1100, step: 50, defaultValue: 850 },
      { key: 'ambient_c', label: 'Ambient Temp', unit: '°C', min: 5, max: 50, step: 5, defaultValue: 28 },
      { key: 'load_kw', label: 'Site Load', unit: 'kW', min: 0.5, max: 10, step: 0.5, defaultValue: 3.5 },
    ],
    supportedFaults: ['none', 'voltage_sag', 'overheating', 'sensor_drift'],
    simulationDisclosure: SIM_DISCLOSURE,
  },
  {
    id: 'twin_greenhouse',
    title: 'Greenhouse Environmental Twin',
    department: 'biology',
    linkedConceptSlug: 'photosynthesis',
    linkedWorldMappingId: 'k2r_photosynthesis_greenhouse',
    description: 'Controlled-environment botanical greenhouse balancing PAR light, CO₂ enrichment, temperature, and humidity.',
    parameters: [
      { key: 'par_light', label: 'PAR Light Intensity', unit: '%', min: 10, max: 100, step: 5, defaultValue: 75 },
      { key: 'co2_ppm', label: 'CO₂ Concentration', unit: 'ppm', min: 300, max: 1400, step: 50, defaultValue: 850 },
      { key: 'temp_c', label: 'Air Temperature', unit: '°C', min: 12, max: 42, step: 1, defaultValue: 25 },
    ],
    supportedFaults: ['none', 'overheating', 'sensor_drift', 'pipe_leak_or_drop'],
    simulationDisclosure: SIM_DISCLOSURE,
  },
  {
    id: 'twin_conveyor',
    title: 'Automated Conveyor System Twin',
    department: 'engineering',
    linkedConceptSlug: 'conveyor_automation',
    description: 'Closed-loop motorized conveyor with photoelectric part counting, motor draw, and jam detection.',
    parameters: [
      { key: 'belt_speed', label: 'Belt Speed', unit: 'm/s', min: 0.2, max: 2.0, step: 0.1, defaultValue: 0.9 },
      { key: 'item_load_kg', label: 'Item Mass', unit: 'kg', min: 0.5, max: 20, step: 0.5, defaultValue: 3.0 },
    ],
    supportedFaults: ['none', 'mechanical_load_spike', 'overheating', 'sensor_drift'],
    simulationDisclosure: SIM_DISCLOSURE,
  },
]);

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function simulateDigitalTwin(
  twinId: DigitalTwinId,
  rawParams: Record<string, number> = {},
  fault: TwinFaultId = 'none'
): DigitalTwinTelemetrySnapshot {
  const def = DIGITAL_TWIN_SYSTEMS.find((t) => t.id === twinId) || DIGITAL_TWIN_SYSTEMS[0];
  const p: Record<string, number> = {};
  for (const param of def.parameters) {
    const val = rawParams[param.key] ?? param.defaultValue;
    p[param.key] = Math.max(param.min, Math.min(param.max, Number.isFinite(val) ? val : param.defaultValue));
  }

  const diagnostics: string[] = [];
  let health = 98;
  let efficiency = 88;
  let primaryLabel = 'Output';
  let primaryValue = 0;
  let primaryUnit = '';
  let sensors: TwinSensorReading[] = [];

  if (twinId === 'twin_electrical_generator') {
    const freqHz = (p.rpm / 1500) * 50;
    const baseVolt = 400 * (p.rpm / 1500) * (p.excitation_pct / 80);
    const voltage = fault === 'voltage_sag' ? baseVolt * 0.78 : baseVolt;
    const loadKw = fault === 'mechanical_load_spike' ? p.load_kw * 1.45 : p.load_kw;
    const tempC = 48 + loadKw * 0.18 + (fault === 'overheating' ? 38 : 0);
    efficiency = Math.max(45, 93 - Math.abs(freqHz - 50) * 0.5 - (fault !== 'none' ? 12 : 0));
    primaryLabel = 'Active Power Output';
    primaryValue = round2(Math.min(260, loadKw * (efficiency / 90)));
    primaryUnit = 'kW';
    sensors = [
      { sensorId: 'gen_v', label: 'Line Voltage', value: round2(voltage), unit: 'V', status: voltage < 350 || voltage > 440 ? 'critical' : 'nominal' },
      { sensorId: 'gen_f', label: 'Grid Frequency', value: round2(freqHz), unit: 'Hz', status: Math.abs(freqHz - 50) > 3 ? 'warning' : 'nominal' },
      { sensorId: 'gen_t', label: 'Stator Winding Temp', value: round2(tempC), unit: '°C', status: tempC > 95 ? 'critical' : tempC > 80 ? 'warning' : 'nominal' },
    ];
  } else if (twinId === 'twin_water_distribution') {
    const basePress = 320 * Math.pow(p.pump_rpm / 1800, 2);
    const pressureKpa = fault === 'pipe_leak_or_drop' ? basePress * 0.58 : basePress;
    const flowLpm = (p.pump_rpm / 1800) * (p.valve_pct / 100) * 140 * (fault === 'pipe_leak_or_drop' ? 0.72 : 1);
    const pumpTemp = 38 + (p.pump_rpm / 100) + (fault === 'overheating' ? 35 : 0);
    efficiency = Math.max(40, 84 - (fault !== 'none' ? 18 : 0));
    primaryLabel = 'Network Flow Rate';
    primaryValue = round2(flowLpm);
    primaryUnit = 'L/min';
    sensors = [
      { sensorId: 'wat_p', label: 'Header Pressure', value: round2(pressureKpa), unit: 'kPa', status: pressureKpa < 180 ? 'critical' : 'nominal' },
      { sensorId: 'wat_q', label: 'Delivered Flow', value: round2(flowLpm), unit: 'L/min', status: flowLpm < 40 ? 'warning' : 'nominal' },
      { sensorId: 'wat_t', label: 'Pump Bearing Temp', value: round2(pumpTemp), unit: '°C', status: pumpTemp > 85 ? 'critical' : 'nominal' },
    ];
  } else if (twinId === 'twin_robotic_cell') {
    const cycleS = Math.max(1.4, (4.8 / (p.speed_pct / 100)) * (1 + p.payload_kg * 0.02));
    const throughput = (60 / cycleS) * (fault === 'mechanical_load_spike' ? 0.65 : 1);
    const torqueNm = p.payload_kg * 3.8 * (fault === 'mechanical_load_spike' ? 1.6 : 1);
    const motorTemp = 42 + p.speed_pct * 0.22 + (fault === 'overheating' ? 36 : 0);
    efficiency = Math.max(50, 91 - (fault !== 'none' ? 15 : 0));
    primaryLabel = 'Cell Throughput';
    primaryValue = round2(throughput);
    primaryUnit = 'parts/min';
    sensors = [
      { sensorId: 'rob_tau', label: 'Joint-2 Torque', value: round2(torqueNm), unit: 'N·m', status: torqueNm > 55 ? 'critical' : 'nominal' },
      { sensorId: 'rob_t', label: 'Servo Temp', value: round2(motorTemp), unit: '°C', status: motorTemp > 85 ? 'critical' : 'nominal' },
      { sensorId: 'rob_cyc', label: 'Cycle Time', value: round2(cycleS), unit: 's', status: 'nominal' },
    ];
  } else if (twinId === 'twin_solar_power') {
    const pvKw = (p.irradiance / 1000) * 6.5 * Math.max(0.75, 1 - 0.004 * (p.ambient_c - 25)) * (fault === 'voltage_sag' ? 0.7 : 1);
    const netKw = pvKw - p.load_kw;
    const invTemp = p.ambient_c + 14 + (fault === 'overheating' ? 34 : 0);
    efficiency = Math.max(55, 95 - (fault !== 'none' ? 14 : 0));
    primaryLabel = 'PV Array Generation';
    primaryValue = round2(pvKw);
    primaryUnit = 'kW';
    sensors = [
      { sensorId: 'sol_p', label: 'Net Grid/Battery Flow', value: round2(netKw), unit: 'kW', status: netKw < -3 ? 'warning' : 'nominal' },
      { sensorId: 'sol_t', label: 'Inverter Temp', value: round2(invTemp), unit: '°C', status: invTemp > 72 ? 'critical' : 'nominal' },
      { sensorId: 'sol_v', label: 'DC Bus Voltage', value: fault === 'voltage_sag' ? 285 : 380, unit: 'V', status: fault === 'voltage_sag' ? 'critical' : 'nominal' },
    ];
  } else if (twinId === 'twin_greenhouse') {
    const tempEff = Math.exp(-Math.pow((p.temp_c - 25) / 11, 2));
    const photoIndex = 100 * (p.par_light / (25 + p.par_light)) * (p.co2_ppm / (300 + p.co2_ppm)) * tempEff * (fault === 'pipe_leak_or_drop' ? 0.65 : 1);
    const tempRead = p.temp_c + (fault === 'overheating' ? 14 : 0);
    efficiency = Math.max(35, Math.min(98, round2(photoIndex * 1.35)));
    primaryLabel = 'Photosynthetic Yield Index';
    primaryValue = round2(photoIndex);
    primaryUnit = 'idx';
    sensors = [
      { sensorId: 'gh_t', label: 'Canopy Temp', value: round2(tempRead), unit: '°C', status: tempRead > 35 ? 'critical' : 'nominal' },
      { sensorId: 'gh_co2', label: 'CO₂ Sensor', value: fault === 'sensor_drift' ? p.co2_ppm + 320 : p.co2_ppm, unit: 'ppm', status: fault === 'sensor_drift' ? 'warning' : 'nominal' },
      { sensorId: 'gh_hum', label: 'Relative Humidity', value: fault === 'pipe_leak_or_drop' ? 32 : 68, unit: '%', status: fault === 'pipe_leak_or_drop' ? 'critical' : 'nominal' },
    ];
  } else {
    // Conveyor
    const ppm = (p.belt_speed / 0.35) * 60 * (fault === 'mechanical_load_spike' ? 0.55 : 1);
    const currentA = 1.8 + p.belt_speed * p.item_load_kg * 0.35 * (fault === 'mechanical_load_spike' ? 1.8 : 1);
    const tempC = 36 + currentA * 3.2 + (fault === 'overheating' ? 35 : 0);
    efficiency = Math.max(45, 89 - (fault !== 'none' ? 16 : 0));
    primaryLabel = 'Sorting Throughput';
    primaryValue = round2(ppm);
    primaryUnit = 'items/min';
    sensors = [
      { sensorId: 'conv_i', label: 'Drive Current', value: round2(currentA), unit: 'A', status: currentA > 14 ? 'critical' : 'nominal' },
      { sensorId: 'conv_t', label: 'Gearmotor Temp', value: round2(tempC), unit: '°C', status: tempC > 85 ? 'critical' : 'nominal' },
      { sensorId: 'conv_v', label: 'Belt Speed', value: p.belt_speed, unit: 'm/s', status: 'nominal' },
    ];
  }

  if (fault !== 'none') {
    health = Math.max(32, health - 34);
    diagnostics.push(`Injected fault active (${fault.replace(/_/g, ' ')}): inspect critical sensor readings and adjust operating parameters.`);
  } else {
    diagnostics.push('All virtual sensors within nominal operating bounds.');
  }

  const hasCritical = sensors.some((s) => s.status === 'critical');
  const hasWarning = sensors.some((s) => s.status === 'warning');

  return {
    twinId,
    simulationKind: 'simulated_digital_twin',
    timestamp: new Date().toISOString(),
    faultInjected: fault,
    healthScorePct: hasCritical ? Math.min(health, 58) : hasWarning ? Math.min(health, 80) : health,
    operatingState: hasCritical ? 'fault_alarm' : hasWarning ? 'degraded' : 'optimal',
    efficiencyPct: round2(efficiency),
    primaryOutputLabel: primaryLabel,
    primaryOutputValue: primaryValue,
    primaryOutputUnit: primaryUnit,
    sensors,
    diagnostics,
  };
}

export function compareDigitalTwinScenarios(
  baseline: DigitalTwinTelemetrySnapshot,
  candidate: DigitalTwinTelemetrySnapshot
): {
  outputDelta: number;
  efficiencyDeltaPct: number;
  healthDeltaPct: number;
  summary: string;
} {
  const outputDelta = round2(candidate.primaryOutputValue - baseline.primaryOutputValue);
  const efficiencyDeltaPct = round2(candidate.efficiencyPct - baseline.efficiencyPct);
  const healthDeltaPct = round2(candidate.healthScorePct - baseline.healthScorePct);
  return {
    outputDelta,
    efficiencyDeltaPct,
    healthDeltaPct,
    summary: `Scenario delta: ${outputDelta >= 0 ? '+' : ''}${outputDelta} ${candidate.primaryOutputUnit}, efficiency ${efficiencyDeltaPct >= 0 ? '+' : ''}${efficiencyDeltaPct}%, health ${healthDeltaPct >= 0 ? '+' : ''}${healthDeltaPct}%.`,
  };
}
