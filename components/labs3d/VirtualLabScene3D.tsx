'use client';

/**
 * XPEDITION Phase 7C.2 / 7C.6 / 7C.7 / 7C.13 — Genuine Real-Time 3D University Research Lab
 *
 * Renders a modern, bright university scientific research facility (white neutral walls,
 * epoxy-resin benchtop, brushed stainless steel, frosted glass partitions, overhead linear
 * LED daylight fixtures) with our original PBR GLB scientific apparatus (`public/labs3d/models/*.glb`)
 * and equation-driven real-time 3D scientific visual effects.
 *
 * Zero fantasy/medieval World reuse. Full WebGL2 context-loss recovery, 4 graphics presets
 * (Low / Medium / High / Ultra), Android background pause, and mouse/touch OrbitControls.
 */

import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, OrbitControls, useGLTF } from '@react-three/drei';
import { getDepartmentMeta, getInstrumentById } from '@/lib/labs/instrumentRegistry';
import { LAB_GRAPHICS_PRESETS } from '@/lib/labs/labOfflineAndArVr';
import { ANDROID_LIFECYCLE_EVENT } from '@/lib/android/nativeBridge';
import {
  type InteractiveLabState,
  type LabCameraPresetId,
} from '@/lib/labs/interactionEngine';
import {
  getExperimentInteractionSpec,
  resolveExperimentArchetype,
} from '@/lib/labs/experimentArchetypes';
import {
  AiLinearRegression3D,
  BiologyMicroscope3D,
  ChemistryTitration3D,
  ElectronicsOhmsLaw3D,
  EngineeringGearRig3D,
  PhysicsPendulum3D,
} from './reference/ReferenceDepartmentScenes3D';
import {
  AiComputationalMonitor3D,
  ChemistryElectroSpectro3D,
  EngineeringRoboticsRig3D,
  PhysicsEmCoilBench3D,
  PhysicsMechanicsTrack3D,
  PhysicsOpticsWaveBench3D,
  PhysicsThermalFluid3D,
} from './universal/UniversalInteractiveScenes3D';
import type { LabExperimentDefinition, LabGraphicsQuality, LabSimulationOutput } from '@/lib/labs/types';

interface VirtualLabScene3DProps {
  experiment: LabExperimentDefinition;
  simulation: LabSimulationOutput;
  quality: LabGraphicsQuality;
  paused: boolean;
  params?: Record<string, number>;
  onChangeParams?: (patch: Record<string, number>) => void;
  interactive?: InteractiveLabState;
  onUpdateInteractive?: (updater: (prev: InteractiveLabState) => InteractiveLabState) => void;
  onSelectInstrument?: (instrumentName: string) => void;
  onInteractionHint?: (hint: string) => void;
}

function LabCameraRig({
  presetPos,
  presetTarget,
  revision,
  controlsRef,
}: {
  presetPos: [number, number, number];
  presetTarget: [number, number, number];
  revision: number;
  controlsRef: React.RefObject<any>;
}) {
  const { camera } = useThree();
  const goalPos = useMemo(() => new THREE.Vector3(...presetPos), [presetPos]);
  const goalTarget = useMemo(() => new THREE.Vector3(...presetTarget), [presetTarget]);
  const animatingRef = useRef(false);

  useEffect(() => {
    animatingRef.current = true;
  }, [revision, goalPos, goalTarget]);

  useFrame((_, delta) => {
    if (!animatingRef.current) return;
    const t = Math.min(1, delta * 6);
    camera.position.lerp(goalPos, t);
    if (controlsRef.current?.target) {
      controlsRef.current.target.lerp(goalTarget, t);
      controlsRef.current.update();
    }
    if (camera.position.distanceTo(goalPos) < 0.015) {
      animatingRef.current = false;
    }
  });

  return null;
}

class LabAssetBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }
  componentDidCatch(error: unknown) {
    console.warn('[VirtualLabScene3D] Apparatus asset fallback:', error);
  }
  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function LabGlbModel({
  modelKey,
  position,
  scale = 1,
  rotation = [0, 0, 0],
  onClick,
}: {
  modelKey: string;
  position: [number, number, number];
  scale?: number;
  rotation?: [number, number, number];
  onClick?: () => void;
}) {
  const { scene } = useGLTF(`/labs3d/models/${modelKey}.glb`);
  const cloned = useMemo(() => scene.clone(true), [scene]);
  return (
    <primitive
      object={cloned}
      position={position}
      scale={scale}
      rotation={rotation}
      onClick={(e: any) => {
        e.stopPropagation();
        onClick?.();
      }}
    />
  );
}

/**
 * Equation-driven real-time 3D scientific visual effects (pendulum oscillation,
 * liquid level & color, bubbles, optical laser rays, magnetic field rings, current pulses).
 */
function ScientificVisualEffects3D({
  experiment,
  simulation,
  paused,
  particleCount,
}: {
  experiment: LabExperimentDefinition;
  simulation: LabSimulationOutput;
  paused: boolean;
  particleCount: number;
}) {
  const pendulumRef = useRef<THREE.Group>(null);
  const effectGroupRef = useRef<THREE.Group>(null);
  const bubbleRefs = useRef<Array<THREE.Mesh | null>>([]);

  const vs = simulation.visualState;
  const benchY = 0.86;

  useFrame((state) => {
    if (paused) return;
    const t = state.clock.getElapsedTime();

    if (pendulumRef.current) {
      const freq = Math.max(0.25, Math.min(4, vs.frequencyHz || 0.7));
      const ampRad = ((vs.angleDeg || 10) * Math.PI) / 180;
      pendulumRef.current.rotation.z = Math.sin(t * freq * Math.PI * 2) * ampRad;
    }

    if (effectGroupRef.current && vs.effectType === 'magnetic_field') {
      effectGroupRef.current.rotation.x = t * (0.8 + vs.intensity * 1.5);
    }

    if (vs.effectType === 'bubbles') {
      const count = Math.min(14, Math.max(4, Math.floor(particleCount / 4)));
      for (let i = 0; i < count; i++) {
        const m = bubbleRefs.current[i];
        if (!m) continue;
        const cycle = ((t * (0.4 + vs.intensity * 0.9) + i * 0.17) % 1);
        m.position.y = benchY + 0.03 + cycle * 0.14;
      }
    }
  });

  const liquidColor = vs.liquidColorHex || '#14B8A6';
  const liquidH = Math.max(0.02, Math.min(0.11, (vs.liquidLevel ?? 0.6) * 0.11));

  return (
    <group>
      {/* Dynamic liquid fill for chemistry & fluid experiments */}
      {(experiment.visualScenePreset === 'titration_glassware' ||
        experiment.visualScenePreset === 'electrolysis_spectrometer' ||
        experiment.visualScenePreset === 'thermal_fluid_rig') && (
        <mesh position={[0.04, benchY + liquidH / 2 + 0.008, 0]} castShadow>
          <cylinderGeometry args={[0.038, 0.041, liquidH, 24]} />
          <meshStandardMaterial
            color={liquidColor}
            transparent
            opacity={0.78}
            roughness={0.12}
            metalness={0.05}
          />
        </mesh>
      )}

      {/* Animated pendulum bob for mechanics experiments */}
      {experiment.visualScenePreset === 'pendulum_mechanics' && (
        <group ref={pendulumRef} position={[0, benchY + 0.64, 0]}>
          <mesh position={[0, -0.24, 0]}>
            <cylinderGeometry args={[0.0025, 0.0025, 0.48, 8]} />
            <meshStandardMaterial color="#94A3B8" metalness={0.8} roughness={0.3} />
          </mesh>
          <mesh position={[0, -0.49, 0]} castShadow>
            <sphereGeometry args={[0.032, 20, 16]} />
            <meshStandardMaterial color="#D4AF37" metalness={0.88} roughness={0.22} />
          </mesh>
        </group>
      )}

      {/* Optical laser rays */}
      {vs.effectType === 'optical_rays' && (
        <group position={[0, benchY + 0.165, 0]}>
          <mesh position={[-0.18, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.0035, 0.0035, 0.36, 10]} />
            <meshStandardMaterial color="#EF4444" emissive="#EF4444" emissiveIntensity={1.6} />
          </mesh>
          <mesh
            position={[0.18, 0, 0]}
            rotation={[0, 0, Math.PI / 2 - (((vs.angleDeg || 12) - 30) * Math.PI) / 360]}
          >
            <cylinderGeometry args={[0.0035, 0.0035, 0.38, 10]} />
            <meshStandardMaterial color="#38BDF8" emissive="#38BDF8" emissiveIntensity={1.4} />
          </mesh>
        </group>
      )}

      {/* Magnetic flux rings */}
      {vs.effectType === 'magnetic_field' && (
        <group ref={effectGroupRef} position={[0, benchY + 0.12, 0]}>
          {[0.09, 0.13, 0.17].map((rad, idx) => (
            <mesh key={idx} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[rad, 0.003, 10, 32]} />
              <meshStandardMaterial
                color="#38BDF8"
                emissive="#0284C7"
                emissiveIntensity={0.6 + vs.intensity}
                transparent
                opacity={0.75}
              />
            </mesh>
          ))}
        </group>
      )}

      {/* Rising gas bubbles */}
      {vs.effectType === 'bubbles' &&
        Array.from({ length: Math.min(14, Math.max(4, Math.floor(particleCount / 4))) }).map((_, i) => (
          <mesh
            key={i}
            ref={(el) => {
              bubbleRefs.current[i] = el;
            }}
            position={[
              0.04 + Math.cos(i * 1.9) * 0.022,
              benchY + 0.04 + (i % 5) * 0.02,
              Math.sin(i * 1.9) * 0.022,
            ]}
          >
            <sphereGeometry args={[0.0055, 8, 8]} />
            <meshStandardMaterial color="#E0F2FE" emissive="#BAE6FD" emissiveIntensity={0.4} transparent opacity={0.8} />
          </mesh>
        ))}

      {/* Current flow glow */}
      {vs.effectType === 'current_flow' && (
        <mesh position={[0, benchY + 0.06, 0.08]}>
          <sphereGeometry args={[0.014, 14, 14]} />
          <meshStandardMaterial
            color="#F59E0B"
            emissive="#F59E0B"
            emissiveIntensity={0.4 + vs.intensity * 1.8}
          />
        </mesh>
      )}

      {/* Heat glow plate */}
      {vs.effectType === 'heat_glow' && (
        <mesh position={[0.04, benchY + 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.065, 24]} />
          <meshStandardMaterial
            color="#EA580C"
            emissive="#F97316"
            emissiveIntensity={0.3 + vs.intensity * 1.6}
          />
        </mesh>
      )}
    </group>
  );
}

