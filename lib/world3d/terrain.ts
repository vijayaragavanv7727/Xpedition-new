/**
 * XPEDITION World — Deterministic 3D Terrain, River Gorge, Waterfall Cliff,
 * Pathway Mask & Forest Placement Generator
 *
 * Pure math module (zero DOM/WebGL side effects) so both the real-time Three.js
 * renderer and automated headless unit tests share identical ground elevation,
 * collision exclusion, and navigable waypoint geometry.
 */

export const WORLD_SIZE = 88;
export const WORLD_HALF = WORLD_SIZE / 2;
export const WATER_LEVEL = 1.15;
export const BRIDGE_CENTER_Z = 3.2;
export const BRIDGE_CENTER_X = Number(
  (13.4 + 2.6 * Math.sin(BRIDGE_CENTER_Z * 0.085 + 0.35) + 0.9 * Math.cos(BRIDGE_CENTER_Z * 0.16)).toFixed(2)
);
export const BRIDGE_HALF_SPAN = 4.2;
export const BRIDGE_HALF_WIDTH = 1.55;

export const WATERFALL_TOP_Z = -17.5;
export const WATERFALL_POOL_Z = -12.6;
export const WATERFALL_CENTER_X = 13.0;
export const WATERFALL_TOP_Y = 8.35;

