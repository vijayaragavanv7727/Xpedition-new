/**
 * XPEDITION World — Stage 4A.7 Centralized Learning-Driven Rewards & Mission Engine
 *
 * Core educational loop:
 *   Learn -> Complete verified learning activity -> Earn rewards -> Upgrade kingdom
 *
 * Strict educational integrity:
 *   - Rejects passive activities (login, clicks, idle time, unassessed video views).
 *   - Prevents overlapping reward double-dipping on a single learning event.
 *   - Enforces unique eventId idempotency and server-authoritative calculation.
 *   - Zero real-money purchases, zero pay-to-win, zero loot boxes.
 */

export const REWARD_CONFIG_VERSION = '2026.12.v1';

export type QualifyingActivityType =
  | 'qualified_lesson_completion'
  | 'verified_assessment_completion'
  | 'new_concept_mastery'
  | 'scheduled_review_completion'
  | 'misconception_resolution'
  | 'daily_mission_completion'
  | 'chapter_challenge_completion';

export type NonQualifyingActivityType =
  | 'login'
  | 'button_click'
  | 'app_open'
  | 'video_only'
  | 'unverified_client_claim';

export interface RewardRule {
  activityType: QualifyingActivityType;
  xp: number;
  coins: number;
  crystals: number;
  minVerifiedScore?: number;
  description: string;
}

/** Centralized versioned reward table (no hardcoded UI scatter) */
export const REWARD_TABLE: Readonly<Record<QualifyingActivityType, RewardRule>> = {
  qualified_lesson_completion: {
    activityType: 'qualified_lesson_completion',
    xp: 50,
    coins: 20,
    crystals: 0,
    description: 'Completed a verified lesson with engagement & checkpoint verification.',
  },
  verified_assessment_completion: {
    activityType: 'verified_assessment_completion',
    xp: 75,
    coins: 30,
    crystals: 0,
    minVerifiedScore: 0.6,
    description: 'Passed a verified concept assessment (>=60% mastery score).',
  },
  new_concept_mastery: {
    activityType: 'new_concept_mastery',
    xp: 100,
    coins: 50,
    crystals: 1,
    minVerifiedScore: 0.8,
    description: 'Demonstrated new verified mastery on a concept (>=80% score).',
  },
  scheduled_review_completion: {
    activityType: 'scheduled_review_completion',
    xp: 40,
    coins: 15,
    crystals: 0,
    minVerifiedScore: 0.6,
    description: 'Completed a scheduled spaced-repetition review.',
  },
  misconception_resolution: {
    activityType: 'misconception_resolution',
    xp: 50,
    coins: 25,
    crystals: 0,
    description: 'Resolved a previously diagnosed concept misconception.',
  },
  daily_mission_completion: {
    activityType: 'daily_mission_completion',
    xp: 100,
    coins: 50,
    crystals: 0,
    description: 'Completed a verified daily learning mission.',
  },
  chapter_challenge_completion: {
    activityType: 'chapter_challenge_completion',
    xp: 500,
    coins: 250,
    crystals: 3,
    minVerifiedScore: 0.75,
    description: 'Completed a Kingdom Chapter Mastery Challenge.',
  },
};

export interface LearningEventSubmission {
  eventId: string;
  userId: string;
  activityType: QualifyingActivityType | NonQualifyingActivityType | string;
  conceptId?: string;
  subject?: string;
  verifiedScore?: number; // 0..1, verified server-side
  serverVerified: boolean;
  /** Optional client-claimed values (ALWAYS ignored by server-authoritative engine!) */
  clientClaimedXp?: number;
  clientClaimedCoins?: number;
  occurredAtUtc: string;
}

export interface RewardEvaluationResult {
  approved: boolean;
  reason: string;
  eventId: string;
  xpGranted: number;
  coinsGranted: number;
  crystalsGranted: number;
  qualifyingForStreak: boolean;
}

/**
 * Authoritative reward evaluator.
 * Rejects passive actions, unverified events, duplicate eventIds, repeated identical
 * concept mastery claims, and low assessment scores; ignores client-claimed amounts.
 */
export function evaluateLearningRewardEvent(
  event: LearningEventSubmission,
  processedEventIds: ReadonlySet<string>,
  alreadyMasteredConcepts: ReadonlySet<string> = new Set()
): RewardEvaluationResult {
  const reject = (reason: string): RewardEvaluationResult => ({
    approved: false,
    reason,
    eventId: event.eventId,
    xpGranted: 0,
    coinsGranted: 0,
    crystalsGranted: 0,
    qualifyingForStreak: false,
  });

  if (!event.eventId || event.eventId.trim().length < 4) {
    return reject('invalid_event_id');
  }
  if (processedEventIds.has(event.eventId)) {
    return reject('duplicate_event_id');
  }
  if (!event.serverVerified) {
    return reject('unverified_learning_event');
  }

  const rule = REWARD_TABLE[event.activityType as QualifyingActivityType];
  if (!rule) {
    return reject(`non_qualifying_activity:${event.activityType}`);
  }

  if (typeof rule.minVerifiedScore === 'number') {
    const score = typeof event.verifiedScore === 'number' ? event.verifiedScore : 0;
    if (!Number.isFinite(score) || score < rule.minVerifiedScore || score > 1.0) {
      return reject(`insufficient_verified_score:${score}`);
    }
  }

  if (
    event.activityType === 'new_concept_mastery' &&
    event.conceptId &&
    alreadyMasteredConcepts.has(event.conceptId)
  ) {
    return reject(`concept_already_mastered:${event.conceptId}`);
  }

  // Strictly ignore clientClaimedXp / clientClaimedCoins — use central server table only
  return {
    approved: true,
    reason: 'approved',
    eventId: event.eventId,
    xpGranted: rule.xp,
    coinsGranted: rule.coins,
    crystalsGranted: rule.crystals,
    qualifyingForStreak:
      event.activityType !== 'daily_mission_completion' &&
      event.activityType !== 'chapter_challenge_completion',
  };
}

