'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import {
  generateEnvironmentPlacements,
  type InstanceTransform,
} from '@/lib/world3d/terrain';
import { SETTLEMENT_SEED } from '@/lib/world3d/config';
import type { GraphicsPresetConfig } from '@/lib/world3d/types';

interface ForestInstanced3DProps {
  preset: GraphicsPresetConfig;
  reducedMotion: boolean;
}

interface ExtractedSubMesh {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  localMatrix: THREE.Matrix4;
  isFoliage: boolean;
}

/**
 * Extracts all child mesh geometries & materials from a Blender GLB scene.
 * Configures botanical alpha-cutout foliage materials with crisp `alphaTest`
 * and double-sided rendering so leaf canopies catch sunlight naturally and
 * cast authentic dappled woodland shadows with zero dark backsides or sorting bugs.
 */
function extractSceneSubMeshes(scene: THREE.Object3D): ExtractedSubMesh[] {
  scene.updateMatrixWorld(true);
  const items: ExtractedSubMesh[] = [];
  scene.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      const rawMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      if (!mesh.geometry || !rawMat) return;

      const mat = rawMat.clone();
      const isFoliage =
        mat.name.includes('Foliage') ||
        mat.name.includes('Alpha') ||
        mesh.name.includes('Cards');

      if (isFoliage) {
        const std = mat as THREE.MeshStandardMaterial;
        std.alphaTest = 0.42;
        std.transparent = false;
        std.side = THREE.DoubleSide;
        std.depthWrite = true;
        std.roughness = 0.72;
        std.metalness = 0.0;
        std.needsUpdate = true;
      }

      items.push({
        geometry: mesh.geometry,
        material: mat,
        localMatrix: mesh.matrixWorld.clone(),
        isFoliage,
      });
    }
  });
  return items;
}

