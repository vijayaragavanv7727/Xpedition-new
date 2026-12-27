'use client';

import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useGLTF, useTexture } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import {
  getBuildingWorldPosition,
  getUnlockedBuildingsForLevel,
  type BuildingTier,
  type KingdomBuildingDefinition,
} from '@/lib/world3d/buildings';
import {
  resolveSharedMaterial,
  useSharedKingdomMaterials,
  type SharedKingdomMaterialPalette,
} from '@/lib/world3d/sharedMaterials';
import type { GraphicsPresetConfig } from '@/lib/world3d/types';

export interface SettlementBuildings3DProps {
  selectedId: string | null;
  onSelect: (building: KingdomBuildingDefinition) => void;
  preset: GraphicsPresetConfig;
  playerLevel?: number;
  buildingTiers?: Record<string, BuildingTier>;
  nightGlowFactor?: number;
  upgradingBuildingId?: string | null;
  reducedMotion?: boolean;
}

/** Rebinds all GLB meshes onto the shared Stylized-PBR material registry & frees duplicate embedded maps */
function bindSceneToSharedMaterials(
  scene: THREE.Object3D,
  palette: SharedKingdomMaterialPalette,
  castShadow: boolean
): THREE.Object3D {
  const clone = scene.clone(true);
  clone.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      mesh.castShadow = castShadow;
      mesh.receiveShadow = true;
      const origMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      const shared = resolveSharedMaterial(origMat, palette);
      if (shared) {
        mesh.material = shared;
      }
    }
  });
  return clone;
}

function TierUpgradeKitMesh({
  kitPath,
  kitScale,
  shadowsEnabled,
  palette,
}: {
  kitPath: string;
  kitScale: number;
  shadowsEnabled: boolean;
  palette: SharedKingdomMaterialPalette;
}) {
  const gltf = useGLTF(kitPath);
  const cloned = useMemo(
    () => bindSceneToSharedMaterials(gltf.scene, palette, shadowsEnabled),
    [gltf.scene, palette, shadowsEnabled]
  );
  return <primitive object={cloned} scale={[kitScale, 1, kitScale]} />;
}

function UpgradeConstructionBeacon({ radius, reducedMotion }: { radius: number; reducedMotion: boolean }) {
  const ringRef = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (!ringRef.current || reducedMotion) return;
    const t = state.clock.elapsedTime;
    ringRef.current.position.y = 0.6 + ((t * 2.2) % 4.5);
    ringRef.current.rotation.z = t * 1.4;
  });
  return (
    <mesh ref={ringRef} position={[0, 1.5, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[radius * 0.72, radius * 0.88, 36]} />
      <meshBasicMaterial color="#fbbf24" transparent opacity={0.85} side={THREE.DoubleSide} />
    </mesh>
  );
}

