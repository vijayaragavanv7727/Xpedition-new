'use client';

/**
 * XPEDITION Phase 7C-R2 — Six Interactive 3D University Reference Apparatus Scenes
 *
 * 1. PhysicsPendulum3D     (phys_01: Simple Pendulum — drag/release bob, ruler, protractor, 3D stopwatch)
 * 2. ChemistryTitration3D  (chem_01: Acid-Base Titration — drag/snap flask, stopcock, meniscus, droplets, pH meter)
 * 3. BiologyMicroscope3D   (bio_01:  Compound Microscope — drag/snap slide, rotating turret, focus knobs, LED stage)
 * 4. ElectronicsOhmsLaw3D  (elec_01: Ohm's Law — clickable jumper wire, toggle switch, DC supply LCD, multimeter LCD)
 * 5. EngineeringGearRig3D  (eng_01:  Gear Ratio — meshed procedural spur gears, shaft snap, motor toggle, torque LCD)
 * 6. AiLinearRegression3D  (ai_01:   Linear Regression — live 3D workstation monitor displaying scatter + fit + MSE)
 *
 * Zero external HDRI or CDN dependencies; 100% CSP-safe, pointer & touch interactive,
 * with OrbitControls conflict locking via `onDraggingChange`.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import {
  clampToBench,
  computeLinearRegressionMetrics,
  resolveSnapPoint,
  type InteractiveLabState,
  type SnapPoint3D,
} from '@/lib/labs/interactionEngine';
import {
  createBuretteScaleTexture,
  createDigitalLcdTexture,
  createProtractorTexture,
  createRegressionMonitorTexture,
  createRulerTexture,
} from '@/lib/labs/instrumentTextures';
import type { LabSimulationOutput } from '@/lib/labs/types';

export interface ReferenceSceneProps {
  params: Record<string, number>;
  onChangeParams: (patch: Record<string, number>) => void;
  simulation: LabSimulationOutput;
  interactive: InteractiveLabState;
  onUpdateInteractive: (updater: (prev: InteractiveLabState) => InteractiveLabState) => void;
  paused: boolean;
  onDraggingChange: (dragging: boolean) => void;
  onSelectInstrument?: (label: string) => void;
  onInteractionHint?: (hint: string) => void;
}

const BENCH_Y = 0.86;

// Reusable horizontal drag plane helper
function raycastOntoPlane(
  e: ThreeEvent<PointerEvent>,
  planeNormal: THREE.Vector3,
  planePoint: THREE.Vector3
): THREE.Vector3 | null {
  const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(planeNormal, planePoint);
  const hit = new THREE.Vector3();
  return e.ray.intersectPlane(plane, hit) ? hit : null;
}

// ============================================================================
// 1. PHYSICS — SIMPLE PENDULUM (phys_01)
// ============================================================================
export const PhysicsPendulum3D: React.FC<ReferenceSceneProps> = ({
  params,
  onChangeParams,
  interactive,
  onUpdateInteractive,
  paused,
  onDraggingChange,
  onSelectInstrument,
  onInteractionHint,
}) => {
  const pivotRef = useRef<THREE.Group>(null);
  const [draggingBob, setDraggingBob] = useState(false);
  const [hoveredPart, setHoveredPart] = useState<string | null>(null);
  const swingTimeRef = useRef(0);
  const lastSignRef = useRef(1);

  const lengthM = params.length_m ?? 1.0;
  const gravity = params.gravity ?? 9.81;
  const visualStringLen = Math.max(0.24, Math.min(0.62, 0.22 + (lengthM / 2.5) * 0.38));
  const pivotY = BENCH_Y + 0.72;

  const rulerTex = useMemo(() => createRulerTexture(), []);
  const protractorTex = useMemo(() => createProtractorTexture(), []);
  const stopwatchTex = useMemo(
    () =>
      createDigitalLcdTexture(
        'LAB STOPWATCH',
        `${interactive.stopwatchElapsedSec.toFixed(2)}s`,
        `OSC: ${interactive.oscillationCount} | ${interactive.stopwatchRunning ? 'RUNNING' : 'READY'}`
      ),
    [interactive.stopwatchElapsedSec, interactive.oscillationCount, interactive.stopwatchRunning]
  );

  useEffect(() => () => {
    rulerTex?.dispose();
    protractorTex?.dispose();
  }, [rulerTex, protractorTex]);
  useEffect(() => () => stopwatchTex?.dispose(), [stopwatchTex]);

  useFrame((_, delta) => {
    const dt = Math.min(0.05, delta);
    if (!pivotRef.current) return;

    if (draggingBob || !interactive.pendulumReleased) {
      pivotRef.current.rotation.z = (interactive.pendulumManualAngleDeg * Math.PI) / 180;
      swingTimeRef.current = 0;
      return;
    }

    if (paused) return;
    swingTimeRef.current += dt;
    const omega = Math.sqrt(Math.max(0.5, gravity) / Math.max(0.15, lengthM));
    const ampRad = (interactive.pendulumManualAngleDeg * Math.PI) / 180;
    const theta = ampRad * Math.cos(omega * swingTimeRef.current);
    pivotRef.current.rotation.z = theta;

    // Count completed half-cycles -> full oscillation every 2 zero-crossings
    const sign = theta >= 0 ? 1 : -1;
    if (sign !== lastSignRef.current && sign === 1 && interactive.stopwatchRunning) {
      onUpdateInteractive((prev) => ({ ...prev, oscillationCount: prev.oscillationCount + 1 }));
    }
    lastSignRef.current = sign;
  });

  const handleBobPointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setDraggingBob(true);
    onDraggingChange(true);
    onSelectInstrument?.('Brass Pendulum Bob (Dragging)');
    onInteractionHint?.('Drag left/right to set release angle, then release to swing.');
    onUpdateInteractive((prev) => ({ ...prev, pendulumReleased: false }));
    (e.target as any)?.setPointerCapture?.(e.pointerId);
  };

  const handleBobPointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (!draggingBob) return;
    e.stopPropagation();
    const hit = raycastOntoPlane(e, new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, pivotY, 0));
    if (!hit) return;
    const dx = hit.x;
    const dy = pivotY - hit.y;
    const deg = Math.max(-42, Math.min(42, (Math.atan2(dx, Math.max(0.12, dy)) * 180) / Math.PI));
    const rounded = Math.round(deg);
    onUpdateInteractive((prev) => ({ ...prev, pendulumManualAngleDeg: rounded }));
    onChangeParams({ angle_deg: Math.max(2, Math.min(25, Math.abs(rounded) || 2)) });
  };

  const handleBobPointerUp = (e: ThreeEvent<PointerEvent>) => {
    if (!draggingBob) return;
    e.stopPropagation();
    setDraggingBob(false);
    onDraggingChange(false);
    onUpdateInteractive((prev) => ({ ...prev, pendulumReleased: true }));
    onInteractionHint?.('Pendulum released! Click the bench Stopwatch to time 5–10 oscillations.');
  };

  return (
    <group name="physics-pendulum-reference">
      {/* Cast-iron stand base */}
      <mesh position={[-0.24, BENCH_Y + 0.015, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.26, 0.03, 0.22]} />
        <meshStandardMaterial color="#1E293B" metalness={0.65} roughness={0.45} />
      </mesh>
      {/* Vertical stainless rod */}
      <mesh position={[-0.28, BENCH_Y + 0.40, 0]} castShadow>
        <cylinderGeometry args={[0.01, 0.01, 0.78, 16]} />
        <meshStandardMaterial color="#CBD5E1" metalness={0.9} roughness={0.22} />
      </mesh>
      {/* Horizontal clamp arm */}
      <mesh position={[-0.14, pivotY, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.008, 0.008, 0.32, 16]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.88} roughness={0.24} />
      </mesh>
      {/* Brass clamp boss */}
      <mesh position={[0, pivotY, 0]}>
        <boxGeometry args={[0.036, 0.036, 0.036]} />
        <meshStandardMaterial color="#B45309" metalness={0.82} roughness={0.3} />
      </mesh>

      {/* 3D Semicircular Protractor mounted behind pivot */}
      {protractorTex && (
        <mesh position={[0, pivotY - 0.085, -0.025]}>
          <planeGeometry args={[0.32, 0.16]} />
          <meshStandardMaterial map={protractorTex} transparent roughness={0.35} side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* 3D Vertical Meter Ruler mounted right beside stand */}
      {rulerTex && (
        <mesh position={[0.26, BENCH_Y + 0.37, -0.02]} castShadow>
          <boxGeometry args={[0.055, 0.72, 0.012]} />
          <meshStandardMaterial map={rulerTex} roughness={0.5} />
        </mesh>
      )}

      {/* Swinging Pendulum Assembly (Draggable Bob!) */}
      <group ref={pivotRef} position={[0, pivotY, 0]}>
        <mesh position={[0, -visualStringLen / 2, 0]}>
          <cylinderGeometry args={[0.0022, 0.0022, visualStringLen, 8]} />
          <meshStandardMaterial color="#E2E8F0" metalness={0.4} roughness={0.5} />
        </mesh>
        <mesh
          position={[0, -visualStringLen, 0]}
          castShadow
          onPointerOver={() => setHoveredPart('bob')}
          onPointerOut={() => setHoveredPart(null)}
          onPointerDown={handleBobPointerDown}
          onPointerMove={handleBobPointerMove}
          onPointerUp={handleBobPointerUp}
        >
          <sphereGeometry args={[0.044, 24, 20]} />
          <meshStandardMaterial
            color="#D4AF37"
            metalness={0.88}
            roughness={0.18}
            emissive={draggingBob ? '#10B981' : hoveredPart === 'bob' ? '#F59E0B' : '#000000'}
            emissiveIntensity={draggingBob ? 0.5 : hoveredPart === 'bob' ? 0.3 : 0}
          />
        </mesh>
      </group>

      {/* Interactive 3D Bench Stopwatch (Click to Start/Stop) */}
      <group
        position={[-0.44, BENCH_Y + 0.06, 0.16]}
        rotation={[0, 0.25, 0]}
        onPointerOver={() => setHoveredPart('stopwatch')}
        onPointerOut={() => setHoveredPart(null)}
        onClick={(e) => {
          e.stopPropagation();
          onSelectInstrument?.('Digital Lab Stopwatch');
          onUpdateInteractive((prev) => ({
            ...prev,
            stopwatchRunning: !prev.stopwatchRunning,
            pendulumReleased: true,
          }));
        }}
      >
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.20, 0.11, 0.12]} />
          <meshStandardMaterial
            color="#1E293B"
            roughness={0.45}
            emissive={hoveredPart === 'stopwatch' ? '#14543D' : '#000000'}
            emissiveIntensity={0.35}
          />
        </mesh>
        {stopwatchTex && (
          <mesh position={[0, 0.005, 0.062]}>
            <planeGeometry args={[0.175, 0.088]} />
            <meshBasicMaterial map={stopwatchTex} />
          </mesh>
        )}
      </group>
    </group>
  );
};

