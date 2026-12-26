'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useTexture } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import {
  BRIDGE_CENTER_X,
  BRIDGE_CENTER_Z,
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
  sampleTerrainSplatWeights,
} from '@/lib/world3d/terrain';
import { FIRST_SETTLEMENT_BUILDINGS } from '@/lib/world3d/config';
import type { GraphicsPresetConfig } from '@/lib/world3d/types';

interface TerrainAndWater3DProps {
  preset: GraphicsPresetConfig;
  reducedMotion: boolean;
}

const RIVER_VERTEX_SHADER = /* glsl */ `
  attribute float aDepth;
  uniform float uTime;
  uniform float uWaveDetail;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying float vDepth;
  void main() {
    vUv = uv;
    vDepth = aDepth;
    vec3 pos = position;
    float wave = sin(pos.z * 0.95 - uTime * 2.3 + pos.x * 0.55) * 0.026 * uWaveDetail;
    wave += cos(pos.x * 1.45 + pos.z * 0.65 - uTime * 1.7) * 0.015 * uWaveDetail;
    pos.y += wave * clamp(aDepth * 1.4, 0.0, 1.0);
    vec4 wp = modelMatrix * vec4(pos, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const RIVER_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uSunDir;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying float vDepth;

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

  float fbm(vec2 p) {
    float v = 0.0;
    v += 0.55 * noise(p);
    v += 0.30 * noise(p * 2.13 + vec2(4.7, 1.9));
    v += 0.15 * noise(p * 4.21 - vec2(2.3, 5.1));
    return v;
  }

  void main() {
    // Dual-layer flowing river ripple normal perturbation
    vec2 p1 = vec2(vWorldPos.x * 0.58, vWorldPos.z * 0.44 - uTime * 0.85);
    vec2 p2 = vec2(vWorldPos.x * 1.15 + 3.1, vWorldPos.z * 0.92 - uTime * 1.35);
    float h0 = fbm(p1) * 0.62 + fbm(p2) * 0.38;
    float hx = fbm(p1 + vec2(0.12, 0.0)) * 0.62 + fbm(p2 + vec2(0.18, 0.0)) * 0.38;
    float hz = fbm(p1 + vec2(0.0, 0.12)) * 0.62 + fbm(p2 + vec2(0.0, 0.18)) * 0.38;
    vec3 N = normalize(vec3((h0 - hx) * 1.45, 1.0, (h0 - hz) * 1.45));

    vec3 V = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.6);
    fresnel = clamp(0.14 + fresnel * 0.78, 0.0, 0.92);

    // Depth-based water absorption: sunlit pebble-turquoise shallows -> deep emerald-sapphire channel
    float depthFactor = clamp(vDepth / 0.92, 0.0, 1.0);
    vec3 shallowCol = vec3(0.24, 0.58, 0.56);
    vec3 midCol = vec3(0.11, 0.41, 0.50);
    vec3 deepCol = vec3(0.05, 0.24, 0.36);
    vec3 waterBody = mix(shallowCol, midCol, smoothstep(0.0, 0.48, depthFactor));
    waterBody = mix(waterBody, deepCol, smoothstep(0.45, 1.0, depthFactor));

    // Sky reflection + warm afternoon sun specular glint
    vec3 skyReflect = vec3(0.64, 0.84, 0.97);
    vec3 col = mix(waterBody, skyReflect, fresnel * 0.62);

    vec3 H = normalize(uSunDir + V);
    float spec = pow(max(dot(N, H), 0.0), 76.0);
    col += vec3(1.0, 0.94, 0.78) * spec * 0.95;

    // Natural shoreline foam, bridge-pier ripples & waterfall plunge whitewater
    float bankDist = abs(vUv.x - 0.5) * 2.0;
    float shallowFoam = (1.0 - smoothstep(0.04, 0.24, vDepth)) * smoothstep(0.42, 0.76, h0);
    float poolDist = length(vWorldPos.xz - vec2(${WATERFALL_CENTER_X.toFixed(1)}, ${(WATERFALL_POOL_Z + 0.3).toFixed(1)}));
    float plungeChurn = (1.0 - smoothstep(1.2, 5.4, poolDist)) * smoothstep(0.22, 0.70, h0 + 0.22);
    float bridgeDist = length((vWorldPos.xz - vec2(${BRIDGE_CENTER_X.toFixed(2)}, ${BRIDGE_CENTER_Z.toFixed(1)})) * vec2(0.35, 1.1));
    float bridgeWake = (1.0 - smoothstep(1.0, 2.5, bridgeDist)) * smoothstep(0.48, 0.78, h0) * 0.45;
    float foam = clamp(shallowFoam * 0.72 + plungeChurn * 1.15 + bridgeWake, 0.0, 1.0);
    col = mix(col, vec3(0.93, 0.98, 1.0), foam);

    // Smooth shoreline alpha feathering (eliminates harsh polygon edges!)
    float edgeFade = 1.0 - smoothstep(0.84, 1.0, bankDist);
    float depthFade = smoothstep(-0.04, 0.14, vDepth);
    float alpha = clamp((0.68 + depthFactor * 0.26 + foam * 0.25) * edgeFade * depthFade, 0.0, 0.96);
    if (alpha < 0.02) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

const WATERFALL_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalW;
  void main() {
    vUv = uv;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const WATERFALL_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vNormalW;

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
    // Fast streaky falling aerated whitewater curtains
    float s1 = noise(vec2(vUv.x * 11.0, vUv.y * 5.2 + uTime * 2.9));
    float s2 = noise(vec2(vUv.x * 24.0 + 3.7, vUv.y * 10.5 + uTime * 4.6));
    float s3 = noise(vec2(vUv.x * 6.0 - 1.2, vUv.y * 2.8 + uTime * 1.9));
    float froth = s1 * 0.48 + s2 * 0.34 + s3 * 0.18;

    float edgeFeather = 1.0 - smoothstep(0.34, 0.50, abs(vUv.x - 0.5));
    // Smooth crest & plunge blending (zero hard horizontal seam!)
    float topBlend = 1.0 - smoothstep(0.86, 1.0, vUv.y);
    float crestWhite = smoothstep(0.62, 0.88, vUv.y) * 0.55;
    float plungeWhite = (1.0 - smoothstep(0.0, 0.24, vUv.y)) * 0.72;

    vec3 deepCascade = vec3(0.24, 0.62, 0.76);
    vec3 aeratedFoam = vec3(0.95, 0.99, 1.0);
    vec3 col = mix(deepCascade, aeratedFoam, clamp(froth * 0.88 + crestWhite + plungeWhite, 0.0, 1.0));

    float alpha = edgeFeather * topBlend * clamp(0.62 + froth * 0.38 + plungeWhite * 0.2, 0.0, 0.95);
    if (alpha < 0.03) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

export function TerrainAndWater3D({ preset, reducedMotion }: TerrainAndWater3DProps) {
  // Load verified CC0 Poly Haven photogrammetric terrain PBR textures + soft mist sprite
  const [
    grassDiff,
    cobbleDiff,
    soilDiff,
    rockDiff,
    grassNor,
    cobbleNor,
    soilNor,
    rockNor,
    mistTex,
  ] = useTexture([
    '/world3d/textures/terrain_grass_diff.webp',
    '/world3d/textures/terrain_cobble_diff.webp',
    '/world3d/textures/terrain_soil_diff.webp',
    '/world3d/textures/terrain_rock_diff.webp',
    '/world3d/textures/terrain_grass_nor.webp',
    '/world3d/textures/terrain_cobble_nor.webp',
    '/world3d/textures/terrain_soil_nor.webp',
    '/world3d/textures/terrain_rock_nor.webp',
    '/world3d/textures/fx_soft_mist.webp',
  ]);

  useEffect(() => {
    const colorMaps = [grassDiff, cobbleDiff, soilDiff, rockDiff];
    const normalMaps = [grassNor, cobbleNor, soilNor, rockNor];
    for (const tex of [...colorMaps, ...normalMaps]) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = preset.id === 'low' ? 2 : 8;
      tex.needsUpdate = true;
    }
    for (const tex of colorMaps) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    for (const tex of normalMaps) {
      tex.colorSpace = THREE.NoColorSpace;
    }
    mistTex.colorSpace = THREE.SRGBColorSpace;
  }, [
    grassDiff,
    cobbleDiff,
    soilDiff,
    rockDiff,
    grassNor,
    cobbleNor,
    soilNor,
    rockNor,
    mistTex,
    preset.id,
  ]);

  // 1. Sculpted 3D Terrain Geometry with 4-Channel PBR Splat Attribute `aSplat`
  const terrainGeometry = useMemo(() => {
    const seg = preset.terrainSegments;
    const geom = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, seg, seg);
    geom.rotateX(-Math.PI / 2);

    const pos = geom.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const splats = new Float32Array(pos.count * 4);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = sampleTerrainHeight(x, z);
      pos.setY(i, y);

      const [r, g, b] = sampleTerrainColor(x, z, y);
      colors[i * 3] = r;
      colors[i * 3 + 1] = g;
      colors[i * 3 + 2] = b;

      const [gw, cw, sw, rw] = sampleTerrainSplatWeights(x, z, y);
      splats[i * 4] = gw;
      splats[i * 4 + 1] = cw;
      splats[i * 4 + 2] = sw;
      splats[i * 4 + 3] = rw;
    }

    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geom.setAttribute('aSplat', new THREE.BufferAttribute(splats, 4));
    geom.computeVertexNormals();
    return geom;
  }, [preset.terrainSegments]);

  // 2. Multi-Layer CC0 PBR Splatting Terrain Material (inherits Three.js shadows & HDRI IBL!)
  const terrainMaterial = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.90,
      metalness: 0.02,
    });
    const useNormals = preset.enableTerrainNormalMaps;

    mat.customProgramCacheKey = () => `xp_terrain_pbr_splat_v2_${useNormals ? 'nor' : 'lite'}`;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uGrassDiff = { value: grassDiff };
      shader.uniforms.uCobbleDiff = { value: cobbleDiff };
      shader.uniforms.uSoilDiff = { value: soilDiff };
      shader.uniforms.uRockDiff = { value: rockDiff };
      shader.uniforms.uGrassNor = { value: grassNor };
      shader.uniforms.uCobbleNor = { value: cobbleNor };
      shader.uniforms.uSoilNor = { value: soilNor };
      shader.uniforms.uRockNor = { value: rockNor };

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           attribute vec4 aSplat;
           varying vec4 vSplat;
           varying vec3 vTerrainWorldPos;`
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
           vSplat = aSplat;
           vTerrainWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform sampler2D uGrassDiff;
           uniform sampler2D uCobbleDiff;
           uniform sampler2D uSoilDiff;
           uniform sampler2D uRockDiff;
           uniform sampler2D uGrassNor;
           uniform sampler2D uCobbleNor;
           uniform sampler2D uSoilNor;
           uniform sampler2D uRockNor;
           varying vec4 vSplat;
           varying vec3 vTerrainWorldPos;

           vec3 sampleAntiTile(sampler2D tex, vec2 uv) {
             vec3 a = texture2D(tex, uv).rgb;
             vec3 b = texture2D(tex, uv * 0.37 + vec2(0.41, 0.27)).rgb;
             return mix(a, b, 0.34);
           }`
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           vec4 sw = vSplat / max(vSplat.x + vSplat.y + vSplat.z + vSplat.w, 0.0001);
           vec2 wp = vTerrainWorldPos.xz;
           vec3 cGrass = sampleAntiTile(uGrassDiff, wp * 0.22);
           // Deepen and enrich into lush emerald sunlit medieval meadow grass
           cGrass = pow(max(cGrass, vec3(0.001)), vec3(1.18)) * vec3(0.56, 0.92, 0.44);
           vec3 cCobble = sampleAntiTile(uCobbleDiff, wp * 0.42) * vec3(0.92, 0.89, 0.84);
           vec3 cSoil = sampleAntiTile(uSoilDiff, wp * 0.26) * vec3(0.84, 0.78, 0.68);
           vec3 cRock = sampleAntiTile(uRockDiff, wp * 0.16) * vec3(0.88, 0.85, 0.80);
           vec3 splatAlbedo = cGrass * sw.x + cCobble * sw.y + cSoil * sw.z + cRock * sw.w;
           diffuseColor.rgb *= splatAlbedo;`
        );

      if (useNormals) {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
           vec4 swN = vSplat / max(vSplat.x + vSplat.y + vSplat.z + vSplat.w, 0.0001);
           vec2 wpN = vTerrainWorldPos.xz;
           vec3 nG = texture2D(uGrassNor, wpN * 0.22).xyz * 2.0 - 1.0;
           vec3 nC = texture2D(uCobbleNor, wpN * 0.42).xyz * 2.0 - 1.0;
           vec3 nS = texture2D(uSoilNor, wpN * 0.26).xyz * 2.0 - 1.0;
           vec3 nR = texture2D(uRockNor, wpN * 0.16).xyz * 2.0 - 1.0;
           vec3 blendedN = normalize(nG * swN.x + nC * swN.y + nS * swN.z + nR * swN.w);
           // Perturb view-space normal subtly for crisp stone & grass micro-relief
           normal = normalize(normal + vec3(blendedN.x * 0.22, 0.0, blendedN.y * 0.22));`
        );
      }
    };
    return mat;
  }, [
    grassDiff,
    cobbleDiff,
    soilDiff,
    rockDiff,
    grassNor,
    cobbleNor,
    soilNor,
    rockNor,
    preset.enableTerrainNormalMaps,
  ]);

  // 3. Flowing River Ribbon Mesh with True Per-Vertex `aDepth`
  const riverGeometry = useMemo(() => {
    const zStart = WATERFALL_POOL_Z - 3.0;
    const zEnd = WORLD_HALF - 0.2;
    const zSteps = 72;
    const xSteps = 12;
    const positions: number[] = [];
    const uvs: number[] = [];
    const depths: number[] = [];
    const indices: number[] = [];

    for (let iz = 0; iz <= zSteps; iz++) {
      const tz = iz / zSteps;
      const z = zStart + tz * (zEnd - zStart);
      const cx = riverCenterX(z);
      const hw = riverHalfWidth(z) + 1.65;
      for (let ix = 0; ix <= xSteps; ix++) {
        const tx = ix / xSteps;
        const x = cx + (tx - 0.5) * 2 * hw;
        const bedY = sampleTerrainHeight(x, z);
        positions.push(x, WATER_LEVEL, z);
        uvs.push(tx, tz * 6.5);
        depths.push(WATER_LEVEL - bedY);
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
    geom.setAttribute('aDepth', new THREE.Float32BufferAttribute(depths, 1));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    return geom;
  }, []);

  // 4. Seamless Curved 3D Waterfall (smoothly transitions from horizontal upper stream over curved lip!)
  const waterfallGeometry = useMemo(() => {
    const wSegs = 14;
    const hSegs = 26;
    const width = 4.3;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let iy = 0; iy <= hSegs; iy++) {
      const v = iy / hSegs; // 0 = plunge pool, 0.80 = cliff lip, 1.0 = upper stream blend
      let y: number;
      let z: number;
      let curWidth: number;

      if (v >= 0.80) {
        // Horizontal upper stream curving seamlessly into the waterfall lip!
        const tTop = (v - 0.80) / 0.20; // 0 at lip -> 1 upstream
        y = WATERFALL_TOP_Y - 0.20 + Math.sin(tTop * Math.PI * 0.5) * 0.14;
        z = WATERFALL_TOP_Z - tTop * 4.5;
        curWidth = width * (0.76 - tTop * 0.08);
      } else {
        // Parabolic free-falling water curtain into the plunge pool
        const fall = 1.0 - v / 0.80; // 0 at lip -> 1 at plunge pool
        y = WATERFALL_TOP_Y - 0.20 - Math.pow(fall, 1.38) * (WATERFALL_TOP_Y - 0.20 - (WATER_LEVEL - 0.15));
        z = WATERFALL_TOP_Z + Math.pow(fall, 0.82) * (WATERFALL_POOL_Z - WATERFALL_TOP_Z) + Math.sin(fall * Math.PI) * 0.65;
        curWidth = width * (0.76 + 0.36 * fall);
      }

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

  // Upper stream surface far back behind the waterfall crest
  const upperStreamGeometry = useMemo(() => {
    const geom = new THREE.PlaneGeometry(3.4, 8.5, 4, 8);
    geom.rotateX(-Math.PI / 2);
    const count = geom.attributes.position.count;
    geom.setAttribute('aDepth', new THREE.Float32BufferAttribute(new Float32Array(count).fill(0.55), 1));
    return geom;
  }, []);

  const riverMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uWaveDetail: { value: preset.waterWaveDetail * 0.45 },
          uSunDir: { value: new THREE.Vector3(32, 34, 24).normalize() },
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

  // Airy radial alpha-feathered mist & chimney smoke billboards (ZERO opaque grey balls!)
  const mistRef = useRef<THREE.InstancedMesh>(null);
  const smokeRef = useRef<THREE.InstancedMesh>(null);
  const billboardGeom = useMemo(() => new THREE.PlaneGeometry(1.8, 1.8), []);
  const mistMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: mistTex,
        color: '#f2faff',
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [mistTex]
  );
  const smokeMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: mistTex,
        color: '#f3efe6',
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [mistTex]
  );

  const chimneyOrigins = useMemo(() => {
    return FIRST_SETTLEMENT_BUILDINGS.filter((b) => b.chimneyWorldOffset).map((b) => {
      const [ox, oy, oz] = b.chimneyWorldOffset!;
      return new THREE.Vector3(b.position[0] + ox, b.position[1] + oy, b.position[2] + oz);
    });
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    return () => {
      terrainGeometry.dispose();
      terrainMaterial.dispose();
      riverGeometry.dispose();
      waterfallGeometry.dispose();
      upperStreamGeometry.dispose();
      riverMaterial.dispose();
      waterfallMaterial.dispose();
      billboardGeom.dispose();
      mistMat.dispose();
      smokeMat.dispose();
    };
  }, [
    terrainGeometry,
    terrainMaterial,
    riverGeometry,
    waterfallGeometry,
    upperStreamGeometry,
    riverMaterial,
    waterfallMaterial,
    billboardGeom,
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
    const camQuat = state.camera.quaternion;

    // Camera-facing airy waterfall plunge spray mist
    if (mistRef.current) {
      const count = preset.waterfallParticleCount;
      for (let i = 0; i < count; i++) {
        const phase = (t * 0.44 + i * 0.173) % 1.0;
        const angle = i * 2.399;
        const spread = 0.5 + phase * 2.9;
        dummy.position.set(
          WATERFALL_CENTER_X + Math.cos(angle) * spread,
          WATER_LEVEL + 0.35 + phase * 2.45,
          WATERFALL_POOL_Z + Math.sin(angle) * spread * 0.72 + 0.5
        );
        dummy.quaternion.copy(camQuat);
        const sc = 0.65 + Math.sin(phase * Math.PI) * 1.65;
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        mistRef.current.setMatrixAt(i, dummy.matrix);
      }
      mistRef.current.instanceMatrix.needsUpdate = true;
    }

    // Wispy hearth smoke drifting from chimneys
    if (smokeRef.current && chimneyOrigins.length > 0) {
      const count = preset.chimneySmokeCount;
      for (let i = 0; i < count; i++) {
        const origin = chimneyOrigins[i % chimneyOrigins.length];
        const phase = (t * 0.20 + i * 0.29) % 1.0;
        dummy.position.set(
          origin.x + Math.sin(t * 0.5 + i) * 0.32 + phase * 1.25,
          origin.y + phase * 3.6,
          origin.z + Math.cos(t * 0.45 + i) * 0.25 + phase * 0.42
        );
        dummy.quaternion.copy(camQuat);
        const sc = 0.42 + Math.sin(phase * Math.PI) * 1.15;
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        smokeRef.current.setMatrixAt(i, dummy.matrix);
      }
      smokeRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group name="TerrainAndWater3D">
      {/* Multi-Layer CC0 PBR Splatting Sculpted Valley Terrain */}
      <mesh geometry={terrainGeometry} material={terrainMaterial} receiveShadow />

      {/* Reflective Depth-Based Flowing River */}
      <mesh geometry={riverGeometry} material={riverMaterial} />

      {/* Upper Highland Stream */}
      <mesh
        geometry={upperStreamGeometry}
        material={riverMaterial}
        position={[WATERFALL_CENTER_X, WATERFALL_TOP_Y - 0.14, WATERFALL_TOP_Z - 7.8]}
      />

      {/* Seamless Curved 3D Waterfall */}
      <mesh geometry={waterfallGeometry} material={waterfallMaterial} />

      {/* Airy Translucent Waterfall Mist Billboards */}
      <instancedMesh
        ref={mistRef}
        args={[billboardGeom, mistMat, preset.waterfallParticleCount]}
        frustumCulled={false}
      />

      {/* Wispy Chimney Hearth Smoke */}
      <instancedMesh
        ref={smokeRef}
        args={[billboardGeom, smokeMat, preset.chimneySmokeCount]}
        frustumCulled={false}
      />
    </group>
  );
}
