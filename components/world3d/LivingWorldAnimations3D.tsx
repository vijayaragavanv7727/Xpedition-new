'use client';

import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { sampleTerrainHeight } from '@/lib/world3d/terrain';
import { resolveSharedMaterial, useSharedKingdomMaterials } from '@/lib/world3d/sharedMaterials';
import type { GraphicsPresetConfig } from '@/lib/world3d/types';

interface LivingWorldAnimations3DProps {
  preset: GraphicsPresetConfig;
  reducedMotion: boolean;
  celebrationActive: boolean;
  playerLevel: number;
  nightGlowFactor?: number;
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

/**
 * Handcrafted Plaza Knowledge Fountain & Animated Sparkling Water Spray (Phase 4A.13 Final)
 * Uses shared Stylized-PBR material registry (0 extra WebGL textures!).
 */
function PlazaKnowledgeFountain3D({
  shadowsEnabled,
  reducedMotion,
  nightGlowFactor,
}: {
  shadowsEnabled: boolean;
  reducedMotion: boolean;
  nightGlowFactor: number;
}) {
  const gltf = useGLTF('/world3d/models/kingdom/knowledge_fountain.glb');
  const palette = useSharedKingdomMaterials(nightGlowFactor);
  const sprayRef = useRef<THREE.Points>(null);

  const cloned = useMemo(() => {
    const c = gltf.scene.clone(true);
    c.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = shadowsEnabled;
        mesh.receiveShadow = true;
        const orig = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        const shared = resolveSharedMaterial(orig, palette);
        if (shared) mesh.material = shared;
      }
    });
    return c;
  }, [gltf.scene, palette, shadowsEnabled]);

  const sprayCount = 48;
  const sprayGeom = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(sprayCount * 3);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);
  const sprayMat = useMemo(
    () =>
      new THREE.PointsMaterial({
        color: '#a5f3fc',
        size: 0.14,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
      }),
    []
  );

  useEffect(() => () => {
    sprayGeom.dispose();
    sprayMat.dispose();
  }, [sprayGeom, sprayMat]);

  useFrame((state) => {
    if (!sprayRef.current) return;
    const t = reducedMotion ? 0.5 : state.clock.elapsedTime;
    const posAttr = sprayGeom.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < sprayCount; i++) {
      const spout = i % 4;
      const a = (spout / 4) * Math.PI * 2;
      const phase = ((t * 1.15 + i * 0.13) % 1.0);
      const r = 0.42 + phase * 0.72;
      const y = 1.92 + Math.sin(phase * Math.PI) * 0.36 - phase * phase * 1.08;
      posAttr.setXYZ(i, Math.cos(a) * r, Math.max(0.92, y), Math.sin(a) * r);
    }
    posAttr.needsUpdate = true;
  });

  const fx = 0.6;
  const fz = 3.2;
  const fy = sampleTerrainHeight(fx, fz);

  return (
    <group name="PlazaKnowledgeFountain3D" position={[fx, fy, fz]} scale={[0.78, 0.78, 0.78]}>
      <primitive object={cloned} />
      <points ref={sprayRef} geometry={sprayGeom} material={sprayMat} />
    </group>
  );
}

/**
 * Single-draw-call instanced rising chimney smoke puffs from Cottage, Workshop & Academy chimneys.
 */
function ChimneySmoke3D({ reducedMotion }: { reducedMotion: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const sources = useMemo(
    () => [
      [-10.4, sampleTerrainHeight(-10.4, 2.5) + 5.7, 2.5],
      [-7.2, sampleTerrainHeight(-7.2, 8.6) + 5.4, 8.6],
      [-2.8, sampleTerrainHeight(-2.8, -5.6) + 7.6, -5.6],
    ],
    []
  );
  const puffsPerChimney = 4;
  const total = sources.length * puffsPerChimney;
  const geom = useMemo(() => new THREE.IcosahedronGeometry(0.16, 1), []);
  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#f1f5f9',
        roughness: 1.0,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      }),
    []
  );
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => () => {
    geom.dispose();
    mat.dispose();
  }, [geom, mat]);

  useFrame((state) => {
    if (!ref.current) return;
    const t = reducedMotion ? 0.3 : state.clock.elapsedTime;
    let idx = 0;
    for (let s = 0; s < sources.length; s++) {
      const [sx, sy, sz] = sources[s];
      for (let p = 0; p < puffsPerChimney; p++) {
        const life = (t * 0.22 + p / puffsPerChimney + s * 0.31) % 1.0;
        const x = sx + Math.sin(t * 0.8 + p + s) * 0.18 + life * 0.7;
        const y = sy + life * 2.4;
        const z = sz + Math.cos(t * 0.7 + p) * 0.14 - life * 0.3;
        const sc = 0.4 + life * 1.1;
        dummy.position.set(x, y, z);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        ref.current.setMatrixAt(idx++, dummy.matrix);
      }
    }
    ref.current.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={ref} args={[geom, mat, total]} frustumCulled={false} />;
}

/**
 * Warm glowing nighttime lantern halos along plaza walkways & stone bridge.
 */
function NightLanternHalos3D({ nightGlowFactor }: { nightGlowFactor: number }) {
  const spots = useMemo(
    () => [
      [-1.0, -1.8],
      [1.8, -1.8],
      [0.6, 3.2],
      [7.8, 3.2],
      [-5.2, 6.2],
    ],
    []
  );
  if (nightGlowFactor <= 0.12) return null;
  return (
    <group name="NightLanternHalos3D">
      {spots.map(([x, z], i) => (
        <mesh key={i} position={[x, sampleTerrainHeight(x, z) + 1.85, z]}>
          <sphereGeometry args={[0.32, 8, 8]} />
          <meshBasicMaterial
            color="#fbbf24"
            transparent
            opacity={Math.min(0.65, nightGlowFactor * 0.7)}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}

export function LivingWorldAnimations3D({
  preset,
  reducedMotion,
  celebrationActive,
  playerLevel,
  nightGlowFactor = 0,
}: LivingWorldAnimations3DProps) {
  const birdCount = preset.id === 'low' ? 6 : preset.id === 'medium' ? 10 : preset.id === 'high' ? 14 : 18;
  const butterflyCount = preset.id === 'low' ? 0 : preset.id === 'medium' ? 8 : 14;
  const vaultUnlocked = playerLevel >= 95;

  return (
    <group name="LivingWorldAnimations3D">
      <Suspense fallback={null}>
        <PlazaKnowledgeFountain3D
          shadowsEnabled={preset.shadowsEnabled}
          reducedMotion={reducedMotion}
          nightGlowFactor={nightGlowFactor}
        />
      </Suspense>
      {preset.id !== 'low' && <ChimneySmoke3D reducedMotion={reducedMotion} />}
      <NightLanternHalos3D nightGlowFactor={nightGlowFactor} />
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
