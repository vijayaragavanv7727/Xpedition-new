'use client';

/**
 * XPEDITION Phase 4A.13.6–7 — Shared Stylized-PBR Architectural Material Registry
 *
 * Applies commercial mobile strategy-game rendering discipline:
 *   1. Shares ONE unified set of CC0 WebP PBR textures & 16 GPU materials across ALL 22
 *      buildings and 3 modular tier-upgrade kits — eliminating hundreds of duplicate
 *      per-GLB texture uploads and solving the Level 75–100 iGPU texture bottleneck!
 *   2. Injects subtle Stylized Baked-Base AO + Rim-Lift into architectural materials so
 *      foundations sit heavily grounded while royal-blue roofs & gold trim pop cleanly
 *      against deep forest greens (even in LOW quality mode without expensive SSAO!).
 */

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useTexture } from '@react-three/drei';

export interface SharedKingdomMaterialPalette {
  stoneAshlar: THREE.MeshStandardMaterial;
  stoneCliff: THREE.MeshStandardMaterial;
  stoneCobble: THREE.MeshStandardMaterial;
  plasterCream: THREE.MeshStandardMaterial;
  roofRoyalBlue: THREE.MeshStandardMaterial;
  roofSlate: THREE.MeshStandardMaterial;
  timberDark: THREE.MeshStandardMaterial;
  timberOak: THREE.MeshStandardMaterial;
  goldTrim: THREE.MeshStandardMaterial;
  ironWrought: THREE.MeshStandardMaterial;
  glassWarm: THREE.MeshStandardMaterial;
  forgeEmber: THREE.MeshStandardMaterial;
  bannerBlue: THREE.MeshStandardMaterial;
  crystalSapphire: THREE.MeshStandardMaterial;
  wheatGold: THREE.MeshStandardMaterial;
  canvasCream: THREE.MeshStandardMaterial;
  soilTilled: THREE.MeshStandardMaterial;
}

/**
 * Applies stylized ground-base ambient occlusion (darkens lowest 0.9m of local mesh
 * where stone meets earth) + subtle warm-sky Fresnel rim lift on upper silhouettes.
 */
function enhanceStylizedArchMaterial(
  mat: THREE.MeshStandardMaterial,
  aoStrength = 0.28,
  rimStrength = 0.12,
  rimHex = '#cfe6ff'
): THREE.MeshStandardMaterial {
  const rimCol = new THREE.Color(rimHex);
  mat.customProgramCacheKey = () => `xp_stylized_arch_v1_${aoStrength}_${rimStrength}_${rimHex}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uBaseAoStrength = { value: aoStrength };
    shader.uniforms.uRimStrength = { value: rimStrength };
    shader.uniforms.uRimColor = { value: rimCol };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         varying float vArchLocalY;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vArchLocalY = position.y;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uBaseAoStrength;
         uniform float uRimStrength;
         uniform vec3 uRimColor;
         varying float vArchLocalY;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         float groundAo = mix(1.0 - uBaseAoStrength, 1.0, smoothstep(-0.05, 1.35, vArchLocalY));
         diffuseColor.rgb *= groundAo;`
      )
      .replace(
        '#include <dithering_fragment>',
        `float ndv = clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0);
         float rim = pow(1.0 - ndv, 3.2) * uRimStrength * smoothstep(0.6, 3.2, vArchLocalY);
         gl_FragColor.rgb += uRimColor * rim;
         #include <dithering_fragment>`
      );
  };
  return mat;
}