function InstancedGlbGroup({
  subMeshes,
  transforms,
  castShadow,
}: {
  subMeshes: ExtractedSubMesh[];
  transforms: InstanceTransform[];
  castShadow: boolean;
}) {
  const refs = useRef<Array<THREE.InstancedMesh | null>>([]);

  useEffect(() => {
    const parentMat = new THREE.Matrix4();
    const finalMat = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scl = new THREE.Vector3();
    const euler = new THREE.Euler();

    subMeshes.forEach((sub, subIdx) => {
      const inst = refs.current[subIdx];
      if (!inst) return;
      for (let i = 0; i < transforms.length; i++) {
        const t = transforms[i];
        pos.set(t.x, t.y, t.z);
        euler.set(0, t.rotY, 0);
        quat.setFromEuler(euler);
        scl.setScalar(t.scale);
        parentMat.compose(pos, quat, scl);
        finalMat.multiplyMatrices(parentMat, sub.localMatrix);
        inst.setMatrixAt(i, finalMat);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
    });
  }, [subMeshes, transforms]);

  useEffect(() => {
    return () => {
      subMeshes.forEach((s) => s.material.dispose());
    };
  }, [subMeshes]);

  if (transforms.length === 0) return null;

  return (
    <group>
      {subMeshes.map((sub, idx) => (
        <instancedMesh
          key={idx}
          ref={(el) => {
            refs.current[idx] = el;
          }}
          args={[sub.geometry, sub.material, transforms.length]}
          castShadow={castShadow}
          receiveShadow
          frustumCulled={false}
        />
      ))}
    </group>
  );
}

/** 3D multi-blade curved meadow grass tuft geometry */
function create3DGrassTuftGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const bladeCount = 6;

  for (let i = 0; i < bladeCount; i++) {
    const ang = (i / bladeCount) * Math.PI * 2 + 0.35;
    const ox = Math.cos(ang) * 0.16;
    const oz = Math.sin(ang) * 0.16;
    const tx = -Math.sin(ang) * 0.055;
    const tz = Math.cos(ang) * 0.055;
    const h = 0.34 + (i % 3) * 0.11;
    const leanX = Math.cos(ang) * 0.16;
    const leanZ = Math.sin(ang) * 0.16;

    positions.push(
      ox - tx, 0, oz - tz,
      ox + tx, 0, oz + tz,
      ox + leanX, h, oz + leanZ
    );
    normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.computeVertexNormals();
  return geom;
}

export function ForestInstanced3D({ preset, reducedMotion }: ForestInstanced3DProps) {
  const oakUrl = preset.useForestLod1
    ? '/world3d/models/tree_oak_broadleaf_lod1.glb'
    : '/world3d/models/tree_oak_broadleaf.glb';
  const birchUrl = preset.useForestLod1
    ? '/world3d/models/tree_birch_golden_lod1.glb'
    : '/world3d/models/tree_birch_golden.glb';
  const pineUrl = preset.useForestLod1
    ? '/world3d/models/tree_alpine_pine_lod1.glb'
    : '/world3d/models/tree_alpine_pine.glb';
  const boulderUrl = preset.useForestLod1
    ? '/world3d/models/mossy_boulder_cluster_lod1.glb'
    : '/world3d/models/mossy_boulder_cluster.glb';

  const oakGltf = useGLTF(oakUrl);
  const birchGltf = useGLTF(birchUrl);
  const pineGltf = useGLTF(pineUrl);
  const bushGltf = useGLTF('/world3d/models/forest_bush_flowering.glb');
  const fernGltf = useGLTF('/world3d/models/forest_fern_cluster.glb');
  const boulderGltf = useGLTF(boulderUrl);

  const oakSubMeshes = useMemo(() => extractSceneSubMeshes(oakGltf.scene), [oakGltf.scene]);
  const birchSubMeshes = useMemo(() => extractSceneSubMeshes(birchGltf.scene), [birchGltf.scene]);
  const pineSubMeshes = useMemo(() => extractSceneSubMeshes(pineGltf.scene), [pineGltf.scene]);
  const bushSubMeshes = useMemo(() => extractSceneSubMeshes(bushGltf.scene), [bushGltf.scene]);
  const fernSubMeshes = useMemo(() => extractSceneSubMeshes(fernGltf.scene), [fernGltf.scene]);
  const boulderSubMeshes = useMemo(() => extractSceneSubMeshes(boulderGltf.scene), [boulderGltf.scene]);

  const placements = useMemo(
    () =>
      generateEnvironmentPlacements(
        SETTLEMENT_SEED,
        preset.oakTreeCount,
        preset.birchTreeCount,
        preset.pineTreeCount,
        preset.bushCount,
        preset.fernCount,
        preset.boulderCount,
        preset.grassClusterCount
      ),
    [
      preset.oakTreeCount,
      preset.birchTreeCount,
      preset.pineTreeCount,
      preset.bushCount,
      preset.fernCount,
      preset.boulderCount,
      preset.grassClusterCount,
    ]
  );

  // 3D Swaying Meadow Grass Tufts
  const grassRef = useRef<THREE.InstancedMesh>(null);
  const grassGeom = useMemo(() => create3DGrassTuftGeometry(), []);
  const grassMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#528f34',
        roughness: 0.80,
        side: THREE.DoubleSide,
      }),
    []
  );
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    return () => {
      grassGeom.dispose();
      grassMat.dispose();
    };
  }, [grassGeom, grassMat]);

  useEffect(() => {
    if (!grassRef.current) return;
    placements.grass.forEach((g, idx) => {
      dummy.position.set(g.x, g.y, g.z);
      dummy.rotation.set(0, g.rotY, 0);
      dummy.scale.setScalar(g.scale);
      dummy.updateMatrix();
      grassRef.current!.setMatrixAt(idx, dummy.matrix);
    });
    grassRef.current.instanceMatrix.needsUpdate = true;
    grassRef.current.computeBoundingSphere();
  }, [placements.grass, dummy]);

  const windAccumRef = useRef(0);
  useFrame((state, delta) => {
    if (reducedMotion || !grassRef.current || placements.grass.length === 0) return;
    windAccumRef.current += delta;
    if (windAccumRef.current < 0.05) return;
    windAccumRef.current = 0;

    const t = state.clock.elapsedTime;
    for (let i = 0; i < placements.grass.length; i++) {
      const g = placements.grass[i];
      const sway = Math.sin(t * 1.85 + g.x * 0.35 + g.z * 0.25) * 0.10;
      dummy.position.set(g.x, g.y, g.z);
      dummy.rotation.set(sway, g.rotY, sway * 0.5);
      dummy.scale.setScalar(g.scale);
      dummy.updateMatrix();
      grassRef.current.setMatrixAt(i, dummy.matrix);
    }
    grassRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group name="ForestEnvironment3D">
      <InstancedGlbGroup subMeshes={oakSubMeshes} transforms={placements.oaks} castShadow={preset.shadowsEnabled} />
      <InstancedGlbGroup subMeshes={birchSubMeshes} transforms={placements.birches} castShadow={preset.shadowsEnabled} />
      <InstancedGlbGroup subMeshes={pineSubMeshes} transforms={placements.pines} castShadow={preset.shadowsEnabled} />
      <InstancedGlbGroup subMeshes={bushSubMeshes} transforms={placements.bushes} castShadow={preset.id !== 'low'} />
      <InstancedGlbGroup subMeshes={fernSubMeshes} transforms={placements.ferns} castShadow={false} />
      <InstancedGlbGroup subMeshes={boulderSubMeshes} transforms={placements.boulders} castShadow={preset.shadowsEnabled} />
      {placements.grass.length > 0 && (
        <instancedMesh
          ref={grassRef}
          args={[grassGeom, grassMat, placements.grass.length]}
          receiveShadow
          frustumCulled={false}
        />
      )}
    </group>
  );
}