// ============================================================================
// 2. CHEMISTRY — ACID-BASE TITRATION (chem_01)
// ============================================================================
const TITRATION_SNAPS: SnapPoint3D[] = [
  { id: 'under_burette', label: 'Under Burette Tip', position: [0.04, BENCH_Y, 0], radius: 0.22 },
];

export const ChemistryTitration3D: React.FC<ReferenceSceneProps> = ({
  params,
  onChangeParams,
  simulation,
  interactive,
  onUpdateInteractive,
  paused,
  onDraggingChange,
  onSelectInstrument,
  onInteractionHint,
}) => {
  const [draggingFlask, setDraggingFlask] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const dropRef = useRef<THREE.Mesh>(null);
  const dropAccumRef = useRef(0);

  const naohMl = params.base_ml ?? params.naoh_ml ?? 0;
  const buretteFillFrac = Math.max(0.05, Math.min(0.95, 1 - naohMl / 50));
  const phVal = simulation.primaryMetricValue;
  const liquidColor =
    phVal < 7.8 ? '#E0F2FE' : phVal < 8.6 ? '#F9A8D4' : '#EC4899';

  const buretteTex = useMemo(() => createBuretteScaleTexture(), []);
  const phMeterTex = useMemo(
    () =>
      createDigitalLcdTexture(
        'DIGITAL pH METER',
        `pH ${phVal.toFixed(2)}`,
        `NaOH: ${naohMl.toFixed(1)} mL | ${interactive.stopcockState.toUpperCase()}`,
        '#0F172A',
        phVal >= 8.2 ? '#F472B6' : '#38BDF8'
      ),
    [phVal, naohMl, interactive.stopcockState]
  );

  useEffect(() => () => buretteTex?.dispose(), [buretteTex]);
  useEffect(() => () => phMeterTex?.dispose(), [phMeterTex]);

  useFrame((_, delta) => {
    const dt = Math.min(0.05, delta);
    if (paused || interactive.stopcockState === 'closed' || !interactive.flaskSnapped) return;

    const rateMlPerSec = interactive.stopcockState === 'stream' ? 3.2 : 0.9;
    dropAccumRef.current += dt * rateMlPerSec;
    if (dropAccumRef.current >= 0.5) {
      const add = Math.floor(dropAccumRef.current * 2) / 2;
      dropAccumRef.current -= add;
      const nextMl = Math.min(50, Number((naohMl + add).toFixed(1)));
      if (nextMl !== naohMl) onChangeParams({ base_ml: nextMl });
      if (nextMl >= 50) {
        onUpdateInteractive((prev) => ({ ...prev, stopcockState: 'closed' }));
      }
    }

    if (dropRef.current) {
      const cycle = (performance.now() * (interactive.stopcockState === 'stream' ? 0.004 : 0.0022)) % 1;
      dropRef.current.position.y = BENCH_Y + 0.25 - cycle * 0.16;
    }
  });

  const handleFlaskDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setDraggingFlask(true);
    onDraggingChange(true);
    onSelectInstrument?.('Erlenmeyer Flask (Dragging)');
    onInteractionHint?.('Drag the flask onto the glowing green snap target beneath the burette.');
    (e.target as any)?.setPointerCapture?.(e.pointerId);
  };

  const handleFlaskMove = (e: ThreeEvent<PointerEvent>) => {
    if (!draggingFlask) return;
    e.stopPropagation();
    const hit = raycastOntoPlane(e, new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, BENCH_Y, 0));
    if (!hit) return;
    const clamped = clampToBench(hit.x, hit.z);
    const snapped = resolveSnapPoint(clamped, TITRATION_SNAPS);
    if (snapped) {
      onUpdateInteractive((prev) => ({
        ...prev,
        flaskPos: snapped.position,
        flaskSnapped: true,
      }));
    } else {
      onUpdateInteractive((prev) => ({
        ...prev,
        flaskPos: clamped,
        flaskSnapped: false,
        stopcockState: 'closed',
      }));
    }
  };

  const handleFlaskUp = (e: ThreeEvent<PointerEvent>) => {
    if (!draggingFlask) return;
    e.stopPropagation();
    setDraggingFlask(false);
    onDraggingChange(false);
    if (interactive.flaskSnapped) {
      onInteractionHint?.('Flask locked under burette! Click the blue stopcock valve to start titration.');
    }
  };

  return (
    <group name="chemistry-titration-reference">
      {/* Retort stand & clamp */}
      <mesh position={[-0.14, BENCH_Y + 0.015, -0.02]} castShadow receiveShadow>
        <boxGeometry args={[0.28, 0.03, 0.22]} />
        <meshStandardMaterial color="#1E293B" metalness={0.6} roughness={0.45} />
      </mesh>
      <mesh position={[-0.18, BENCH_Y + 0.44, -0.02]} castShadow>
        <cylinderGeometry args={[0.009, 0.009, 0.86, 14]} />
        <meshStandardMaterial color="#CBD5E1" metalness={0.9} roughness={0.22} />
      </mesh>
      <mesh position={[-0.07, BENCH_Y + 0.54, -0.01]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.007, 0.007, 0.22, 12]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.85} roughness={0.25} />
      </mesh>

      {/* Graduated 50 mL Glass Burette */}
      <group position={[0.04, BENCH_Y + 0.52, 0]}>
        <mesh>
          <cylinderGeometry args={[0.016, 0.016, 0.46, 20]} />
          <meshStandardMaterial color="#E0F2FE" transparent opacity={0.34} roughness={0.08} metalness={0.08} />
        </mesh>
        {/* Dynamic NaOH liquid column inside burette */}
        <mesh position={[0, -0.22 + (buretteFillFrac * 0.42) / 2, 0]}>
          <cylinderGeometry args={[0.0125, 0.0125, buretteFillFrac * 0.42, 16]} />
          <meshStandardMaterial color="#BAE6FD" transparent opacity={0.78} roughness={0.12} />
        </mesh>
        {/* High-res readable graduated 0–50 mL scale plaque */}
        {buretteTex && (
          <mesh position={[0.036, 0, 0.012]}>
            <planeGeometry args={[0.068, 0.44]} />
            <meshBasicMaterial map={buretteTex} transparent side={THREE.DoubleSide} />
          </mesh>
        )}
      </group>

      {/* Interactive 3D Stopcock Valve (Click to cycle Closed -> Drop -> Stream) */}
      <group
        position={[0.04, BENCH_Y + 0.27, 0]}
        onPointerOver={() => setHovered('stopcock')}
        onPointerOut={() => setHovered(null)}
        onClick={(e) => {
          e.stopPropagation();
          if (!interactive.flaskSnapped) {
            onInteractionHint?.('Position the Erlenmeyer flask onto the snap ring before opening the stopcock!');
            return;
          }
          onSelectInstrument?.('Burette Stopcock Valve');
          onUpdateInteractive((prev) => ({
            ...prev,
            stopcockState:
              prev.stopcockState === 'closed'
                ? 'drop'
                : prev.stopcockState === 'drop'
                  ? 'stream'
                  : 'closed',
          }));
        }}
      >
        <mesh rotation={[0, 0, interactive.stopcockState === 'closed' ? 0 : Math.PI / 2]}>
          <boxGeometry args={[0.065, 0.018, 0.018]} />
          <meshStandardMaterial
            color={interactive.stopcockState === 'closed' ? '#0284C7' : '#10B981'}
            emissive={hovered === 'stopcock' ? '#38BDF8' : '#000000'}
            emissiveIntensity={0.45}
            roughness={0.35}
          />
        </mesh>
      </group>

      {/* Animated falling titrant droplet */}
      {interactive.stopcockState !== 'closed' && interactive.flaskSnapped && (
        <mesh ref={dropRef} position={[0.04, BENCH_Y + 0.22, 0]}>
          <sphereGeometry args={[0.006, 10, 10]} />
          <meshStandardMaterial color="#7DD3FC" transparent opacity={0.9} />
        </mesh>
      )}

      {/* Glowing Snap Target Ring under burette */}
      <mesh position={[0.04, BENCH_Y + 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.055, 0.072, 32]} />
        <meshBasicMaterial color={interactive.flaskSnapped ? '#10B981' : '#F59E0B'} side={THREE.DoubleSide} />
      </mesh>

      {/* Draggable Conical Erlenmeyer Flask */}
      <group
        position={interactive.flaskPos}
        onPointerOver={() => setHovered('flask')}
        onPointerOut={() => setHovered(null)}
        onPointerDown={handleFlaskDown}
        onPointerMove={handleFlaskMove}
        onPointerUp={handleFlaskUp}
      >
        {/* Outer borosilicate glass cone */}
        <mesh position={[0, 0.065, 0]} castShadow>
          <cylinderGeometry args={[0.018, 0.056, 0.13, 24]} />
          <meshStandardMaterial
            color="#FFFFFF"
            transparent
            opacity={0.36}
            roughness={0.08}
            metalness={0.1}
            emissive={draggingFlask ? '#10B981' : hovered === 'flask' ? '#38BDF8' : '#000000'}
            emissiveIntensity={draggingFlask ? 0.35 : hovered === 'flask' ? 0.2 : 0}
          />
        </mesh>
        {/* Solution inside flask (accurate phenolphthalein colour change!) */}
        <mesh position={[0, 0.036, 0]}>
          <cylinderGeometry args={[0.035, 0.051, 0.062, 24]} />
          <meshStandardMaterial color={liquidColor} transparent opacity={0.84} roughness={0.15} />
        </mesh>
      </group>

      {/* Benchtop Digital pH Meter with Live LCD */}
      <group position={[0.42, BENCH_Y + 0.06, 0.06]} rotation={[0, -0.25, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.24, 0.12, 0.14]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.4} metalness={0.1} />
        </mesh>
        {phMeterTex && (
          <mesh position={[0, 0.008, 0.072]}>
            <planeGeometry args={[0.21, 0.095]} />
            <meshBasicMaterial map={phMeterTex} />
          </mesh>
        )}
      </group>
    </group>
  );
};

