/**
 * XPEDITION World — Stage 4A.9 Complete 100-Level, 10-Chapter & Post-100 Prestige Progression
 *
 * Configurable XP formula:
 *   XP required to advance from level L to L+1 = 200 + 25 * (L - 1)   for L in 1..99
 *
 * Cumulative XP from Level 1 -> Level 100:
 *   sum_{L=1}^{99} (200 + 25*(L-1)) = 99*200 + 25*(99*98/2) = 19,800 + 121,275 = 141,075 XP
 *
 * Post-Level-100 Prestige:
 *   Scholar -> Innovator -> Visionary -> Pioneer -> Legend (retains all mastery, buildings & achievements).
 */

import { KINGDOM_BUILDINGS, type KingdomRegionId } from './buildings';

export const MAX_MAIN_LEVEL = 100;
export const XP_FORMULA_BASE = 200;
export const XP_FORMULA_STEP = 25;
export const EXPECTED_LEVEL_100_CUMULATIVE_XP = 141_075;

export interface KingdomChapterSpec {
  chapter: number; // 1..10
  minLevel: number;
  maxLevel: number;
  theme: string;
  regionUnlocked: KingdomRegionId;
  summary: string;
}

export const KINGDOM_CHAPTERS: readonly KingdomChapterSpec[] = [
  { chapter: 1, minLevel: 1, maxLevel: 10, theme: 'Awakening', regionUnlocked: 'founding_clearing', summary: 'Founder camp, cottages, first academy, workshop, and stone bridge.' },
  { chapter: 2, minLevel: 11, maxLevel: 20, theme: 'Settlement', regionUnlocked: 'west_meadows', summary: 'Town hall, farming terraces, granary, and expanded village living.' },
  { chapter: 3, minLevel: 21, maxLevel: 30, theme: 'Scholars', regionUnlocked: 'north_ridge', summary: 'Rotunda library, training arena, and scholarly institutions.' },
  { chapter: 4, minLevel: 31, maxLevel: 40, theme: 'Stronghold', regionUnlocked: 'north_ridge', summary: 'Highland watchtower, fortified gatehouse, stone walls, and discipline.' },
  { chapter: 5, minLevel: 41, maxLevel: 50, theme: 'Prosperity', regionUnlocked: 'east_highlands', summary: 'Grand marketplace, civic trade, and eastern highlands territory.' },
  { chapter: 6, minLevel: 51, maxLevel: 60, theme: 'Discovery', regionUnlocked: 'east_highlands', summary: 'Research laboratory, royal observatory, and sapphire Crystal Spire.' },
  { chapter: 7, minLevel: 61, maxLevel: 70, theme: 'Kingdom', regionUnlocked: 'royal_citadel', summary: 'Royal Castle of Knowledge and colonnaded Royal Council Hall.' },
  { chapter: 8, minLevel: 71, maxLevel: 80, theme: 'Lost Territories', regionUnlocked: 'lost_territories', summary: 'Outer forest frontiers, highland ridges, and Ancient Lore Ruins.' },
  { chapter: 9, minLevel: 81, maxLevel: 90, theme: 'Golden Age', regionUnlocked: 'royal_citadel', summary: 'Grand Imperial Academy, Monument of Eternal Knowledge, and Tier 4 upgrades.' },
  { chapter: 10, minLevel: 91, maxLevel: 100, theme: 'Eternal Kingdom', regionUnlocked: 'royal_citadel', summary: 'Complete 21-family kingdom, Grand Reward Vault, and Level 100 Sovereign Crown.' },
];

export type PrestigeRankName = 'None' | 'Scholar' | 'Innovator' | 'Visionary' | 'Pioneer' | 'Legend';

export interface PrestigeRankSpec {
  rank: PrestigeRankName;
  extraXpThreshold: number; // XP earned ABOVE 141,075
  badgeColor: string;
}

export const PRESTIGE_RANKS: readonly PrestigeRankSpec[] = [
  { rank: 'Scholar', extraXpThreshold: 0, badgeColor: '#38bdf8' },
  { rank: 'Innovator', extraXpThreshold: 15_000, badgeColor: '#34d399' },
  { rank: 'Visionary', extraXpThreshold: 35_000, badgeColor: '#a78bfa' },
  { rank: 'Pioneer', extraXpThreshold: 65_000, badgeColor: '#fbbf24' },
  { rank: 'Legend', extraXpThreshold: 100_000, badgeColor: '#f43f5e' },
];

/** XP required to advance from level L to L+1 (L in 1..99) */
export function xpRequiredForNextLevel(level: number): number {
  const clamped = Math.max(1, Math.min(MAX_MAIN_LEVEL - 1, Math.floor(level)));
  return XP_FORMULA_BASE + XP_FORMULA_STEP * (clamped - 1);
}

/** Cumulative XP required to REACH `targetLevel` starting from Level 1 (0 XP at Level 1) */
export function cumulativeXpForLevel(targetLevel: number): number {
  const L = Math.max(1, Math.min(MAX_MAIN_LEVEL, Math.floor(targetLevel)));
  let total = 0;
  for (let i = 1; i < L; i++) {
    total += xpRequiredForNextLevel(i);
  }
  return total;
}

