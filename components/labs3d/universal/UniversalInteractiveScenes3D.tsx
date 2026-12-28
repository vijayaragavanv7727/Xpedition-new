'use client';

/**
 * XPEDITION Phase 7C-R2 Gate 2 — Universal Interactive 3D Apparatus Rigs
 *
 * Covers the remaining 6 scientific apparatus archetypes so ALL 100 experiments
 * across Physics, Chemistry, Biology, Electronics, Engineering & Robotics, and
 * AI & Computer Science render genuine, experiment-specific, pointer/touch
 * interactive 3D equipment with readable procedural CanvasTexture scales & LCDs.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import {
  createDigitalLcdTexture,
  createRulerTexture,
} from '@/lib/labs/instrumentTextures';
import type { ReferenceSceneProps } from '../reference/ReferenceDepartmentScenes3D';
import type { LabExperimentDefinition } from '@/lib/labs/types';

const BENCH_Y = 0.86;

interface UniversalRigProps extends ReferenceSceneProps {
  experiment: LabExperimentDefinition;
}

function raycastPlane(
  e: ThreeEvent<PointerEvent>,
  normal: THREE.Vector3,
  point: THREE.Vector3
): THREE.Vector3 | null {
  const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(normal, point);
  const hit = new THREE.Vector3();
  return e.ray.intersectPlane(plane, hit) ? hit : null;
}

function createUniversalPlotMonitorTexture(
  title: string,
  metricLabel: string,
  metricText: string,
  series: Array<{ x: number; y: number }>,
  accentHex = '#38BDF8'
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 400;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#0B1220';
  ctx.fillRect(0, 0, 640, 400);
  ctx.fillStyle = '#14543D';
  ctx.fillRect(0, 0, 640, 52);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(title.slice(0, 34), 18, 33);

  ctx.fillStyle = '#4ADE80';
  ctx.font = 'bold 28px monospace';
  ctx.fillText(`${metricLabel.slice(0, 20)}: ${metricText}`, 18, 92);

  // Plot axes & live deterministic series
  const padL = 48;
  const padT = 115;
  const plotW = 560;
  const plotH = 240;
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.strokeRect(padL, padT, plotW, plotH);

  if (series.length >= 2) {
    const xs = series.map((p) => p.x);
    const ys = series.map((p) => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const spanX = Math.max(1e-6, maxX - minX);
    const spanY = Math.max(1e-6, maxY - minY);

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 4;
    ctx.beginPath();
    series.forEach((p, idx) => {
      const px = padL + 12 + ((p.x - minX) / spanX) * (plotW - 24);
      const py = padT + plotH - 12 - ((p.y - minY) / spanY) * (plotH - 24);
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();

    ctx.fillStyle = '#34D399';
    series.forEach((p) => {
      const px = padL + 12 + ((p.x - minX) / spanX) * (plotW - 24);
      const py = padT + plotH - 12 - ((p.y - minY) / spanY) * (plotH - 24);
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ============================================================================
// 1. PHYSICS MECHANICS & DYNAMICS TRACK / SPRING BENCH (phys_03..phys_10)
// ============================================================================
export const PhysicsMechanicsTrack3D: React.FC<UniversalRigProps> = ({
  experiment,
  simulation,
  interactive,
  onUpdateInteractive,
  paused,
  onDraggingChange,
  onSelectInstrument,
}) => {
  const [draggingCart, setDraggingCart] = useState(false);
  const [cartX, setCartX] = useState(-0.28);
  const cartRef = useRef<THREE.Group>(null);
  const tRef = useRef(0);

  const rulerTex = useMemo(() => createRulerTexture(), []);
  const lcdTex = useMemo(
    () =>
      createDigitalLcdTexture(
        experiment.title.slice(0, 22),
        `${simulation.primaryMetricValue} ${simulation.primaryMetricUnit}`,
        interactive.pendulumReleased ? 'TRIAL RUNNING' : 'DRAG OR LAUNCH'
      ),
    [experiment.title, simulation.primaryMetricValue, simulation.primaryMetricUnit, interactive.pendulumReleased]
  );

  useEffect(() => () => rulerTex?.dispose(), [rulerTex]);
  useEffect(() => () => lcdTex?.dispose(), [lcdTex]);

  useFrame((_, delta) => {
    if (!cartRef.current) return;
    if (draggingCart) {
      cartRef.current.position.x = cartX;
      return;
    }
    if (!interactive.pendulumReleased || paused) {
      cartRef.current.position.x = cartX;
      return;
    }
    tRef.current += Math.min(0.05, delta);
    const speed = Math.max(0.4, Math.min(3.0, Math.abs(simulation.visualState.intensity || 0.7) * 2.2));
    cartRef.current.position.x = Math.sin(tRef.current * speed) * 0.32;
  });

  return (
    <group name="physics-mechanics-track">
      {/* Brushed aluminum low-friction dynamics rail */}
      <mesh position={[0, BENCH_Y + 0.025, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.96, 0.03, 0.14]} />
        <meshStandardMaterial color="#CBD5E1" metalness={0.85} roughness={0.28} />
      </mesh>
      {/* Horizontal 3D Meter Ruler along track front */}
      {rulerTex && (
        <mesh position={[0, BENCH_Y + 0.025, 0.075]} rotation={[0, 0, Math.PI / 2]}>
          <planeGeometry args={[0.045, 0.90]} />
          <meshStandardMaterial map={rulerTex} roughness={0.45} />
        </mesh>
      )}
      {/* Draggable / Animated Brass Dynamics Cart & Spring */}
      <group
        ref={cartRef}
        position={[cartX, BENCH_Y + 0.07, 0]}
        onPointerDown={(e) => {
          e.stopPropagation();
          setDraggingCart(true);
          onDraggingChange(true);
          onSelectInstrument?.('Dynamics Cart / Mass');
          (e.target as any)?.setPointerCapture?.(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!draggingCart) return;
          e.stopPropagation();
          const hit = raycastPlane(e, new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, BENCH_Y + 0.07, 0));
          if (hit) setCartX(Math.max(-0.38, Math.min(0.38, hit.x)));
        }}
        onPointerUp={(e) => {
          if (!draggingCart) return;
          e.stopPropagation();
          setDraggingCart(false);
          onDraggingChange(false);
          onUpdateInteractive((prev) => ({ ...prev, pendulumReleased: true }));
        }}
      >
        <mesh castShadow>
          <boxGeometry args={[0.14, 0.06, 0.10]} />
          <meshStandardMaterial
            color="#D97706"
            metalness={0.75}
            roughness={0.25}
            emissive={draggingCart ? '#10B981' : '#000000'}
            emissiveIntensity={0.4}
          />
        </mesh>
      </group>
      {/* Digital Motion & Force Sensor LCD */}
      <group
        position={[-0.42, BENCH_Y + 0.07, 0.20]}
        rotation={[0, 0.28, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onUpdateInteractive((prev) => ({ ...prev, pendulumReleased: !prev.pendulumReleased }));
          onSelectInstrument?.('Digital Dynamics Sensor');
        }}
      >
        <mesh castShadow>
          <boxGeometry args={[0.24, 0.12, 0.12]} />
          <meshStandardMaterial color="#0F172A" roughness={0.4} />
        </mesh>
        {lcdTex && (
          <mesh position={[0, 0.005, 0.062]}>
            <planeGeometry args={[0.21, 0.095]} />
            <meshBasicMaterial map={lcdTex} />
          </mesh>
        )}
      </group>
    </group>
  );
};

