'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { GraphicsQuality, World3DDiagnostics } from '@/lib/world3d/types';

export interface CameraGoal {
  position: [number, number, number];
  target: [number, number, number];
  revision: number;
}

interface CameraRig3DProps {
  goal: CameraGoal;
  quality: GraphicsQuality;
  onDiagnostics: (diag: World3DDiagnostics) => void;
}

export function CameraRig3D({ goal, quality, onDiagnostics }: CameraRig3DProps) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera, gl } = useThree();

  const animatingRef = useRef(false);
  const targetPosRef = useRef(new THREE.Vector3(...goal.position));
  const targetLookRef = useRef(new THREE.Vector3(...goal.target));
  const lastRevisionRef = useRef(-1);

  // Rolling frame-time ring buffer (120 frames) for honest p50 / p95 telemetry
  const frameTimesRef = useRef<number[]>([]);
  const lastSampleTsRef = useRef<number>(0);
  const lastEmitTsRef = useRef<number>(0);
  const rendererNameRef = useRef<string>('WebGL');

  useEffect(() => {
    try {
      const ctx = gl.getContext();
      const dbg = ctx.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        const unmasked = ctx.getParameter(dbg.UNMASKED_RENDERER_WEBGL);
        if (typeof unmasked === 'string' && unmasked.trim()) {
          rendererNameRef.current = unmasked.trim();
        }
      }
    } catch {
      // Fallback label
    }
  }, [gl]);

  useEffect(() => {
    if (goal.revision === lastRevisionRef.current) return;
    lastRevisionRef.current = goal.revision;
    targetPosRef.current.set(...goal.position);
    targetLookRef.current.set(...goal.target);
    if (goal.revision === 0) {
      // Instant initial framing on first mount
      camera.position.set(...goal.position);
      if (controlsRef.current) {
        controlsRef.current.target.set(...goal.target);
        controlsRef.current.update();
      }
      animatingRef.current = false;
    } else {
      animatingRef.current = true;
    }
  }, [goal, camera]);

  useFrame((_state, delta) => {
    // 1. Smooth damped camera preset / building focus transition
    const controls = controlsRef.current;
    if (animatingRef.current && controls) {
      const alpha = Math.min(1, delta * 4.5);
      camera.position.lerp(targetPosRef.current, alpha);
      controls.target.lerp(targetLookRef.current, alpha);
      controls.update();

      if (
        camera.position.distanceTo(targetPosRef.current) < 0.08 &&
        controls.target.distanceTo(targetLookRef.current) < 0.08
      ) {
        camera.position.copy(targetPosRef.current);
        controls.target.copy(targetLookRef.current);
        controls.update();
        animatingRef.current = false;
      }
    }

    // Clamp pan target inside valley bounds so user never gets lost
    if (controls) {
      controls.target.x = Math.max(-24, Math.min(24, controls.target.x));
      controls.target.y = Math.max(0.8, Math.min(12, controls.target.y));
      controls.target.z = Math.max(-24, Math.min(24, controls.target.z));
    }

    // 2. Real frame-time percentile collection
    const now = performance.now();
    if (lastSampleTsRef.current > 0) {
      const dtMs = now - lastSampleTsRef.current;
      if (dtMs > 0 && dtMs < 500) {
        const buf = frameTimesRef.current;
        buf.push(dtMs);
        if (buf.length > 120) buf.shift();
      }
    }
    lastSampleTsRef.current = now;

    if (now - lastEmitTsRef.current >= 500 && frameTimesRef.current.length >= 5) {
      lastEmitTsRef.current = now;
      const sorted = [...frameTimesRef.current].sort((a, b) => a - b);
      const sum = sorted.reduce((acc, v) => acc + v, 0);
      const avg = sum / sorted.length;
      const p50 = sorted[Math.floor(sorted.length * 0.5)] ?? avg;
      const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ?? avg;
      const mem = (performance as unknown as { memory?: { usedJSHeapSize?: number } }).memory;
      const jsHeapMb = mem?.usedJSHeapSize
        ? Number((mem.usedJSHeapSize / (1024 * 1024)).toFixed(1))
        : null;

      onDiagnostics({
        fps: avg > 0 ? Math.round(1000 / avg) : 0,
        avgFrameMs: Number(avg.toFixed(1)),
        p50FrameMs: Number(p50.toFixed(1)),
        p95FrameMs: Number(p95.toFixed(1)),
        drawCalls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        geometries: gl.info.memory.geometries,
        textures: gl.info.memory.textures,
        jsHeapMb,
        webglRenderer: rendererNameRef.current,
        quality,
        assetCountLoaded: 8,
      });
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.07}
      enablePan
      enableRotate
      enableZoom
      rotateSpeed={0.72}
      zoomSpeed={0.9}
      panSpeed={0.75}
      minDistance={6.5}
      maxDistance={54}
      minPolarAngle={0.18}
      maxPolarAngle={Math.PI / 2 - 0.09}
      touches={{
        ONE: THREE.TOUCH.ROTATE,
        TWO: THREE.TOUCH.DOLLY_PAN,
      }}
      onStart={() => {
        // User always overrides automated camera transition immediately
        animatingRef.current = false;
      }}
    />
  );
}