/** Deterministic seeded PRNG (Mulberry32) */
export function createSeededRng(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Deterministic 2D value noise */
function hash2(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function noise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm(x: number, z: number): number {
  let v = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 4; i++) {
    v += amp * noise2D(x * freq, z * freq);
    freq *= 2.04;
    amp *= 0.48;
  }
  return v;
}

/** Eastern river centerline X coordinate as a function of Z. */
export function riverCenterX(z: number): number {
  return 13.4 + 2.6 * Math.sin(z * 0.085 + 0.35) + 0.9 * Math.cos(z * 0.16);
}

/** Signed lateral distance from river centerline (positive = outside channel). */
export function riverHalfWidth(z: number): number {
  // Wider plunge pool directly below the waterfall
  const poolDist = Math.abs(z - WATERFALL_POOL_Z);
  const poolBoost = 2.6 * (1 - smoothstep(0, 4.8, poolDist));
  return 3.05 + poolBoost + 0.45 * Math.sin(z * 0.14);
}

export function distanceToRiverCenter(x: number, z: number): number {
  return Math.abs(x - riverCenterX(z));
}

/**
 * Samples the exact sculpted 3D terrain elevation `y` at world `(x, z)`.
 *
 * Features:
 *  - Central level settlement terrace at `y = 2.20 m` for crisp building grounding
 *  - Rolling green forest hills around the valley perimeter
 *  - Elevated northeastern granite cliff (`y ≈ 8.8 m`) feeding the 3D waterfall
 *  - Carved river gorge & waterfall plunge pool dropping below `WATER_LEVEL`
 */
export function sampleTerrainHeight(x: number, z: number): number {
  // Base gently undulating valley floor
  const baseHills =
    1.85 +
    (fbm(x * 0.045 + 11.2, z * 0.045 - 5.4) - 0.45) * 4.4 +
    (fbm(x * 0.11 - 3.1, z * 0.11 + 8.7) - 0.5) * 1.1;

  // Outer perimeter mountain/forest rim framing the valley
  const radial = Math.hypot(x * 0.95, (z - 1.5) * 0.95);
  const rimRise = smoothstep(23.0, 41.0, radial) * 6.8;

  // Northeastern rocky cliff highland that feeds the waterfall
  const cliffNorth = smoothstep(-11.5, -17.8, z);
  const cliffEast = smoothstep(2.5, 9.5, x) * (1 - smoothstep(24.0, 36.0, x));
  const cliffBoost = cliffNorth * cliffEast * 6.6;

  let y = baseHills + rimRise + cliffBoost;

  // Flatten central settlement meadow terrace smoothly around (-3, 2)
  const settlementDist = Math.hypot((x + 3.0) * 0.86, (z - 2.2) * 0.92);
  const plateauMask = 1 - smoothstep(10.5, 19.5, settlementDist);
  y = y * (1 - plateauMask) + 2.22 * plateauMask;

  // Flatten eastern bridge landing overlook cleanly on dry bank
  const eastLandingDist = Math.hypot(x - (BRIDGE_CENTER_X + 6.4), z - BRIDGE_CENTER_Z);
  const eastMask = 1 - smoothstep(2.8, 6.8, eastLandingDist);
  y = y * (1 - eastMask) + 2.18 * eastMask;

  // Carve the flowing river channel (south of waterfall lip)
  const rDist = distanceToRiverCenter(x, z);
  const rHalf = riverHalfWidth(z);
  const southOfCliff = 1 - smoothstep(-12.2, -16.2, z);
  const riverCarveMask = (1 - smoothstep(rHalf * 0.48, rHalf + 2.6, rDist)) * southOfCliff;
  const riverBedY = 0.25 + 0.14 * noise2D(x * 0.25, z * 0.25);
  y = y * (1 - riverCarveMask) + riverBedY * riverCarveMask;

  // Carve upper stream trough atop the waterfall cliff
  const upperStreamMask =
    (1 - smoothstep(1.2, 3.4, Math.abs(x - WATERFALL_CENTER_X))) *
    smoothstep(-16.0, -18.5, z);
  y -= upperStreamMask * 1.15;

  return Number(y.toFixed(4));
}

/** Distance from a point `(px, pz)` to line segment `A -> B`. */
function distToSegment(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): number {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-6) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

/** Settlement stone pathway segments connecting every building & the stone bridge. */
export const PATHWAY_SEGMENTS: ReadonlyArray<[[number, number], [number, number], number]> = [
  // Central plaza ring & spokes
  [[0.0, -2.0], [0.0, 3.2], 1.55], // Academy entrance -> Central Plaza
  [[0.0, 3.2], [-10.0, 2.2], 1.4], // Central Plaza -> Workshop
  [[0.0, 3.2], [-5.5, 9.6], 1.35], // Central Plaza -> Scholar's Cottage
  [[0.0, 3.2], [BRIDGE_CENTER_X - 3.8, 3.2], 1.5], // Central Plaza -> West Bridge Approach
  [[BRIDGE_CENTER_X + 3.8, 3.2], [BRIDGE_CENTER_X + 8.0, 3.2], 1.35], // East Bridge Approach -> Overlook
  [[-10.0, 2.2], [-5.5, 9.6], 1.15], // Workshop -> Cottage lane
];

/** Returns 0..1 stone cobblestone road intensity at `(x, z)`. */
export function samplePathwayWeight(x: number, z: number): number {
  // Central cobblestone courtyard circle at (0, 3.2)
  const plazaDist = Math.hypot(x - 0.0, z - 3.2);
  let weight = 1 - smoothstep(2.4, 3.8, plazaDist);

  for (const [a, b, halfW] of PATHWAY_SEGMENTS) {
    const d = distToSegment(x, z, a[0], a[1], b[0], b[1]);
    const w = 1 - smoothstep(halfW * 0.62, halfW * 1.25, d);
    if (w > weight) weight = w;
  }
  return weight;
}

/** Returns true if `(x, z)` lies inside the river water channel (excluding bridge deck). */
export function isInRiverWater(x: number, z: number): boolean {
  if (z < WATERFALL_TOP_Z + 0.5) return false;
  return sampleTerrainHeight(x, z) < WATER_LEVEL + 0.12;
}

/**
 * Computes the exact walkable elevation for villagers (seamlessly follows
 * the curved stone arch bridge deck when crossing the river!).
 */
export function sampleWalkableHeight(x: number, z: number): number {
  const dx = x - BRIDGE_CENTER_X;
  const dz = z - BRIDGE_CENTER_Z;
  if (Math.abs(dx) <= BRIDGE_HALF_SPAN && Math.abs(dz) <= BRIDGE_HALF_WIDTH) {
    const u = dx / BRIDGE_HALF_SPAN; // -1..1
    const archRise = 0.85 * (1 - u * u);
    return 1.32 + 0.64 + archRise;
  }
  return sampleTerrainHeight(x, z);
}

/**
 * Computes rich physically grounded RGB vertex color for terrain triangles
 * (lush emerald meadow, sunlit forest moss, golden-grey cobblestone plaza,
 * rocky granite waterfall cliff, wet pebble riverbank).
 */
export function sampleTerrainColor(x: number, z: number, y: number): [number, number, number] {
  const n = fbm(x * 0.14 + 3.0, z * 0.14 - 7.0);
  const micro = noise2D(x * 0.65, z * 0.65);

  // Base lush meadow green
  let r = 0.18 + n * 0.11 + micro * 0.03;
  let g = 0.39 + n * 0.16 + micro * 0.04;
  let b = 0.13 + n * 0.06;

  // Darker pine forest floor on outer slopes
  const forestMask = smoothstep(13.0, 26.0, Math.hypot(x + 2, z - 2));
  r = r * (1 - forestMask * 0.35) + 0.11 * (forestMask * 0.35);
  g = g * (1 - forestMask * 0.28) + 0.25 * (forestMask * 0.28);
  b = b * (1 - forestMask * 0.2) + 0.10 * (forestMask * 0.2);

  // Steep slope / cliff granite rock exposure
  const hx = sampleTerrainHeight(x + 0.6, z) - sampleTerrainHeight(x - 0.6, z);
  const hz = sampleTerrainHeight(x, z + 0.6) - sampleTerrainHeight(x, z - 0.6);
  const slope = Math.hypot(hx, hz) / 1.2;
  const rockMask = smoothstep(0.42, 0.95, slope);
  const rockTone = 0.38 + micro * 0.14;
  r = r * (1 - rockMask) + (rockTone + 0.03) * rockMask;
  g = g * (1 - rockMask) + (rockTone + 0.02) * rockMask;
  b = b * (1 - rockMask) + (rockTone - 0.01) * rockMask;

  // Wet sandy/pebble riverbank near water level
  const bankMask = 1 - smoothstep(WATER_LEVEL + 0.05, WATER_LEVEL + 0.85, y);
  r = r * (1 - bankMask * 0.72) + (0.42 + micro * 0.08) * (bankMask * 0.72);
  g = g * (1 - bankMask * 0.72) + (0.37 + micro * 0.07) * (bankMask * 0.72);
  b = b * (1 - bankMask * 0.72) + (0.27 + micro * 0.05) * (bankMask * 0.72);

  // Warm medieval cobblestone settlement pathways & plaza
  const pathW = samplePathwayWeight(x, z) * (1 - bankMask * 0.9);
  if (pathW > 0.01) {
    const cobbleTone = 0.56 + (micro - 0.5) * 0.14;
    r = r * (1 - pathW) + (cobbleTone + 0.04) * pathW;
    g = g * (1 - pathW) + (cobbleTone + 0.01) * pathW;
    b = b * (1 - pathW) + (cobbleTone - 0.06) * pathW;
  }

  return [
    Math.max(0, Math.min(1, r)),
    Math.max(0, Math.min(1, g)),
    Math.max(0, Math.min(1, b)),
  ];
}

export interface InstanceTransform {
  x: number;
  y: number;
  z: number;
  rotY: number;
  scale: number;
}

/** Building footprint exclusion circles so trees/boulders NEVER clip buildings. */
export const EXCLUSION_ZONES: ReadonlyArray<{ x: number; z: number; r: number }> = [
  { x: 0.0, z: -6.2, r: 6.4 }, // Medieval Academy
  { x: -11.4, z: 1.4, r: 5.5 }, // Craftsman Workshop
  { x: -5.8, z: 10.6, r: 4.8 }, // Scholar's Cottage
  { x: 0.0, z: 3.2, r: 4.4 }, // Central Courtyard Plaza
  { x: BRIDGE_CENTER_X, z: BRIDGE_CENTER_Z, r: 5.6 }, // Stone Arch Bridge
  { x: 21.5, z: 3.2, r: 3.6 }, // East bridge landing
];

function isClearForVegetation(x: number, z: number, extraRadius = 0): boolean {
  if (Math.abs(x) > WORLD_HALF - 3 || Math.abs(z) > WORLD_HALF - 3) return false;
  if (samplePathwayWeight(x, z) > 0.15) return false;
  if (distanceToRiverCenter(x, z) < riverHalfWidth(z) + 1.45 + extraRadius && z > WATERFALL_TOP_Z - 2) {
    return false;
  }
  for (const zone of EXCLUSION_ZONES) {
    if (Math.hypot(x - zone.x, z - zone.z) < zone.r + extraRadius) return false;
  }
  return true;
}

/**
 * Deterministically generates grounded instance transforms for oaks, pines,
 * mossy boulders, and meadow grass tufts.
 */
export function generateEnvironmentPlacements(
  seed: number,
  oakCount: number,
  pineCount: number,
  boulderCount: number,
  grassCount: number
): {
  oaks: InstanceTransform[];
  pines: InstanceTransform[];
  boulders: InstanceTransform[];
  grass: InstanceTransform[];
} {
  const rng = createSeededRng(seed);
  const oaks: InstanceTransform[] = [];
  const pines: InstanceTransform[] = [];
  const boulders: InstanceTransform[] = [];
  const grass: InstanceTransform[] = [];

  // Oaks: lush inner forest ring + settlement outskirts
  let guard = 0;
  while (oaks.length < oakCount && guard < oakCount * 16) {
    guard++;
    const x = (rng() * 2 - 1) * (WORLD_HALF - 4);
    const z = (rng() * 2 - 1) * (WORLD_HALF - 4);
    if (!isClearForVegetation(x, z, 0.9)) continue;
    const y = sampleTerrainHeight(x, z);
    if (y < WATER_LEVEL + 0.55 || y > 8.6) continue;
    // Keep spacing between trees to avoid ugly overlaps
    if (oaks.some((o) => Math.hypot(o.x - x, o.z - z) < 3.4)) continue;
    oaks.push({
      x,
      y: y - 0.14,
      z,
      rotY: rng() * Math.PI * 2,
      scale: 0.78 + rng() * 0.44,
    });
  }

  // Pines: dense outer forest + hillside ridges + waterfall cliff framing
  guard = 0;
  while (pines.length < pineCount && guard < pineCount * 16) {
    guard++;
    const x = (rng() * 2 - 1) * (WORLD_HALF - 3.5);
    const z = (rng() * 2 - 1) * (WORLD_HALF - 3.5);
    if (!isClearForVegetation(x, z, 0.7)) continue;
    const y = sampleTerrainHeight(x, z);
    if (y < WATER_LEVEL + 0.65) continue;
    // Favor outer valley hills & ridges for conifer silhouette
    const radial = Math.hypot(x + 2, z - 2);
    if (radial < 14.5 && rng() < 0.75) continue;
    if (
      pines.some((p) => Math.hypot(p.x - x, p.z - z) < 2.9) ||
      oaks.some((o) => Math.hypot(o.x - x, o.z - z) < 2.9)
    ) {
      continue;
    }
    pines.push({
      x,
      y: y - 0.16,
      z,
      rotY: rng() * Math.PI * 2,
      scale: 0.82 + rng() * 0.55,
    });
  }

  // Mossy boulders: riverbanks, waterfall cliff edges & forest scatter
  const waterfallBoulders: Array<[number, number, number]> = [
    [9.4, -15.4, 1.45],
    [16.8, -15.0, 1.55],
    [10.2, -11.6, 1.15],
    [16.4, -11.4, 1.25],
    [9.8, -6.2, 0.85],
    [17.6, -4.5, 0.95],
    [10.8, 9.6, 0.90],
    [18.2, 8.8, 1.05],
  ];
  for (const [bx, bz, bs] of waterfallBoulders) {
    if (boulders.length < boulderCount) {
      boulders.push({
        x: bx,
        y: sampleTerrainHeight(bx, bz) - 0.25,
        z: bz,
        rotY: rng() * Math.PI * 2,
        scale: bs,
      });
    }
  }
  guard = 0;
  while (boulders.length < boulderCount && guard < boulderCount * 12) {
    guard++;
    const x = (rng() * 2 - 1) * (WORLD_HALF - 5);
    const z = (rng() * 2 - 1) * (WORLD_HALF - 5);
    if (samplePathwayWeight(x, z) > 0.2) continue;
    if (EXCLUSION_ZONES.some((e) => Math.hypot(x - e.x, z - e.z) < e.r - 0.5)) continue;
    const y = sampleTerrainHeight(x, z);
    if (y < WATER_LEVEL - 0.15) continue;
    boulders.push({
      x,
      y: y - 0.18,
      z,
      rotY: rng() * Math.PI * 2,
      scale: 0.55 + rng() * 0.72,
    });
  }

  // Meadow grass clusters across sunlit clearings
  guard = 0;
  while (grass.length < grassCount && guard < grassCount * 8) {
    guard++;
    const x = (rng() * 2 - 1) * (WORLD_HALF - 8);
    const z = (rng() * 2 - 1) * (WORLD_HALF - 8);
    if (samplePathwayWeight(x, z) > 0.18) continue;
    const y = sampleTerrainHeight(x, z);
    if (y < WATER_LEVEL + 0.45 || y > 5.2) continue;
    if (EXCLUSION_ZONES.some((e) => Math.hypot(x - e.x, z - e.z) < e.r - 1.2)) continue;
    grass.push({
      x,
      y: y - 0.03,
      z,
      rotY: rng() * Math.PI * 2,
      scale: 0.7 + rng() * 0.65,
    });
  }

  return { oaks, pines, boulders, grass };
}

/**
 * Closed navigable cobblestone route walked by animated villagers:
 * Academy Front -> Central Plaza -> Craftsman Workshop -> Scholar's Cottage
 * -> Central Plaza -> Across Stone Arch Bridge -> East Overlook -> Back over Bridge.
 */
export const VILLAGER_WALK_WAYPOINTS: ReadonlyArray<[number, number]> = [
  [0.0, -1.6], // In front of Academy stairs
  [0.0, 2.8], // Central Plaza
  [-6.8, 2.6], // Toward Workshop
  [-9.2, 4.4], // Workshop entrance lane
  [-5.6, 8.2], // Scholar's Cottage porch
  [-1.2, 4.4], // Back to Central Plaza
  [BRIDGE_CENTER_X - 4.1, 3.2], // West Bridge Approach (dry bank)
  [BRIDGE_CENTER_X, 3.2], // Center of Stone Arch Bridge
  [BRIDGE_CENTER_X + 6.2, 3.2], // East Overlook (dry bank)
  [BRIDGE_CENTER_X, 3.2], // Returning across Bridge
  [BRIDGE_CENTER_X - 4.1, 3.2], // West Bridge Approach
  [1.2, 2.6], // Central Plaza return
];
