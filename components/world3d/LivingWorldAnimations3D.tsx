'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { sampleTerrainHeight } from '@/lib/world3d/terrain';
import type { GraphicsPresetConfig } from '@/lib/world3d/types';

interface LivingWorldAnimations3DProps {
  preset: GraphicsPresetConfig;
  reducedMotion: boolean;
  celebrationActive: boolean;
  playerLevel: number;
}

/**
 * Lightweight instanced soaring forest birds circling lazily over the valley & waterfall.
 */
function ForestBirds3D({ count, reducedMotion }: { count: number; reducedMotion: boolean }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const geom = useMemo(() => {
    // Simple crisp 2-triangle V-wing silhouette
    const g = new THREE.BufferGeometry();
    const verts = new Float32Array([
      0, 0, 0.24,  -0.42, 0.08, -0.14,  0, 0, -0.08,
      0, 0, 0.24,   0, 0, -0.08,       0.42, 0.08, -0.14,
    ]);
    g.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    g.computeVertexNormals();
    return g;
  }, []);

  const mat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#2b3542', roughness: 0.75, side: THREE.DoubleSide }),
    []
  );
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => () => {
    geom.dispose();
    mat.dispose();
  }, [geom, mat]);

  useFrame((state) => {
    if (!meshRef.current) return;
    const t = reducedMotion ? 0 : state.clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      const radius = 14 + (i % 5) * 4.2;
      const speed = 0.22 + (i % 3) * 0.06;
      const ang = t * speed + i * 1.37;
      const cx = Math.cos(ang) * radius + 3.0;
      const cz = Math.sin(ang) * radius - 3.5;
      const cy = 13.5 + (i % 4) * 2.1 + Math.sin(t * 1.4 + i) * 0.85;
      const flap = Math.sin(t * 7.5 + i * 2.1) * 0.24;

      dummy.position.set(cx, cy, cz);
      dummy.rotation.set(flap * 0.35, -ang, flap);
      dummy.scale.set(1, 1 + Math.abs(flap), 1);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={meshRef} args={[geom, mat, count]} frustumCulled={false} />;
}

/**
 * Limited gentle woodland deer grazing near the outer forest clearing (MEDIUM+ quality).
 */
function WoodlandDeer3D({ reducedMotion }: { reducedMotion: boolean }) {
  const groupRef = useRef<THREE.Group>(null);
  const deerSpots = useMemo(
    () => [
      { x: -16.5, z: -12.0, phase: 0.0 },
      { x: 20.5, z: -2.2, phase: 2.1 },
    ],
    []
  );

  useFrame((state) => {
    if (!groupRef.current || reducedMotion) return;
    const t = state.clock.elapsedTime;
    groupRef.current.children.forEach((child, idx) => {
      const spot = deerSpots[idx];
      if (!spot) return;
      const driftX = Math.sin(t * 0.22 + spot.phase) * 1.4;
      const driftZ = Math.cos(t * 0.19 + spot.phase) * 1.2;
      const x = spot.x + driftX;
      const z = spot.z + driftZ;
      const y = sampleTerrainHeight(x, z);
      child.position.set(x, y, z);
      child.rotation.y = Math.atan2(Math.cos(t * 0.22 + spot.phase), -Math.sin(t * 0.19 + spot.phase));
    });
  });

  return (
    <group ref={groupRef} name="WoodlandWildlife">
      {deerSpots.map((s, idx) => (
        <group key={idx} position={[s.x, sampleTerrainHeight(s.x, s.z), s.z]}>
          {/* Stylized proportional woodland deer silhouette */}
          <mesh position={[0, 0.72, 0]} castShadow>
            <boxGeometry args={[0.38, 0.36, 0.92]} />
            <meshStandardMaterial color="#7a5333" roughness={0.85} />
          </mesh>
          <mesh position={[0, 1.05, 0.38]} rotation={[0.35, 0, 0]} castShadow>
            <boxGeometry args={[0.18, 0.42, 0.2]} />
            <meshStandardMaterial color="#7a5333" roughness={0.85} />
          </mesh>
          <mesh position={[0, 1.24, 0.50]} castShadow>
            <boxGeometry args={[0.20, 0.18, 0.30]} />
            <meshStandardMaterial color="#69462a" roughness={0.85} />
          </mesh>
          {[
            [-0.12, 0.32, 0.32],
            [0.12, 0.32, 0.32],
            [-0.12, 0.32, -0.32],
            [0.12, 0.32, -0.32],
          ].map(([lx, ly, lz], li) => (
            <mesh key={li} position={[lx, ly, lz]}>
              <cylinderGeometry args={[0.04, 0.03, 0.64, 6]} />
              <meshStandardMaterial color="#593a22" roughness={0.9} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

/**
 * Fluttering Royal-Blue & Gold Kingdom Plaza Banners
 */
function FlutteringBanners3D({ reducedMotion }: { reducedMotion: boolean }) {
  const bannerRefs = useRef<Array<THREE.Mesh | null>>([]);
  const poles = useMemo(
    () => [
      [-3.4, -1.8],
      [3.4, -1.8],
      [7.8, 3.2],
    ],
    []
  );

  useFrame((state) => {
    if (reducedMotion) return;
    const t = state.clock.elapsedTime;
    bannerRefs.current.forEach((m, idx) => {
      if (!m) return;
      m.rotation.y = Math.sin(t * 2.4 + idx * 1.1) * 0.22;
      m.rotation.z = Math.cos(t * 1.9 + idx) * 0.06;
    });
  });

  return (
    <group name="KingdomFlags3D">
      {poles.map(([px, pz], idx) => {
        const py = sampleTerrainHeight(px, pz);
        return (
          <group key={idx} position={[px, py, pz]}>
            <mesh position={[0, 1.9, 0]} castShadow>
              <cylinderGeometry args={[0.04, 0.055, 3.8, 6]} />
              <meshStandardMaterial color="#3c2a1b" roughness={0.8} />
            </mesh>
            <mesh position={[0, 3.85, 0]}>
              <octahedronGeometry args={[0.12, 0]} />
              <meshStandardMaterial color="#d9a42b" metalness={0.85} roughness={0.25} />
            </mesh>
            <mesh
              ref={(el) => {
                bannerRefs.current[idx] = el;
              }}
              position={[0.42, 3.25, 0]}
              castShadow
            >
              <planeGeometry args={[0.82, 0.52]} />
              <meshStandardMaterial color="#1f4ea8" roughness={0.72} side={THREE.DoubleSide} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

/**
 * Level-Up & Grand Reward Vault Celebration Particle Fountain
 */
function CelebrationParticles3D({
  active,
  reducedMotion,
  origin,
}: {
  active: boolean;
  reducedMotion: boolean;
  origin: [number, number, number];
}) {
  const ref = useRef<THREE.Points>(null);
  const count = 90;
  const geom = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = i * 2.399;
      const r = 0.6 + (i % 10) * 0.48;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = (i % 15) * 0.45;
      pos[i * 3 + 2] = Math.sin(a) * r;
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  const mat = useMemo(
    () =>
      new THREE.PointsMaterial({
        color: '#facc15',
        size: 0.22,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      }),
    []
  );

  useEffect(() => () => {
    geom.dispose();
    mat.dispose();
  }, [geom, mat]);

  useFrame((state) => {
    if (!ref.current || !active || reducedMotion) return;
    const t = state.clock.elapsedTime;
    ref.current.rotation.y = t * 0.95;
    ref.current.position.y = origin[1] + 0.4 + Math.sin(t * 2.2) * 0.8;
  });

  if (!active) return null;
  return <points ref={ref} position={origin} geometry={geom} material={mat} />;
}

/** Lightweight fluttering golden & royal-blue meadow butterflies (Stage 4A.13.8) */
function MeadowButterflies3D({ count, reducedMotion }: { count: number; reducedMotion: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geom = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const verts = new Float32Array([
      0, 0, 0.08, -0.14, 0.06, 0, 0, 0, -0.08,
      0, 0, 0.08, 0, 0, -0.08, 0.14, 0.06, 0,
    ]);
    g.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    g.computeVertexNormals();
    return g;
  }, []);
  const mat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#fde047', side: THREE.DoubleSide }),
    []
  );
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => () => {
    geom.dispose();
    mat.dispose();
  }, [geom, mat]);

  useFrame((state) => {
    if (!ref.current) return;
    const t = reducedMotion ? 0 : state.clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      const a = t * (0.45 + (i % 3) * 0.12) + i * 1.9;
      const r = 4.5 + (i % 6) * 2.1;
      const x = Math.cos(a) * r - 1.5;
      const z = Math.sin(a * 1.3) * r + 2.5;
      const y = sampleTerrainHeight(x, z) + 0.9 + Math.sin(t * 3.5 + i) * 0.4;
      const flap = Math.sin(t * 14.0 + i * 2.3) * 0.65;
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, -a, flap);
      dummy.scale.setScalar(1.0);
      dummy.updateMatrix();
      ref.current.setMatrixAt(i, dummy.matrix);
    }
    ref.current.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={ref} args={[geom, mat, count]} frustumCulled={false} />;
}

export function LivingWorldAnimations3D({
  preset,
  reducedMotion,
  celebrationActive,
  playerLevel,
}: LivingWorldAnimations3DProps) {
  const birdCount = preset.id === 'low' ? 6 : preset.id === 'medium' ? 10 : preset.id === 'high' ? 14 : 18;
  const butterflyCount = preset.id === 'low' ? 0 : preset.id === 'medium' ? 8 : 14;
  const vaultUnlocked = playerLevel >= 95;

  return (
    <group name="LivingWorldAnimations3D">
      <ForestBirds3D count={birdCount} reducedMotion={reducedMotion} />
      {butterflyCount > 0 && <MeadowButterflies3D count={butterflyCount} reducedMotion={reducedMotion} />}
      {preset.id !== 'low' && <WoodlandDeer3D reducedMotion={reducedMotion} />}
      <FlutteringBanners3D reducedMotion={reducedMotion} />
      <CelebrationParticles3D
        active={celebrationActive}
        reducedMotion={reducedMotion}
        origin={[0, 2.6, 2.5]}
      />
      {vaultUnlocked && (
        <CelebrationParticles3D
          active
          reducedMotion={reducedMotion}
          origin={[10.5, sampleTerrainHeight(10.5, -31.5) + 4.5, -31.5]}
        />
      )}
    </group>
  );
}
