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

    // Depth-based water absorption: clear emerald-turquoise shallows -> deep forest-mirroring teal-sapphire
    float depthFactor = clamp(vDepth / 0.92, 0.0, 1.0);
    vec3 shallowCol = vec3(0.14, 0.44, 0.40);
    vec3 midCol = vec3(0.05, 0.26, 0.32);
    vec3 deepCol = vec3(0.02, 0.14, 0.21);
    vec3 waterBody = mix(shallowCol, midCol, smoothstep(0.0, 0.46, depthFactor));
    waterBody = mix(waterBody, deepCol, smoothstep(0.44, 1.0, depthFactor));

    // Natural forest-bank reflection near shores + sky reflection across center channel (Reference 4)
    float bankDist = abs(vUv.x - 0.5) * 2.0;
    vec3 forestReflect = vec3(0.07, 0.18, 0.12);
    vec3 skyReflect = vec3(0.46, 0.68, 0.84);
    vec3 envReflect = mix(skyReflect, forestReflect, smoothstep(0.32, 0.88, bankDist));
    vec3 col = mix(waterBody, envReflect, fresnel * 0.66);

    vec3 H = normalize(uSunDir + V);
    float spec = pow(max(dot(N, H), 0.0), 96.0);
    col += vec3(1.0, 0.90, 0.68) * spec * 0.88;

    // Natural shoreline foam, bridge-pier ripples & waterfall plunge whitewater
    float shallowFoam = (1.0 - smoothstep(0.03, 0.20, vDepth)) * smoothstep(0.46, 0.78, h0);
    float poolDist = length(vWorldPos.xz - vec2(${WATERFALL_CENTER_X.toFixed(1)}, ${(WATERFALL_POOL_Z + 0.3).toFixed(1)}));
    float plungeChurn = (1.0 - smoothstep(1.0, 4.6, poolDist)) * smoothstep(0.28, 0.74, h0 + 0.18);
    float bridgeDist = length((vWorldPos.xz - vec2(${BRIDGE_CENTER_X.toFixed(2)}, ${BRIDGE_CENTER_Z.toFixed(1)})) * vec2(0.35, 1.1));
    float bridgeWake = (1.0 - smoothstep(0.9, 2.3, bridgeDist)) * smoothstep(0.50, 0.80, h0) * 0.38;
    float foam = clamp(shallowFoam * 0.62 + plungeChurn * 0.92 + bridgeWake, 0.0, 1.0);
    col = mix(col, vec3(0.88, 0.95, 0.98), foam);

    // Smooth shoreline alpha feathering (eliminates harsh polygon edges!)
    float edgeFade = 1.0 - smoothstep(0.84, 1.0, bankDist);
    float depthFade = smoothstep(-0.04, 0.14, vDepth);
    float alpha = clamp((0.72 + depthFactor * 0.24 + foam * 0.22) * edgeFade * depthFade, 0.0, 0.96);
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

    vec3 deepCascade = vec3(0.11, 0.36, 0.46);
    vec3 aeratedFoam = vec3(0.89, 0.96, 0.99);
    vec3 col = mix(deepCascade, aeratedFoam, clamp(froth * 0.85 + crestWhite * 0.85 + plungeWhite * 0.9, 0.0, 1.0));

    float alpha = edgeFeather * topBlend * clamp(0.58 + froth * 0.36 + plungeWhite * 0.22, 0.0, 0.92);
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
      roughness: 0.93,
      metalness: 0.01,
      envMapIntensity: 0.32,
    });
    const useNormals = preset.enableTerrainNormalMaps;

    mat.customProgramCacheKey = () => `xp_terrain_pbr_splat_v3_${useNormals ? 'nor' : 'lite'}`;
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
           varying vec3 vTerrainWorldPos;
           varying float vWorldNormalY;`
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
           vSplat = aSplat;
           vTerrainWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
           vWorldNormalY = normalize(mat3(modelMatrix) * objectNormal).y;`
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
           varying float vWorldNormalY;

           vec3 sampleAntiTileRot(sampler2D tex, vec2 uv) {
             vec3 a = texture2D(tex, uv).rgb;
             // 37-degree rotated secondary sample breaks up grid repetition at all zoom levels
             vec2 rotUv = vec2(uv.x * 0.7986 - uv.y * 0.6018, uv.x * 0.6018 + uv.y * 0.7986) * 0.43 + vec2(0.37, 0.21);
             vec3 b = texture2D(tex, rotUv).rgb;
             return mix(a, b, 0.42);
           }`
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           vec4 sw = vSplat / max(vSplat.x + vSplat.y + vSplat.z + vSplat.w, 0.0001);
           vec2 wp = vTerrainWorldPos.xz;
           // Macro organic meadow/moss color variation so broad hillsides never look uniform
           float macroVar = 0.5 + 0.5 * sin(wp.x * 0.13 + sin(wp.y * 0.17) * 1.6) * cos(wp.y * 0.11 - cos(wp.x * 0.15) * 1.4);

           vec3 cGrass = sampleAntiTileRot(uGrassDiff, wp * 0.24);
           cGrass = pow(max(cGrass, vec3(0.001)), vec3(1.32)) * mix(vec3(0.34, 0.66, 0.23), vec3(0.48, 0.76, 0.28), macroVar);

           // Crisp weathered medieval cobblestones with higher visual readability from aerial & ground views
           vec3 cCobble = sampleAntiTileRot(uCobbleDiff, wp * 0.56);
           cCobble = pow(max(cCobble, vec3(0.001)), vec3(1.12)) * vec3(0.82, 0.80, 0.76);

           // Rich damp woodland humus & pebble soil
           vec3 cSoil = sampleAntiTileRot(uSoilDiff, wp * 0.28);
           cSoil = pow(max(cSoil, vec3(0.001)), vec3(1.18)) * vec3(0.60, 0.54, 0.42);

           // Cool weathered alpine granite cliffs with natural moss growth on upper ledges (References 1 & 4)
           vec3 cRock = sampleAntiTileRot(uRockDiff, wp * 0.18);
           cRock = pow(max(cRock, vec3(0.001)), vec3(1.12)) * vec3(0.76, 0.80, 0.78);
           float mossMask = smoothstep(0.62, 0.90, vWorldNormalY) * (0.45 + 0.55 * macroVar);
           cRock = mix(cRock, vec3(0.16, 0.34, 0.13), mossMask * 0.55);

           vec3 splatAlbedo = cGrass * sw.x + cCobble * sw.y + cSoil * sw.z + cRock * sw.w;
           diffuseColor.rgb *= splatAlbedo;`
        );

      if (useNormals) {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
           vec4 swN = vSplat / max(vSplat.x + vSplat.y + vSplat.z + vSplat.w, 0.0001);
           vec2 wpN = vTerrainWorldPos.xz;
           vec3 nG = texture2D(uGrassNor, wpN * 0.24).xyz * 2.0 - 1.0;
           vec3 nC = texture2D(uCobbleNor, wpN * 0.56).xyz * 2.0 - 1.0;
           vec3 nS = texture2D(uSoilNor, wpN * 0.28).xyz * 2.0 - 1.0;
           vec3 nR = texture2D(uRockNor, wpN * 0.18).xyz * 2.0 - 1.0;
           vec3 blendedN = normalize(nG * swN.x + nC * swN.y * 1.45 + nS * swN.z + nR * swN.w * 1.25);
           normal = normalize(normal + vec3(blendedN.x * 0.34, 0.0, blendedN.y * 0.34));`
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
          uSunDir: { value: new THREE.Vector3(38, 25, 22).normalize() },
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

  // Airy radial alpha-feathered mist & chimney smoke billboards (delicate spray — NEVER opaque white blob!)
  const mistRef = useRef<THREE.InstancedMesh>(null);
  const smokeRef = useRef<THREE.InstancedMesh>(null);
  const billboardGeom = useMemo(() => new THREE.PlaneGeometry(1.55, 1.55), []);
  const mistMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: mistTex,
        color: '#e8f4fc',
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [mistTex]
  );
  const smokeMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: mistTex,
        color: '#ebe6dc',
        transparent: true,
        opacity: 0.22,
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

  // 360-degree Distant Alpine Mountain Silhouette Ring (Stage 4A.13.9 horizon depth!)
  const mountainRingGeom = useMemo(() => {
    const segs = 48;
    const innerR = WORLD_HALF + 1.5;
    const outerR = WORLD_HALF + 46;
    const positions: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const peakH =
        14 +
        Math.sin(a * 5.0 + 0.7) * 7.5 +
        Math.cos(a * 9.0 - 1.2) * 4.2 +
        Math.sin(a * 13.0) * 2.5;
      // Inner valley skirt
      positions.push(Math.cos(a) * innerR, 4.5, Math.sin(a) * innerR);
      // Outer alpine ridge peak
      positions.push(Math.cos(a) * outerR, peakH, Math.sin(a) * outerR);
    }
    for (let i = 0; i < segs; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }, []);

  const mountainRingMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#3f5a52',
        roughness: 0.96,
        metalness: 0.0,
        envMapIntensity: 0.25,
        side: THREE.DoubleSide,
      }),
    []
  );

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
      mountainRingGeom.dispose();
      mountainRingMat.dispose();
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
    mountainRingGeom,
    mountainRingMat,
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
        const spread = 0.4 + phase * 2.35;
        dummy.position.set(
          WATERFALL_CENTER_X + Math.cos(angle) * spread,
          WATER_LEVEL + 0.22 + phase * 1.85,
          WATERFALL_POOL_Z + Math.sin(angle) * spread * 0.62 + 0.45
        );
        dummy.quaternion.copy(camQuat);
        const sc = 0.52 + Math.sin(phase * Math.PI) * 1.15;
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

      {/* 360-degree Distant Alpine Mountain Silhouette Ring */}
      <mesh geometry={mountainRingGeom} material={mountainRingMat} />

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