export function useSharedKingdomMaterials(nightGlowFactor: number): SharedKingdomMaterialPalette {
  const [
    stoneDiff,
    stoneNor,
    plasterDiff,
    plasterNor,
    roofBlueDiff,
    roofSlateDiff,
    roofNor,
    darkTimberDiff,
    oakDiff,
    rockDiff,
    rockNor,
    cobbleDiff,
    cobbleNor,
  ] = useTexture([
    '/world3d/textures/arch_stone_diff.webp',
    '/world3d/textures/arch_stone_nor.webp',
    '/world3d/textures/arch_plaster_cream_diff.webp',
    '/world3d/textures/arch_plaster_nor.webp',
    '/world3d/textures/arch_roof_royal_blue_diff.webp',
    '/world3d/textures/arch_roof_slate_diff.webp',
    '/world3d/textures/arch_roof_tiles_nor.webp',
    '/world3d/textures/arch_dark_timber_diff.webp',
    '/world3d/textures/arch_oak_diff.webp',
    '/world3d/textures/terrain_rock_diff.webp',
    '/world3d/textures/terrain_rock_nor.webp',
    '/world3d/textures/terrain_cobble_diff.webp',
    '/world3d/textures/terrain_cobble_nor.webp',
  ]);

  useEffect(() => {
    const colorMaps = [stoneDiff, plasterDiff, roofBlueDiff, roofSlateDiff, darkTimberDiff, oakDiff, rockDiff, cobbleDiff];
    const normalMaps = [stoneNor, plasterNor, roofNor, rockNor, cobbleNor];
    for (const tex of [...colorMaps, ...normalMaps]) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.flipY = false;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
    }
    for (const tex of colorMaps) tex.colorSpace = THREE.SRGBColorSpace;
    for (const tex of normalMaps) tex.colorSpace = THREE.NoColorSpace;
  }, [
    stoneDiff,
    stoneNor,
    plasterDiff,
    plasterNor,
    roofBlueDiff,
    roofSlateDiff,
    roofNor,
    darkTimberDiff,
    oakDiff,
    rockDiff,
    rockNor,
    cobbleDiff,
    cobbleNor,
  ]);

  const palette = useMemo<SharedKingdomMaterialPalette>(() => {
    return {
      stoneAshlar: enhanceStylizedArchMaterial(
        new THREE.MeshStandardMaterial({
          name: 'Shared_StoneAshlar',
          map: stoneDiff,
          normalMap: stoneNor,
          normalScale: new THREE.Vector2(0.85, 0.85),
          roughness: 0.84,
          metalness: 0.02,
          envMapIntensity: 0.36,
        }),
        0.30,
        0.08,
        '#f4e2c2'
      ),
      stoneCliff: enhanceStylizedArchMaterial(
        new THREE.MeshStandardMaterial({
          name: 'Shared_StoneCliff',
          map: rockDiff,
          normalMap: rockNor,
          normalScale: new THREE.Vector2(0.9, 0.9),
          roughness: 0.88,
          metalness: 0.02,
          envMapIntensity: 0.32,
        }),
        0.32,
        0.06,
        '#d6e4dc'
      ),
      stoneCobble: enhanceStylizedArchMaterial(
        new THREE.MeshStandardMaterial({
          name: 'Shared_Cobble',
          map: cobbleDiff,
          normalMap: cobbleNor,
          normalScale: new THREE.Vector2(0.85, 0.85),
          roughness: 0.84,
          metalness: 0.02,
          envMapIntensity: 0.34,
        }),
        0.18,
        0.05,
        '#e8e2d5'
      ),
      plasterCream: enhanceStylizedArchMaterial(
        new THREE.MeshStandardMaterial({
          name: 'Shared_PlasterCream',
          map: plasterDiff,
          normalMap: plasterNor,
          normalScale: new THREE.Vector2(0.55, 0.55),
          roughness: 0.86,
          metalness: 0.0,
          envMapIntensity: 0.36,
        }),
        0.22,
        0.10,
        '#ffeed0'
      ),
      roofRoyalBlue: enhanceStylizedArchMaterial(
        new THREE.MeshStandardMaterial({
          name: 'Shared_RoofRoyalBlue',
          map: roofBlueDiff,
          normalMap: roofNor,
          normalScale: new THREE.Vector2(0.95, 0.95),
          roughness: 0.56,
          metalness: 0.08,
          envMapIntensity: 0.48,
        }),
        0.14,
        0.18,
        '#8cc4ff'
      ),
      roofSlate: enhanceStylizedArchMaterial(
        new THREE.MeshStandardMaterial({
          name: 'Shared_RoofSlate',
          map: roofSlateDiff,
          normalMap: roofNor,
          normalScale: new THREE.Vector2(0.9, 0.9),
          roughness: 0.62,
          metalness: 0.05,
          envMapIntensity: 0.42,
        }),
        0.16,
        0.14,
        '#b8d4f0'
      ),
      timberDark: enhanceStylizedArchMaterial(
        new THREE.MeshStandardMaterial({
          name: 'Shared_TimberDark',
          map: darkTimberDiff,
          roughness: 0.72,
          metalness: 0.0,
          envMapIntensity: 0.32,
        }),
        0.24,
        0.06,
        '#e8cfa8'
      ),
      timberOak: enhanceStylizedArchMaterial(
        new THREE.MeshStandardMaterial({
          name: 'Shared_TimberOak',
          map: oakDiff,
          roughness: 0.76,
          metalness: 0.0,
          envMapIntensity: 0.34,
        }),
        0.22,
        0.07,
        '#f2dbb4'
      ),
      goldTrim: new THREE.MeshStandardMaterial({
        name: 'Shared_GoldTrim',
        color: '#d49c2a',
        roughness: 0.26,
        metalness: 0.88,
        envMapIntensity: 1.0,
      }),
      ironWrought: new THREE.MeshStandardMaterial({
        name: 'Shared_IronWrought',
        color: '#2a2e36',
        roughness: 0.44,
        metalness: 0.84,
        envMapIntensity: 0.65,
      }),
      glassWarm: new THREE.MeshStandardMaterial({
        name: 'Shared_GlassWarm',
        color: '#162238',
        roughness: 0.12,
        metalness: 0.24,
        emissive: new THREE.Color('#f5b84c'),
        emissiveIntensity: 0.06,
        envMapIntensity: 0.95,
      }),
      forgeEmber: new THREE.MeshStandardMaterial({
        name: 'Shared_ForgeEmber',
        color: '#ff6114',
        roughness: 0.32,
        emissive: new THREE.Color('#ff7018'),
        emissiveIntensity: 2.6,
      }),
      bannerBlue: new THREE.MeshStandardMaterial({
        name: 'Shared_BannerBlue',
        color: '#1d4eb8',
        roughness: 0.74,
        envMapIntensity: 0.38,
      }),
      crystalSapphire: new THREE.MeshStandardMaterial({
        name: 'Shared_CrystalSapphire',
        color: '#2e92f5',
        roughness: 0.14,
        metalness: 0.22,
        emissive: new THREE.Color('#38a8ff'),
        emissiveIntensity: 1.45,
        envMapIntensity: 1.0,
      }),
      wheatGold: new THREE.MeshStandardMaterial({
        name: 'Shared_WheatGold',
        color: '#c79e36',
        roughness: 0.86,
        envMapIntensity: 0.32,
      }),
      canvasCream: new THREE.MeshStandardMaterial({
        name: 'Shared_CanvasCream',
        color: '#dcd0b2',
        roughness: 0.84,
        envMapIntensity: 0.34,
      }),
      soilTilled: new THREE.MeshStandardMaterial({
        name: 'Shared_SoilTilled',
        color: '#463222',
        roughness: 0.94,
        envMapIntensity: 0.22,
      }),
    };
  }, [
    stoneDiff,
    stoneNor,
    plasterDiff,
    plasterNor,
    roofBlueDiff,
    roofSlateDiff,
    roofNor,
    darkTimberDiff,
    oakDiff,
    rockDiff,
    rockNor,
    cobbleDiff,
    cobbleNor,
  ]);

  // Smoothly control daytime leaded glass -> nighttime warm amber candlelight on ONE shared material!
  useEffect(() => {
    palette.glassWarm.emissiveIntensity = 0.06 + nightGlowFactor * 2.25;
  }, [palette, nightGlowFactor]);

  useEffect(() => {
    return () => {
      Object.values(palette).forEach((m) => m.dispose());
    };
  }, [palette]);

  return palette;
}

