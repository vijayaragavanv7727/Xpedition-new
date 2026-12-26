/**
 * XPEDITION World — Stage 4A.5 Living World, Multi-Role Villagers & Environmental Animations
 *
 * Pure deterministic navigation, role assignment, activity scheduling, and obstacle
 * avoidance for villagers & forest wildlife (zero walking through buildings or water).
 */

import {
  BRIDGE_CENTER_X,
  BRIDGE_CENTER_Z,
  isInRiverWater,
  sampleWalkableHeight,
} from './terrain';
import { getUnlockedBuildingsForLevel } from './buildings';

export type VillagerRole =
  | 'scholar'
  | 'teacher'
  | 'artisan'
  | 'farmer'
  | 'builder'
  | 'researcher'
  | 'merchant'
  | 'citizen';

export type VillagerActivity =
  | 'walking'
  | 'working'
  | 'farming'
  | 'reading'
  | 'gathering'
  | 'carrying'
  | 'constructing'
  | 'idle'
  | 'resting'
  | 'celebrating';

export interface VillagerAgentSpec {
  id: string;
  name: string;
  role: VillagerRole;
  tunicColor: string;
  cloakColor: string;
  primaryActivity: VillagerActivity;
  minPlayerLevel: number;
  speed: number;
  waypoints: ReadonlyArray<[number, number]>;
  carriesProp?: 'scroll' | 'crate' | 'sheaf' | 'lantern';
}

export const ALL_VILLAGER_ACTIVITIES: readonly VillagerActivity[] = [
  'walking',
  'working',
  'farming',
  'reading',
  'gathering',
  'carrying',
  'constructing',
  'idle',
  'resting',
  'celebrating',
];

export const VILLAGER_AGENTS: readonly VillagerAgentSpec[] = [
  {
    id: 'villager-aria',
    name: 'Aria the Scholar',
    role: 'scholar',
    tunicColor: '#2252a8',
    cloakColor: '#1b3158',
    primaryActivity: 'reading',
    minPlayerLevel: 1,
    speed: 1.42,
    carriesProp: 'scroll',
    waypoints: [
      [0.4, -1.2],
      [0.0, 2.8],
      [BRIDGE_CENTER_X - 4.2, 3.2],
      [BRIDGE_CENTER_X, BRIDGE_CENTER_Z],
      [BRIDGE_CENTER_X + 5.6, 3.2],
      [BRIDGE_CENTER_X, BRIDGE_CENTER_Z],
      [BRIDGE_CENTER_X - 4.2, 3.2],
      [0.8, 2.4],
    ],
  },
  {
    id: 'villager-bram',
    name: 'Bram the Artisan',
    role: 'artisan',
    tunicColor: '#8b4a1f',
    cloakColor: '#4e2e16',
    primaryActivity: 'working',
    minPlayerLevel: 1,
    speed: 1.28,
    carriesProp: 'crate',
    waypoints: [
      [-6.8, 2.4],
      [-5.2, 5.2],
      [-0.6, 3.6],
      [-4.2, 1.8],
      [-6.8, 2.4],
    ],
  },
  {
    id: 'villager-mira',
    name: 'Mira the Builder',
    role: 'builder',
    tunicColor: '#365878',
    cloakColor: '#7a5a18',
    primaryActivity: 'constructing',
    minPlayerLevel: 1,
    speed: 1.32,
    carriesProp: 'crate',
    waypoints: [
      [2.8, 4.6],
      [4.5, 7.2],
      [0.6, 5.6],
      [-2.2, 6.8],
      [-0.4, 3.8],
    ],
  },
  {
    id: 'villager-rowan',
    name: 'Rowan the Farmer',
    role: 'farmer',
    tunicColor: '#2d6628',
    cloakColor: '#5c4724',
    primaryActivity: 'farming',
    minPlayerLevel: 10,
    speed: 1.18,
    carriesProp: 'sheaf',
    waypoints: [
      [-15.2, 4.2],
      [-17.2, 7.8],
      [-12.8, 8.6],
      [-10.2, 5.8],
      [-15.2, 4.2],
    ],
  },
  {
    id: 'villager-elena',
    name: 'Elena the Citizen',
    role: 'citizen',
    tunicColor: '#1f6a73',
    cloakColor: '#273a5e',
    primaryActivity: 'gathering',
    minPlayerLevel: 1,
    speed: 1.22,
    carriesProp: 'lantern',
    waypoints: [
      [-1.4, 3.4],
      [1.8, 3.8],
      [1.2, 6.2],
      [-2.4, 5.6],
      [-1.4, 3.4],
    ],
  },
  {
    id: 'villager-cedric',
    name: 'Professor Alden',
    role: 'teacher',
    tunicColor: '#2d3a8c',
    cloakColor: '#8f691b',
    primaryActivity: 'reading',
    minPlayerLevel: 15,
    speed: 1.24,
    carriesProp: 'scroll',
    waypoints: [
      [-6.5, -13.2],
      [-4.2, -11.4],
      [-1.5, -12.6],
      [-5.8, -14.8],
    ],
  },
  {
    id: 'villager-lyra',
    name: 'Dr. Lyra the Researcher',
    role: 'researcher',
    tunicColor: '#1a6696',
    cloakColor: '#1e3a5f',
    primaryActivity: 'carrying',
    minPlayerLevel: 40,
    speed: 1.32,
    carriesProp: 'scroll',
    waypoints: [
      [19.5, 2.6],
      [21.2, -1.8],
      [22.4, 2.2],
      [19.8, 5.4],
    ],
  },
  {
    id: 'villager-toby',
    name: 'Toby the Merchant',
    role: 'merchant',
    tunicColor: '#7a283b',
    cloakColor: '#8c6820',
    primaryActivity: 'gathering',
    minPlayerLevel: 40,
    speed: 1.26,
    carriesProp: 'crate',
    waypoints: [
      [27.5, 9.2],
      [29.2, 8.6],
      [28.4, 6.4],
      [29.0, 10.6],
    ],
  },
];

