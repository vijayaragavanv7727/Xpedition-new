'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import {
  VILLAGER_WALK_WAYPOINTS,
  sampleWalkableHeight,
} from '@/lib/world3d/terrain';

interface AnimatedVillagers3DProps {
  shadowsEnabled: boolean;
  reducedMotion: boolean;
  primaryVillagerPosRef?: React.MutableRefObject<[number, number, number]>;
}

interface VillagerAgentConfig {
  id: string;
  startSegment: number;
  speed: number;
  pauseWaypoints: number[];
}

const VILLAGER_AGENTS: VillagerAgentConfig[] = [
  { id: 'scholar_1', startSegment: 0, speed: 1.65, pauseWaypoints: [0, 3, 8] },
  { id: 'scholar_2', startSegment: 5, speed: 1.45, pauseWaypoints: [1, 4, 7] },
];

function WalkingVillager({
  agent,
  shadowsEnabled,
  reducedMotion,
  onPositionRef,
}: {
  agent: VillagerAgentConfig;
  shadowsEnabled: boolean;
  reducedMotion: boolean;
  onPositionRef?: React.MutableRefObject<[number, number, number]>;
}) {
  const gltf = useGLTF('/world3d/models/villager_scholar.glb');
  const groupRef = useRef<THREE.Group>(null);

  const clonedScene = useMemo(() => {
    const clone = cloneSkinned(gltf.scene);
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = shadowsEnabled;
        mesh.receiveShadow = true;
      }
    });
    return clone;
  }, [gltf.scene, shadowsEnabled]);

  const mixer = useMemo(() => new THREE.AnimationMixer(clonedScene), [clonedScene]);
  const actionsRef = useRef<{ walk: THREE.AnimationAction | null; idle: THREE.AnimationAction | null }>({
    walk: null,
    idle: null,
  });

  // Navigation state stored in ref (zero React re-renders per frame!)
  const navRef = useRef({
    segIdx: agent.startSegment,
    t: 0,
    pauseRemaining: 0,
    mode: 'walk' as 'walk' | 'idle',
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

    if (walkAction) {
      walkAction.reset().play();
    }
    actionsRef.current = { walk: walkAction, idle: idleAction };

    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(clonedScene);
    };
  }, [gltf.animations, mixer, clonedScene]);

  useFrame((_state, delta) => {
    const dt = Math.min(delta, 0.05);
    const group = groupRef.current;
    if (!group) return;

    const wpCount = VILLAGER_WALK_WAYPOINTS.length;
    const nav = navRef.current;
    const curr = VILLAGER_WALK_WAYPOINTS[nav.segIdx % wpCount];
    const next = VILLAGER_WALK_WAYPOINTS[(nav.segIdx + 1) % wpCount];

    if (reducedMotion) {
      if (onPositionRef) {
        onPositionRef.current = [group.position.x, group.position.y, group.position.z];
      }
      return;
    }

    mixer.update(dt);

    if (nav.pauseRemaining > 0) {
      nav.pauseRemaining -= dt;
      if (nav.pauseRemaining <= 0 && nav.mode !== 'walk') {
        nav.mode = 'walk';
        if (actionsRef.current.idle && actionsRef.current.walk) {
          actionsRef.current.idle.fadeOut(0.25);
          actionsRef.current.walk.reset().fadeIn(0.25).play();
        }
      }
      return;
    }

    const dx = next[0] - curr[0];
    const dz = next[1] - curr[1];
    const segLen = Math.max(0.01, Math.hypot(dx, dz));
    nav.t += (agent.speed * dt) / segLen;

    if (nav.t >= 1.0) {
      nav.t = 0;
      nav.segIdx = (nav.segIdx + 1) % wpCount;
      if (agent.pauseWaypoints.includes(nav.segIdx)) {
        nav.pauseRemaining = 2.4;
        nav.mode = 'idle';
        if (actionsRef.current.walk && actionsRef.current.idle) {
          actionsRef.current.walk.fadeOut(0.25);
          actionsRef.current.idle.reset().fadeIn(0.25).play();
        }
      }
    }

    const c2 = VILLAGER_WALK_WAYPOINTS[nav.segIdx % wpCount];
    const n2 = VILLAGER_WALK_WAYPOINTS[(nav.segIdx + 1) % wpCount];
    const x = c2[0] + (n2[0] - c2[0]) * nav.t;
    const z = c2[1] + (n2[1] - c2[1]) * nav.t;
    const y = sampleWalkableHeight(x, z);

    group.position.set(x, y, z);
    if (onPositionRef) {
      onPositionRef.current = [x, y, z];
    }
    // Smooth heading along walk direction
    const targetYaw = Math.atan2(n2[0] - c2[0], n2[1] - c2[1]);
    let diff = targetYaw - group.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    group.rotation.y += diff * Math.min(1, dt * 8.0);
  });

  const initialPos = VILLAGER_WALK_WAYPOINTS[agent.startSegment % VILLAGER_WALK_WAYPOINTS.length];

  return (
    <group
      ref={groupRef}
      name={`Villager_${agent.id}`}
      position={[initialPos[0], sampleWalkableHeight(initialPos[0], initialPos[1]), initialPos[1]]}
    >
      <primitive object={clonedScene} />
    </group>
  );
}

export function AnimatedVillagers3D({
  shadowsEnabled,
  reducedMotion,
  primaryVillagerPosRef,
}: AnimatedVillagers3DProps) {
  return (
    <group name="AnimatedVillagers3D">
      {VILLAGER_AGENTS.map((agent, idx) => (
        <WalkingVillager
          key={agent.id}
          agent={agent}
          shadowsEnabled={shadowsEnabled}
          reducedMotion={reducedMotion}
          onPositionRef={idx === 0 ? primaryVillagerPosRef : undefined}
        />
      ))}
    </group>
  );
}