// ============================================================================
// 3. BIOLOGY — COMPOUND MICROSCOPE OPERATION (bio_01)
// ============================================================================
const SLIDE_SNAPS: SnapPoint3D[] = [
  { id: 'microscope_stage', label: 'Microscope Mechanical Stage', position: [0, BENCH_Y + 0.17, 0.02], radius: 0.22 },
];
const OBJECTIVE_STEPS = [4, 10, 40, 100];

export const BiologyMicroscope3D: React.FC<ReferenceSceneProps> = ({
  params,
  onChangeParams,
  interactive,
  onUpdateInteractive,
  onDraggingChange,
  onSelectInstrument,
  onInteractionHint,
}) => {
  const [draggingSlide, setDraggingSlide] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);

  const objPower = params.objective_x ?? params.objective ?? 40;
  const objIndex = Math.max(0, OBJECTIVE_STEPS.indexOf(objPower));
  const stageLift = ((interactive.coarseFocus - 50) / 100) * 0.035;

  const handleSlideDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setDraggingSlide(true);
    onDraggingChange(true);
    onSelectInstrument?.('Prepared Glass Specimen Slide (Dragging)');
    onInteractionHint?.('Drag the glass slide onto the glowing stage target beneath the objective lenses.');
    (e.target as any)?.setPointerCapture?.(e.pointerId);
  };

  const handleSlideMove = (e: ThreeEvent<PointerEvent>) => {
    if (!draggingSlide) return;
    e.stopPropagation();
    const hit = raycastOntoPlane(e, new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, BENCH_Y + 0.08, 0));
    if (!hit) return;
    const clamped = clampToBench(hit.x, hit.z);
    const snapped = resolveSnapPoint(clamped, SLIDE_SNAPS);
    if (snapped) {
      onUpdateInteractive((prev) => ({
        ...prev,
        slidePos: [0, BENCH_Y + 0.18 + stageLift, 0.02],
        slideSnapped: true,
      }));
    } else {
      onUpdateInteractive((prev) => ({
        ...prev,
        slidePos: [clamped[0], BENCH_Y + 0.012, clamped[2]],
        slideSnapped: false,
      }));
    }
  };

  const handleSlideUp = (e: ThreeEvent<PointerEvent>) => {
    if (!draggingSlide) return;
    e.stopPropagation();
    setDraggingSlide(false);
    onDraggingChange(false);
    if (interactive.slideSnapped) {
      onInteractionHint?.('Slide clipped on stage! Click the revolving nosepiece to change objective (4×/10×/40×/100×) and inspect the Eyepiece View.');
    }
  };

  return (
    <group name="biology-microscope-reference">
      {/* Heavy optical microscope base + LED illuminator */}
      <mesh position={[0, BENCH_Y + 0.025, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.24, 0.05, 0.30]} />
        <meshStandardMaterial color="#F8FAFC" roughness={0.35} metalness={0.12} />
      </mesh>
      <mesh position={[0, BENCH_Y + 0.052, 0.02]}>
        <cylinderGeometry args={[0.028, 0.032, 0.015, 20]} />
        <meshStandardMaterial color="#FEF08A" emissive="#FDE047" emissiveIntensity={1.3} />
      </mesh>

      {/* Curved arm */}
      <mesh position={[0, BENCH_Y + 0.24, -0.10]} castShadow>
        <boxGeometry args={[0.055, 0.40, 0.065]} />
        <meshStandardMaterial color="#F1F5F9" roughness={0.35} metalness={0.15} />
      </mesh>

      {/* Mechanical Stage (moves vertically with coarse focus!) */}
      <group position={[0, BENCH_Y + 0.165 + stageLift, 0.02]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.19, 0.016, 0.19]} />
          <meshStandardMaterial color="#1E293B" roughness={0.45} metalness={0.4} />
        </mesh>
        {/* Stage target ring */}
        <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.022, 0.034, 24]} />
          <meshBasicMaterial color={interactive.slideSnapped ? '#10B981' : '#F59E0B'} side={THREE.DoubleSide} />
        </mesh>
      </group>

      {/* Clickable Revolving Nosepiece Turret with 4 color-coded Objectives */}
      <group
        position={[0, BENCH_Y + 0.34, 0.02]}
        rotation={[0, (objIndex * Math.PI) / 2, 0]}
        onPointerOver={() => setHovered('turret')}
        onPointerOut={() => setHovered(null)}
        onClick={(e) => {
          e.stopPropagation();
          const nextObj = OBJECTIVE_STEPS[(objIndex + 1) % OBJECTIVE_STEPS.length];
          onChangeParams({ objective_x: nextObj });
          onSelectInstrument?.(`Revolving Nosepiece (${nextObj}× Objective)`);
        }}
      >
        <mesh castShadow>
          <cylinderGeometry args={[0.048, 0.052, 0.028, 24]} />
          <meshStandardMaterial
            color="#334155"
            metalness={0.75}
            roughness={0.28}
            emissive={hovered === 'turret' ? '#10B981' : '#000000'}
            emissiveIntensity={0.4}
          />
        </mesh>
        {[
          { angle: 0, color: '#EF4444', len: 0.045 },
          { angle: Math.PI / 2, color: '#EAB308', len: 0.055 },
          { angle: Math.PI, color: '#3B82F6', len: 0.068 },
          { angle: (3 * Math.PI) / 2, color: '#F8FAFC', len: 0.075 },
        ].map((ob, idx) => (
          <mesh
            key={idx}
            position={[Math.sin(ob.angle) * 0.032, -0.02 - ob.len / 2, Math.cos(ob.angle) * 0.032]}
          >
            <cylinderGeometry args={[0.009, 0.007, ob.len, 12]} />
            <meshStandardMaterial color={ob.color} metalness={0.65} roughness={0.25} />
          </mesh>
        ))}
      </group>

      {/* Binocular Eyepiece Head */}
      <mesh position={[0, BENCH_Y + 0.44, -0.02]} rotation={[0.45, 0, 0]} castShadow>
        <cylinderGeometry args={[0.022, 0.026, 0.14, 16]} />
        <meshStandardMaterial color="#1E293B" metalness={0.5} roughness={0.35} />
      </mesh>

      {/* Clickable Coarse/Fine Focus Knob on side */}
      <mesh
        position={[0.045, BENCH_Y + 0.14, -0.10]}
        rotation={[0, 0, Math.PI / 2]}
        onPointerOver={() => setHovered('focus')}
        onPointerOut={() => setHovered(null)}
        onClick={(e) => {
          e.stopPropagation();
          onSelectInstrument?.('Fine Focus Knob (+5%)');
          onChangeParams({ focus_pct: Math.min(100, (params.focus_pct ?? 85) + 5) });
        }}
      >
        <cylinderGeometry args={[0.026, 0.026, 0.03, 18]} />
        <meshStandardMaterial
          color="#0F172A"
          roughness={0.4}
          emissive={hovered === 'focus' ? '#38BDF8' : '#000000'}
          emissiveIntensity={0.45}
        />
      </mesh>

      {/* Draggable Prepared Glass Specimen Slide */}
      <group
        position={
          interactive.slideSnapped
            ? [interactive.stageX * 0.025, BENCH_Y + 0.178 + stageLift, 0.02 + interactive.stageY * 0.025]
            : interactive.slidePos
        }
        onPointerOver={() => setHovered('slide')}
        onPointerOut={() => setHovered(null)}
        onPointerDown={handleSlideDown}
        onPointerMove={handleSlideMove}
        onPointerUp={handleSlideUp}
      >
        <mesh castShadow>
          <boxGeometry args={[0.11, 0.006, 0.038]} />
          <meshStandardMaterial
            color="#E0F2FE"
            transparent
            opacity={0.72}
            roughness={0.1}
            emissive={draggingSlide ? '#10B981' : hovered === 'slide' ? '#38BDF8' : '#000000'}
            emissiveIntensity={0.35}
          />
        </mesh>
        {/* Stained specimen coverslip center */}
        <mesh position={[0, 0.004, 0]}>
          <boxGeometry args={[0.026, 0.002, 0.026]} />
          <meshStandardMaterial color="#8B5CF6" transparent opacity={0.65} />
        </mesh>
      </group>
    </group>
  );
};

