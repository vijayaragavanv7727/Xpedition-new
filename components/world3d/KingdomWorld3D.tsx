'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Sky, useGLTF } from '@react-three/drei';
import {
  Activity,
  Camera,
  Compass,
  ExternalLink,
  Flame,
  Layers,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { getStoreData } from '@/lib/store';
import {
  CAMERA_PRESETS,
  GRAPHICS_PRESETS,
  WORLD_TAGLINE,
  WORLD_TITLE,
  detectInitialGraphicsQuality,
} from '@/lib/world3d/config';
import {
  KINGDOM_BUILDINGS,
  getBuildingById,
  getBuildingWorldPosition,
  type KingdomBuildingDefinition,
} from '@/lib/world3d/buildings';
import type {
  CameraPresetId,
  GraphicsQuality,
  World3DDiagnostics,
} from '@/lib/world3d/types';
import { TerrainAndWater3D } from './TerrainAndWater3D';
import { ForestInstanced3D } from './ForestInstanced3D';
import { SettlementBuildings3D } from './SettlementBuildings3D';
import { AnimatedVillagers3D } from './AnimatedVillagers3D';
import { CameraRig3D, type CameraGoal } from './CameraRig3D';

useGLTF.preload('/world3d/models/academy_hall.glb');
useGLTF.preload('/world3d/models/craftsman_workshop.glb');
useGLTF.preload('/world3d/models/scholar_cottage.glb');
useGLTF.preload('/world3d/models/stone_arch_bridge.glb');
useGLTF.preload('/world3d/models/villager_scholar.glb');
// Preload lightweight LOD1 forest GLBs so switching to LOW has zero Suspense hitch
useGLTF.preload('/world3d/models/tree_oak_broadleaf_lod1.glb');
useGLTF.preload('/world3d/models/tree_birch_golden_lod1.glb');
useGLTF.preload('/world3d/models/tree_alpine_pine_lod1.glb');
useGLTF.preload('/world3d/models/mossy_boulder_cluster_lod1.glb');

function detectWebGLAvailable(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext('webgl', { failIfMajorPerformanceCaveat: false });
    return Boolean(gl);
  } catch {
    return false;
  }
}

/** Sunlit floating golden forest pollen motes (enabled selectively on HIGH / ULTRA) */
function SunlitAtmosphereMotes({ count, reducedMotion }: { count: number; reducedMotion: boolean }) {
  const pointsRef = useRef<THREE.Points>(null);
  const geom = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996;
      const r = 4 + ((i * 7.13) % 24);
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = 2.6 + ((i * 1.97) % 7.5);
      pos[i * 3 + 2] = Math.sin(a) * r;
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, [count]);

  const mat = useMemo(
    () =>
      new THREE.PointsMaterial({
        color: '#ffe9a8',
        size: 0.05,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
      }),
    []
  );

  useEffect(() => {
    return () => {
      geom.dispose();
      mat.dispose();
    };
  }, [geom, mat]);

  useFrame((state) => {
    if (reducedMotion || !pointsRef.current) return;
    pointsRef.current.rotation.y = state.clock.elapsedTime * 0.025;
    pointsRef.current.position.y = Math.sin(state.clock.elapsedTime * 0.45) * 0.35;
  });

  return <points ref={pointsRef} geometry={geom} material={mat} />;
}

const VIEWPOINT_ORDER: CameraPresetId[] = ['aerial', 'ground', 'closeup', 'forest', 'waterfall', 'villager'];

