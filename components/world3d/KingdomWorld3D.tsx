'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Sky, useGLTF } from '@react-three/drei';
import {
  Activity,
  ArrowUpCircle,
  Award,
  Camera,
  Coins,
  Compass,
  ExternalLink,
  Eye,
  Flame,
  Gem,
  HelpCircle,
  Layers,
  Map as MapIcon,
  RotateCcw,
  ScrollText,
  ShieldAlert,
  Sliders,
  Trophy,
  X,
} from 'lucide-react';
import { getStoreData } from '@/lib/store';
import {
  CAMERA_PRESETS,
  GRAPHICS_PRESETS,
  WORLD_TITLE,
  detectInitialGraphicsQuality,
} from '@/lib/world3d/config';
import {
  KINGDOM_BUILDINGS,
  getBuildingById,
  getBuildingWorldPosition,
  getNextUpgradeSpec,
  getUnlockedBuildingsForLevel,
  type BuildingTier,
  type KingdomBuildingDefinition,
} from '@/lib/world3d/buildings';
import {
  cumulativeXpForLevel,
  resolvePlayerLevelFromXp,
} from '@/lib/world3d/progression';
import {
  evaluateMissionProgress,
  type PlayerActivityCounters,
} from '@/lib/world3d/rewards';
import { evaluateUnlockedAchievements } from '@/lib/world3d/streaks';
import {
  resolveEnvironmentLighting,
  type TimeOfDayMode,
  type WeatherMode,
} from '@/lib/world3d/environment';
import {
  WorldAudioEngine,
  type WorldAudioPreferences,
} from '@/lib/world3d/audio';
import {
  loadCachedKingdomSnapshot,
  saveCachedKingdomSnapshot,
  type CachedKingdomSnapshot,
} from '@/lib/world3d/syncStore';
import type {
  CameraPresetId,
  GraphicsQuality,
  World3DDiagnostics,
} from '@/lib/world3d/types';
import { TerrainAndWater3D } from './TerrainAndWater3D';
import { ForestInstanced3D } from './ForestInstanced3D';
import { SettlementBuildings3D } from './SettlementBuildings3D';
import { AnimatedVillagers3D } from './AnimatedVillagers3D';
import { LivingWorldAnimations3D } from './LivingWorldAnimations3D';
import { WeatherEffects3D } from './WeatherEffects3D';
import { CameraRig3D, type CameraGoal } from './CameraRig3D';
import {
  WorldHudDrawer,
  WorldOnboardingModal,
  type WorldDrawerTab,
} from './WorldHudPanels';
import { DevLevelPreviewPanel, isDevLevelPreviewAllowed } from './DevLevelPreviewPanel';
import { ANDROID_LIFECYCLE_EVENT } from '@/lib/android/nativeBridge';

// Progressive GLB preloading: NEVER block module evaluation or Stage 1/2 WebGL mount.
// Core models are preloaded lazily AFTER Stage 2 renders its first genuine 3D frame.
const STAGE3_CORE_GLBS = [
  '/world3d/models/academy_hall.glb',
  '/world3d/models/craftsman_workshop.glb',
  '/world3d/models/scholar_cottage.glb',
  '/world3d/models/stone_arch_bridge.glb',
];
const STAGE4_FLORA_GLBS = [
  '/world3d/models/villager_scholar.glb',
  '/world3d/models/tree_oak_broadleaf_lod1.glb',
  '/world3d/models/tree_birch_golden_lod1.glb',
  '/world3d/models/tree_alpine_pine_lod1.glb',
  '/world3d/models/mossy_boulder_cluster_lod1.glb',
];

/**
 * Lightweight genuine 3D procedural ground & river fallback rendered on Frame 1
 * while high-resolution CC0 terrain PBR textures stream in (prevents black screen).
 */
function ProceduralBaseTerrain3D() {
  return (
    <group name="stage2-procedural-base-terrain">
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 1.4, 0]}>
        <planeGeometry args={[180, 180, 16, 16]} />
        <meshStandardMaterial color="#4e7a46" roughness={0.92} metalness={0.02} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[9, 1.45, 0]}>
        <planeGeometry args={[7.5, 180]} />
        <meshStandardMaterial color="#3c89b8" roughness={0.28} metalness={0.1} />
      </mesh>
    </group>
  );
}

/** Fires once on the very first real WebGL rendered frame so the loading overlay clears immediately. */
function FirstFrameProbe({ onFirstFrame }: { onFirstFrame: () => void }) {
  const firedRef = useRef(false);
  useFrame(() => {
    if (!firedRef.current) {
      firedRef.current = true;
      onFirstFrame();
    }
  });
  return null;
}

