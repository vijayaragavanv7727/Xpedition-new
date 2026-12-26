'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import {
  WATERFALL_CENTER_X,
  WATERFALL_POOL_Z,
  WATERFALL_TOP_Y,
  WATERFALL_TOP_Z,
  WATER_LEVEL,
  WORLD_HALF,
  WORLD_SIZE,
  riverCenterX,
  riverHalfWidth,
  sampleTerrainColor,
  sampleTerrainHeight,
} from '@/lib/world3d/terrain';
import { FIRST_SETTLEMENT_BUILDINGS } from '@/lib/world3d/config';
import type { GraphicsPresetConfig } from '@/lib/world3d/types';

interface TerrainAndWater3DProps {
  preset: GraphicsPresetConfig;
  reducedMotion: boolean;
}

const RIVER_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uWaveDetail;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec3 pos = position;
    float wave = sin(pos.z * 0.9 - uTime * 2.4 + pos.x * 0.6) * 0.032 * uWaveDetail;
    wave += cos(pos.x * 1.4 + pos.z * 0.5 - uTime * 1.8) * 0.018 * uWaveDetail;
    pos.y += wave;
    vec4 wp = modelMatrix * vec4(pos, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const RIVER_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vWorldPos;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  void main() {
    // Directional river flow along +Z (downhill from waterfall)
    vec2 flowUv1 = vec2(vWorldPos.x * 0.42, vWorldPos.z * 0.34 - uTime * 0.72);
    vec2 flowUv2 = vec2(vWorldPos.x * 0.75 + 2.3, vWorldPos.z * 0.65 - uTime * 1.15);
    float n1 = noise(flowUv1 * 2.2);
    float n2 = noise(flowUv2 * 3.1);
    float ripple = n1 * 0.6 + n2 * 0.4;

    // Deep emerald-azure river center to sunlit turquoise shallows near banks
    float bankDist = abs(vUv.x - 0.5) * 2.0;
    vec3 deepCol = vec3(0.07, 0.31, 0.44);
    vec3 shallowCol = vec3(0.18, 0.56, 0.64);
    vec3 col = mix(deepCol, shallowCol, smoothstep(0.35, 0.95, bankDist));

    // Sunlit sparkle & sky reflection shimmer
    float sparkle = smoothstep(0.68, 0.92, ripple);
    col = mix(col, vec3(0.76, 0.92, 0.98), sparkle * 0.38);

    // Bank foam & waterfall plunge-pool whitewater churn
    float edgeFoam = smoothstep(0.78, 0.98, bankDist) * smoothstep(0.38, 0.75, ripple);
    float poolDist = length(vWorldPos.xz - vec2(13.0, -12.4));
    float plungeFoam = (1.0 - smoothstep(1.2, 5.2, poolDist)) * smoothstep(0.25, 0.72, ripple + 0.18);
    float foam = clamp(edgeFoam * 0.75 + plungeFoam * 1.15, 0.0, 1.0);
    col = mix(col, vec3(0.92, 0.97, 1.0), foam);

    // Subtle distance fade at river boundaries
    float alpha = mix(0.86, 0.95, foam);
    gl_FragColor = vec4(col, alpha);
  }
`;

const WATERFALL_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const WATERFALL_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  void main() {
    float streak1 = noise(vec2(vUv.x * 12.0, vUv.y * 5.0 + uTime * 2.8));
    float streak2 = noise(vec2(vUv.x * 22.0 + 4.1, vUv.y * 9.0 + uTime * 4.2));
    float froth = streak1 * 0.55 + streak2 * 0.45;

    // Brighter aerated whitewater at top crest and plunge impact
    float edgeSoft = 1.0 - smoothstep(0.36, 0.50, abs(vUv.x - 0.5));
    float crestFoam = smoothstep(0.75, 1.0, vUv.y) + (1.0 - smoothstep(0.0, 0.25, vUv.y));
    vec3 waterCol = vec3(0.28, 0.67, 0.80);
    vec3 foamCol = vec3(0.94, 0.98, 1.0);
    vec3 col = mix(waterCol, foamCol, clamp(froth * 0.85 + crestFoam * 0.55, 0.0, 1.0));

    float alpha = edgeSoft * clamp(0.68 + froth * 0.32, 0.0, 0.96);
    if (alpha < 0.05) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

export function TerrainAndWater3D({ preset, reducedMotion }: TerrainAndWater3DProps) {
  // 1. Sculpted 3D Terrain Geometry with Per-Vertex Physically Grounded Colors
  const terrainGeometry = useMemo(() => {
    const seg = preset.terrainSegments;
    const geom = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, seg, seg);
    geom.rotateX(-Math.PI / 2);

    const pos = geom.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = sampleTerrainHeight(x, z);
      pos.setY(i, y);

      const [r, g, b] = sampleTerrainColor(x, z, y);
      colors[i * 3] = r;
      colors[i * 3 + 1] = g;
      colors[i * 3 + 2] = b;
    }

    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geom.computeVertexNormals();
    return geom;
  }, [preset.terrainSegments]);

  useEffect(() => {
    return () => {
      terrainGeometry.dispose();
    };
  }, [terrainGeometry]);

  // 2. Flowing River Ribbon Mesh following riverCenterX(z)
  const riverGeometry = useMemo(() => {
    const zStart = WATERFALL_POOL_Z - 3.2;
    const zEnd = WORLD_HALF - 0.2;
    const zSteps = 68;
    const xSteps = 10;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let iz = 0; iz <= zSteps; iz++) {
      const tz = iz / zSteps;
      const z = zStart + tz * (zEnd - zStart);
      const cx = riverCenterX(z);
      const hw = riverHalfWidth(z) + 1.35;
      for (let ix = 0; ix <= xSteps; ix++) {
        const tx = ix / xSteps;
        const x = cx + (tx - 0.5) * 2 * hw;
        positions.push(x, WATER_LEVEL, z);
        uvs.push(tx, tz * 6.0);
      }
    }

    const row = xSteps + 1;
    for (let iz = 0; iz < zSteps; iz++) {
      for (let ix = 0; ix < xSteps; ix++) {
        const a = iz * row + ix;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    return geom;
  }, []);

  // 3. Curved 3D Waterfall Sheet cascading down the northeastern granite cliff
  const waterfallGeometry = useMemo(() => {
    const wSegs = 12;
    const hSegs = 18;
    const width = 4.2;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let iy = 0; iy <= hSegs; iy++) {
      const v = iy / hSegs; // 0 = bottom plunge pool, 1 = top cliff lip
      const y = WATER_LEVEL - 0.1 + v * (WATERFALL_TOP_Y - WATER_LEVEL + 0.1);
      // Natural parabolic water arc curving forward (+Z) as it falls
      const fallProgress = 1 - v;
      const z = WATERFALL_TOP_Z + fallProgress * (WATERFALL_POOL_Z - WATERFALL_TOP_Z) + Math.sin(fallProgress * Math.PI) * 0.75;
      const curWidth = width * (0.76 + 0.34 * fallProgress);
      for (let ix = 0; ix <= wSegs; ix++) {
        const u = ix / wSegs;
        const x = WATERFALL_CENTER_X + (u - 0.5) * curWidth;
        positions.push(x, y, z);
        uvs.push(u, v);
      }
    }

    const row = wSegs + 1;
    for (let iy = 0; iy < hSegs; iy++) {
      for (let ix = 0; ix < wSegs; ix++) {
        const a = iy * row + ix;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        indices.push(a, b, c, b, d, c);
      }
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    return geom;
  }, []);

  // Upper mountain stream feeding the waterfall lip
  const upperStreamGeometry = useMemo(() => {
    const geom = new THREE.PlaneGeometry(3.4, 10.5, 4, 10);
    geom.rotateX(-Math.PI / 2);
    return geom;
  }, []);

  const riverMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uWaveDetail: { value: preset.waterWaveDetail * 0.45 },
        },
        vertexShader: RIVER_VERTEX_SHADER,
        fragmentShader: RIVER_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
      }),
    [preset.waterWaveDetail]
  );

  const waterfallMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 } },
        vertexShader: WATERFALL_VERTEX_SHADER,
        fragmentShader: WATERFALL_FRAGMENT_SHADER,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    []
  );

  // Soft airy waterfall spray mist & wispy chimney steam (unlit translucent particles — never chunky grey balls!)
  const mistRef = useRef<THREE.InstancedMesh>(null);
  const smokeRef = useRef<THREE.InstancedMesh>(null);
  const puffGeom = useMemo(() => new THREE.SphereGeometry(0.42, 8, 6), []);
  const mistMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#f0f9ff',
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      }),
    []
  );
  const smokeMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#f5f2eb',
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      }),
    []
  );

  const chimneyOrigins = useMemo(() => {
    return FIRST_SETTLEMENT_BUILDINGS.filter((b) => b.chimneyWorldOffset).map((b) => {
      const [ox, oy, oz] = b.chimneyWorldOffset!;
      return new THREE.Vector3(
        b.position[0] + ox,
        b.position[1] + oy,
        b.position[2] + oz
      );
    });
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    return () => {
      riverGeometry.dispose();
      waterfallGeometry.dispose();
      upperStreamGeometry.dispose();
      riverMaterial.dispose();
      waterfallMaterial.dispose();
      puffGeom.dispose();
      mistMat.dispose();
      smokeMat.dispose();
    };
  }, [
    riverGeometry,
    waterfallGeometry,
    upperStreamGeometry,
    riverMaterial,
    waterfallMaterial,
    puffGeom,
    mistMat,
    smokeMat,
  ]);

  useFrame((state, delta) => {
    const dt = reducedMotion ? 0 : Math.min(delta, 0.05);
    if (!reducedMotion) {
      riverMaterial.uniforms.uTime.value += dt;
      waterfallMaterial.uniforms.uTime.value += dt;
    }

    const t = state.clock.elapsedTime;
    // Animate waterfall plunge mist
    if (mistRef.current) {
      const count = preset.waterfallParticleCount;
      for (let i = 0; i < count; i++) {
        const phase = ((t * 0.48 + i * 0.173) % 1.0);
        const angle = i * 2.399;
        const spread = 0.6 + phase * 2.5;
        dummy.position.set(
          WATERFALL_CENTER_X + Math.cos(angle) * spread,
          WATER_LEVEL + 0.15 + phase * 2.35,
          WATERFALL_POOL_Z + Math.sin(angle) * spread * 0.75 + 0.6
        );
        const sc = 0.45 + Math.sin(phase * Math.PI) * 1.15;
        dummy.scale.setScalar(sc);
        dummy.rotation.set(0, angle + t * 0.2, 0);
        dummy.updateMatrix();
        mistRef.current.setMatrixAt(i, dummy.matrix);
      }
      mistRef.current.instanceMatrix.needsUpdate = true;
    }

    // Animate gentle rising chimney smoke puffs
    if (smokeRef.current && chimneyOrigins.length > 0) {
      const count = preset.chimneySmokeCount;
      for (let i = 0; i < count; i++) {
        const origin = chimneyOrigins[i % chimneyOrigins.length];
        const phase = ((t * 0.22 + (i * 0.27)) % 1.0);
        dummy.position.set(
          origin.x + Math.sin(t * 0.6 + i) * 0.35 + phase * 1.1,
          origin.y + phase * 3.4,
          origin.z + Math.cos(t * 0.5 + i) * 0.28 + phase * 0.45
        );
        const sc = 0.32 + Math.sin(phase * Math.PI) * 0.78;
        dummy.scale.setScalar(sc);
        dummy.rotation.set(0, i + t * 0.15, 0);
        dummy.updateMatrix();
        smokeRef.current.setMatrixAt(i, dummy.matrix);
      }
      smokeRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group name="TerrainAndWater3D">
      {/* Sculpted 3D Valley Terrain */}
      <mesh geometry={terrainGeometry} receiveShadow>
        <meshStandardMaterial
          vertexColors
          roughness={0.92}
          metalness={0.02}
        />
      </mesh>

      {/* Flowing River Surface */}
      <mesh geometry={riverGeometry} material={riverMaterial} />

      {/* Upper Highland Stream feeding the Waterfall */}
      <mesh
        geometry={upperStreamGeometry}
        material={riverMaterial}
        position={[WATERFALL_CENTER_X, WATERFALL_TOP_Y - 0.12, WATERFALL_TOP_Z - 5.1]}
      />

      {/* Animated Multi-Tiered 3D Waterfall Sheet */}
      <mesh geometry={waterfallGeometry} material={waterfallMaterial} />

      {/* Waterfall Plunge Mist */}
      <instancedMesh
        ref={mistRef}
        args={[puffGeom, mistMat, preset.waterfallParticleCount]}
        frustumCulled={false}
      />

      {/* Chimney Hearth Smoke */}
      <instancedMesh
        ref={smokeRef}
        args={[puffGeom, smokeMat, preset.chimneySmokeCount]}
        frustumCulled={false}
      />
    </group>
  );
}
