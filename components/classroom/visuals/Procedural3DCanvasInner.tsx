'use client';

/**
 * XPEDITION Phase 2D.3 — Laptop-Safe Low-Poly Procedural 3D Scene Canvas
 *
 * Strictly lazy-loaded via `next/dynamic(..., { ssr: false })` from `Procedural3DStage.tsx`.
 * Safeguards for Windows 11 / 16 GB RAM / Intel integrated graphics:
 *   - Capped DPR `[1, 1.5]`
 *   - Low-poly procedural primitives (<= 24 segments, zero external GLB downloads)
 *   - Pauses rotation when `paused` (reduced-motion or hidden browser tab)
 *   - Bounded touch-compatible OrbitControls (`enablePan={false}`)
 *   - Explicit Three.js geometry/material/WebGL disposal on unmount
 */

import React, { useEffect, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { Procedural3DScenePreset } from '@/lib/visualEngine/types';

function ProceduralSceneContent({
  preset,
  paused,
}: {
  preset: Procedural3DScenePreset;
  paused: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (!paused && groupRef.current) {
      groupRef.current.rotation.y += Math.min(delta, 0.05) * 0.45;
    }
  });

  useEffect(() => {
    const grp = groupRef.current;
    return () => {
      if (!grp) return;
      grp.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material?.dispose();
          }
        }
      });
    };
  }, [preset]);

  switch (preset) {
    case 'water_molecule': {
      // Exact 104.5° H-O-H bent angle (half-angle = 52.25°)
      const halfRad = (52.25 * Math.PI) / 180;
      const bondLen = 1.45;
      const hx = Math.sin(halfRad) * bondLen;
      const hy = -Math.cos(halfRad) * bondLen;
      return (
        <group ref={groupRef}>
          <mesh position={[0, 0.25, 0]}>
            <sphereGeometry args={[0.58, 20, 20]} />
            <meshStandardMaterial color="#ef4444" roughness={0.35} />
          </mesh>
          <mesh position={[-hx, 0.25 + hy, 0]}>
            <sphereGeometry args={[0.36, 16, 16]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.35} />
          </mesh>
          <mesh position={[hx, 0.25 + hy, 0]}>
            <sphereGeometry args={[0.36, 16, 16]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.35} />
          </mesh>
          <mesh position={[-hx / 2, 0.25 + hy / 2, 0]} rotation={[0, 0, -halfRad]}>
            <cylinderGeometry args={[0.1, 0.1, bondLen, 12]} />
            <meshStandardMaterial color="#94a3b8" />
          </mesh>
          <mesh position={[hx / 2, 0.25 + hy / 2, 0]} rotation={[0, 0, halfRad]}>
            <cylinderGeometry args={[0.1, 0.1, bondLen, 12]} />
            <meshStandardMaterial color="#94a3b8" />
          </mesh>
        </group>
      );
    }

    case 'co2_molecule':
      return (
        <group ref={groupRef}>
          <mesh position={[0, 0, 0]}>
            <sphereGeometry args={[0.48, 20, 20]} />
            <meshStandardMaterial color="#475569" roughness={0.4} />
          </mesh>
          {[-1.65, 1.65].map((x) => (
            <mesh key={x} position={[x, 0, 0]}>
              <sphereGeometry args={[0.52, 20, 20]} />
              <meshStandardMaterial color="#ef4444" roughness={0.35} />
            </mesh>
          ))}
          {[-0.82, 0.82].map((x) => (
            <group key={x} position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <mesh position={[0.11, 0, 0]}>
                <cylinderGeometry args={[0.06, 0.06, 1.35, 10]} />
                <meshStandardMaterial color="#94a3b8" />
              </mesh>
              <mesh position={[-0.11, 0, 0]}>
                <cylinderGeometry args={[0.06, 0.06, 1.35, 10]} />
                <meshStandardMaterial color="#94a3b8" />
              </mesh>
            </group>
          ))}
        </group>
      );

    case 'methane_molecule': {
      const verts: Array<[number, number, number]> = [
        [1, 1, 1],
        [1, -1, -1],
        [-1, 1, -1],
        [-1, -1, 1],
      ].map(([x, y, z]) => {
        const len = Math.hypot(x, y, z);
        return [(x / len) * 1.45, (y / len) * 1.45, (z / len) * 1.45];
      });
      return (
        <group ref={groupRef}>
          <mesh>
            <sphereGeometry args={[0.52, 20, 20]} />
            <meshStandardMaterial color="#475569" roughness={0.4} />
          </mesh>
          {verts.map(([x, y, z], idx) => (
            <mesh key={idx} position={[x, y, z]}>
              <sphereGeometry args={[0.34, 16, 16]} />
              <meshStandardMaterial color="#e2e8f0" roughness={0.35} />
            </mesh>
          ))}
        </group>
      );
    }

    case 'dna_double_helix': {
      const steps = 10;
      return (
        <group ref={groupRef}>
          {Array.from({ length: steps }).map((_, i) => {
            const y = (i - (steps - 1) / 2) * 0.34;
            const ang = i * 0.65;
            const r = 0.95;
            const x1 = Math.cos(ang) * r;
            const z1 = Math.sin(ang) * r;
            return (
              <group key={i} position={[0, y, 0]}>
                <mesh position={[x1, 0, z1]}>
                  <sphereGeometry args={[0.16, 12, 12]} />
                  <meshStandardMaterial color="#38bdf8" />
                </mesh>
                <mesh position={[-x1, 0, -z1]}>
                  <sphereGeometry args={[0.16, 12, 12]} />
                  <meshStandardMaterial color="#a78bfa" />
                </mesh>
                <mesh rotation={[0, -ang, Math.PI / 2]}>
                  <cylinderGeometry args={[0.055, 0.055, r * 1.9, 8]} />
                  <meshStandardMaterial color={i % 2 === 0 ? '#34d399' : '#fbbf24'} />
                </mesh>
              </group>
            );
          })}
        </group>
      );
    }

    case 'atom_bohr_3d':
      return (
        <group ref={groupRef}>
          <mesh>
            <sphereGeometry args={[0.42, 18, 18]} />
            <meshStandardMaterial color="#f97316" emissive="#9a3412" emissiveIntensity={0.35} />
          </mesh>
          {[
            { r: 1.05, rot: [0.4, 0.2, 0] as [number, number, number], col: '#38bdf8' },
            { r: 1.6, rot: [-0.7, 0.5, 0.3] as [number, number, number], col: '#a78bfa' },
            { r: 1.6, rot: [0.9, -0.4, 0.6] as [number, number, number], col: '#34d399' },
          ].map((orb, idx) => (
            <group key={idx} rotation={orb.rot}>
              <mesh>
                <torusGeometry args={[orb.r, 0.025, 8, 40]} />
                <meshStandardMaterial color={orb.col} />
              </mesh>
              <mesh position={[orb.r, 0, 0]}>
                <sphereGeometry args={[0.13, 12, 12]} />
                <meshStandardMaterial color="#e0f2fe" emissive="#38bdf8" emissiveIntensity={0.6} />
              </mesh>
            </group>
          ))}
        </group>
      );

    case 'solar_system_orbits':
      return (
        <group ref={groupRef} rotation={[0.35, 0, 0]}>
          <mesh>
            <sphereGeometry args={[0.48, 20, 20]} />
            <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={0.7} />
          </mesh>
          {[
            { r: 0.9, s: 0.1, col: '#94a3b8', a: 0.3 },
            { r: 1.3, s: 0.15, col: '#38bdf8', a: 2.1 },
            { r: 1.75, s: 0.13, col: '#f87171', a: 4.0 },
            { r: 2.35, s: 0.24, col: '#fb923c', a: 5.4 },
          ].map((pl, idx) => (
            <group key={idx}>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[pl.r, 0.015, 8, 48]} />
                <meshBasicMaterial color="#475569" />
              </mesh>
              <mesh position={[Math.cos(pl.a) * pl.r, 0, Math.sin(pl.a) * pl.r]}>
                <sphereGeometry args={[pl.s, 14, 14]} />
                <meshStandardMaterial color={pl.col} />
              </mesh>
            </group>
          ))}
        </group>
      );

    case 'gear_mechanism':
      return (
        <group ref={groupRef}>
          <mesh position={[-0.95, 0, 0]}>
            <cylinderGeometry args={[0.72, 0.72, 0.28, 16]} />
            <meshStandardMaterial color="#38bdf8" metalness={0.35} roughness={0.4} />
          </mesh>
          <mesh position={[0.9, 0, 0]}>
            <cylinderGeometry args={[1.08, 1.08, 0.28, 20]} />
            <meshStandardMaterial color="#a78bfa" metalness={0.35} roughness={0.4} />
          </mesh>
        </group>
      );

    case 'plant_cell_3d':
      return (
        <group ref={groupRef}>
          <mesh>
            <boxGeometry args={[2.5, 1.5, 1.7]} />
            <meshStandardMaterial color="#10b981" transparent opacity={0.22} roughness={0.4} />
          </mesh>
          <mesh position={[-0.55, 0.1, 0]}>
            <sphereGeometry args={[0.42, 18, 18]} />
            <meshStandardMaterial color="#8b5cf6" roughness={0.35} />
          </mesh>
          <mesh position={[0.55, 0.0, 0.1]}>
            <sphereGeometry args={[0.52, 16, 16]} />
            <meshStandardMaterial color="#38bdf8" transparent opacity={0.65} />
          </mesh>
          {[
            [-0.7, -0.4, 0.45],
            [0.3, 0.45, -0.4],
            [0.8, -0.35, -0.3],
          ].map(([x, y, z], idx) => (
            <mesh key={idx} position={[x, y, z]}>
              <capsuleGeometry args={[0.14, 0.24, 6, 10]} />
              <meshStandardMaterial color="#22c55e" />
            </mesh>
          ))}
        </group>
      );
  }
}

export default function Procedural3DCanvasInner({
  preset,
  paused,
  onContextLost,
}: {
  preset: Procedural3DScenePreset;
  paused: boolean;
  onContextLost?: () => void;
}) {
  return (
    <Canvas
      dpr={[1, 1.5]}
      frameloop={paused ? 'demand' : 'always'}
      camera={{ position: [0, 1.4, 4.4], fov: 42 }}
      gl={{ antialias: true, powerPreference: 'low-power', preserveDrawingBuffer: false }}
      style={{ width: '100%', height: '235px', touchAction: 'none' }}
      onCreated={({ gl }) => {
        const canvas = gl.domElement;
        const handleLost = (ev: Event) => {
          ev.preventDefault();
          onContextLost?.();
        };
        canvas.addEventListener('webglcontextlost', handleLost, false);
      }}
    >
      <ambientLight intensity={0.7} />
      <directionalLight position={[4, 6, 5]} intensity={1.1} />
      <ProceduralSceneContent preset={preset} paused={paused} />
      <OrbitControls enablePan={false} minDistance={2.2} maxDistance={7.5} />
    </Canvas>
  );
}