/**
 * Modern University Research Facility Room Shell (Bright neutral white architecture,
 * stainless steel bench frame, dark epoxy-resin lab top, glass partition, LED daylight strip).
 */
function UniversityLabEnvironment({
  departmentId,
  shadowsEnabled,
}: {
  departmentId: LabExperimentDefinition['department'];
  shadowsEnabled: boolean;
}) {
  const dept = getDepartmentMeta(departmentId);

  return (
    <group>
      {/* Clean epoxy floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow={shadowsEnabled}>
        <planeGeometry args={[12, 12]} />
        <meshStandardMaterial color="#E5E9F0" roughness={0.62} metalness={0.04} />
      </mesh>

      {/* Back & side neutral university lab walls */}
      <mesh position={[0, 1.8, -2.2]} receiveShadow={shadowsEnabled}>
        <boxGeometry args={[9.5, 3.6, 0.12]} />
        <meshStandardMaterial color={dept.wallTintHex} roughness={0.82} />
      </mesh>
      <mesh position={[-4.2, 1.8, 0.6]} rotation={[0, Math.PI / 2, 0]}>
        <boxGeometry args={[6.0, 3.6, 0.12]} />
        <meshStandardMaterial color="#F8FAFC" roughness={0.85} />
      </mesh>

      {/* Frosted glass safety partition on right */}
      <mesh position={[3.6, 1.6, -0.4]} rotation={[0, -Math.PI / 2, 0]}>
        <boxGeometry args={[3.8, 2.8, 0.04]} />
        <meshStandardMaterial color="#E0F2FE" transparent opacity={0.28} roughness={0.12} metalness={0.1} />
      </mesh>

      {/* Department color accent band & upper storage cabinets */}
      <mesh position={[0, 2.75, -2.12]}>
        <boxGeometry args={[6.2, 0.08, 0.04]} />
        <meshStandardMaterial color={dept.accentHex} roughness={0.35} />
      </mesh>
      {[-1.5, 0, 1.5].map((cx, i) => (
        <mesh key={i} position={[cx, 2.3, -1.96]} castShadow={shadowsEnabled}>
          <boxGeometry args={[1.25, 0.65, 0.34]} />
          <meshStandardMaterial color="#FFFFFF" roughness={0.4} metalness={0.05} />
        </mesh>
      ))}

      {/* Overhead linear daylight LED bar */}
      <mesh position={[0, 3.2, -0.1]}>
        <boxGeometry args={[2.6, 0.06, 0.18]} />
        <meshStandardMaterial color="#FFFFFF" emissive="#F8FAFC" emissiveIntensity={1.2} />
      </mesh>

      {/* Primary modern laboratory workbench (height 0.85m) */}
      <mesh position={[0, 0.83, 0]} receiveShadow={shadowsEnabled} castShadow={shadowsEnabled}>
        <boxGeometry args={[2.3, 0.06, 1.05]} />
        <meshStandardMaterial color={dept.benchSurfaceHex} roughness={0.42} metalness={0.12} />
      </mesh>
      {/* Brushed stainless-steel legs */}
      {[
        [-1.05, 0.4, -0.42],
        [1.05, 0.4, -0.42],
        [-1.05, 0.4, 0.42],
        [1.05, 0.4, 0.42],
      ].map(([lx, ly, lz], i) => (
        <mesh key={i} position={[lx, ly, lz]} castShadow={shadowsEnabled}>
          <boxGeometry args={[0.06, 0.8, 0.06]} />
          <meshStandardMaterial color="#CBD5E1" metalness={0.85} roughness={0.28} />
        </mesh>
      ))}

      {/* Side stainless sink unit */}
      <mesh position={[-1.65, 0.43, -0.25]} castShadow={shadowsEnabled}>
        <boxGeometry args={[0.75, 0.86, 0.85]} />
        <meshStandardMaterial color="#F1F5F9" roughness={0.45} metalness={0.15} />
      </mesh>
      <mesh position={[-1.65, 0.87, -0.25]}>
        <boxGeometry args={[0.52, 0.02, 0.48]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.88} roughness={0.25} />
      </mesh>
    </group>
  );
}