/** Maps any Blender-exported material name onto the shared GPU material palette */
export function resolveSharedMaterial(
  rawMat: THREE.Material | null | undefined,
  palette: SharedKingdomMaterialPalette
): THREE.Material | null {
  if (!rawMat) return null;
  const n = rawMat.name || '';
  if (n.includes('StoneAshlar')) return palette.stoneAshlar;
  if (n.includes('StoneCliff') || n.includes('Mossy')) return palette.stoneCliff;
  if (n.includes('Cobble')) return palette.stoneCobble;
  if (n.includes('Plaster')) return palette.plasterCream;
  if (n.includes('RoofRoyalBlue')) return palette.roofRoyalBlue;
  if (n.includes('RoofSlate')) return palette.roofSlate;
  if (n.includes('TimberDark')) return palette.timberDark;
  if (n.includes('TimberOak')) return palette.timberOak;
  if (n.includes('Gold')) return palette.goldTrim;
  if (n.includes('Iron')) return palette.ironWrought;
  if (n.includes('Glass')) return palette.glassWarm;
  if (n.includes('Forge') || n.includes('Ember')) return palette.forgeEmber;
  if (n.includes('Banner')) return palette.bannerBlue;
  if (n.includes('Crystal')) return palette.crystalSapphire;
  if (n.includes('Wheat')) return palette.wheatGold;
  if (n.includes('Canvas')) return palette.canvasCream;
  if (n.includes('Soil')) return palette.soilTilled;
  return null;
}