// ============================================================================
// 2. PHYSICS OPTICS & WAVE BENCH (phys_17..phys_23, eng_15)
// ============================================================================
export const PhysicsOpticsWaveBench3D: React.FC<UniversalRigProps> = ({
  experiment,
  simulation,
  interactive,
  onUpdateInteractive,
  onDraggingChange,
  onSelectInstrument,
}) => {
  const [draggingOptic, setDraggingOptic] = useState(false);
  const [opticX, setOpticX] = useState(0);
  const beamOn = interactive.motorRunning;

  const lcdTex = useMemo(
    () =>
      createDigitalLcdTexture(
        experiment.title.slice(0, 22),
        `${simulation.primaryMetricValue} ${simulation.primaryMetricUnit}`,
        `SOURCE: ${beamOn ? 'ACTIVE' : 'OFF'} | X=${opticX.toFixed(2)}m`,
        '#0C192C',
        '#38BDF8'
      ),
    [experiment.title, simulation.primaryMetricValue, simulation.primaryMetricUnit, beamOn, opticX]
  );
  useEffect(() => () => lcdTex?.dispose(), [lcdTex]);

  const deflectRad = (((simulation.visualState.angleDeg || 18) - 20) * Math.PI) / 180;

  return (
    <group name="physics-optics-wave-bench">
      {/* Optical rail */}
      <mesh position={[0, BENCH_Y + 0.02, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.04, 0.04, 0.12]} />
        <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.35} />
      </mesh>
      {/* Clickable Laser / Light Source (Left) */}
      <group
        position={[-0.42, BENCH_Y + 0.14, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onUpdateInteractive((prev) => ({ ...prev, motorRunning: !prev.motorRunning }));
          onSelectInstrument?.('Optical Laser Source');
        }}
      >
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.026, 0.026, 0.14, 16]} />
          <meshStandardMaterial color="#1E293B" metalness={0.6} roughness={0.35} />
        </mesh>
        <mesh position={[0.072, 0, 0]}>
          <sphereGeometry args={[0.012, 12, 12]} />
          <meshStandardMaterial
            color={beamOn ? '#EF4444' : '#475569'}
            emissive={beamOn ? '#EF4444' : '#000000'}
            emissiveIntensity={1.6}
          />
        </mesh>
      </group>
      {/* Draggable Optical Lens / Prism / Mirror Carriage */}
      <group
        position={[opticX, BENCH_Y + 0.14, 0]}
        onPointerDown={(e) => {
          e.stopPropagation();
          setDraggingOptic(true);
          onDraggingChange(true);
          onSelectInstrument?.('Optical Carriage (Dragging)');
          (e.target as any)?.setPointerCapture?.(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!draggingOptic) return;
          e.stopPropagation();
          const hit = raycastPlane(e, new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, BENCH_Y + 0.14, 0));
          if (hit) setOpticX(Math.max(-0.22, Math.min(0.24, hit.x)));
        }}
        onPointerUp={(e) => {
          if (!draggingOptic) return;
          e.stopPropagation();
          setDraggingOptic(false);
          onDraggingChange(false);
        }}
      >
        <mesh castShadow>
          <cylinderGeometry args={[0.085, 0.085, 0.022, 24]} />
          <meshStandardMaterial
            color="#BAE6FD"
            transparent
            opacity={0.62}
            roughness={0.08}
            metalness={0.15}
            emissive={draggingOptic ? '#10B981' : '#000000'}
            emissiveIntensity={0.35}
          />
        </mesh>
      </group>
      {/* Incident & Refracted/Reflected Optical Rays */}
      {beamOn && (
        <group position={[0, BENCH_Y + 0.14, 0]}>
          <mesh position={[(opticX - 0.36) / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.004, 0.004, Math.max(0.08, opticX + 0.36), 10]} />
            <meshStandardMaterial color="#EF4444" emissive="#EF4444" emissiveIntensity={1.8} />
          </mesh>
          <mesh position={[opticX + 0.22, Math.sin(deflectRad) * 0.08, 0]} rotation={[0, 0, Math.PI / 2 + deflectRad * 0.4]}>
            <cylinderGeometry args={[0.004, 0.004, 0.44, 10]} />
            <meshStandardMaterial color="#38BDF8" emissive="#38BDF8" emissiveIntensity={1.6} />
          </mesh>
        </group>
      )}
      {/* Target Screen (Right) */}
      <mesh position={[0.45, BENCH_Y + 0.15, 0]} castShadow>
        <boxGeometry args={[0.02, 0.24, 0.22]} />
        <meshStandardMaterial color="#F8FAFC" roughness={0.75} />
      </mesh>
      {/* Optical Goniometer LCD */}
      <group position={[-0.36, BENCH_Y + 0.07, 0.22]} rotation={[0, 0.28, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.24, 0.12, 0.12]} />
          <meshStandardMaterial color="#0F172A" />
        </mesh>
        {lcdTex && (
          <mesh position={[0, 0.005, 0.062]}>
            <planeGeometry args={[0.21, 0.095]} />
            <meshBasicMaterial map={lcdTex} />
          </mesh>
        )}
      </group>
    </group>
  );
};

