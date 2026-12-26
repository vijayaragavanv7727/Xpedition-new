/**
 * XPEDITION World — Deterministic 3D Terrain, Multi-Layer PBR Splat Weights,
 * River Gorge, Seamless Waterfall Cliff, Pathway Mask & Multi-Species Forest Placement
 */

export const WORLD_SIZE = 92;
export const WORLD_HALF = WORLD_SIZE / 2;
export const WATER_LEVEL = 1.15;
export const BRIDGE_CENTER_Z = 3.2;
export const BRIDGE_CENTER_X = Number(
  (13.4 + 2.6 * Math.sin(BRIDGE_CENTER_Z * 0.085 + 0.35) + 0.9 * Math.cos(BRIDGE_CENTER_Z * 0.16)).toFixed(2)
);
export const BRIDGE_HALF_SPAN = 4.35;
export const BRIDGE_HALF_WIDTH = 1.65;

export const WATERFALL_TOP_Z = -17.5;
export const WATERFALL_POOL_Z = -12.2;
export const WATERFALL_CENTER_X = 13.0;
export const WATERFALL_TOP_Y = 8.2;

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

export function riverCenterX(z: number): number {
  return 13.4 + 2.6 * Math.sin(z * 0.085 + 0.35) + 0.9 * Math.cos(z * 0.16);
}

export function riverHalfWidth(z: number): number {
  const poolDist = Math.abs(z - WATERFALL_POOL_Z);
  const poolBoost = 2.75 * (1 - smoothstep(0, 5.0, poolDist));
  return 3.1 + poolBoost + 0.45 * Math.sin(z * 0.14);
}

export function distanceToRiverCenter(x: number, z: number): number {
  return Math.abs(x - riverCenterX(z));
}

/**
 * Sculpted 3D terrain elevation `y` at world `(x, z)`.
 */
export function sampleTerrainHeight(x: number, z: number): number {
  const baseHills =
    1.85 +
    (fbm(x * 0.045 + 11.2, z * 0.045 - 5.4) - 0.45) * 4.5 +
    (fbm(x * 0.11 - 3.1, z * 0.11 + 8.7) - 0.5) * 1.15;

  const radial = Math.hypot(x * 0.94, (z - 1.5) * 0.94);
  const rimRise = smoothstep(23.5, 43.0, radial) * 7.2;

  const cliffNorth = smoothstep(-11.4, -17.6, z);
  const cliffEast = smoothstep(2.5, 9.5, x) * (1 - smoothstep(24.0, 36.0, x));
  const cliffBoost = cliffNorth * cliffEast * 6.55;

  let y = baseHills + rimRise + cliffBoost;

  // Gently sculpted central settlement terrace at y ≈ 2.22 m
  const settlementDist = Math.hypot((x + 3.0) * 0.85, (z - 2.2) * 0.90);
  const plateauMask = 1 - smoothstep(10.8, 19.8, settlementDist);
  y = y * (1 - plateauMask) + 2.22 * plateauMask;

  // Dry eastern bridge overlook plateau
  const eastLandingDist = Math.hypot(x - (BRIDGE_CENTER_X + 6.4), z - BRIDGE_CENTER_Z);
  const eastMask = 1 - smoothstep(2.8, 6.8, eastLandingDist);
  y = y * (1 - eastMask) + 2.18 * eastMask;

  // Carved flowing river gorge & waterfall plunge pool
  const rDist = distanceToRiverCenter(x, z);
  const rHalf = riverHalfWidth(z);
  const southOfCliff = 1 - smoothstep(-12.0, -16.0, z);
  const riverCarveMask = (1 - smoothstep(rHalf * 0.46, rHalf + 2.7, rDist)) * southOfCliff;
  const riverBedY = 0.22 + 0.16 * noise2D(x * 0.25, z * 0.25);
  y = y * (1 - riverCarveMask) + riverBedY * riverCarveMask;

  // Upper stream trough atop the waterfall cliff
  const upperStreamMask =
    (1 - smoothstep(1.3, 3.6, Math.abs(x - WATERFALL_CENTER_X))) *
    smoothstep(-16.0, -18.5, z);
  y -= upperStreamMask * 1.1;

  return Number(y.toFixed(4));
}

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