// =============================================================================
// 7 MISSION CATEGORIES (Subject-flexible, non-punitive for slower learners)
// =============================================================================

export type MissionCategory =
  | 'daily'
  | 'weekly'
  | 'subject'
  | 'revision'
  | 'mastery'
  | 'chapter_challenge'
  | 'kingdom_development';

export interface WorldMissionDefinition {
  id: string;
  category: MissionCategory;
  title: string;
  description: string;
  targetCount: number;
  metric:
    | 'lessons_completed'
    | 'assessments_passed'
    | 'concepts_mastered'
    | 'reviews_completed'
    | 'misconceptions_resolved'
    | 'distinct_subjects'
    | 'buildings_upgraded'
    | 'chapter_challenges';
  rewardXp: number;
  rewardCoins: number;
  rewardCrystals: number;
  minChapter: number;
}

export const WORLD_MISSIONS: readonly WorldMissionDefinition[] = [
  {
    id: 'daily-first-lesson',
    category: 'daily',
    title: 'Daily Scholar Study',
    description: 'Complete 1 qualified lesson in any subject.',
    targetCount: 1,
    metric: 'lessons_completed',
    rewardXp: 100,
    rewardCoins: 50,
    rewardCrystals: 0,
    minChapter: 1,
  },
  {
    id: 'daily-verified-quiz',
    category: 'daily',
    title: 'Knowledge Check',
    description: 'Pass 1 verified concept assessment (>=60% score).',
    targetCount: 1,
    metric: 'assessments_passed',
    rewardXp: 100,
    rewardCoins: 50,
    rewardCrystals: 0,
    minChapter: 1,
  },
  {
    id: 'weekly-steady-learner',
    category: 'weekly',
    title: 'Weekly Scholarly Rhythm',
    description: 'Complete 5 qualified lessons across the week at your own pace.',
    targetCount: 5,
    metric: 'lessons_completed',
    rewardXp: 250,
    rewardCoins: 120,
    rewardCrystals: 1,
    minChapter: 1,
  },
  {
    id: 'subject-cross-explorer',
    category: 'subject',
    title: 'Cross-Disciplinary Explorer',
    description: 'Study verified concepts across at least 2 distinct subjects.',
    targetCount: 2,
    metric: 'distinct_subjects',
    rewardXp: 150,
    rewardCoins: 75,
    rewardCrystals: 1,
    minChapter: 1,
  },
  {
    id: 'revision-guardian',
    category: 'revision',
    title: 'Memory Keeper',
    description: 'Complete 2 scheduled spaced-repetition reviews.',
    targetCount: 2,
    metric: 'reviews_completed',
    rewardXp: 120,
    rewardCoins: 60,
    rewardCrystals: 0,
    minChapter: 1,
  },
  {
    id: 'mastery-breakthrough',
    category: 'mastery',
    title: 'True Mastery',
    description: 'Demonstrate new verified mastery on 2 concepts (>=80% score).',
    targetCount: 2,
    metric: 'concepts_mastered',
    rewardXp: 220,
    rewardCoins: 110,
    rewardCrystals: 2,
    minChapter: 1,
  },
  {
    id: 'chapter-1-challenge',
    category: 'chapter_challenge',
    title: 'Awakening Chapter Trial',
    description: 'Complete 1 Chapter Mastery Challenge to unlock the next frontier.',
    targetCount: 1,
    metric: 'chapter_challenges',
    rewardXp: 500,
    rewardCoins: 250,
    rewardCrystals: 3,
    minChapter: 1,
  },
  {
    id: 'kingdom-first-upgrade',
    category: 'kingdom_development',
    title: 'Architect of Knowledge',
    description: 'Upgrade any kingdom building to Tier 2 or higher using earned coins.',
    targetCount: 1,
    metric: 'buildings_upgraded',
    rewardXp: 100,
    rewardCoins: 50,
    rewardCrystals: 1,
    minChapter: 1,
  },
];

export interface PlayerActivityCounters {
  lessons_completed: number;
  assessments_passed: number;
  concepts_mastered: number;
  reviews_completed: number;
  misconceptions_resolved: number;
  distinct_subjects: number;
  buildings_upgraded: number;
  chapter_challenges: number;
}

export interface MissionProgressView {
  mission: WorldMissionDefinition;
  current: number;
  target: number;
  completed: boolean;
  claimed: boolean;
}

export function evaluateMissionProgress(
  counters: PlayerActivityCounters,
  claimedMissionIds: ReadonlySet<string>,
  currentChapter = 1
): MissionProgressView[] {
  return WORLD_MISSIONS.filter((m) => m.minChapter <= currentChapter).map((mission) => {
    const raw = counters[mission.metric] ?? 0;
    const current = Math.min(mission.targetCount, Math.max(0, raw));
    return {
      mission,
      current,
      target: mission.targetCount,
      completed: current >= mission.targetCount,
      claimed: claimedMissionIds.has(mission.id),
    };
  });
}
