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

/** Lazy-loaded 3D modular Blender architectural tier-upgrade attachment kit */
function TierUpgradeKitMesh({
  kitPath,
  kitScale,
  shadowsEnabled,
}: {
  kitPath: string;
  kitScale: number;
  shadowsEnabled: boolean;
}) {
  const gltf = useGLTF(kitPath);
  const cloned = useMemo(() => {
    const c = gltf.scene.clone(true);
    c.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const m = child as THREE.Mesh;
        m.castShadow = shadowsEnabled;
        m.receiveShadow = true;
      }
    });
    return c;
  }, [gltf.scene, shadowsEnabled]);

  return <primitive object={cloned} scale={[kitScale, 1, kitScale]} />;
}

/** Rising golden construction/upgrade ring effect (Stage 4A.5/4A.4) */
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
      <meshBasicMaterial color="#fbbf24" transparent opacity={0.8} side={THREE.DoubleSide} />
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
  nightGlowFactor,
  reducedMotion,
  contactShadowTex,
}: {
  def: KingdomBuildingDefinition;
  tier: BuildingTier;
  isSelected: boolean;
  isUpgrading: boolean;
  onSelect: (def: KingdomBuildingDefinition) => void;
  shadowsEnabled: boolean;
  nightGlowFactor: number;
  reducedMotion: boolean;
  contactShadowTex: THREE.Texture;
}) {
  const [hovered, setHovered] = useState(false);
  const gltf = useGLTF(def.runtimePath);
  const glassMaterialsRef = useRef<THREE.MeshStandardMaterial[]>([]);

  const clonedScene = useMemo(() => {
    const clone = gltf.scene.clone(true);
    const glassMats: THREE.MeshStandardMaterial[] = [];
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = shadowsEnabled;
        mesh.receiveShadow = true;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        if (mat && mat.isMeshStandardMaterial) {
          const matClone = mat.clone();
          if (matClone.name.includes('Glass')) {
            matClone.envMapIntensity = 0.95;
            glassMats.push(matClone);
          } else if (matClone.name.includes('Gold') || matClone.name.includes('Crystal')) {
            matClone.envMapIntensity = 0.95;
          } else if (matClone.name.includes('Roof')) {
            matClone.envMapIntensity = 0.45;
          } else {
            matClone.envMapIntensity = 0.36;
          }
          mesh.material = matClone;
        }
      }
    });
    glassMaterialsRef.current = glassMats;
    return clone;
  }, [gltf.scene, shadowsEnabled]);

  // Smoothly illuminate building windows at evening/night while keeping dark leaded glass in daylight
  useEffect(() => {
    for (const gm of glassMaterialsRef.current) {
      gm.emissive.setRGB(1.0, 0.76, 0.32);
      gm.emissiveIntensity = 0.06 + nightGlowFactor * 2.1;
    }
  }, [nightGlowFactor]);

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

  const worldPos = useMemo(() => getBuildingWorldPosition(def), [def]);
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

      {/* Genuine 3D Modular Tier-Upgrade Architectural Extensions (Tier 2 / 3 / 4) */}
      {tierSpec && tierSpec.attachedKitPaths.length > 0 && (
        <Suspense fallback={null}>
          {tierSpec.attachedKitPaths.map((kitPath) => (
            <TierUpgradeKitMesh
              key={kitPath}
              kitPath={kitPath}
              kitScale={tierSpec.kitScale}
              shadowsEnabled={shadowsEnabled}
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
            opacity={0.46}
            depthWrite={false}
            polygonOffset
            polygonOffsetFactor={-1}
          />
        </mesh>
      )}

      {/* Active Construction / Upgrade Effect Beacon */}
      {isUpgrading && (
        <UpgradeConstructionBeacon radius={def.footprintRadius} reducedMotion={reducedMotion} />
      )}

      {/* Subtle Golden Ground Selection / Hover Ring */}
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
            nightGlowFactor={nightGlowFactor}
            reducedMotion={reducedMotion}
            contactShadowTex={contactShadowTex}
          />
        </Suspense>
      ))}

      {/* Warm Courtyard & Forge Accent Lights (intensifies naturally at evening/night!) */}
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