export const PATHWAY_SEGMENTS: ReadonlyArray<[[number, number], [number, number], number]> = [
  [[0.4, -2.0], [0.0, 3.2], 1.6],
  [[0.0, 3.2], [-10.0, 2.2], 1.45],
  [[0.0, 3.2], [-5.5, 9.6], 1.4],
  [[0.0, 3.2], [BRIDGE_CENTER_X - 3.9, 3.2], 1.55],
  [[BRIDGE_CENTER_X + 3.9, 3.2], [BRIDGE_CENTER_X + 8.0, 3.2], 1.35],
  [[-10.0, 2.2], [-5.5, 9.6], 1.2],
];

export function samplePathwayWeight(x: number, z: number): number {
  const plazaDist = Math.hypot(x - 0.0, z - 3.2);
  let weight = 1 - smoothstep(2.5, 4.0, plazaDist);
  for (const [a, b, halfW] of PATHWAY_SEGMENTS) {
    const d = distToSegment(x, z, a[0], a[1], b[0], b[1]);
    const w = 1 - smoothstep(halfW * 0.6, halfW * 1.28, d);
    if (w > weight) weight = w;
  }
  return weight;
}

export function isInRiverWater(x: number, z: number): boolean {
  if (z < WATERFALL_TOP_Z + 0.5) return false;
  return sampleTerrainHeight(x, z) < WATER_LEVEL + 0.12;
}

export function sampleWalkableHeight(x: number, z: number): number {
  const dx = x - BRIDGE_CENTER_X;
  const dz = z - BRIDGE_CENTER_Z;
  if (Math.abs(dx) <= BRIDGE_HALF_SPAN && Math.abs(dz) <= BRIDGE_HALF_WIDTH) {
    const u = dx / BRIDGE_HALF_SPAN;
    const archRise = 0.92 * (1 - u * u);
    return 1.32 + 0.66 + archRise;
  }
  return sampleTerrainHeight(x, z);
}

/**
 * Computes normalized 4-channel PBR terrain splat weights at `(x, z, y)`:
 *   `[grassWeight, cobbleWeight, soilWeight, rockWeight]` (sums to 1.0).
 * Drives the multi-layer CC0 Poly Haven PBR terrain shader!
 */
export function sampleTerrainSplatWeights(
  x: number,
  z: number,
  y: number
): [number, number, number, number] {
  const hx = sampleTerrainHeight(x + 0.6, z) - sampleTerrainHeight(x - 0.6, z);
  const hz = sampleTerrainHeight(x, z + 0.6) - sampleTerrainHeight(x, z - 0.6);
  const slope = Math.hypot(hx, hz) / 1.2;

  const macroNoise = fbm(x * 0.09 + 4.1, z * 0.09 - 2.7);

  // 1. Cliff / steep rocky granite slopes
  const rockW = smoothstep(0.36, 0.85, slope);

  // 2. Riverbank pebbles / forest humus soil (tight natural bank transition so moss & grass reach the water!)
  const bankSoil = 1 - smoothstep(WATER_LEVEL + 0.04, WATER_LEVEL + 0.62, y);
  const forestFloor = smoothstep(16.0, 31.0, Math.hypot(x + 2, z - 2)) * smoothstep(0.46, 0.80, macroNoise) * 0.48;
  const soilW = Math.min(1, Math.max(bankSoil * 0.88, forestFloor)) * (1 - rockW * 0.72);

  // 3. Medieval cobblestone pathways & central plaza
  const cobbleW = samplePathwayWeight(x, z) * (1 - bankSoil * 0.85) * (1 - rockW);

  // 4. Lush meadow grass fills remaining weight
  const used = Math.min(1, rockW + soilW + cobbleW);
  const grassW = Math.max(0, 1 - used);

  const sum = grassW + cobbleW + soilW + rockW;
  if (sum <= 1e-5) return [1, 0, 0, 0];
  return [grassW / sum, cobbleW / sum, soilW / sum, rockW / sum];
}