// ============================================================================
// 4. ELECTRONICS — OHM'S LAW (elec_01)
// ============================================================================
export const ElectronicsOhmsLaw3D: React.FC<ReferenceSceneProps> = ({
  params,
  onChangeParams,
  interactive,
  onUpdateInteractive,
  onSelectInstrument,
  onInteractionHint,
}) => {
  const [hovered, setHovered] = useState<string | null>(null);
  const v = params.voltage_v ?? params.voltage ?? 10;
  const r = params.resistance_ohm ?? params.resistance ?? 250;
  const allWires =
    interactive.wiresConnected.powerToSwitch &&
    interactive.wiresConnected.switchToResistor &&
    interactive.wiresConnected.resistorToMeter &&
    interactive.wiresConnected.meterToGround;
  const circuitClosed = allWires && interactive.switchClosed;
  const currentMa = circuitClosed ? (v / Math.max(1, r)) * 1000 : 0;

  const supplyTex = useMemo(
    () =>
      createDigitalLcdTexture(
        'DC POWER SUPPLY',
        `${v.toFixed(1)} V`,
        `OUTPUT: ${circuitClosed ? 'ACTIVE' : 'OPEN CKT'}`,
        '#0C192C',
        '#38BDF8'
      ),
    [v, circuitClosed]
  );
  const meterTex = useMemo(
    () =>
      createDigitalLcdTexture(
        'DIGITAL AMMETER',
        `${currentMa.toFixed(1)} mA`,
        `R=${r}Ω | ${circuitClosed ? 'CLOSED' : 'OPEN'}`,
        '#0D261D',
        circuitClosed ? '#4ADE80' : '#F59E0B'
      ),
    [currentMa, r, circuitClosed]
  );

  useEffect(() => () => supplyTex?.dispose(), [supplyTex]);
  useEffect(() => () => meterTex?.dispose(), [meterTex]);

  return (
    <group name="electronics-ohms-law-reference">
      {/* DC Bench Power Supply (Left) */}
      <group position={[-0.44, BENCH_Y + 0.08, -0.06]} rotation={[0, 0.22, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.26, 0.16, 0.18]} />
          <meshStandardMaterial color="#334155" roughness={0.45} metalness={0.35} />
        </mesh>
        {supplyTex && (
          <mesh position={[0, 0.015, 0.092]}>
            <planeGeometry args={[0.22, 0.095]} />
            <meshBasicMaterial map={supplyTex} />
          </mesh>
        )}
        {/* Clickable Voltage Dial (+2V wrap) */}
        <mesh
          position={[0.08, -0.05, 0.095]}
          rotation={[Math.PI / 2, 0, 0]}
          onPointerOver={() => setHovered('dial')}
          onPointerOut={() => setHovered(null)}
          onClick={(e) => {
            e.stopPropagation();
            const nextV = v >= 20 ? 2 : Number((v + 2).toFixed(1));
            onChangeParams({ voltage_v: nextV });
            onSelectInstrument?.(`DC Supply Voltage Dial (${nextV} V)`);
          }}
        >
          <cylinderGeometry args={[0.018, 0.018, 0.02, 16]} />
          <meshStandardMaterial
            color="#EF4444"
            emissive={hovered === 'dial' ? '#F87171' : '#000000'}
            emissiveIntensity={0.45}
          />
        </mesh>
      </group>

      {/* Center Solderless Breadboard */}
      <group position={[0, BENCH_Y + 0.012, 0.06]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.42, 0.024, 0.22]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.55} />
        </mesh>
        {/* Ceramic Resistor with color bands */}
        <mesh position={[0.04, 0.025, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.012, 0.012, 0.09, 14]} />
          <meshStandardMaterial color="#E7C99B" roughness={0.5} />
        </mesh>
        {/* Clickable 3D Toggle Switch */}
        <group
          position={[-0.11, 0.024, 0]}
          onPointerOver={() => setHovered('switch')}
          onPointerOut={() => setHovered(null)}
          onClick={(e) => {
            e.stopPropagation();
            onSelectInstrument?.(`Circuit Switch (${!interactive.switchClosed ? 'CLOSED' : 'OPEN'})`);
            onUpdateInteractive((prev) => ({ ...prev, switchClosed: !prev.switchClosed }));
          }}
        >
          <mesh>
            <boxGeometry args={[0.055, 0.02, 0.036]} />
            <meshStandardMaterial color="#1E293B" />
          </mesh>
          <mesh
            position={[0, 0.022, 0]}
            rotation={[0, 0, interactive.switchClosed ? -0.45 : 0.45]}
          >
            <cylinderGeometry args={[0.005, 0.005, 0.04, 10]} />
            <meshStandardMaterial
              color={interactive.switchClosed ? '#10B981' : '#F59E0B'}
              emissive={hovered === 'switch' ? '#38BDF8' : '#000000'}
              emissiveIntensity={0.45}
            />
          </mesh>
        </group>

        {/* Clickable Jumper Wire Terminal (Resistor -> Ammeter) */}
        <mesh
          position={[0.16, 0.032, 0]}
          onPointerOver={() => setHovered('wire')}
          onPointerOut={() => setHovered(null)}
          onClick={(e) => {
            e.stopPropagation();
            const nextConn = !interactive.wiresConnected.resistorToMeter;
            onUpdateInteractive((prev) => ({
              ...prev,
              wiresConnected: { ...prev.wiresConnected, resistorToMeter: nextConn },
            }));
            onSelectInstrument?.(nextConn ? 'Jumper Wire Connected' : 'Jumper Wire Disconnected');
            onInteractionHint?.(
              nextConn
                ? 'Circuit wire connected! Flip the toggle switch ON to measure current.'
                : 'Wire disconnected — click the amber terminal to reconnect the ammeter.'
            );
          }}
        >
          <boxGeometry args={[0.14, 0.012, 0.012]} />
          <meshStandardMaterial
            color={interactive.wiresConnected.resistorToMeter ? '#EF4444' : '#F59E0B'}
            transparent
            opacity={interactive.wiresConnected.resistorToMeter ? 1 : 0.45}
            emissive={hovered === 'wire' ? '#FBBF24' : '#000000'}
            emissiveIntensity={0.45}
          />
        </mesh>
      </group>

      {/* Digital Multimeter (Right) */}
      <group position={[0.44, BENCH_Y + 0.08, -0.04]} rotation={[0, -0.22, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.24, 0.16, 0.14]} />
          <meshStandardMaterial color="#D97706" roughness={0.45} />
        </mesh>
        {meterTex && (
          <mesh position={[0, 0.01, 0.072]}>
            <planeGeometry args={[0.20, 0.095]} />
            <meshBasicMaterial map={meterTex} />
          </mesh>
        )}
      </group>
    </group>
  );
};