function BuildingInstance3D({
  def,
  tier,
  isSelected,
  isUpgrading,
  onSelect,
  shadowsEnabled,
  reducedMotion,
  contactShadowTex,
  palette,
  isLowQuality,
  isMediumOrLow,
}: {
  def: KingdomBuildingDefinition;
  tier: BuildingTier;
  isSelected: boolean;
  isUpgrading: boolean;
  onSelect: (def: KingdomBuildingDefinition) => void;
  shadowsEnabled: boolean;
  reducedMotion: boolean;
  contactShadowTex: THREE.Texture;
  palette: SharedKingdomMaterialPalette;
  isLowQuality: boolean;
  isMediumOrLow: boolean;
}) {
  const [hovered, setHovered] = useState(false);
  const gltf = useGLTF(def.runtimePath);
  const worldPos = useMemo(() => getBuildingWorldPosition(def), [def]);

  // Camera-distance shadow optimization: hero plaza buildings cast real directional shadows;
  // outer-chapter buildings (>20m in MEDIUM, all in LOW) rely on grounded AO contact shadows
  // to prevent Level 75–100 shadow-pass draw-call doubling on integrated GPUs.
  const radialFromPlaza = Math.hypot(def.anchor[0], def.anchor[1]);
  const shouldCastRealShadow =
    shadowsEnabled && !isLowQuality && (radialFromPlaza < 20 || !isMediumOrLow);

  const clonedScene = useMemo(
    () => bindSceneToSharedMaterials(gltf.scene, palette, shouldCastRealShadow),
    [gltf.scene, palette, shouldCastRealShadow]
  );

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.body.style.cursor = hovered ? 'pointer' : 'auto';
    }
    return () => {
      if (typeof document !== 'undefined') {
        document.body.style.cursor = 'auto';
      }
    };
  }, [hovered]);

  const tierSpec = useMemo(
    () => def.tiers.find((t) => t.tier === tier) ?? def.tiers[0],
    [def.tiers, tier]
  );

  return (
    <group
      name={`Building_${def.id}`}
      position={worldPos}
      rotation={[0, def.rotationY, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(def);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        setHovered(false);
      }}
    >
      <primitive object={clonedScene} />

      {/* Genuine 3D Modular Tier-Upgrade Architectural Extensions */}
      {tierSpec && tierSpec.attachedKitPaths.length > 0 && (!isLowQuality || radialFromPlaza < 22) && (
        <Suspense fallback={null}>
          {(isMediumOrLow || radialFromPlaza >= 22
            ? tierSpec.attachedKitPaths.slice(-1)
            : tierSpec.attachedKitPaths
          ).map((kitPath) => (
            <TierUpgradeKitMesh
              key={kitPath}
              kitPath={kitPath}
              kitScale={tierSpec.kitScale}
              shadowsEnabled={shouldCastRealShadow && radialFromPlaza < 16}
              palette={palette}
            />
          ))}
        </Suspense>
      )}

      {/* Grounded Ambient-Occlusion Contact Shadow under Building Foundation */}
      {!def.spansWater && (
        <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
          <planeGeometry args={[def.footprintRadius * 2.55, def.footprintRadius * 2.55]} />
          <meshBasicMaterial
            map={contactShadowTex}
            color="#0b140d"
            transparent
            opacity={0.48}
            depthWrite={false}
            polygonOffset
            polygonOffsetFactor={-1}
          />
        </mesh>
      )}

      {isUpgrading && (
        <UpgradeConstructionBeacon radius={def.footprintRadius} reducedMotion={reducedMotion} />
      )}

      {(isSelected || hovered) && (
        <mesh position={[0, 0.14, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[def.footprintRadius - 0.28, def.footprintRadius, 40]} />
          <meshBasicMaterial
            color={isSelected ? '#f4c542' : '#60a5fa'}
            transparent
            opacity={isSelected ? 0.85 : 0.45}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}
    </group>
  );
}

export function SettlementBuildings3D({
  selectedId,
  onSelect,
  preset,
  playerLevel = 5,
  buildingTiers = {},
  nightGlowFactor = 0,
  upgradingBuildingId = null,
  reducedMotion = false,
}: SettlementBuildings3DProps) {
  const contactShadowTex = useTexture('/world3d/textures/fx_soft_mist.webp');
  const sharedPalette = useSharedKingdomMaterials(nightGlowFactor);
  const unlocked = useMemo(() => getUnlockedBuildingsForLevel(playerLevel), [playerLevel]);

  return (
    <group name="SettlementBuildings3D">
      {unlocked.map((def) => (
        <Suspense key={def.id} fallback={null}>
          <BuildingInstance3D
            def={def}
            tier={buildingTiers[def.id] ?? 1}
            isSelected={selectedId === def.id}
            isUpgrading={upgradingBuildingId === def.id}
            onSelect={onSelect}
            shadowsEnabled={preset.shadowsEnabled}
            reducedMotion={reducedMotion}
            contactShadowTex={contactShadowTex}
            palette={sharedPalette}
            isLowQuality={preset.id === 'low'}
            isMediumOrLow={preset.id === 'low' || preset.id === 'medium'}
          />
        </Suspense>
      ))}

      {preset.id !== 'low' && (
        <>
          <pointLight
            position={[0.0, 4.4, -3.4]}
            color="#ffcb6b"
            intensity={2.0 + nightGlowFactor * 7.5}
            distance={14 + nightGlowFactor * 8}
            decay={2}
          />
          <pointLight
            position={[-9.2, 3.5, 2.2]}
            color="#ff8533"
            intensity={2.4 + nightGlowFactor * 5.5}
            distance={12 + nightGlowFactor * 6}
            decay={2}
          />
        </>
      )}
    </group>
  );
}