/** Subtle macro tint color (kept bright & warm so PBR albedo textures never crush dark). */
export function sampleTerrainColor(x: number, z: number, y: number): [number, number, number] {
  const n = fbm(x * 0.12 + 3.0, z * 0.12 - 7.0);
  const bank = 1 - smoothstep(WATER_LEVEL + 0.05, WATER_LEVEL + 0.85, y);
  const r = 0.88 + n * 0.14 - bank * 0.06;
  const g = 0.92 + n * 0.10 - bank * 0.05;
  const b = 0.84 + n * 0.10 - bank * 0.08;
  return [Math.min(1, r), Math.min(1, g), Math.min(1, b)];
}

export interface InstanceTransform {
  x: number;
  y: number;
  z: number;
  rotY: number;
  scale: number;
}

export const EXCLUSION_ZONES: ReadonlyArray<{ x: number; z: number; r: number }> = [
  { x: 0.0, z: -6.4, r: 7.4 }, // Grand L-Shaped Academy + Cloister + Spire
  { x: -11.6, z: 1.4, r: 6.2 }, // Artisan Guildhall & Forge
  { x: -5.8, z: 10.8, r: 5.4 }, // Storybook L-Wing Cottage
  { x: 0.0, z: 3.2, r: 4.5 }, // Central Cobblestone Plaza
  { x: BRIDGE_CENTER_X, z: BRIDGE_CENTER_Z, r: 5.8 }, // Stone Arch Bridge
  { x: BRIDGE_CENTER_X + 6.4, z: BRIDGE_CENTER_Z, r: 3.8 }, // East Overlook
];

function isInAerialSightlineCorridor(x: number, z: number): boolean {
  // Keeps tall tree crowns out of the south-west aerial camera corridor so the
  // Academy, Guildhall Forge, Cottage, Plaza & Bridge stay 100% unobstructed (Reference 1).
  return z > 10.5 && z < 26.5 && x > -16.8 && x < 5.5;
}

function isClearForVegetation(x: number, z: number, extraRadius = 0, isTallTree = false): boolean {
  if (Math.abs(x) > WORLD_HALF - 3.5 || Math.abs(z) > WORLD_HALF - 3.5) return false;
  if (isTallTree && isInAerialSightlineCorridor(x, z)) return false;
  if (samplePathwayWeight(x, z) > 0.15) return false;
  if (distanceToRiverCenter(x, z) < riverHalfWidth(z) + 1.55 + extraRadius && z > WATERFALL_TOP_Z - 2) {
    return false;
  }
  for (const zone of EXCLUSION_ZONES) {
    if (Math.hypot(x - zone.x, z - zone.z) < zone.r + extraRadius) return false;
  }
  return true;
}