// ============================================================================
// 5. ENGINEERING & ROBOTICS — GEAR RATIO ANALYSIS (eng_01)
// ============================================================================
function SpurGearMesh({
  radius,
  teeth,
  color,
  highlighted,
}: {
  radius: number;
  teeth: number;
  color: string;
  highlighted?: boolean;
}) {
  const visualTeeth = Math.max(8, Math.min(28, Math.round(teeth / 2)));
  return (
    <group>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[radius, radius, 0.032, 24]} />
        <meshStandardMaterial
          color={color}
          metalness={0.78}
          roughness={0.28}
          emissive={highlighted ? '#10B981' : '#000000'}
          emissiveIntensity={0.35}
        />
      </mesh>
      {Array.from({ length: visualTeeth }).map((_, i) => {
        const a = (i / visualTeeth) * Math.PI * 2;
        return (
          <mesh
            key={i}
            position={[Math.cos(a) * (radius + 0.008), Math.sin(a) * (radius + 0.008), 0]}
            rotation={[0, 0, a]}
          >
            <boxGeometry args={[0.018, 0.012, 0.03]} />
            <meshStandardMaterial color={color} metalness={0.78} roughness={0.28} />
          </mesh>
        );
      })}
    </group>
  );
}

export const EngineeringGearRig3D: React.FC<ReferenceSceneProps> = ({
  params,
  simulation,
  interactive,
  onUpdateInteractive,
  paused,
  onSelectInstrument,
}) => {
  const driverRef = useRef<THREE.Group>(null);
  const drivenRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState<string | null>(null);

  const n1 = params.n1 ?? 20;
  const n2 = params.n2 ?? 60;
  const rpm = params.rpm_in ?? params.rpm ?? 600;
  const ratio = n2 / Math.max(1, n1);
  const r1 = 0.065 + (n1 / 80) * 0.06;
  const r2 = 0.065 + (n2 / 80) * 0.06;

  const gaugeTex = useMemo(
    () =>
      createDigitalLcdTexture(
        'TORQUE & RPM GAUGE',
        `${simulation.primaryMetricValue} N·m`,
        `GR ${ratio.toFixed(2)}:1 | OUT ${Math.round(rpm / ratio)} RPM`,
        '#111827',
        '#34D399'
      ),
    [simulation.primaryMetricValue, ratio, rpm]
  );
  useEffect(() => () => gaugeTex?.dispose(), [gaugeTex]);

  useFrame((_, delta) => {
    if (paused || !interactive.motorRunning || !interactive.drivenGearMounted) return;
    const dt = Math.min(0.05, delta);
    const omega1 = (rpm / 60) * 0.35;
    if (driverRef.current) driverRef.current.rotation.z += omega1 * dt;
    if (drivenRef.current) drivenRef.current.rotation.z -= (omega1 / ratio) * dt;
  });

  return (
    <group name="engineering-gear-rig-reference">
      {/* Steel testbed frame */}
      <mesh position={[0, BENCH_Y + 0.02, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.72, 0.04, 0.28]} />
        <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.4} />
      </mesh>
      {/* Vertical mounting plate */}
      <mesh position={[0, BENCH_Y + 0.22, -0.05]} castShadow>
        <boxGeometry args={[0.64, 0.36, 0.025]} />
        <meshStandardMaterial color="#475569" metalness={0.6} roughness={0.42} />
      </mesh>

      {/* Driver Gear (Left — click to toggle motor ON/OFF) */}
      <group
        ref={driverRef}
        position={[-r1 - 0.008, BENCH_Y + 0.22, 0]}
        onPointerOver={() => setHovered('driver')}
        onPointerOut={() => setHovered(null)}
        onClick={(e) => {
          e.stopPropagation();
          onSelectInstrument?.(`Driver Gear (${n1}T) — Motor ${!interactive.motorRunning ? 'ON' : 'OFF'}`);
          onUpdateInteractive((prev) => ({ ...prev, motorRunning: !prev.motorRunning }));
        }}
      >
        <SpurGearMesh radius={r1} teeth={n1} color="#D97706" highlighted={hovered === 'driver'} />
      </group>

      {/* Driven Gear (Right — click to mount/unmount onto output shaft) */}
      <group
        ref={drivenRef}
        position={interactive.drivenGearMounted ? [r2 + 0.008, BENCH_Y + 0.22, 0] : [0.32, BENCH_Y + 0.06, 0.14]}
        onPointerOver={() => setHovered('driven')}
        onPointerOut={() => setHovered(null)}
        onClick={(e) => {
          e.stopPropagation();
          onSelectInstrument?.(`Driven Gear (${n2}T)`);
          onUpdateInteractive((prev) => ({ ...prev, drivenGearMounted: !prev.drivenGearMounted }));
        }}
      >
        <SpurGearMesh radius={r2} teeth={n2} color="#0284C7" highlighted={hovered === 'driven'} />
      </group>

      {/* Bench Torque & RPM Digital Gauge */}
      <group position={[-0.44, BENCH_Y + 0.07, 0.12]} rotation={[0, 0.3, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.24, 0.12, 0.12]} />
          <meshStandardMaterial color="#0F172A" roughness={0.4} />
        </mesh>
        {gaugeTex && (
          <mesh position={[0, 0.005, 0.062]}>
            <planeGeometry args={[0.21, 0.095]} />
            <meshBasicMaterial map={gaugeTex} />
          </mesh>
        )}
      </group>
    </group>
  );
};

