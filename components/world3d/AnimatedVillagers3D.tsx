'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import {
  getActiveVillagersForLevel,
  sampleVillagerPose,
  type VillagerAgentSpec,
} from '@/lib/world3d/livingWorld';

interface AnimatedVillagers3DProps {
  shadowsEnabled: boolean;
  reducedMotion: boolean;
  primaryVillagerPosRef?: React.MutableRefObject<[number, number, number]>;
  playerLevel?: number;
  maxVillagers?: number;
  celebrating?: boolean;
  isNight?: boolean;
}

function RoleVillager3D({
  agent,
  shadowsEnabled,
  reducedMotion,
  celebrating,
  isNight,
  timeOffset,
  onPositionRef,
}: {
  agent: VillagerAgentSpec;
  shadowsEnabled: boolean;
  reducedMotion: boolean;
  celebrating: boolean;
  isNight: boolean;
  timeOffset: number;
  onPositionRef?: React.MutableRefObject<[number, number, number]>;
}) {
  const gltf = useGLTF('/world3d/models/villager_scholar.glb');
  const groupRef = useRef<THREE.Group>(null);
  const elapsedRef = useRef(timeOffset);
  const modeRef = useRef<'walk' | 'idle'>('walk');

  const clonedScene = useMemo(() => {
    const clone = cloneSkinned(gltf.scene);
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = shadowsEnabled;
        mesh.receiveShadow = true;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        if (mat && mat.isMeshStandardMaterial) {
          const matClone = mat.clone();
          if (matClone.name.includes('Tunic')) {
            matClone.color.set(agent.tunicColor);
          } else if (matClone.name.includes('Cloak')) {
            matClone.color.set(agent.cloakColor);
          }
          mesh.material = matClone;
        }
      }
    });
    return clone;
  }, [gltf.scene, shadowsEnabled, agent.tunicColor, agent.cloakColor]);

  const mixer = useMemo(() => new THREE.AnimationMixer(clonedScene), [clonedScene]);
  const actionsRef = useRef<{ walk: THREE.AnimationAction | null; idle: THREE.AnimationAction | null }>({
    walk: null,
    idle: null,
  });

  useEffect(() => {
    const walkClip =
      gltf.animations.find((a) => a.name.toLowerCase().includes('walk')) ||
      gltf.animations[0] ||
      null;
    const idleClip =
      gltf.animations.find((a) => a.name.toLowerCase().includes('idle')) ||
      null;

    const walkAction = walkClip ? mixer.clipAction(walkClip) : null;
    const idleAction = idleClip ? mixer.clipAction(idleClip) : null;

    if (walkAction) walkAction.reset().play();
    actionsRef.current = { walk: walkAction, idle: idleAction };

    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(clonedScene);
    };
  }, [gltf.animations, mixer, clonedScene]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const group = groupRef.current;
    if (!group) return;

    if (reducedMotion) {
      if (onPositionRef) {
        onPositionRef.current = [group.position.x, group.position.y, group.position.z];
      }
      return;
    }

    // Distance-based animation throttling for distant villagers (Stage 4A.5/4A.11 perf)
    const distToCam = state.camera.position.distanceTo(group.position);
    const mixerScale = distToCam > 42 ? 0.35 : 1.0;
    elapsedRef.current += dt;
    mixer.update(dt * mixerScale);

    const pose = sampleVillagerPose(agent, elapsedRef.current, celebrating, isNight);
    const desiredMode = pose.isMoving ? 'walk' : 'idle';
    if (desiredMode !== modeRef.current) {
      modeRef.current = desiredMode;
      if (desiredMode === 'walk' && actionsRef.current.walk) {
        actionsRef.current.idle?.fadeOut(0.25);
        actionsRef.current.walk.reset().fadeIn(0.25).play();
      } else if (desiredMode === 'idle' && actionsRef.current.idle) {
        actionsRef.current.walk?.fadeOut(0.25);
        actionsRef.current.idle.reset().fadeIn(0.25).play();
      }
    }

    const hopY = celebrating ? Math.abs(Math.sin(elapsedRef.current * 7.2)) * 0.24 : 0;
    group.position.set(pose.x, pose.y + hopY, pose.z);
    if (onPositionRef) {
      onPositionRef.current = [pose.x, pose.y, pose.z];
    }

    let diff = pose.rotY - group.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    group.rotation.y += diff * Math.min(1, dt * 8.0);
  });

  const startPose = useMemo(
    () => sampleVillagerPose(agent, timeOffset, false, false),
    [agent, timeOffset]
  );

  return (
    <group
      ref={groupRef}
      name={`Villager_${agent.id}`}
      position={[startPose.x, startPose.y, startPose.z]}
    >
      <primitive object={clonedScene} />
    </group>
  );
}

export function AnimatedVillagers3D({
  shadowsEnabled,
  reducedMotion,
  primaryVillagerPosRef,
  playerLevel = 5,
  maxVillagers = 6,
  celebrating = false,
  isNight = false,
}: AnimatedVillagers3DProps) {
  const activeVillagers = useMemo(
    () => getActiveVillagersForLevel(playerLevel, maxVillagers),
    [playerLevel, maxVillagers]
  );

  return (
    <group name="AnimatedVillagers3D">
      {activeVillagers.map((agent, idx) => (
        <RoleVillager3D
          key={agent.id}
          agent={agent}
          shadowsEnabled={shadowsEnabled}
          reducedMotion={reducedMotion}
          celebrating={celebrating}
          isNight={isNight}
          timeOffset={idx * 4.7}
          onPositionRef={idx === 0 ? primaryVillagerPosRef : undefined}
        />
      ))}
    </group>
  );
}