export default function KingdomWorld3D() {
  const [webglSupported, setWebglSupported] = useState<boolean>(true);
  const [contextLost, setContextLost] = useState<boolean>(false);
  const [tabHidden, setTabHidden] = useState<boolean>(false);
  const [quality, setQuality] = useState<GraphicsQuality>('medium');
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [showDiagnostics, setShowDiagnostics] = useState<boolean>(false); // Strictly hidden by default!
  const [selectedBuilding, setSelectedBuilding] = useState<KingdomBuildingDefinition | null>(null);
  const [activePreset, setActivePreset] = useState<CameraPresetId>('aerial');
  const [diagnostics, setDiagnostics] = useState<World3DDiagnostics | null>(null);
  const [learnerStats, setLearnerStats] = useState({ level: 1, xp: 0, streak: 0 });

  const primaryVillagerPosRef = useRef<[number, number, number]>([0.2, 2.22, 1.8]);

  const [cameraGoal, setCameraGoal] = useState<CameraGoal>({
    position: CAMERA_PRESETS.aerial.position,
    target: CAMERA_PRESETS.aerial.target,
    revision: 0,
  });

  useEffect(() => {
    setWebglSupported(detectWebGLAvailable());
    setQuality(detectInitialGraphicsQuality());

    if (typeof window !== 'undefined') {
      const isMobile = window.innerWidth < 768;
      if (isMobile) {
        setActivePreset('mobile');
        setCameraGoal({
          position: CAMERA_PRESETS.mobile.position,
          target: CAMERA_PRESETS.mobile.target,
          revision: 0,
        });
      }
      const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
      if (mq?.matches) setReducedMotion(true);
    }

    try {
      const store = getStoreData();
      const verifiedAttempts = (store?.attempts ?? []).filter((a) => a.isCorrect && !a.isVoid);
      const xp = verifiedAttempts.length * 50;
      const level = Math.max(1, Math.floor(xp / 200) + 1);
      const uniqueDays = new Set(
        verifiedAttempts.map((a) => new Date(a.timestamp).toISOString().slice(0, 10))
      ).size;
      setLearnerStats({ level, xp, streak: uniqueDays });
    } catch {
      // Keep defaults
    }

    const onVisibility = () => setTabHidden(document.visibilityState === 'hidden');
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const presetConfig = useMemo(() => GRAPHICS_PRESETS[quality], [quality]);

  const applyCameraPreset = useCallback((id: CameraPresetId) => {
    setActivePreset(id);
    if (id === 'villager') {
      const [vx, vy, vz] = primaryVillagerPosRef.current;
      setCameraGoal((prev) => ({
        position: [vx + 1.85, vy + 1.45, vz + 2.35],
        target: [vx, vy + 0.98, vz],
        revision: prev.revision + 1,
      }));
      return;
    }
    const spec = CAMERA_PRESETS[id];
    setCameraGoal((prev) => ({
      position: spec.position,
      target: spec.target,
      revision: prev.revision + 1,
    }));
  }, []);

  const handleSelectBuilding = useCallback((building: KingdomBuildingDefinition) => {
    setSelectedBuilding(building);
    const [bx, by, bz] = getBuildingWorldPosition(building);
    const [fx, fy, fz] = building.focusOffset;
    const [tx, ty, tz] = building.focusTargetOffset;
    setCameraGoal((prev) => ({
      position: [bx + fx, by + fy, bz + fz],
      target: [bx + tx, by + ty, bz + tz],
      revision: prev.revision + 1,
    }));
  }, []);

  const cycleMobileView = useCallback(() => {
    const idx = VIEWPOINT_ORDER.indexOf(activePreset);
    const next = VIEWPOINT_ORDER[(idx + 1) % VIEWPOINT_ORDER.length];
    applyCameraPreset(next);
  }, [activePreset, applyCameraPreset]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    (window as unknown as Record<string, unknown>).__xpeditionWorld3D = {
      setCameraPreset: (id: CameraPresetId) => {
        if (CAMERA_PRESETS[id]) applyCameraPreset(id);
      },
      setQuality: (q: GraphicsQuality) => {
        if (GRAPHICS_PRESETS[q]) setQuality(q);
      },
      selectBuilding: (buildingId: string | null) => {
        if (!buildingId) {
          setSelectedBuilding(null);
          return;
        }
        const found = getBuildingById(buildingId) ?? KINGDOM_BUILDINGS.find((b) => b.id === buildingId);
        if (found) handleSelectBuilding(found);
      },
      toggleDiagnostics: (visible: boolean) => setShowDiagnostics(visible),
      setReducedMotion: (rm: boolean) => setReducedMotion(rm),
      getState: () => ({
        quality,
        activePreset,
        selectedBuildingId: selectedBuilding?.id ?? null,
        diagnostics,
        webglSupported,
        contextLost,
        villagerPos: primaryVillagerPosRef.current,
      }),
    };
  }, [
    applyCameraPreset,
    handleSelectBuilding,
    quality,
    activePreset,
    selectedBuilding,
    diagnostics,
    webglSupported,
    contextLost,
  ]);

  if (!webglSupported) {
    return (
      <div className="min-h-[calc(100vh-4rem)] w-full bg-slate-950 text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-amber-400/30 bg-slate-900/90 p-6 space-y-4 text-center shadow-2xl">
          <div className="mx-auto w-12 h-12 rounded-full bg-amber-500/15 text-amber-300 flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold text-white">Real-Time 3D WebGL Required</h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            {WORLD_TITLE} renders genuine real-time 3D geometry and requires WebGL support. Please enable
            hardware acceleration or open XPEDITION in a WebGL-capable browser.
          </p>
          <div className="pt-2 flex justify-center gap-3">
            <Link href="/learn" className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold">
              Continue Learning
            </Link>
            <Link href="/home" className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold">
              Return Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="relative w-full h-[calc(100dvh-3.75rem)] min-h-[540px] bg-[#96c7ea] overflow-hidden select-none"
      data-testid="xpedition-world-3d"
      data-quality={quality}
    >
      {/* =====================================================================
          GENUINE REAL-TIME 3D WEBGL CANVAS (CC0 Sky HDRI IBL + Multi-Layer PBR)
          ===================================================================== */}
      <Canvas
        shadows={presetConfig.shadowsEnabled ? 'percentage' : false}
        dpr={[1, presetConfig.maxDpr]}
        frameloop={tabHidden ? 'demand' : 'always'}
        camera={{
          position: CAMERA_PRESETS.aerial.position,
          fov: 45,
          near: 0.2,
          far: 240,
        }}
        gl={{
          antialias: quality !== 'low',
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 0.94,
        }}
        onCreated={({ gl }) => {
          const dom = gl.domElement;
          dom.addEventListener(
            'webglcontextlost',
            (event) => {
              event.preventDefault();
              setContextLost(true);
            },
            false
          );
          dom.addEventListener('webglcontextrestored', () => setContextLost(false), false);
        }}
        onPointerMissed={() => setSelectedBuilding(null)}
      >
        {/* Warm Clear Afternoon Sky & Subtle Distant Aerial Perspective (Reference 5 — Zero Chalky Washout!) */}
        <color attach="background" args={['#7fb2de']} />
        <fog attach="fog" args={['#b4cfe4', presetConfig.fogNear, presetConfig.fogFar]} />
        <Sky
          distance={450}
          sunPosition={[42, 24, 24]}
          inclination={0.44}
          azimuth={0.22}
          turbidity={4.2}
          rayleigh={1.35}
          mieCoefficient={0.0045}
          mieDirectionalG={0.82}
        />

        {/* Balanced CC0 Poly Haven Daylight Sky IBL (Natural shadow tint & metal reflections without overexposure!) */}
        <Suspense fallback={null}>
          <Environment
            files="/world3d/env/kingdom_daylight_1k.hdr"
            background={false}
            environmentIntensity={presetConfig.envIntensity}
          />
        </Suspense>

        {/* Cinematic Golden-Afternoon Sun + Controlled Forest Hemisphere Fill for Rich Grounded Shadows */}
        <hemisphereLight args={['#a6c8ea', '#2c4224', 0.38]} />
        <directionalLight
          position={[38, 25, 22]}
          intensity={2.45}
          color="#ffdfa8"
          castShadow={presetConfig.shadowsEnabled}
          shadow-mapSize={[presetConfig.shadowMapSize, presetConfig.shadowMapSize]}
          shadow-camera-left={-38}
          shadow-camera-right={38}
          shadow-camera-top={38}
          shadow-camera-bottom={-38}
          shadow-camera-near={4}
          shadow-camera-far={125}
          shadow-bias={-0.00025}
          shadow-normalBias={0.022}
        />
        <directionalLight position={[-26, 16, -20]} intensity={0.18} color="#8cb6e8" />

        <Suspense fallback={null}>
          <TerrainAndWater3D preset={presetConfig} reducedMotion={reducedMotion} />
          <ForestInstanced3D preset={presetConfig} reducedMotion={reducedMotion} />
          <SettlementBuildings3D
            selectedId={selectedBuilding?.id ?? null}
            onSelect={handleSelectBuilding}
            preset={presetConfig}
          />
          <AnimatedVillagers3D
            shadowsEnabled={presetConfig.shadowsEnabled}
            reducedMotion={reducedMotion}
            primaryVillagerPosRef={primaryVillagerPosRef}
          />
          {presetConfig.enableAtmosphereMotes && (
            <SunlitAtmosphereMotes
              count={presetConfig.id === 'ultra' ? 140 : 80}
              reducedMotion={reducedMotion}
            />
          )}
        </Suspense>

        <CameraRig3D goal={cameraGoal} quality={quality} onDiagnostics={setDiagnostics} />
      </Canvas>

      {/* WebGL Context-Lost Recovery Banner */}
      {contextLost && (
        <div className="absolute inset-0 z-40 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-sm rounded-xl bg-slate-900 border border-amber-400/40 p-5 text-center space-y-2">
            <p className="text-sm font-semibold text-amber-200">Restoring 3D Graphics Context…</p>
            <p className="text-xs text-slate-300">Resuming automatically once WebGL restores.</p>
          </div>
        </div>
      )}

      {/* =====================================================================
          UNIFIED NON-OVERLAPPING TOP BAR (Flex Space-Between -> Zero Overlap at Any Width!)
          ===================================================================== */}
      <div className="pointer-events-none absolute top-2.5 left-2.5 right-2.5 z-20 flex items-start justify-between gap-2">
        {/* Top-Left Compact Kingdom Badge */}
        <div
          data-hud="kingdom-badge"
          className="pointer-events-auto rounded-xl bg-slate-950/85 backdrop-blur-md border border-amber-300/30 px-3 py-1.5 sm:px-3.5 sm:py-2 text-white shadow-lg min-w-0 max-w-full sm:max-w-[340px]"
        >
          <div className="flex items-center justify-between sm:justify-start gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <Compass className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300 shrink-0" />
              <span className="text-[11px] sm:text-xs font-bold tracking-wide text-amber-100 truncate">
                THE KINGDOM OF KNOWLEDGE
              </span>
            </div>
            <div className="flex items-center gap-1 text-[10px] font-medium shrink-0">
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/30 text-amber-200">
                <Trophy className="w-2.5 h-2.5" /> Lv.{learnerStats.level}
              </span>
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-400/30 text-sky-200">
                <Sparkles className="w-2.5 h-2.5" /> {learnerStats.xp}
              </span>
              <span className="hidden lg:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/30 text-emerald-200">
                <Flame className="w-2.5 h-2.5" /> {learnerStats.streak}d
              </span>
            </div>
          </div>
          <p className="hidden md:block text-[10px] text-slate-300 mt-0.5 truncate">{WORLD_TAGLINE}</p>
        </div>

        {/* Desktop Top-Right Quality Controls + Optional Diagnostics (Hidden on Mobile -> Unified Bottom Bar) */}
        <div className="hidden sm:flex flex-col items-end gap-1.5 shrink-0">
          <div
            data-hud="quality-bar"
            className="pointer-events-auto flex items-center gap-1 rounded-xl bg-slate-950/85 backdrop-blur-md border border-white/20 p-1 shadow-lg"
          >
            <Layers className="w-3.5 h-3.5 text-sky-300 ml-1.5 mr-0.5" />
            {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setQuality(q)}
                className={`px-2 py-1 rounded-lg text-[10px] font-semibold uppercase tracking-wide transition-colors cursor-pointer ${
                  quality === q
                    ? 'bg-sky-500 text-white shadow'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
                title={GRAPHICS_PRESETS[q].description}
              >
                {q === 'medium' ? 'MED' : q.toUpperCase()}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setShowDiagnostics((v) => !v)}
              className={`ml-0.5 p-1.5 rounded-lg transition-colors cursor-pointer ${
                showDiagnostics ? 'bg-amber-500/30 text-amber-200' : 'text-slate-400 hover:bg-white/10 hover:text-white'
              }`}
              title="Developer 3D Diagnostics"
              aria-label="Toggle 3D Diagnostics"
            >
              <Activity className="w-3.5 h-3.5" />
            </button>
          </div>

          {showDiagnostics && diagnostics && (
            <div className="pointer-events-auto rounded-xl bg-slate-950/90 backdrop-blur-md border border-sky-400/35 px-3 py-2 text-[10px] font-mono text-sky-100 space-y-0.5 shadow-xl min-w-[215px]">
              <div className="flex justify-between">
                <span className="text-slate-400">FPS / Avg:</span>
                <span className="text-emerald-300 font-bold">
                  {diagnostics.fps} FPS ({diagnostics.avgFrameMs} ms)
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">p50 / p95:</span>
                <span>
                  {diagnostics.p50FrameMs} ms / {diagnostics.p95FrameMs} ms
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Draw / Tris:</span>
                <span>
                  {diagnostics.drawCalls} calls / {diagnostics.triangles.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Geom / Tex:</span>
                <span>
                  {diagnostics.geometries} / {diagnostics.textures}
                </span>
              </div>
              {diagnostics.jsHeapMb !== null && (
                <div className="flex justify-between">
                  <span className="text-slate-400">JS Heap:</span>
                  <span>{diagnostics.jsHeapMb} MB</span>
                </div>
              )}
              <div className="text-[9px] text-slate-400 truncate max-w-[235px]" title={diagnostics.webglRenderer}>
                GPU: {diagnostics.webglRenderer}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* =====================================================================
          DESKTOP BOTTOM-LEFT VIEWPOINT BAR (Zero Top-Edge Crowding, Zero Overlap with Info Panel!)
          ===================================================================== */}
      <div className="hidden sm:flex pointer-events-none absolute bottom-3 left-3 z-20 flex-col items-start gap-1.5">
        <div
          data-hud="viewpoint-bar"
          className="pointer-events-auto flex items-center gap-1 rounded-xl bg-slate-950/85 backdrop-blur-md border border-white/20 p-1 shadow-lg"
        >
          <Camera className="w-3.5 h-3.5 text-amber-300 ml-1.5 mr-0.5" />
          {VIEWPOINT_ORDER.map((pid) => (
            <button
              key={pid}
              type="button"
              onClick={() => applyCameraPreset(pid)}
              className={`px-2 py-1 rounded-lg text-[10px] font-medium transition-colors cursor-pointer ${
                activePreset === pid
                  ? 'bg-amber-400 text-slate-950 font-semibold'
                  : 'text-slate-200 hover:bg-white/10'
              }`}
            >
              {CAMERA_PRESETS[pid].label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setSelectedBuilding(null);
              applyCameraPreset('aerial');
            }}
            className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            title="Reset Camera"
            aria-label="Reset Camera"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* =====================================================================
          MOBILE UNIFIED SINGLE-ROW BOTTOM TOOLBAR (Safely Above Bottom Nav!)
          Zero overlap, zero clipping on 390px viewports.
          ===================================================================== */}
      {!selectedBuilding && (
        <div className="sm:hidden pointer-events-none absolute bottom-16 left-2.5 right-2.5 z-20 flex items-center justify-between gap-1.5">
          <div className="pointer-events-auto flex items-center gap-0.5 rounded-xl bg-slate-950/85 backdrop-blur-md border border-white/20 p-1 shadow-lg">
            {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setQuality(q)}
                className={`px-2 py-1 rounded-lg text-[10px] font-semibold uppercase cursor-pointer ${
                  quality === q ? 'bg-sky-500 text-white' : 'text-slate-300'
                }`}
              >
                {q === 'medium' ? 'MED' : q === 'ultra' ? 'ULT' : q.toUpperCase()}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={cycleMobileView}
            className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400 text-slate-950 text-[11px] font-bold shadow-lg cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>{CAMERA_PRESETS[activePreset]?.label || 'View'}</span>
          </button>
        </div>
      )}

      {/* Building Information Panel (Selected 3D Landmark) */}
      {selectedBuilding && (
        <aside
          data-hud="building-panel"
          className="absolute bottom-16 sm:bottom-3 left-2.5 right-2.5 sm:left-auto sm:right-3 sm:w-[340px] z-30 rounded-2xl bg-slate-950/90 backdrop-blur-md border border-amber-300/45 p-4 text-slate-100 shadow-2xl space-y-2.5"
          aria-label="Selected Building Information"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="inline-block text-[10px] font-mono uppercase tracking-wider text-amber-300 font-semibold">
                {selectedBuilding.subtitle}
              </span>
              <h2 className="text-base font-bold text-white leading-tight mt-0.5">
                {selectedBuilding.name}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setSelectedBuilding(null)}
              className="p-1 rounded-lg text-slate-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
              aria-label="Close building panel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-slate-200 leading-relaxed">{selectedBuilding.description}</p>
          <div className="rounded-lg bg-white/5 border border-white/10 px-2.5 py-2 text-[11px] text-slate-300">
            <span className="text-sky-300 font-semibold">Architectural Tier 1/{selectedBuilding.maxTier}: </span>
            {selectedBuilding.tiers[0]?.architecturalChanges}
          </div>
          <div className="pt-1 flex items-center gap-2">
            <Link
              href={selectedBuilding.learningRoute}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs transition-colors"
            >
              <span>{selectedBuilding.learningActionLabel}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
            <button
              type="button"
              onClick={() => applyCameraPreset('aerial')}
              className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-medium transition-colors cursor-pointer"
            >
              Overview
            </button>
          </div>
        </aside>
      )}
    </div>
  );
}