export interface VillagerSampleState {
  x: number;
  y: number;
  z: number;
  rotY: number;
  activity: VillagerActivity;
  isMoving: boolean;
}

/**
 * Computes deterministic, obstacle-safe villager position & live activity state
 * at elapsed time `t` seconds. Pauses gracefully at waypoints for idle/reading/working/resting.
 */
export function sampleVillagerPose(
  agent: VillagerAgentSpec,
  elapsedSec: number,
  celebrating: boolean,
  isNight: boolean
): VillagerSampleState {
  const pts = agent.waypoints;
  if (pts.length < 2) {
    const [x, z] = pts[0] ?? [0, 3];
    return {
      x,
      y: sampleWalkableHeight(x, z),
      z,
      rotY: 0,
      activity: celebrating ? 'celebrating' : isNight ? 'resting' : 'idle',
      isMoving: false,
    };
  }

  // Build segment timings (walk + brief purposeful dwell at each station)
  const dwellSec = isNight ? 5.5 : 2.6;
  const segLengths: number[] = [];
  let totalCycle = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const walkSec = Math.max(0.5, d / agent.speed);
    segLengths.push(walkSec);
    totalCycle += walkSec + dwellSec;
  }

  let t = ((elapsedSec % totalCycle) + totalCycle) % totalCycle;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const walkSec = segLengths[i];

    if (t < walkSec) {
      const frac = t / walkSec;
      const x = a[0] + (b[0] - a[0]) * frac;
      const z = a[1] + (b[1] - a[1]) * frac;
      const y = sampleWalkableHeight(x, z);
      const rotY = Math.atan2(b[0] - a[0], b[1] - a[1]);
      return {
        x,
        y,
        z,
        rotY,
        activity: celebrating ? 'celebrating' : agent.carriesProp ? 'carrying' : 'walking',
        isMoving: !celebrating,
      };
    }
    t -= walkSec;
    if (t < dwellSec) {
      const x = b[0];
      const z = b[1];
      const y = sampleWalkableHeight(x, z);
      const rotY = Math.atan2(b[0] - a[0], b[1] - a[1]);
      const act: VillagerActivity = celebrating
        ? 'celebrating'
        : isNight
          ? 'resting'
          : i % 2 === 0
            ? agent.primaryActivity
            : 'idle';
      return { x, y, z, rotY, activity: act, isMoving: false };
    }
    t -= dwellSec;
  }

  const [x, z] = pts[0];
  return { x, y: sampleWalkableHeight(x, z), z, rotY: 0, activity: 'idle', isMoving: false };
}

/** Validates that no villager waypoint enters river water (except bridge deck) or building cores */
export function auditVillagerRoutes(playerLevel = 100): string[] {
  const issues: string[] = [];
  const buildings = getUnlockedBuildingsForLevel(playerLevel);

  for (const agent of VILLAGER_AGENTS) {
    for (let i = 0; i < agent.waypoints.length; i++) {
      const [x, z] = agent.waypoints[i];
      const onBridge =
        Math.abs(x - BRIDGE_CENTER_X) <= 4.6 && Math.abs(z - BRIDGE_CENTER_Z) <= 1.8;
      if (!onBridge && isInRiverWater(x, z)) {
        issues.push(`${agent.id} waypoint[${i}] (${x},${z}) enters river water`);
      }
      for (const b of buildings) {
        if (b.spansWater) continue;
        const d = Math.hypot(x - b.anchor[0], z - b.anchor[1]);
        if (d < b.footprintRadius * 0.68) {
          issues.push(`${agent.id} waypoint[${i}] (${x},${z}) collides with building ${b.id}`);
        }
      }
    }
  }
  return issues;
}

export function getActiveVillagersForLevel(level: number, maxVillagers: number): VillagerAgentSpec[] {
  return VILLAGER_AGENTS.filter((v) => v.minPlayerLevel <= level).slice(0, maxVillagers);
}
