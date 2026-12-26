'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

interface WeatherEffects3DProps {
  rainDropCount: number;
  showStars: boolean;
  reducedMotion: boolean;
}

/** Lightweight GPU-friendly falling rain streaks (scales from 180 on LOW to 900 on ULTRA) */
function RainField3D({ count, reducedMotion }: { count: number; reducedMotion: boolean }) {
  const geom = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 6);
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996;
      const r = Math.sqrt((i + 0.5) / count) * 34;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = 1 + ((i * 7.31) % 24);
      const idx = i * 6;
      pos[idx] = x;
      pos[idx + 1] = y;
      pos[idx + 2] = z;
      pos[idx + 3] = x - 0.14;
      pos[idx + 4] = y - 1.15;
      pos[idx + 5] = z + 0.08;
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, [count]);

  const mat = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: '#cfe4f8',
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
    []
  );

  useEffect(() => () => {
    geom.dispose();
    mat.dispose();
  }, [geom, mat]);

  useFrame((_state, delta) => {
    if (reducedMotion) return;
    const dt = Math.min(delta, 0.05);
    const attr = geom.attributes.position as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const fall = dt * 22.0;
    for (let i = 0; i < count; i++) {
      const idx = i * 6;
      let y = arr[idx + 1] - fall;
      if (y < 0.8) y += 24;
      arr[idx + 1] = y;
      arr[idx + 4] = y - 1.15;
    }
    attr.needsUpdate = true;
  });

  return <lineSegments geometry={geom} material={mat} frustumCulled={false} />;
}

/** Crisp starry medieval night dome */
function NightStars3D() {
  const count = 260;
  const geom = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = i * 2.39996;
      const phi = Math.acos(0.18 + ((i * 0.61803) % 0.80));
      const r = 135;
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.cos(phi);
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  const mat = useMemo(
    () =>
      new THREE.PointsMaterial({
        color: '#e6f0ff',
        size: 1.15,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
    []
  );

  useEffect(() => () => {
    geom.dispose();
    mat.dispose();
  }, [geom, mat]);

  return <points geometry={geom} material={mat} frustumCulled={false} />;
}

export function WeatherEffects3D({
  rainDropCount,
  showStars,
  reducedMotion,
}: WeatherEffects3DProps) {
  return (
    <group name="WeatherEffects3D">
      {rainDropCount > 0 && <RainField3D count={rainDropCount} reducedMotion={reducedMotion} />}
      {showStars && <NightStars3D />}
    </group>
  );
}