// ============================================================================
// 6. AI & COMPUTER SCIENCE — LINEAR REGRESSION WORKSTATION (ai_01)
// ============================================================================
export const AiLinearRegression3D: React.FC<ReferenceSceneProps> = ({
  params,
  interactive,
  onSelectInstrument,
}) => {
  const m = params.slope_m ?? params.m ?? 2.0;
  const b = params.intercept_b ?? params.b ?? 1.0;
  const metrics = useMemo(
    () => computeLinearRegressionMetrics(interactive.datasetPoints, m, b),
    [interactive.datasetPoints, m, b]
  );
  const monitorTex = useMemo(
    () => createRegressionMonitorTexture(interactive.datasetPoints, m, b, metrics.mse, metrics.r2),
    [interactive.datasetPoints, m, b, metrics.mse, metrics.r2]
  );
  useEffect(() => () => monitorTex?.dispose(), [monitorTex]);

  return (
    <group name="ai-linear-regression-reference">
      {/* Monitor stand */}
      <mesh position={[0, BENCH_Y + 0.015, -0.08]} castShadow>
        <boxGeometry args={[0.22, 0.03, 0.16]} />
        <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.3} />
      </mesh>
      <mesh position={[0, BENCH_Y + 0.14, -0.10]}>
        <boxGeometry args={[0.04, 0.24, 0.03]} />
        <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.3} />
      </mesh>
      {/* Monitor bezel + live regression plot screen */}
      <group
        position={[0, BENCH_Y + 0.30, -0.08]}
        onClick={(e) => {
          e.stopPropagation();
          onSelectInstrument?.('ML Training Monitor (Live OLS Plot)');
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
      {/* Workstation tower & keyboard */}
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