export const VirtualLabScene3D: React.FC<VirtualLabScene3DProps> = ({
  experiment,
  simulation,
  quality,
  paused,
  params = {},
  onChangeParams = () => {},
  interactive,
  onUpdateInteractive = () => {},
  onSelectInstrument,
  onInteractionHint,
}) => {
  const [contextLost, setContextLost] = useState(false);
  const [backgrounded, setBackgrounded] = useState(false);
  const [isDraggingObject, setIsDraggingObject] = useState(false);
  const [cameraPresetId, setCameraPresetId] = useState<LabCameraPresetId>('overview');
  const [cameraRevision, setCameraRevision] = useState(0);
  const controlsRef = useRef<any>(null);
  const preset = LAB_GRAPHICS_PRESETS[quality];
  const interactionSpec = useMemo(
    () => getExperimentInteractionSpec(experiment.id),
    [experiment.id]
  );
  const archetype = useMemo(
    () => resolveExperimentArchetype(experiment.id),
    [experiment.id]
  );
  const cameraPresets = interactionSpec.cameraPresets;
  const activeCam = cameraPresets[cameraPresetId] || cameraPresets.overview;

  useEffect(() => {
    const onVis = () => setBackgrounded(document.visibilityState === 'hidden');
    const onAndroid = (ev: Event) => {
      const detail = (ev as CustomEvent<{ isActive?: boolean }>).detail;
      if (detail && typeof detail.isActive === 'boolean') {
        setBackgrounded(!detail.isActive);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener(ANDROID_LIFECYCLE_EVENT, onAndroid);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener(ANDROID_LIFECYCLE_EVENT, onAndroid);
    };
  }, []);

  // Resolve primary + secondary apparatus GLB keys for this experiment
  const apparatusList = useMemo(() => {
    const ids = experiment.requiredApparatusIds.slice(0, 3);
    const items = ids
      .map((id) => getInstrumentById(id))
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
    const uniqueByModel: typeof items = [];
    const seen = new Set<string>();
    for (const item of items) {
      if (!seen.has(item.glbModelKey)) {
        seen.add(item.glbModelKey);
        uniqueByModel.push(item);
      }
    }
    return uniqueByModel;
  }, [experiment.requiredApparatusIds]);

  const benchY = 0.86;
  const slots: Array<[number, number, number]> = [
    [0, benchY, 0],
    [0.52, benchY, -0.08],
    [-0.52, benchY, -0.08],
  ];

  return (
    <div
      data-testid="xpedition-virtual-lab-3d"
      data-department={experiment.department}
      data-quality={quality}
      className="relative w-full h-full min-h-[340px] bg-[#E8EEF5] overflow-hidden select-none touch-none rounded-2xl"
    >
      {contextLost && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-900/80 text-white p-4 text-center text-xs">
          WebGL rendering context paused to conserve device memory. Tap to restore 3D laboratory.
        </div>
      )}

      {/* Camera Inspection Presets Toolbar (Overview / Close-Up / Scale Inspection) */}
      <div
        data-testid="lab-camera-presets"
        className="absolute bottom-3 left-3 z-20 flex flex-wrap items-center gap-1 rounded-xl bg-slate-950/80 backdrop-blur-sm p-1 text-white shadow-lg"
      >
        {(['overview', 'closeup', 'scale'] as LabCameraPresetId[]).map((cid) => (
          <button
            key={cid}
            type="button"
            data-testid={`cam-preset-${cid}`}
            onClick={() => {
              setCameraPresetId(cid);
              setCameraRevision((r) => r + 1);
            }}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
              cameraPresetId === cid ? 'bg-[#14543D] text-white' : 'hover:bg-white/10 text-slate-200'
            }`}
          >
            {cameraPresets[cid].label}
          </button>
        ))}
      </div>

      <Canvas
        shadows={preset.shadowsEnabled}
        dpr={[1, preset.maxDpr]}
        frameloop={backgrounded ? 'demand' : 'always'}
        camera={{ position: activeCam.position, fov: 44, near: 0.05, far: 40 }}
        gl={{
          antialias: preset.antialias,
          powerPreference: quality === 'low' ? 'default' : 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            setContextLost(true);
          });
          gl.domElement.addEventListener('webglcontextrestored', () => setContextLost(false));
        }}
      >
        <color attach="background" args={['#E8EEF5']} />
        <ambientLight intensity={0.65} />
        <hemisphereLight args={['#FFFFFF', '#CBD5E1', 0.55]} />
        <directionalLight
          position={[2.5, 4.2, 2.8]}
          intensity={1.35}
          castShadow={preset.shadowsEnabled}
          shadow-mapSize={[preset.shadowMapSize, preset.shadowMapSize]}
        />
        <pointLight position={[-1.8, 2.6, 1.2]} intensity={0.45} color="#E0F2FE" />

        {/* 100% Local Procedural University Lab Studio IBL (Zero external CDN / zero CSP failures) */}
        {quality !== 'low' && (
          <Environment resolution={256} frames={1} environmentIntensity={preset.envMapIntensity * 0.55}>
            <Lightformer
              form="rect"
              intensity={2.2}
              color="#FFFFFF"
              position={[0, 4, 0]}
              rotation={[Math.PI / 2, 0, 0]}
              scale={[5, 1.8, 1]}
            />
            <Lightformer
              form="rect"
              intensity={1.1}
              color="#E0F2FE"
              position={[-3.5, 2, 1.5]}
              rotation={[0, Math.PI / 2, 0]}
              scale={[3.5, 2, 1]}
            />
            <Lightformer
              form="rect"
              intensity={0.9}
              color="#F8FAFC"
              position={[3.5, 2, -0.5]}
              rotation={[0, -Math.PI / 2, 0]}
              scale={[3.5, 2, 1]}
            />
          </Environment>
        )}

        <UniversityLabEnvironment
          departmentId={experiment.department}
          shadowsEnabled={preset.shadowsEnabled}
        />

        {interactive && (
          <LabAssetBoundary>
            {archetype === 'physics_pendulum' && (
              <PhysicsPendulum3D
                params={params}
                onChangeParams={onChangeParams}
                simulation={simulation}
                interactive={interactive}
                onUpdateInteractive={onUpdateInteractive}
                paused={paused}
                onDraggingChange={setIsDraggingObject}
                onSelectInstrument={onSelectInstrument}
                onInteractionHint={onInteractionHint}
              />
            )}
            {archetype === 'physics_mechanics_track' && (
              <PhysicsMechanicsTrack3D
                experiment={experiment}
                params={params}
                onChangeParams={onChangeParams}
                simulation={simulation}
                interactive={interactive}
                onUpdateInteractive={onUpdateInteractive}
                paused={paused}
                onDraggingChange={setIsDraggingObject}
                onSelectInstrument={onSelectInstrument}
                onInteractionHint={onInteractionHint}
              />
            )}
            {archetype === 'physics_thermal_fluid' && (
              <PhysicsThermalFluid3D
                experiment={experiment}
                params={params}
                onChangeParams={onChangeParams}
                simulation={simulation}
                interactive={interactive}
                onUpdateInteractive={onUpdateInteractive}
                paused={paused}
                onDraggingChange={setIsDraggingObject}
                onSelectInstrument={onSelectInstrument}
                onInteractionHint={onInteractionHint}
              />
            )}
            {archetype === 'physics_optics_wave' && (
              <PhysicsOpticsWaveBench3D
                experiment={experiment}
                params={params}
                onChangeParams={onChangeParams}
                simulation={simulation}
                interactive={interactive}
                onUpdateInteractive={onUpdateInteractive}
                paused={paused}
                onDraggingChange={setIsDraggingObject}
                onSelectInstrument={onSelectInstrument}
                onInteractionHint={onInteractionHint}
              />
            )}
            {archetype === 'physics_em_coil' && (
              <PhysicsEmCoilBench3D
                experiment={experiment}
                params={params}
                onChangeParams={onChangeParams}
                simulation={simulation}
                interactive={interactive}
                onUpdateInteractive={onUpdateInteractive}
                paused={paused}
                onDraggingChange={setIsDraggingObject}
                onSelectInstrument={onSelectInstrument}
                onInteractionHint={onInteractionHint}
              />
            )}
            {archetype === 'chemistry_glassware' && (
              <ChemistryTitration3D
                params={params}
                onChangeParams={onChangeParams}
                simulation={simulation}
                interactive={interactive}
                onUpdateInteractive={onUpdateInteractive}
                paused={paused}
                onDraggingChange={setIsDraggingObject}
                onSelectInstrument={onSelectInstrument}
                onInteractionHint={onInteractionHint}
              />
            )}
            {archetype === 'chemistry_electro_spectro' && (
              <ChemistryElectroSpectro3D
                experiment={experiment}
                params={params}
                onChangeParams={onChangeParams}
                simulation={simulation}
                interactive={interactive}
                onUpdateInteractive={onUpdateInteractive}
                paused={paused}
                onDraggingChange={setIsDraggingObject}
                onSelectInstrument={onSelectInstrument}
                onInteractionHint={onInteractionHint}
              />
            )}
            {archetype === 'biology_microscope_assay' && (
              <BiologyMicroscope3D
                params={params}
                onChangeParams={onChangeParams}
                simulation={simulation}
                interactive={interactive}
                onUpdateInteractive={onUpdateInteractive}
                paused={paused}
                onDraggingChange={setIsDraggingObject}
                onSelectInstrument={onSelectInstrument}
                onInteractionHint={onInteractionHint}
              />
            )}
            {archetype === 'electronics_circuit_bench' && (
              <ElectronicsOhmsLaw3D
                params={params}
                onChangeParams={onChangeParams}
                simulation={simulation}
                interactive={interactive}
                onUpdateInteractive={onUpdateInteractive}
                paused={paused}
                onDraggingChange={setIsDraggingObject}
                onSelectInstrument={onSelectInstrument}
                onInteractionHint={onInteractionHint}
              />
            )}
            {archetype === 'engineering_gear_rig' && (
              <EngineeringGearRig3D
                params={params}
                onChangeParams={onChangeParams}
                simulation={simulation}
                interactive={interactive}
                onUpdateInteractive={onUpdateInteractive}
                paused={paused}
                onDraggingChange={setIsDraggingObject}
                onSelectInstrument={onSelectInstrument}
                onInteractionHint={onInteractionHint}
              />
            )}
            {archetype === 'engineering_robotics_mech' && (
              <EngineeringRoboticsRig3D
                experiment={experiment}
                params={params}
                onChangeParams={onChangeParams}
                simulation={simulation}
                interactive={interactive}
                onUpdateInteractive={onUpdateInteractive}
                paused={paused}
                onDraggingChange={setIsDraggingObject}
                onSelectInstrument={onSelectInstrument}
                onInteractionHint={onInteractionHint}
              />
            )}
            {archetype === 'ai_computational_bench' &&
              (experiment.id === 'ai_01' ? (
                <AiLinearRegression3D
                  params={params}
                  onChangeParams={onChangeParams}
                  simulation={simulation}
                  interactive={interactive}
                  onUpdateInteractive={onUpdateInteractive}
                  paused={paused}
                  onDraggingChange={setIsDraggingObject}
                  onSelectInstrument={onSelectInstrument}
                  onInteractionHint={onInteractionHint}
                />
              ) : (
                <AiComputationalMonitor3D
                  experiment={experiment}
                  params={params}
                  onChangeParams={onChangeParams}
                  simulation={simulation}
                  interactive={interactive}
                  onUpdateInteractive={onUpdateInteractive}
                  paused={paused}
                  onDraggingChange={setIsDraggingObject}
                  onSelectInstrument={onSelectInstrument}
                  onInteractionHint={onInteractionHint}
                />
              ))}
          </LabAssetBoundary>
        )}

        {preset.shadowsEnabled && (
          <Suspense fallback={null}>
            <ContactShadows
              position={[0, benchY + 0.002, 0]}
              opacity={0.35}
              scale={2.5}
              blur={1.8}
              frames={1}
              resolution={256}
            />
          </Suspense>
        )}

        <LabCameraRig
          presetPos={activeCam.position}
          presetTarget={activeCam.target}
          revision={cameraRevision}
          controlsRef={controlsRef}
        />

        <OrbitControls
          ref={controlsRef}
          enabled={!isDraggingObject}
          target={activeCam.target}
          enableDamping
          dampingFactor={0.08}
          enablePan
          enableZoom
          enableRotate
          minDistance={0.45}
          maxDistance={4.2}
          maxPolarAngle={Math.PI * 0.49}
        />
      </Canvas>
    </div>
  );
};