export interface PlayerLevelSnapshot {
  totalXp: number;
  level: number; // 1..100
  chapter: KingdomChapterSpec;
  xpIntoCurrentLevel: number;
  xpForNextLevel: number;
  progressPercent: number; // 0..100
  isMaxMainLevel: boolean;
  prestigeRank: PrestigeRankName;
  prestigeXp: number;
  unlockedRegions: KingdomRegionId[];
}

export function resolvePlayerLevelFromXp(totalXp: number): PlayerLevelSnapshot {
  const safeXp = Math.max(0, Math.floor(Number.isFinite(totalXp) ? totalXp : 0));

  let level = 1;
  let remaining = safeXp;
  while (level < MAX_MAIN_LEVEL) {
    const req = xpRequiredForNextLevel(level);
    if (remaining < req) break;
    remaining -= req;
    level += 1;
  }

  const chapter =
    KINGDOM_CHAPTERS.find((c) => level >= c.minLevel && level <= c.maxLevel) ??
    KINGDOM_CHAPTERS[KINGDOM_CHAPTERS.length - 1];

  const isMaxMainLevel = level >= MAX_MAIN_LEVEL;
  const xpForNextLevel = isMaxMainLevel ? 0 : xpRequiredForNextLevel(level);
  const progressPercent = isMaxMainLevel
    ? 100
    : Math.min(100, Math.round((remaining / Math.max(1, xpForNextLevel)) * 100));

  let prestigeRank: PrestigeRankName = 'None';
  const prestigeXp = isMaxMainLevel ? remaining : 0;
  if (isMaxMainLevel) {
    for (const p of PRESTIGE_RANKS) {
      if (prestigeXp >= p.extraXpThreshold) {
        prestigeRank = p.rank;
      }
    }
  }

  const unlockedRegions = Array.from(
    new Set(KINGDOM_CHAPTERS.filter((c) => c.chapter <= chapter.chapter).map((c) => c.regionUnlocked))
  );

  return {
    totalXp: safeXp,
    level,
    chapter,
    xpIntoCurrentLevel: isMaxMainLevel ? 0 : remaining,
    xpForNextLevel,
    progressPercent,
    isMaxMainLevel,
    prestigeRank,
    prestigeXp,
    unlockedRegions,
  };
}

export interface LevelProgressionOutcome {
  level: number;
  chapter: number;
  chapterTheme: string;
  cumulativeXpRequired: number;
  unlockedBuildingIds: string[];
  bonusCoins: number;
  bonusCrystals: number;
  outcomeSummary: string;
}

/** Every single level 1..100 has a concrete, non-empty progression outcome */
export function getLevelOutcome(level: number): LevelProgressionOutcome {
  const L = Math.max(1, Math.min(MAX_MAIN_LEVEL, Math.floor(level)));
  const chap =
    KINGDOM_CHAPTERS.find((c) => L >= c.minLevel && L <= c.maxLevel) ?? KINGDOM_CHAPTERS[0];
  const unlockedBuildingIds = KINGDOM_BUILDINGS.filter((b) => b.unlockLevel === L).map((b) => b.id);
  const isChapterStart = L === chap.minLevel;
  const isChapterEnd = L === chap.maxLevel;

  const bonusCoins = 20 + Math.floor(L / 2) * 5 + (isChapterEnd ? 100 : 0);
  const bonusCrystals = isChapterEnd ? 2 : L % 5 === 0 ? 1 : 0;

  let outcomeSummary: string;
  if (unlockedBuildingIds.length > 0) {
    const names = KINGDOM_BUILDINGS.filter((b) => unlockedBuildingIds.includes(b.id)).map((b) => b.name);
    outcomeSummary = `Unlocks ${names.join(', ')} + ${bonusCoins} coins${bonusCrystals > 0 ? ` & ${bonusCrystals} crystal(s)` : ''}.`;
  } else if (isChapterEnd) {
    outcomeSummary = `Completes Chapter ${chap.chapter} (${chap.theme}) + ${bonusCoins} coins & ${bonusCrystals} Knowledge Crystals.`;
  } else if (isChapterStart) {
    outcomeSummary = `Opens Chapter ${chap.chapter}: ${chap.theme} + ${bonusCoins} coins.`;
  } else if (bonusCrystals > 0) {
    outcomeSummary = `Academic Milestone: +${bonusCoins} coins & +${bonusCrystals} Knowledge Crystal.`;
  } else {
    outcomeSummary = `Kingdom Growth: +${bonusCoins} coins & expanded upgrade capacity.`;
  }

  return {
    level: L,
    chapter: chap.chapter,
    chapterTheme: chap.theme,
    cumulativeXpRequired: cumulativeXpForLevel(L),
    unlockedBuildingIds,
    bonusCoins,
    bonusCrystals,
    outcomeSummary,
  };
}