// ============================================================================
// 3. PHYSICS THERMAL & FLUID RIG (phys_11..phys_16, eng_07)
// ============================================================================
export const PhysicsThermalFluid3D: React.FC<UniversalRigProps> = ({
  experiment,
  simulation,
  interactive,
  onUpdateInteractive,
  onSelectInstrument,
}) => {
  const active = interactive.motorRunning;
  const lcdTex = useMemo(
    () =>
      createDigitalLcdTexture(
        experiment.title.slice(0, 22),
        `${simulation.primaryMetricValue} ${simulation.primaryMetricUnit}`,
        active ? 'FLOW / HEAT ACTIVE' : 'STANDBY',
        '#111827',
        active ? '#F59E0B' : '#38BDF8'
      ),
    [experiment.title, simulation.primaryMetricValue, simulation.primaryMetricUnit, active]
  );
  useEffect(() => () => lcdTex?.dispose(), [lcdTex]);

  return (
    <group name="physics-thermal-fluid-rig">
      {/* Heater / Flow base */}
      <mesh
        position={[0, BENCH_Y + 0.025, 0]}
        castShadow
        onClick={(e) => {
          e.stopPropagation();
          onUpdateInteractive((prev) => ({ ...prev, motorRunning: !prev.motorRunning }));
          onSelectInstrument?.('Thermal / Fluid Controller');
        }}
      >
        <boxGeometry args={[0.28, 0.05, 0.24]} />
        <meshStandardMaterial
          color="#334155"
          emissive={active ? '#EA580C' : '#000000'}
          emissiveIntensity={active ? 0.45 : 0}
        />
      </mesh>
      {/* Borosilicate fluid cylinder */}
      <mesh position={[0, BENCH_Y + 0.19, 0]}>
        <cylinderGeometry args={[0.095, 0.095, 0.28, 24]} />
        <meshStandardMaterial color="#E0F2FE" transparent opacity={0.34} roughness={0.1} />
      </mesh>
      {/* Fluid volume inside */}
      <mesh position={[0, BENCH_Y + 0.15, 0]}>
        <cylinderGeometry args={[0.086, 0.086, 0.19, 24]} />
        <meshStandardMaterial
          color={simulation.visualState.liquidColorHex || '#0EA5E9'}
          transparent
          opacity={0.78}
          roughness={0.15}
        />
      </mesh>
      {/* Submerged / Interactive Sample Block */}
      <mesh
        position={[0, interactive.flaskSnapped ? BENCH_Y + 0.13 : BENCH_Y + 0.34, 0]}
        castShadow
        onClick={(e) => {
          e.stopPropagation();
          onUpdateInteractive((prev) => ({ ...prev, flaskSnapped: !prev.flaskSnapped }));
          onSelectInstrument?.('Test Specimen / Probe');
        }}
      >
        <boxGeometry args={[0.065, 0.065, 0.065]} />
        <meshStandardMaterial color="#D4AF37" metalness={0.82} roughness={0.22} />
      </mesh>
      {/* Digital Sensor LCD */}
      <group position={[0.40, BENCH_Y + 0.07, 0.10]} rotation={[0, -0.25, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.25, 0.13, 0.12]} />
          <meshStandardMaterial color="#0F172A" />
        </mesh>
        {lcdTex && (
          <mesh position={[0, 0.005, 0.062]}>
            <planeGeometry args={[0.22, 0.095]} />
            <meshBasicMaterial map={lcdTex} />
          </mesh>
        )}
      </group>
    </group>
  );
};