export function generateEnvironmentPlacements(
  seed: number,
  oakCount: number,
  birchCount: number,
  pineCount: number,
  bushCount: number,
  fernCount: number,
  boulderCount: number,
  grassCount: number
): {
  oaks: InstanceTransform[];
  birches: InstanceTransform[];
  pines: InstanceTransform[];
  bushes: InstanceTransform[];
  ferns: InstanceTransform[];
  boulders: InstanceTransform[];
  grass: InstanceTransform[];
} {
  const rng = createSeededRng(seed);
  const oaks: InstanceTransform[] = [];
  const birches: InstanceTransform[] = [];
  const pines: InstanceTransform[] = [];
  const bushes: InstanceTransform[] = [];
  const ferns: InstanceTransform[] = [];
  const boulders: InstanceTransform[] = [];
  const grass: InstanceTransform[] = [];

  const allTrees: InstanceTransform[] = [];

  // 1. Broadleaf Oaks
  let guard = 0;
  while (oaks.length < oakCount && guard < oakCount * 22) {
    guard++;
    const x = (rng() * 2 - 1) * (WORLD_HALF - 4.5);
    const z = (rng() * 2 - 1) * (WORLD_HALF - 4.5);
    if (!isClearForVegetation(x, z, 1.0, true)) continue;
    const y = sampleTerrainHeight(x, z);
    if (y < WATER_LEVEL + 0.55 || y > 8.8) continue;
    if (allTrees.some((o) => Math.hypot(o.x - x, o.z - z) < 3.6)) continue;
    const inst = { x, y: y - 0.12, z, rotY: rng() * Math.PI * 2, scale: 0.85 + rng() * 0.45 };
    oaks.push(inst);
    allTrees.push(inst);
  }

  // 2. Woodland Birches (natural green species variation!)
  guard = 0;
  while (birches.length < birchCount && guard < birchCount * 22) {
    guard++;
    const x = (rng() * 2 - 1) * (WORLD_HALF - 5.0);
    const z = (rng() * 2 - 1) * (WORLD_HALF - 5.0);
    if (!isClearForVegetation(x, z, 0.8, true)) continue;
    const y = sampleTerrainHeight(x, z);
    if (y < WATER_LEVEL + 0.55 || y > 8.2) continue;
    if (allTrees.some((o) => Math.hypot(o.x - x, o.z - z) < 3.1)) continue;
    const inst = { x, y: y - 0.12, z, rotY: rng() * Math.PI * 2, scale: 0.82 + rng() * 0.42 };
    birches.push(inst);
    allTrees.push(inst);
  }

  // 3. Tall Alpine Conifer Pines
  guard = 0;
  while (pines.length < pineCount && guard < pineCount * 22) {
    guard++;
    const x = (rng() * 2 - 1) * (WORLD_HALF - 4.0);
    const z = (rng() * 2 - 1) * (WORLD_HALF - 4.0);
    if (!isClearForVegetation(x, z, 0.7, true)) continue;
    const y = sampleTerrainHeight(x, z);
    if (y < WATER_LEVEL + 0.65) continue;
    const radial = Math.hypot(x + 2, z - 2);
    if (radial < 15.0 && rng() < 0.72) continue;
    if (allTrees.some((o) => Math.hypot(o.x - x, o.z - z) < 3.0)) continue;
    const inst = { x, y: y - 0.14, z, rotY: rng() * Math.PI * 2, scale: 0.85 + rng() * 0.52 };
    pines.push(inst);
    allTrees.push(inst);
  }

  // 4. Flowering Woodland Bushes (dedicated lush riverbank & plunge-pool vegetation + village edges)
  const riverbankBushes: Array<[number, number, number]> = [
    [18.8, -8.5, 1.12],
    [19.6, -5.8, 1.05],
    [19.2, -3.2, 0.96],
    [18.9, -0.4, 1.08],
    [20.2, 6.4, 1.15],
    [19.4, 9.6, 1.02],
    [9.4, -7.8, 1.04],
    [9.6, -4.6, 0.92],
    [10.2, -1.6, 0.98],
    [10.8, 7.6, 1.06],
    [9.8, 11.4, 1.00],
  ];
  for (const [bx, bz, bs] of riverbankBushes) {
    if (bushes.length < bushCount) {
      const by = sampleTerrainHeight(bx, bz);
      if (by >= WATER_LEVEL + 0.12) {
        bushes.push({ x: bx, y: by - 0.08, z: bz, rotY: rng() * Math.PI * 2, scale: bs });
      }
    }
  }
  guard = 0;
  while (bushes.length < bushCount && guard < bushCount * 12) {
    guard++;
    const x = (rng() * 2 - 1) * (WORLD_HALF - 6.0);
    const z = (rng() * 2 - 1) * (WORLD_HALF - 6.0);
    if (!isClearForVegetation(x, z, -0.3)) continue;
    const y = sampleTerrainHeight(x, z);
    if (y < WATER_LEVEL + 0.35 || y > 7.8) continue;
    if (bushes.some((b) => Math.hypot(b.x - x, b.z - z) < 1.5)) continue;
    bushes.push({ x, y: y - 0.08, z, rotY: rng() * Math.PI * 2, scale: 0.72 + rng() * 0.58 });
  }

  // 5. Arching Forest Ferns (lush riverbank & waterfall shore framing + woodland understory)
  for (let iz = -13; iz <= 15; iz += 2) {
    if (ferns.length >= Math.min(fernCount, 28)) break;
    const rcx = riverCenterX(iz);
    const rhw = riverHalfWidth(iz);
    for (const side of [-1, 1]) {
      if (ferns.length >= fernCount) break;
      const fx = rcx + side * (rhw + 1.05 + rng() * 1.4);
      const fz = iz + (rng() - 0.5) * 1.1;
      if (samplePathwayWeight(fx, fz) > 0.14) continue;
      if (Math.abs(fz - BRIDGE_CENTER_Z) < 2.2) continue;
      const fy = sampleTerrainHeight(fx, fz);
      if (fy >= WATER_LEVEL + 0.08 && fy <= 5.5) {
        ferns.push({ x: fx, y: fy - 0.05, z: fz, rotY: rng() * Math.PI * 2, scale: 0.85 + rng() * 0.65 });
      }
    }
  }
  guard = 0;
  while (ferns.length < fernCount && guard < fernCount * 12) {
    guard++;
    const x = (rng() * 2 - 1) * (WORLD_HALF - 6.5);
    const z = (rng() * 2 - 1) * (WORLD_HALF - 6.5);
    if (samplePathwayWeight(x, z) > 0.16) continue;
    if (EXCLUSION_ZONES.some((e) => Math.hypot(x - e.x, z - e.z) < e.r - 1.0)) continue;
    const y = sampleTerrainHeight(x, z);
    if (y < WATER_LEVEL + 0.22 || y > 7.5) continue;
    ferns.push({ x, y: y - 0.05, z, rotY: rng() * Math.PI * 2, scale: 0.65 + rng() * 0.65 });
  }

  // 6. Smooth Stratified Granite Boulders (framing waterfall cliff lip, plunge pool & riverbanks)
  const landmarkBoulders: Array<[number, number, number]> = [
    [9.4, -15.8, 1.55],
    [16.6, -15.6, 1.65],
    [10.2, -17.5, 1.35],
    [15.9, -17.4, 1.40],
    [9.9, -11.4, 1.18],
    [16.3, -11.2, 1.25],
    [10.1, -6.0, 0.92],
    [18.0, -4.4, 1.02],
    [11.2, 9.6, 0.95],
    [19.1, 8.8, 1.08],
  ];
  for (const [bx, bz, bs] of landmarkBoulders) {
    if (boulders.length < boulderCount) {
      boulders.push({ x: bx, y: sampleTerrainHeight(bx, bz) - 0.28, z: bz, rotY: rng() * Math.PI * 2, scale: bs });
    }
  }
  guard = 0;
  while (boulders.length < boulderCount && guard < boulderCount * 12) {
    guard++;
    const x = (rng() * 2 - 1) * (WORLD_HALF - 5.5);
    const z = (rng() * 2 - 1) * (WORLD_HALF - 5.5);
    if (samplePathwayWeight(x, z) > 0.2) continue;
    if (EXCLUSION_ZONES.some((e) => Math.hypot(x - e.x, z - e.z) < e.r - 0.4)) continue;
    const y = sampleTerrainHeight(x, z);
    if (y < WATER_LEVEL - 0.12) continue;
    boulders.push({ x, y: y - 0.2, z, rotY: rng() * Math.PI * 2, scale: 0.55 + rng() * 0.72 });
  }

  // 7. Meadow Grass & Wildflower Tufts
  guard = 0;
  while (grass.length < grassCount && guard < grassCount * 8) {
    guard++;
    const x = (rng() * 2 - 1) * (WORLD_HALF - 8);
    const z = (rng() * 2 - 1) * (WORLD_HALF - 8);
    if (samplePathwayWeight(x, z) > 0.16) continue;
    const y = sampleTerrainHeight(x, z);
    if (y < WATER_LEVEL + 0.42 || y > 5.8) continue;
    if (EXCLUSION_ZONES.some((e) => Math.hypot(x - e.x, z - e.z) < e.r - 1.3)) continue;
    grass.push({ x, y: y - 0.03, z, rotY: rng() * Math.PI * 2, scale: 0.72 + rng() * 0.72 });
  }

  return { oaks, birches, pines, bushes, ferns, boulders, grass };
}

export const VILLAGER_WALK_WAYPOINTS: ReadonlyArray<[number, number]> = [
  [0.4, -1.4],
  [0.0, 2.8],
  [-6.8, 2.6],
  [-9.2, 4.4],
  [-5.6, 8.2],
  [-1.2, 4.4],
  [BRIDGE_CENTER_X - 4.2, 3.2],
  [BRIDGE_CENTER_X, 3.2],
  [BRIDGE_CENTER_X + 6.2, 3.2],
  [BRIDGE_CENTER_X, 3.2],
  [BRIDGE_CENTER_X - 4.2, 3.2],
  [1.2, 2.6],
];
