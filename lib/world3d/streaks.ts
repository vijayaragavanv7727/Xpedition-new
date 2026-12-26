/**
 * XPEDITION World — Stage 4A.8 Trusted Server-Timestamp Streaks, Freezes & Achievements
 *
 * Security & Educational Integrity:
 *   - Requires a qualifying verified learning activity (login alone NEVER counts).
 *   - Uses trusted server UTC timestamp + validated IANA timezone (ignores device clock).
 *   - Prevents duplicate-day double-counting.
 *   - Supports automatic Streak Freezes when 1 day is missed.
 *   - Missing a day NEVER erases previously earned mastery, buildings, or resources.
 *   - All 7 streak milestones are configurable and claimable at most once.
 */

import type { PlayerActivityCounters } from './rewards';

export interface StreakState {
  currentStreak: number;
  longestStreak: number;
  lastQualifyingDate: string | null; // YYYY-MM-DD in user's validated timezone
  freezesAvailable: number;
  freezesUsed: number;
  timezone: string;
  claimedMilestones: number[]; // milestone days already claimed
}

export interface StreakMilestoneConfig {
  days: number;
  rewardCoins: number;
  rewardCrystals: number;
  grantFreeze: number;
  specialReward: string;
}

export const STREAK_MILESTONES: readonly StreakMilestoneConfig[] = [
  { days: 3, rewardCoins: 50, rewardCrystals: 0, grantFreeze: 0, specialReward: '3-Day Spark Bonus' },
  { days: 7, rewardCoins: 150, rewardCrystals: 0, grantFreeze: 0, specialReward: 'Weekly Dedication Bonus' },
  { days: 14, rewardCoins: 0, rewardCrystals: 0, grantFreeze: 1, specialReward: '+1 Streak Freeze Shield' },
  { days: 30, rewardCoins: 200, rewardCrystals: 1, grantFreeze: 0, specialReward: '30-Day Laurel Monument Decoration' },
  { days: 60, rewardCoins: 300, rewardCrystals: 2, grantFreeze: 0, specialReward: 'Rare Scholar Dedication Achievement' },
  { days: 100, rewardCoins: 500, rewardCrystals: 5, grantFreeze: 1, specialReward: 'Legendary Centurion Achievement' },
  { days: 365, rewardCoins: 1000, rewardCrystals: 15, grantFreeze: 2, specialReward: 'Annual Learning Trophy' },
];

export function validateTimezone(tz?: string | null): string {
  if (!tz || typeof tz !== 'string') return 'UTC';
  try {
    Intl.DateTimeFormat('en-US', { timeZone: tz }).format(new Date());
    return tz;
  } catch {
    return 'UTC';
  }
}