const PROGRESSIVE_STAGE_LABELS: Record<number, string> = {
  1: 'Initializing 3D WebGL renderer & camera',
  2: 'Rendering 3D terrain & natural lighting',
  3: 'Streaming kingdom buildings & landmarks',
  4: 'Streaming forest vegetation & villagers',
  5: 'Finalizing sky atmosphere & details',
};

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

  useEffect(() => () => {
    geom.dispose();
    mat.dispose();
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
  const [quality, setQuality] = useState<GraphicsQuality>('low');
  const [safeGraphicsMode, setSafeGraphicsMode] = useState<boolean>(false);
  const [canvasKey, setCanvasKey] = useState<number>(0);
  const [loadStage, setLoadStage] = useState<number>(1);
  const [firstFrameReady, setFirstFrameReady] = useState<boolean>(false);
  const [initStalled, setInitStalled] = useState<boolean>(false);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [showDiagnostics, setShowDiagnostics] = useState<boolean>(false); // Strictly hidden by default
  const [selectedBuilding, setSelectedBuilding] = useState<KingdomBuildingDefinition | null>(null);
  const [activePreset, setActivePreset] = useState<CameraPresetId>('aerial');
  const [diagnostics, setDiagnostics] = useState<World3DDiagnostics | null>(null);
  const [activeDrawer, setActiveDrawer] = useState<WorldDrawerTab>(null);
  const [showOnboarding, setShowOnboarding] = useState<boolean>(false);
  const [upgradingBuildingId, setUpgradingBuildingId] = useState<string | null>(null);
  const [celebrating, setCelebrating] = useState<boolean>(false);
  const [devPreviewAllowed, setDevPreviewAllowed] = useState<boolean>(false);
  const [previewLevel, setPreviewLevel] = useState<number | null>(null);

  // Kingdom state (hydrated from cached snapshot + verified XPEDITION learning store)
  const [kingdom, setKingdom] = useState<CachedKingdomSnapshot>(() => loadCachedKingdomSnapshot());
  const [counters, setCounters] = useState<PlayerActivityCounters>({
    lessons_completed: 0,
    assessments_passed: 0,
    concepts_mastered: 0,
    reviews_completed: 0,
    misconceptions_resolved: 0,
    distinct_subjects: 0,
    buildings_upgraded: 0,
    chapter_challenges: 0,
  });

  const audioRef = useRef<WorldAudioEngine | null>(null);
  const [audioPrefs, setAudioPrefs] = useState<WorldAudioPreferences>({
    masterVolume: 0.7,
    musicVolume: 0.35,
    effectsVolume: 0.75,
    ambientVolume: 0.65,
    muted: false,
  });

  const primaryVillagerPosRef = useRef<[number, number, number]>([0.2, 2.22, 1.8]);
  const [cameraGoal, setCameraGoal] = useState<CameraGoal>({
    position: CAMERA_PRESETS.aerial.position,
    target: CAMERA_PRESETS.aerial.target,
    revision: 0,
  });

  useEffect(() => {
    setWebglSupported(detectWebGLAvailable());
    const detectedQuality = detectInitialGraphicsQuality();
    setQuality(detectedQuality);

    // Progressive 5-stage 3D loader so Android WebView renders genuine 3D terrain in < 2s
    const tStage2 = setTimeout(() => setLoadStage((s) => Math.max(s, 2)), 60);
    const tStage3 = setTimeout(() => {
      setLoadStage((s) => Math.max(s, 3));
      STAGE3_CORE_GLBS.forEach((url) => {
        try { useGLTF.preload(url); } catch {}
      });
    }, 180);
    const tStage4 = setTimeout(() => {
      setLoadStage((s) => Math.max(s, 4));
      STAGE4_FLORA_GLBS.forEach((url) => {
        try { useGLTF.preload(url); } catch {}
      });
    }, 450);
    const tStage5 = setTimeout(() => setLoadStage((s) => Math.max(s, 5)), 850);
    // Watchdog: if first WebGL frame hasn't rendered in 10s, offer explicit recovery
    const tWatchdog = setTimeout(() => {
      setInitStalled(true);
    }, 10000);

    const engine = new WorldAudioEngine();
    audioRef.current = engine;
    setAudioPrefs(engine.getPreferences());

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

      const allowPreview = isDevLevelPreviewAllowed();
      setDevPreviewAllowed(allowPreview);
      if (allowPreview) {
        const params = new URLSearchParams(window.location.search);
        const qp = params.get('levelPreview');
        if (qp !== null) {
          const parsed = Number(qp);
          if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 100) {
            setPreviewLevel(Math.round(parsed));
          } else if (qp === '' || qp === 'true' || qp === 'on') {
            setPreviewLevel(1);
          }
        }
      }
    }

    // Hydrate verified learning progress from existing XPEDITION store
    try {
      const store = getStoreData();
      const verifiedAttempts = (store?.attempts ?? []).filter((a) => a.isCorrect && !a.isVoid);
      const earnedXp = verifiedAttempts.length * 50;
      const earnedCoins = Math.max(120, verifiedAttempts.length * 20);
      const uniqueDays = new Set(
        verifiedAttempts.map((a) => new Date(a.timestamp).toISOString().slice(0, 10))
      ).size;
      const uniqueConcepts = new Set(verifiedAttempts.map((a) => a.conceptId)).size;

      setCounters((prev) => ({
        ...prev,
        lessons_completed: Math.max(prev.lessons_completed, uniqueConcepts),
        assessments_passed: Math.max(prev.assessments_passed, verifiedAttempts.length),
        concepts_mastered: Math.max(prev.concepts_mastered, Math.floor(uniqueConcepts / 2)),
        distinct_subjects: Math.max(prev.distinct_subjects, uniqueConcepts > 0 ? 1 : 0),
      }));

      setKingdom((prev) => ({
        ...prev,
        totalXp: Math.max(prev.totalXp, earnedXp),
        coins: Math.max(prev.coins, earnedCoins),
        currentStreak: Math.max(prev.currentStreak, uniqueDays),
        longestStreak: Math.max(prev.longestStreak, uniqueDays),
      }));
    } catch {
      // Keep cached defaults
    }

    const onVisibility = () => setTabHidden(document.visibilityState === 'hidden');
    const onAndroidLifecycle = (event: Event) => {
      const detail = (event as CustomEvent<{ isActive?: boolean }>).detail;
      if (detail && typeof detail.isActive === 'boolean') {
        setTabHidden(!detail.isActive);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener(ANDROID_LIFECYCLE_EVENT, onAndroidLifecycle);
    return () => {
      clearTimeout(tStage2);
      clearTimeout(tStage3);
      clearTimeout(tStage4);
      clearTimeout(tStage5);
      clearTimeout(tWatchdog);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener(ANDROID_LIFECYCLE_EVENT, onAndroidLifecycle);
      engine.dispose();
      audioRef.current = null;
    };
  }, []);

  // Persist local preferences/cache cleanly
  useEffect(() => {
    saveCachedKingdomSnapshot(kingdom);
  }, [kingdom]);

  // Sync audio atmosphere with timeOfDay & weather
  useEffect(() => {
    audioRef.current?.setEnvironment(kingdom.timeOfDay, kingdom.weather);
  }, [kingdom.timeOfDay, kingdom.weather]);

  const presetConfig = useMemo(() => GRAPHICS_PRESETS[quality], [quality]);
  const envLighting = useMemo(
    () => resolveEnvironmentLighting(kingdom.timeOfDay, kingdom.weather, presetConfig),
    [kingdom.timeOfDay, kingdom.weather, presetConfig]
  );
  const realLevelSnap = useMemo(() => resolvePlayerLevelFromXp(kingdom.totalXp), [kingdom.totalXp]);
  const levelSnap = useMemo(
    () =>
      previewLevel !== null
        ? resolvePlayerLevelFromXp(cumulativeXpForLevel(previewLevel))
        : realLevelSnap,
    [previewLevel, realLevelSnap]
  );
  const effectiveBuildingTiers = useMemo<Record<string, BuildingTier>>(() => {
    if (previewLevel === null) return kingdom.buildingTiers;
    const tiers: Record<string, BuildingTier> = {};
    for (const b of KINGDOM_BUILDINGS) {
      if (b.unlockLevel > previewLevel) continue;
      let highest: BuildingTier = 1;
      for (const t of b.tiers) {
        if (t.minPlayerLevel <= previewLevel && t.tier > highest) {
          highest = t.tier;
        }
      }
      tiers[b.id] = highest;
    }
    return tiers;
  }, [previewLevel, kingdom.buildingTiers]);
  const unlockedBuildingsCount = useMemo(
    () => getUnlockedBuildingsForLevel(previewLevel ?? Math.max(5, levelSnap.level)).length,
    [previewLevel, levelSnap.level]
  );
  const missions = useMemo(
    () => evaluateMissionProgress(counters, new Set(kingdom.claimedMissions), levelSnap.chapter.chapter),
    [counters, kingdom.claimedMissions, levelSnap.chapter.chapter]
  );
  const achievementEval = useMemo(
    () =>
      evaluateUnlockedAchievements(
        {
          counters,
          level: levelSnap.level,
          chapter: levelSnap.chapter.chapter,
          longestStreak: kingdom.longestStreak,
        },
        new Set(kingdom.claimedAchievements)
      ),
    [counters, levelSnap.level, levelSnap.chapter.chapter, kingdom.longestStreak, kingdom.claimedAchievements]
  );

  const handleFirstGestureAudio = useCallback(() => {
    audioRef.current?.unlock();
  }, []);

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
    setActiveDrawer(null);
    const [bx, by, bz] = getBuildingWorldPosition(building);
    const [fx, fy, fz] = building.focusOffset;
    const [tx, ty, tz] = building.focusTargetOffset;
    setCameraGoal((prev) => ({
      position: [bx + fx, by + fy, bz + fz],
      target: [bx + tx, by + ty, bz + tz],
      revision: prev.revision + 1,
    }));
  }, []);

  const handleUpgradeBuilding = useCallback(
    (building: KingdomBuildingDefinition) => {
      if (previewLevel !== null) return; // Never mutate real player state in Level Preview Mode
      const currentTier = (kingdom.buildingTiers[building.id] ?? 1) as BuildingTier;
      const next = getNextUpgradeSpec(building, currentTier);
      if (!next) return;
      if (kingdom.coins < next.coinCost || kingdom.knowledgeCrystals < next.crystalCost) return;
      if (levelSnap.level < next.minPlayerLevel) return;

      audioRef.current?.playUpgradeSfx();
      setUpgradingBuildingId(building.id);
      setCelebrating(true);
      setTimeout(() => {
        setUpgradingBuildingId(null);
        setCelebrating(false);
      }, 2200);

      setKingdom((prev) => ({
        ...prev,
        coins: prev.coins - next.coinCost,
        knowledgeCrystals: prev.knowledgeCrystals - next.crystalCost,
        buildingTiers: {
          ...prev.buildingTiers,
          [building.id]: next.tier,
        },
      }));
      setCounters((prev) => ({ ...prev, buildings_upgraded: prev.buildings_upgraded + 1 }));
    },
    [kingdom.buildingTiers, kingdom.coins, kingdom.knowledgeCrystals, levelSnap.level]
  );

  const cycleMobileView = useCallback(() => {
    const idx = VIEWPOINT_ORDER.indexOf(activePreset);
    const next = VIEWPOINT_ORDER[(idx + 1) % VIEWPOINT_ORDER.length];
    applyCameraPreset(next);
  }, [activePreset, applyCameraPreset]);

  // Automated Playwright QA bridge (programmatic only; zero unauthorized UI buttons!)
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
      setTimeOfDay: (t: TimeOfDayMode) => setKingdom((prev) => ({ ...prev, timeOfDay: t })),
      setWeather: (w: WeatherMode) => setKingdom((prev) => ({ ...prev, weather: w })),
      openDrawer: (tab: WorldDrawerTab) => {
        setSelectedBuilding(null);
        setActiveDrawer(tab);
      },
      setPreviewLevel: (lvl: number) => {
        const xp = cumulativeXpForLevel(Math.max(1, Math.min(100, lvl)));
        setKingdom((prev) => ({
          ...prev,
          totalXp: xp,
          coins: Math.max(prev.coins, 2500),
          knowledgeCrystals: Math.max(prev.knowledgeCrystals, 20),
        }));
      },
      upgradeBuilding: (buildingId: string) => {
        const b = getBuildingById(buildingId);
        if (b) handleUpgradeBuilding(b);
      },
      getState: () => ({
        quality,
        activePreset,
        selectedBuildingId: selectedBuilding?.id ?? null,
        diagnostics,
        webglSupported,
        contextLost,
        level: levelSnap.level,
        chapter: levelSnap.chapter.chapter,
        timeOfDay: kingdom.timeOfDay,
        weather: kingdom.weather,
        buildingTiers: kingdom.buildingTiers,
        villagerPos: primaryVillagerPosRef.current,
      }),
    };
  }, [
    applyCameraPreset,
    handleSelectBuilding,
    handleUpgradeBuilding,
    quality,
    activePreset,
    selectedBuilding,
    diagnostics,
    webglSupported,
    contextLost,
    levelSnap.level,
    levelSnap.chapter.chapter,
    kingdom.timeOfDay,
    kingdom.weather,
    kingdom.buildingTiers,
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
            {WORLD_TITLE} renders genuine real-time 3D geometry and requires WebGL support.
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

  const selectedTier = selectedBuilding
    ? ((kingdom.buildingTiers[selectedBuilding.id] ?? 1) as BuildingTier)
    : 1;
  const nextUpgrade = selectedBuilding ? getNextUpgradeSpec(selectedBuilding, selectedTier) : null;
  const canAffordUpgrade =
    Boolean(nextUpgrade) &&
    kingdom.coins >= (nextUpgrade?.coinCost ?? Infinity) &&
    kingdom.knowledgeCrystals >= (nextUpgrade?.crystalCost ?? Infinity) &&
    levelSnap.level >= (nextUpgrade?.minPlayerLevel ?? 1);

  return (
    <div
      className="relative w-full h-[calc(100dvh-3.75rem)] min-h-[540px] bg-[#7fb2de] overflow-hidden select-none touch-none"
      data-testid="xpedition-world-3d"
      data-quality={quality}
      onPointerDown={handleFirstGestureAudio}
    >
      {/* =====================================================================
          GENUINE REAL-TIME 3D WEBGL CANVAS (Progressive 5-Stage Loader!)
          ===================================================================== */}
      <Canvas
        key={canvasKey}
        shadows={!safeGraphicsMode && presetConfig.shadowsEnabled ? 'percentage' : false}
        dpr={safeGraphicsMode ? 1 : [1, presetConfig.maxDpr]}
        frameloop={tabHidden ? 'demand' : 'always'}
        camera={{
          position: CAMERA_PRESETS.aerial.position,
          fov: 45,
          near: 0.2,
          far: 260,
        }}
        gl={{
          antialias: !safeGraphicsMode && quality !== 'low',
          powerPreference: safeGraphicsMode || quality === 'low' ? 'default' : 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 0.96,
        }}
        onCreated={({ gl }) => {
          setLoadStage((s) => Math.max(s, 2));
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
        onPointerMissed={() => {
          setSelectedBuilding(null);
        }}
      >
        <FirstFrameProbe
          onFirstFrame={() => {
            setFirstFrameReady(true);
            setInitStalled(false);
          }}
        />
        <color attach="background" args={[envLighting.backgroundHex]} />
        <fog attach="fog" args={[envLighting.fogHex, envLighting.fogNear, envLighting.fogFar]} />

        {kingdom.timeOfDay !== 'night' && (
          <Sky
            distance={450}
            sunPosition={envLighting.sunPosition}
            inclination={0.44}
            azimuth={0.22}
            turbidity={envLighting.skyTurbidity}
            rayleigh={envLighting.skyRayleigh}
            mieCoefficient={0.0045}
            mieDirectionalG={0.82}
          />
        )}

        {/* Stage 5: Optional 1K HDRI IBL (skipped in Low / Safe mode to avoid Android WebView PMREM stalls) */}
        {loadStage >= 5 && !safeGraphicsMode && quality !== 'low' && (
          <Suspense fallback={null}>
            <Environment
              files="/world3d/env/kingdom_daylight_1k.hdr"
              background={false}
              environmentIntensity={envLighting.envIntensity}
            />
          </Suspense>
        )}

        <hemisphereLight args={[envLighting.hemiSky, envLighting.hemiGround, envLighting.hemiIntensity]} />
        <directionalLight
          position={envLighting.sunPosition}
          intensity={envLighting.sunIntensity}
          color={envLighting.sunColor}
          castShadow={!safeGraphicsMode && presetConfig.shadowsEnabled}
          shadow-mapSize={[presetConfig.shadowMapSize, presetConfig.shadowMapSize]}
          shadow-camera-left={-42}
          shadow-camera-right={42}
          shadow-camera-top={42}
          shadow-camera-bottom={-42}
          shadow-camera-near={4}
          shadow-camera-far={135}
          shadow-bias={-0.00025}
          shadow-normalBias={0.022}
        />
        <directionalLight position={[-26, 16, -20]} intensity={envLighting.rimIntensity} color={envLighting.rimColor} />

        {/* Stage 2: Genuine 3D Terrain & Water (renders instant procedural terrain fallback while CC0 PBR textures stream) */}
        <Suspense fallback={<ProceduralBaseTerrain3D />}>
          <TerrainAndWater3D preset={presetConfig} reducedMotion={reducedMotion} />
        </Suspense>

        {/* Stage 3: Essential Kingdom Buildings (independent Suspense — never blocks Stage 2 terrain!) */}
        {loadStage >= 3 && (
          <Suspense fallback={null}>
            <SettlementBuildings3D
              selectedId={selectedBuilding?.id ?? null}
              onSelect={handleSelectBuilding}
              preset={presetConfig}
              playerLevel={previewLevel !== null ? previewLevel : Math.max(5, levelSnap.level)}
              buildingTiers={effectiveBuildingTiers}
              nightGlowFactor={envLighting.nightGlowFactor}
              upgradingBuildingId={upgradingBuildingId}
              reducedMotion={reducedMotion}
            />
          </Suspense>
        )}

        {/* Stage 4: Instanced Forest & Animated Villagers (independent Suspense boundaries) */}
        {loadStage >= 4 && (
          <Suspense fallback={null}>
            <ForestInstanced3D preset={presetConfig} reducedMotion={reducedMotion} />
          </Suspense>
        )}
        {loadStage >= 4 && (
          <Suspense fallback={null}>
            <AnimatedVillagers3D
              shadowsEnabled={!safeGraphicsMode && presetConfig.shadowsEnabled}
              reducedMotion={reducedMotion}
              primaryVillagerPosRef={primaryVillagerPosRef}
              playerLevel={previewLevel !== null ? previewLevel : Math.max(5, levelSnap.level)}
              maxVillagers={presetConfig.id === 'low' || safeGraphicsMode ? 3 : 6}
              celebrating={celebrating}
              isNight={kingdom.timeOfDay === 'night'}
            />
          </Suspense>
        )}

        {/* Stage 5: Environmental animations, weather & atmospheric motes */}
        {loadStage >= 5 && (
          <Suspense fallback={null}>
            <LivingWorldAnimations3D
              preset={presetConfig}
              reducedMotion={reducedMotion}
              celebrationActive={celebrating}
              playerLevel={levelSnap.level}
              nightGlowFactor={envLighting.nightGlowFactor}
            />
            <WeatherEffects3D
              rainDropCount={envLighting.rainDropCount}
              showStars={envLighting.showStars}
              reducedMotion={reducedMotion}
            />
            {!safeGraphicsMode && presetConfig.enableAtmosphereMotes && kingdom.weather === 'clear' && (
              <SunlitAtmosphereMotes
                count={presetConfig.id === 'ultra' ? 140 : 80}
                reducedMotion={reducedMotion}
              />
            )}
          </Suspense>
        )}

        <CameraRig3D goal={cameraGoal} quality={quality} onDiagnostics={setDiagnostics} />
      </Canvas>

      {/* Progressive Loading Progress Card (clears immediately on first rendered 3D frame; never blank/black!) */}
      {!firstFrameReady && !contextLost && (
        <div
          data-testid="world-progressive-loader"
          className="absolute inset-0 z-30 bg-gradient-to-b from-[#16364d]/92 via-[#1d4a41]/90 to-[#122620]/95 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="max-w-sm w-full rounded-2xl bg-slate-950/85 border border-emerald-400/30 p-5 text-white shadow-2xl space-y-3">
            <div className="flex items-center justify-between text-xs font-bold text-emerald-300">
              <span>Loading 3D Kingdom</span>
              <span>Stage {loadStage} / 5</span>
            </div>
            <p className="text-xs text-slate-200">{PROGRESSIVE_STAGE_LABELS[loadStage]}</p>
            <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${Math.min(100, loadStage * 20)}%` }}
              />
            </div>
            {initStalled && (
              <div className="pt-2 space-y-2 border-t border-slate-800">
                <p className="text-[11px] text-amber-200">
                  3D initialization is taking longer than expected on this device.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setInitStalled(false);
                      setLoadStage(1);
                      setCanvasKey((k) => k + 1);
                    }}
                    className="flex-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white cursor-pointer"
                  >
                    Retry 3D
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSafeGraphicsMode(true);
                      setQuality('low');
                      setInitStalled(false);
                      setLoadStage(1);
                      setCanvasKey((k) => k + 1);
                    }}
                    className="flex-1 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-xs font-bold text-white cursor-pointer"
                  >
                    Safe 3D Mode
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* WebGL Context-Lost Recovery Banner */}
      {contextLost && (
        <div className="absolute inset-0 z-40 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-sm rounded-2xl bg-slate-900 border border-amber-400/40 p-5 text-center space-y-3">
            <p className="text-sm font-semibold text-amber-200">3D Graphics Context Paused</p>
            <p className="text-xs text-slate-300">
              WebGL paused due to device memory pressure or backgrounding. You can retry or switch to Safe 3D Graphics Mode.
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setContextLost(false);
                  setFirstFrameReady(false);
                  setCanvasKey((k) => k + 1);
                }}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white cursor-pointer"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={() => {
                  setSafeGraphicsMode(true);
                  setQuality('low');
                  setContextLost(false);
                  setFirstFrameReady(false);
                  setCanvasKey((k) => k + 1);
                }}
                className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-xs font-bold text-white cursor-pointer"
              >
                Safe Graphics Mode
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          UNIFIED NON-OVERLAPPING TOP BAR (Zero Truncation & Zero Overlap!)
          ===================================================================== */}
      <div className="pointer-events-none absolute top-2.5 left-2.5 right-2.5 z-20 flex items-start justify-between gap-2">
        <div
          data-hud="kingdom-badge"
          className="pointer-events-auto rounded-xl bg-slate-950/85 backdrop-blur-md border border-amber-300/30 px-3 py-1.5 sm:px-3.5 sm:py-2 text-white shadow-lg min-w-0 max-w-full sm:max-w-[440px]"
        >
          <div className="flex items-center justify-between sm:justify-start gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <Compass className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300 shrink-0" />
              <span className="text-[11px] sm:text-xs font-bold tracking-wide text-amber-100 whitespace-nowrap">
                KINGDOM OF KNOWLEDGE
              </span>
            </div>
            <div className="flex items-center gap-1 text-[10px] font-medium shrink-0">
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/30 text-amber-200">
                <Trophy className="w-2.5 h-2.5" /> Lv.{levelSnap.level}
              </span>
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-yellow-500/15 border border-yellow-400/30 text-yellow-200">
                <Coins className="w-2.5 h-2.5" /> {kingdom.coins}
              </span>
              <span className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-400/30 text-sky-200">
                <Gem className="w-2.5 h-2.5" /> {kingdom.knowledgeCrystals}
              </span>
              <span className="hidden lg:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/30 text-emerald-200">
                <Flame className="w-2.5 h-2.5" /> {kingdom.currentStreak}d
              </span>
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-2 mt-1">
            <span className="text-[10px] text-slate-300 whitespace-nowrap">
              Ch.{levelSnap.chapter.chapter}: {levelSnap.chapter.theme}
            </span>
            <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden min-w-[70px]">
              <div
                className="h-full bg-gradient-to-r from-amber-400 to-sky-400"
                style={{ width: `${levelSnap.progressPercent}%` }}
              />
            </div>
            <span className="text-[9px] font-mono text-slate-400">
              {levelSnap.isMaxMainLevel
                ? levelSnap.prestigeRank
                : `${levelSnap.xpIntoCurrentLevel}/${levelSnap.xpForNextLevel} XP`}
            </span>
          </div>
        </div>

        {/* Desktop Top-Right Quality + Expandable Menu Pills */}
        <div className="hidden sm:flex flex-col items-end gap-1.5 shrink-0">
          <div className="flex items-center gap-1.5">
            <div
              data-hud="menu-bar"
              className="pointer-events-auto flex items-center gap-0.5 rounded-xl bg-slate-950/85 backdrop-blur-md border border-white/20 p-1 shadow-lg"
            >
              {(
                [
                  ['missions', 'Missions', ScrollText],
                  ['map', 'Map', MapIcon],
                  ['achievements', 'Badges', Award],
                  ['settings', 'World', Sliders],
                ] as const
              ).map(([tab, label, Icon]) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setSelectedBuilding(null);
                    setActiveDrawer((cur) => (cur === tab ? null : tab));
                  }}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold transition-colors cursor-pointer ${
                    activeDrawer === tab
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-200 hover:bg-white/10'
                  }`}
                  title={label}
                >
                  <Icon className="w-3 h-3" />
                  <span className="hidden xl:inline">{label}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => setShowOnboarding(true)}
                className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
                title="Kingdom Guide & Help"
                aria-label="Open Kingdom Guide"
              >
                <HelpCircle className="w-3.5 h-3.5" />
              </button>
            </div>

            <div
              data-hud="quality-bar"
              className="pointer-events-auto flex items-center gap-1 rounded-xl bg-slate-950/85 backdrop-blur-md border border-white/20 p-1 shadow-lg"
            >
              <Layers className="w-3.5 h-3.5 text-sky-300 ml-1 mr-0.5" />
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
              {devPreviewAllowed && (
                <button
                  type="button"
                  data-hud="dev-preview-toggle"
                  onClick={() => setPreviewLevel((cur) => (cur === null ? levelSnap.level : null))}
                  className={`ml-0.5 inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
                    previewLevel !== null
                      ? 'bg-amber-400 text-slate-950 shadow'
                      : 'bg-amber-500/20 text-amber-200 hover:bg-amber-500/35 border border-amber-400/35'
                  }`}
                  title="Developer-Only Level Preview Mode (Isolated Synthetic State)"
                >
                  <Eye className="w-3 h-3" />
                  <span>Preview</span>
                </button>
              )}
            </div>
          </div>

          {devPreviewAllowed && previewLevel !== null && (
            <DevLevelPreviewPanel
              previewLevel={previewLevel}
              levelSnap={levelSnap}
              unlockedBuildingsCount={unlockedBuildingsCount}
              diagnostics={diagnostics}
              onSelectLevel={(lvl) => setPreviewLevel(lvl)}
              onExit={() => setPreviewLevel(null)}
            />
          )}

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

      {/* Expandable Kingdom HUD Drawer (Missions / Map / Achievements / Atmosphere & Audio) */}
      <WorldHudDrawer
        activeTab={activeDrawer}
        onClose={() => setActiveDrawer(null)}
        levelSnap={levelSnap}
        coins={kingdom.coins}
        crystals={kingdom.knowledgeCrystals}
        streak={kingdom.currentStreak}
        longestStreak={kingdom.longestStreak}
        streakFreezes={1}
        buildingTiers={kingdom.buildingTiers}
        missions={missions}
        unlockedAchievements={achievementEval.unlocked}
        timeOfDay={kingdom.timeOfDay}
        weather={kingdom.weather}
        audioPrefs={audioPrefs}
        onChangeTimeOfDay={(mode) => setKingdom((p) => ({ ...p, timeOfDay: mode }))}
        onChangeWeather={(mode) => setKingdom((p) => ({ ...p, weather: mode }))}
        onChangeAudio={(patch) => {
          audioRef.current?.unlock();
          const updated = audioRef.current?.setPreferences(patch);
          if (updated) setAudioPrefs(updated);
        }}
        onFocusBuilding={handleSelectBuilding}
      />

      {/* Interactive 7-Step New-Player Onboarding Guide */}
      <WorldOnboardingModal
        open={showOnboarding}
        onClose={() => {
          setShowOnboarding(false);
          setKingdom((p) => ({ ...p, onboardingCompleted: true }));
        }}
      />

      {/* Desktop Bottom-Left Viewpoint Bar */}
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

      {/* Mobile Unified Single-Row Bottom Toolbar (Safely Above Bottom Nav) */}
      {!selectedBuilding && !activeDrawer && (
        <div className="sm:hidden pointer-events-none absolute bottom-16 left-2.5 right-2.5 z-20 flex items-center justify-between gap-1.5">
          <div className="pointer-events-auto flex items-center gap-0.5 rounded-xl bg-slate-950/85 backdrop-blur-md border border-white/20 p-1 shadow-lg">
            {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setQuality(q)}
                className={`px-1.5 py-1 rounded-lg text-[10px] font-semibold uppercase cursor-pointer ${
                  quality === q ? 'bg-sky-500 text-white' : 'text-slate-300'
                }`}
              >
                {q === 'medium' ? 'MED' : q === 'ultra' ? 'ULT' : q.toUpperCase()}
              </button>
            ))}
          </div>
          <div className="pointer-events-auto flex items-center gap-1">
            <button
              type="button"
              onClick={() => setActiveDrawer('missions')}
              className="p-2 rounded-xl bg-slate-950/85 border border-white/20 text-amber-300 shadow-lg cursor-pointer"
              aria-label="Missions"
            >
              <ScrollText className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setActiveDrawer('settings')}
              className="p-2 rounded-xl bg-slate-950/85 border border-white/20 text-sky-300 shadow-lg cursor-pointer"
              aria-label="Atmosphere & Audio"
            >
              <Sliders className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={cycleMobileView}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-400 text-slate-950 text-[10px] font-bold shadow-lg cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{CAMERA_PRESETS[activePreset]?.label || 'View'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Building Inspection & Architectural Upgrade Panel */}
      {selectedBuilding && (
        <aside
          data-hud="building-panel"
          className="absolute bottom-16 sm:bottom-3 left-2.5 right-2.5 sm:left-auto sm:right-3 sm:w-[350px] z-30 rounded-2xl bg-slate-950/90 backdrop-blur-md border border-amber-300/45 p-4 text-slate-100 shadow-2xl space-y-2.5"
          aria-label="Selected Building Information"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="inline-block text-[10px] font-mono uppercase tracking-wider text-amber-300 font-semibold">
                {selectedBuilding.subtitle} • Tier {selectedTier}/{selectedBuilding.maxTier}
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
            <span className="text-sky-300 font-semibold">
              {nextUpgrade ? `Next Upgrade (Tier ${nextUpgrade.tier} ${nextUpgrade.label}): ` : 'Max Architectural Tier Reached: '}
            </span>
            {nextUpgrade
              ? nextUpgrade.architecturalChanges
              : selectedBuilding.tiers[selectedBuilding.tiers.length - 1]?.architecturalChanges}
          </div>
          <div className="pt-1 flex items-center gap-2">
            {nextUpgrade && (
              <button
                type="button"
                disabled={!canAffordUpgrade}
                onClick={() => handleUpgradeBuilding(selectedBuilding)}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl font-semibold text-xs transition-colors ${
                  canAffordUpgrade
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                    : 'bg-white/10 text-slate-400 cursor-not-allowed'
                }`}
              >
                <ArrowUpCircle className="w-3.5 h-3.5" />
                <span>
                  Upgrade ({nextUpgrade.coinCost}c{nextUpgrade.crystalCost > 0 ? ` + ${nextUpgrade.crystalCost}💎` : ''})
                </span>
              </button>
            )}
            <Link
              href={selectedBuilding.learningRoute}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs transition-colors"
            >
              <span>{selectedBuilding.learningActionLabel}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>
        </aside>
      )}
    </div>
  );
}
