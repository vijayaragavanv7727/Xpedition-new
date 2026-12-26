'use client';

import React, { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { useGLTF, useTexture } from '@react-three/drei';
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
  contactShadowTex,
}: {
  spec: SettlementBuildingSpec;
  isSelected: boolean;
  onSelect: (spec: SettlementBuildingSpec) => void;
  shadowsEnabled: boolean;
  contactShadowTex: THREE.Texture;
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
        const mat = mesh.material as THREE.MeshStandardMaterial;
        if (mat && mat.isMeshStandardMaterial) {
          const matClone = mat.clone();
          if (matClone.name.includes('Gold') || matClone.name.includes('Glass')) {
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

      {/* Grounded Ambient-Occlusion Contact Shadow under Building Foundation (excludes bridge over water) */}
      {spec.category !== 'infrastructure' && (
        <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
          <planeGeometry args={[spec.footprintRadius * 2.55, spec.footprintRadius * 2.55]} />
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
  const contactShadowTex = useTexture('/world3d/textures/fx_soft_mist.webp');

  return (
    <group name="SettlementBuildings3D">
      {FIRST_SETTLEMENT_BUILDINGS.map((spec) => (
        <BuildingInstance3D
          key={spec.id}
          spec={spec}
          isSelected={selectedId === spec.id}
          onSelect={onSelect}
          shadowsEnabled={preset.shadowsEnabled}
          contactShadowTex={contactShadowTex}
        />
      ))}

      {/* Subtle Warm Courtyard & Forge Accent Lights (tuned so daylight stonework never blows out) */}
      {preset.id !== 'low' && (
        <>
          <pointLight
            position={[0.0, 4.4, -3.4]}
            color="#ffcb6b"
            intensity={2.0}
            distance={12}
            decay={2}
          />
          <pointLight
            position={[-9.2, 3.5, 2.2]}
            color="#ff8533"
            intensity={2.4}
            distance={10}
            decay={2}
          />
        </>
      )}
    </group>
  );
}