// ============================================================================
// 4. PHYSICS ELECTROMAGNETISM & MOTOR/TURBINE COIL BENCH (phys_24..25, eng_08..09)
// ============================================================================
export const PhysicsEmCoilBench3D: React.FC<UniversalRigProps> = ({
  experiment,
  simulation,
  interactive,
  onUpdateInteractive,
  paused,
  onDraggingChange,
  onSelectInstrument,
}) => {
  const [draggingMag, setDraggingMag] = useState(false);
  const [magX, setMagX] = useState(-0.26);
  const fluxRef = useRef<THREE.Group>(null);

  const lcdTex = useMemo(
    () =>
      createDigitalLcdTexture(
        experiment.title.slice(0, 22),
        `${simulation.primaryMetricValue} ${simulation.primaryMetricUnit}`,
        interactive.motorRunning ? 'EXCITATION ON' : 'DRAG MAGNET',
        '#0D261D',
        '#4ADE80'
      ),
    [experiment.title, simulation.primaryMetricValue, simulation.primaryMetricUnit, interactive.motorRunning]
  );
  useEffect(() => () => lcdTex?.dispose(), [lcdTex]);

  useFrame((state) => {
    if (!paused && fluxRef.current) {
      fluxRef.current.rotation.x = state.clock.elapsedTime * 1.4;
    }
  });

  return (
    <group name="physics-em-coil-bench">
      {/* Copper Solenoid Coil */}
      <mesh position={[0.04, BENCH_Y + 0.12, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.075, 0.075, 0.24, 24]} />
        <meshStandardMaterial color="#B45309" metalness={0.85} roughness={0.28} />
      </mesh>
      {/* Magnetic Flux Rings */}
      <group ref={fluxRef} position={[0.04, BENCH_Y + 0.12, 0]}>
        {[0.10, 0.14].map((rad, i) => (
          <mesh key={i} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[rad, 0.0035, 10, 28]} />
            <meshStandardMaterial color="#38BDF8" emissive="#0284C7" emissiveIntensity={1.1} transparent opacity={0.75} />
          </mesh>
        ))}
      </group>
      {/* Draggable Bar Magnet (N/S poles) */}
      <group
        position={[magX, BENCH_Y + 0.12, 0]}
        onPointerDown={(e) => {
          e.stopPropagation();
          setDraggingMag(true);
          onDraggingChange(true);
          onSelectInstrument?.('Bar Magnet / Probe (Dragging)');
          (e.target as any)?.setPointerCapture?.(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!draggingMag) return;
          e.stopPropagation();
          const hit = raycastPlane(e, new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, BENCH_Y + 0.12, 0));
          if (hit) setMagX(Math.max(-0.42, Math.min(0.18, hit.x)));
        }}
        onPointerUp={(e) => {
          if (!draggingMag) return;
          e.stopPropagation();
          setDraggingMag(false);
          onDraggingChange(false);
        }}
      >
        <mesh position={[-0.04, 0, 0]} castShadow>
          <boxGeometry args={[0.08, 0.036, 0.036]} />
          <meshStandardMaterial color="#DC2626" roughness={0.35} />
        </mesh>
        <mesh position={[0.04, 0, 0]} castShadow>
          <boxGeometry args={[0.08, 0.036, 0.036]} />
          <meshStandardMaterial color="#2563EB" roughness={0.35} />
        </mesh>
      </group>
      {/* Digital Galvanometer / Power LCD */}
      <group
        position={[0.42, BENCH_Y + 0.07, 0.10]}
        rotation={[0, -0.25, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onUpdateInteractive((prev) => ({ ...prev, motorRunning: !prev.motorRunning }));
          onSelectInstrument?.('Digital Galvanometer');
        }}
      >
        <mesh castShadow>
          <boxGeometry args={[0.25, 0.13, 0.12]} />
          <meshStandardMaterial color="#0F172A" />
        </mesh>
        {lcdTex && (
          <mesh position={[0, 0.005, 0.062]}>
            <planeGeometry args={[0.22, 0.095]} />
            <meshBasicMaterial map={lcdTex} />
          </mesh>
        )}
      </group>
    </group>
  );
};

