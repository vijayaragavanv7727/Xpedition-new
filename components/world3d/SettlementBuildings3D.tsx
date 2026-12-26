'use client';

import React, { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { FIRST_SETTLEMENT_BUILDINGS } from '@/lib/world3d/config';
import type { GraphicsPresetConfig, SettlementBuildingSpec } from '@/lib/world3d/types';

interface SettlementBuildings3DProps {
  selectedId: string | null;
  onSelect: (building: SettlementBuildingSpec) => void;
  preset: GraphicsPresetConfig;
}

function BuildingInstance3D({
  spec,
  isSelected,
  onSelect,
  shadowsEnabled,
}: {
  spec: SettlementBuildingSpec;
  isSelected: boolean;
  onSelect: (spec: SettlementBuildingSpec) => void;
  shadowsEnabled: boolean;
}) {
  const [hovered, setHovered] = useState(false);
  const gltf = useGLTF(`/world3d/models/${spec.assetId}.glb`);

  const clonedScene = useMemo(() => {
    const clone = gltf.scene.clone(true);
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = shadowsEnabled;
        mesh.receiveShadow = true;
      }
    });
    return clone;
  }, [gltf.scene, shadowsEnabled]);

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

  return (
    <group
      name={`Building_${spec.id}`}
      position={spec.position}
      rotation={[0, spec.rotationY, 0]}
      scale={spec.scale}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(spec);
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

      {/* Subtle Golden Ground Selection / Hover Ring */}
      {(isSelected || hovered) && (
        <mesh position={[0, 0.14, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[spec.footprintRadius - 0.28, spec.footprintRadius, 40]} />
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
}: SettlementBuildings3DProps) {
  return (
    <group name="SettlementBuildings3D">
      {FIRST_SETTLEMENT_BUILDINGS.map((spec) => (
        <BuildingInstance3D
          key={spec.id}
          spec={spec}
          isSelected={selectedId === spec.id}
          onSelect={onSelect}
          shadowsEnabled={preset.shadowsEnabled}
        />
      ))}

      {/* Warm Medieval Courtyard & Forge Accent Lights (Medium+ quality) */}
      {preset.id !== 'low' && (
        <>
          <pointLight
            position={[0.0, 4.6, -3.4]}
            color="#ffcf77"
            intensity={8.5}
            distance={14}
            decay={2}
          />
          <pointLight
            position={[-9.2, 3.6, 2.2]}
            color="#ff8d3b"
            intensity={6.5}
            distance={11}
            decay={2}
          />
        </>
      )}
    </group>
  );
}