/** Converts a trusted server UTC timestamp to YYYY-MM-DD in the user's validated IANA timezone */
export function getLocalDateString(serverUtcIso: string, timezone: string): string {
  const validTz = validateTimezone(timezone);
  const date = new Date(serverUtcIso);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid server UTC timestamp: ${serverUtcIso}`);
  }
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: validTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

/** Calendar day difference between two YYYY-MM-DD strings (b - a) */
export function diffCalendarDays(dateA: string, dateB: string): number {
  const a = Date.UTC(Number(dateA.slice(0, 4)), Number(dateA.slice(5, 7)) - 1, Number(dateA.slice(8, 10)));
  const b = Date.UTC(Number(dateB.slice(0, 4)), Number(dateB.slice(5, 7)) - 1, Number(dateB.slice(8, 10)));
  return Math.round((b - a) / 86_400_000);
}

export interface StreakUpdateResult {
  nextState: StreakState;
  status: 'incremented' | 'same_day_duplicate' | 'frozen_and_continued' | 'reset_new_streak' | 'rejected_non_qualifying' | 'rejected_clock_backwards';
  newlyUnlockedMilestones: StreakMilestoneConfig[];
  coinsAwarded: number;
  crystalsAwarded: number;
  freezesGranted: number;
}

export function applyQualifyingStreakActivity(
  state: StreakState,
  serverUtcIso: string,
  qualifyingVerifiedLearning: boolean
): StreakUpdateResult {
  if (!qualifyingVerifiedLearning) {
    return {
      nextState: { ...state, claimedMilestones: [...state.claimedMilestones] },
      status: 'rejected_non_qualifying',
      newlyUnlockedMilestones: [],
      coinsAwarded: 0,
      crystalsAwarded: 0,
      freezesGranted: 0,
    };
  }

  const tz = validateTimezone(state.timezone);
  const today = getLocalDateString(serverUtcIso, tz);

  let currentStreak = state.currentStreak;
  let freezesAvailable = state.freezesAvailable;
  let freezesUsed = state.freezesUsed;
  let status: StreakUpdateResult['status'] = 'incremented';

  if (!state.lastQualifyingDate) {
    currentStreak = 1;
    status = 'incremented';
  } else {
    const gap = diffCalendarDays(state.lastQualifyingDate, today);
    if (gap < 0) {
      // Backwards timestamp (prevents replay / time manipulation)
      return {
        nextState: { ...state, claimedMilestones: [...state.claimedMilestones] },
        status: 'rejected_clock_backwards',
        newlyUnlockedMilestones: [],
        coinsAwarded: 0,
        crystalsAwarded: 0,
        freezesGranted: 0,
      };
    }
    if (gap === 0) {
      return {
        nextState: { ...state, claimedMilestones: [...state.claimedMilestones] },
        status: 'same_day_duplicate',
        newlyUnlockedMilestones: [],
        coinsAwarded: 0,
        crystalsAwarded: 0,
        freezesGranted: 0,
      };
    }
    if (gap === 1) {
      currentStreak += 1;
      status = 'incremented';
    } else if (gap === 2 && freezesAvailable > 0) {
      // One missed day absorbed automatically by Streak Freeze
      freezesAvailable -= 1;
      freezesUsed += 1;
      currentStreak += 1;
      status = 'frozen_and_continued';
    } else {
      // Missed >1 day without freeze -> streak resets cleanly to 1; NEVER erases mastery/buildings/resources
      currentStreak = 1;
      status = 'reset_new_streak';
    }
  }

  const longestStreak = Math.max(state.longestStreak, currentStreak);
  const claimedSet = new Set(state.claimedMilestones);
  const newlyUnlockedMilestones: StreakMilestoneConfig[] = [];
  let coinsAwarded = 0;
  let crystalsAwarded = 0;
  let freezesGranted = 0;

  for (const m of STREAK_MILESTONES) {
    if (currentStreak >= m.days && !claimedSet.has(m.days)) {
      claimedSet.add(m.days);
      newlyUnlockedMilestones.push(m);
      coinsAwarded += m.rewardCoins;
      crystalsAwarded += m.rewardCrystals;
      freezesGranted += m.grantFreeze;
    }
  }

  freezesAvailable += freezesGranted;

  return {
    nextState: {
      currentStreak,
      longestStreak,
      lastQualifyingDate: today,
      freezesAvailable,
      freezesUsed,
      timezone: tz,
      claimedMilestones: Array.from(claimedSet).sort((a, b) => a - b),
    },
    status,
    newlyUnlockedMilestones,
    coinsAwarded,
    crystalsAwarded,
    freezesGranted,
  };
}

// =============================================================================
// VERIFIED ACHIEVEMENTS (12 achievements across all 10 required categories)
// =============================================================================

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  rarity: 'common' | 'uncommon' | 'rare' | 'legendary';
  rewardCoins: number;
  rewardCrystals: number;
  check: (ctx: AchievementEvalContext) => boolean;
}

export interface AchievementEvalContext {
  counters: PlayerActivityCounters;
  level: number;
  chapter: number;
  longestStreak: number;
}

export const WORLD_ACHIEVEMENTS: readonly AchievementDefinition[] = [
  {
    id: 'first-lesson',
    title: 'First Steps of Discovery',
    description: 'Complete your first qualified lesson.',
    rarity: 'common',
    rewardCoins: 25,
    rewardCrystals: 0,
    check: (c) => c.counters.lessons_completed >= 1,
  },
  {
    id: 'first-assessment',
    title: 'Tested and True',
    description: 'Pass your first verified concept assessment.',
    rarity: 'common',
    rewardCoins: 35,
    rewardCrystals: 0,
    check: (c) => c.counters.assessments_passed >= 1,
  },
  {
    id: 'first-mastery',
    title: 'Spark of Mastery',
    description: 'Demonstrate verified mastery on your first concept.',
    rarity: 'uncommon',
    rewardCoins: 50,
    rewardCrystals: 1,
    check: (c) => c.counters.concepts_mastered >= 1,
  },
  {
    id: 'subject-explorer',
    title: 'Renaissance Explorer',
    description: 'Complete verified learning across at least 3 distinct subjects.',
    rarity: 'uncommon',
    rewardCoins: 75,
    rewardCrystals: 1,
    check: (c) => c.counters.distinct_subjects >= 3,
  },
  {
    id: 'consistent-revision',
    title: 'Keeper of Memory',
    description: 'Complete 5 scheduled spaced-repetition reviews.',
    rarity: 'uncommon',
    rewardCoins: 60,
    rewardCrystals: 1,
    check: (c) => c.counters.reviews_completed >= 5,
  },
  {
    id: 'misconception-slayer',
    title: 'Clarity Restored',
    description: 'Resolve 3 diagnosed misconceptions through verified practice.',
    rarity: 'uncommon',
    rewardCoins: 75,
    rewardCrystals: 1,
    check: (c) => c.counters.misconceptions_resolved >= 3,
  },
  {
    id: 'kingdom-architect',
    title: 'Kingdom Architect',
    description: 'Upgrade 3 buildings in your 3D Kingdom.',
    rarity: 'uncommon',
    rewardCoins: 100,
    rewardCrystals: 1,
    check: (c) => c.counters.buildings_upgraded >= 3,
  },
  {
    id: 'chapter-conqueror',
    title: 'Frontier Pathfinder',
    description: 'Complete your first Kingdom Chapter Challenge.',
    rarity: 'rare',
    rewardCoins: 150,
    rewardCrystals: 2,
    check: (c) => c.counters.chapter_challenges >= 1 || c.chapter >= 2,
  },
  {
    id: 'streak-7',
    title: 'Seven-Day Scholar',
    description: 'Maintain a 7-day verified learning streak.',
    rarity: 'uncommon',
    rewardCoins: 100,
    rewardCrystals: 1,
    check: (c) => c.longestStreak >= 7,
  },
  {
    id: 'streak-60',
    title: 'Beacon of Consistency',
    description: 'Achieve a 60-day verified learning streak.',
    rarity: 'rare',
    rewardCoins: 300,
    rewardCrystals: 3,
    check: (c) => c.longestStreak >= 60,
  },
  {
    id: 'streak-100',
    title: 'Centurion of Knowledge',
    description: 'Achieve a 100-day verified learning streak.',
    rarity: 'legendary',
    rewardCoins: 500,
    rewardCrystals: 5,
    check: (c) => c.longestStreak >= 100,
  },
  {
    id: 'eternal-level-100',
    title: 'Sovereign of the Eternal Kingdom',
    description: 'Reach Level 100 across all 10 Kingdom Chapters.',
    rarity: 'legendary',
    rewardCoins: 1000,
    rewardCrystals: 10,
    check: (c) => c.level >= 100,
  },
];

export function evaluateUnlockedAchievements(
  ctx: AchievementEvalContext,
  alreadyClaimed: ReadonlySet<string>
): { unlocked: AchievementDefinition[]; newlyEarned: AchievementDefinition[] } {
  const unlocked = WORLD_ACHIEVEMENTS.filter((a) => a.check(ctx));
  const newlyEarned = unlocked.filter((a) => !alreadyClaimed.has(a.id));
  return { unlocked, newlyEarned };
}