// ============================================================================
// 5. CHEMISTRY ELECTROCHEMISTRY & SPECTROSCOPY (chem_15..17, chem_19)
// ============================================================================
export const ChemistryElectroSpectro3D: React.FC<UniversalRigProps> = ({
  experiment,
  simulation,
  interactive,
  onUpdateInteractive,
  onSelectInstrument,
}) => {
  const lcdTex = useMemo(
    () =>
      createDigitalLcdTexture(
        experiment.title.slice(0, 22),
        `${simulation.primaryMetricValue} ${simulation.primaryMetricUnit}`,
        interactive.flaskSnapped ? 'CELL INSERTED' : 'CLICK TO INSERT',
        '#0C192C',
        '#34D399'
      ),
    [experiment.title, simulation.primaryMetricValue, simulation.primaryMetricUnit, interactive.flaskSnapped]
  );
  useEffect(() => () => lcdTex?.dispose(), [lcdTex]);

  return (
    <group name="chemistry-electro-spectro">
      {/* Dual-compartment cell / spectrophotometer housing */}
      <mesh position={[0, BENCH_Y + 0.09, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.38, 0.16, 0.22]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.35} metalness={0.2} />
      </mesh>
      {/* Clickable Cuvette / Electrode Assembly */}
      <mesh
        position={[0, interactive.flaskSnapped ? BENCH_Y + 0.16 : BENCH_Y + 0.30, 0]}
        castShadow
        onClick={(e) => {
          e.stopPropagation();
          onUpdateInteractive((prev) => ({ ...prev, flaskSnapped: !prev.flaskSnapped }));
          onSelectInstrument?.('Sample Cuvette / Electrode');
        }}
      >
        <boxGeometry args={[0.07, 0.12, 0.07]} />
        <meshStandardMaterial
          color={simulation.visualState.liquidColorHex || '#06B6D4'}
          transparent
          opacity={0.82}
          roughness={0.12}
        />
      </mesh>
      {/* Digital Analyzer LCD */}
      <group position={[0.42, BENCH_Y + 0.08, 0.08]} rotation={[0, -0.25, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.25, 0.13, 0.12]} />
          <meshStandardMaterial color="#0F172A" />
        </mesh>
        {lcdTex && (
          <mesh position={[0, 0.005, 0.062]}>
            <planeGeometry args={[0.22, 0.095]} />
            <meshBasicMaterial map={lcdTex} />
          </mesh>
        )}
      </group>
    </group>
  );
};

// ============================================================================
// 6. ENGINEERING & ROBOTICS ARTICULATED ARM / MECH RIG (eng_02..06, eng_10..14)
// ============================================================================
export const EngineeringRoboticsRig3D: React.FC<UniversalRigProps> = ({
  experiment,
  params,
  simulation,
  interactive,
  onUpdateInteractive,
  paused,
  onSelectInstrument,
}) => {
  const joint1Ref = useRef<THREE.Group>(null);
  const joint2Ref = useRef<THREE.Group>(null);

  const theta1Rad = (((params.theta1_deg ?? 35) * Math.PI) / 180) * 0.8;
  const theta2Rad = (((params.theta2_deg ?? 45) * Math.PI) / 180) * 0.8;

  const lcdTex = useMemo(
    () =>
      createDigitalLcdTexture(
        experiment.title.slice(0, 22),
        `${simulation.primaryMetricValue} ${simulation.primaryMetricUnit}`,
        interactive.motorRunning ? 'ACTUATOR ACTIVE' : 'HOLD',
        '#111827',
        '#38BDF8'
      ),
    [experiment.title, simulation.primaryMetricValue, simulation.primaryMetricUnit, interactive.motorRunning]
  );
  useEffect(() => () => lcdTex?.dispose(), [lcdTex]);

  useFrame((state) => {
    const osc = !paused && interactive.motorRunning ? Math.sin(state.clock.elapsedTime * 1.4) * 0.16 : 0;
    if (joint1Ref.current) joint1Ref.current.rotation.z = -0.3 + theta1Rad * 0.5 + osc;
    if (joint2Ref.current) joint2Ref.current.rotation.z = -0.6 + theta2Rad * 0.5 - osc * 0.7;
  });

  return (
    <group name="engineering-robotics-rig">
      {/* Pedestal base */}
      <mesh
        position={[0, BENCH_Y + 0.04, 0]}
        castShadow
        onClick={(e) => {
          e.stopPropagation();
          onUpdateInteractive((prev) => ({ ...prev, motorRunning: !prev.motorRunning }));
          onSelectInstrument?.('Robotic / Mechanical Actuator');
        }}
      >
        <cylinderGeometry args={[0.12, 0.15, 0.08, 24]} />
        <meshStandardMaterial color="#1E293B" metalness={0.7} roughness={0.35} />
      </mesh>
      {/* Articulated 2-DOF Arm */}
      <group ref={joint1Ref} position={[0, BENCH_Y + 0.09, 0]}>
        <mesh position={[0, 0.14, 0]} castShadow>
          <boxGeometry args={[0.045, 0.28, 0.045]} />
          <meshStandardMaterial color="#0284C7" metalness={0.65} roughness={0.28} />
        </mesh>
        <group ref={joint2Ref} position={[0, 0.28, 0]}>
          <mesh>
            <sphereGeometry args={[0.036, 16, 16]} />
            <meshStandardMaterial color="#F59E0B" metalness={0.75} roughness={0.25} />
          </mesh>
          <mesh position={[0.12, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <boxGeometry args={[0.036, 0.24, 0.036]} />
            <meshStandardMaterial color="#38BDF8" metalness={0.65} roughness={0.28} />
          </mesh>
        </group>
      </group>
      {/* Digital Telemetry LCD */}
      <group position={[-0.42, BENCH_Y + 0.07, 0.14]} rotation={[0, 0.3, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.25, 0.13, 0.12]} />
          <meshStandardMaterial color="#0F172A" />
        </mesh>
        {lcdTex && (
          <mesh position={[0, 0.005, 0.062]}>
            <planeGeometry args={[0.22, 0.095]} />
            <meshBasicMaterial map={lcdTex} />
          </mesh>
        )}
      </group>
    </group>
  );
};

// ============================================================================
// 7. UNIVERSAL AI & CS COMPUTATIONAL WORKSTATION (ai_02..ai_10)
// ============================================================================
export const AiComputationalMonitor3D: React.FC<UniversalRigProps> = ({
  experiment,
  simulation,
  onSelectInstrument,
}) => {
  const monitorTex = useMemo(
    () =>
      createUniversalPlotMonitorTexture(
        experiment.title,
        simulation.primaryMetricLabel,
        `${simulation.primaryMetricValue} ${simulation.primaryMetricUnit}`,
        simulation.graphSeries,
        '#38BDF8'
      ),
    [experiment.title, simulation.primaryMetricLabel, simulation.primaryMetricValue, simulation.primaryMetricUnit, simulation.graphSeries]
  );
  useEffect(() => () => monitorTex?.dispose(), [monitorTex]);

  return (
    <group name="ai-computational-workstation">
      <mesh position={[0, BENCH_Y + 0.015, -0.08]} castShadow>
        <boxGeometry args={[0.22, 0.03, 0.16]} />
        <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.3} />
      </mesh>
      <mesh position={[0, BENCH_Y + 0.14, -0.10]}>
        <boxGeometry args={[0.04, 0.24, 0.03]} />
        <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.3} />
      </mesh>
      <group
        position={[0, BENCH_Y + 0.30, -0.08]}
        onClick={(e) => {
          e.stopPropagation();
          onSelectInstrument?.(`${experiment.title} Workstation`);
        }}
      >
        <mesh castShadow>
          <boxGeometry args={[0.66, 0.42, 0.03]} />
          <meshStandardMaterial color="#0F172A" metalness={0.5} roughness={0.35} />
        </mesh>
        {monitorTex && (
          <mesh position={[0, 0, 0.017]}>
            <planeGeometry args={[0.62, 0.38]} />
            <meshBasicMaterial map={monitorTex} />
          </mesh>
        )}
      </group>
      <mesh position={[0.48, BENCH_Y + 0.20, -0.06]} castShadow>
        <boxGeometry args={[0.16, 0.40, 0.32]} />
        <meshStandardMaterial color="#1E293B" metalness={0.6} roughness={0.35} />
      </mesh>
      <mesh position={[0, BENCH_Y + 0.012, 0.16]} castShadow>
        <boxGeometry args={[0.38, 0.02, 0.13]} />
        <meshStandardMaterial color="#CBD5E1" roughness={0.45} />
      </mesh>
    </group>
  );
};
