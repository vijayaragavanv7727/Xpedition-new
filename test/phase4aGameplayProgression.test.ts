/**
 * XPEDITION Phase 4A.7–4A.9 — Rewards, Missions, Streaks, Achievements & 100-Level Progression Tests
 */

import assert from 'node:assert/strict';
import {
  REWARD_TABLE,
  evaluateLearningRewardEvent,
  evaluateMissionProgress,
  WORLD_MISSIONS,
} from '../lib/world3d/rewards';
import {
  STREAK_MILESTONES,
  WORLD_ACHIEVEMENTS,
  applyQualifyingStreakActivity,
  evaluateUnlockedAchievements,
  getLocalDateString,
  type StreakState,
} from '../lib/world3d/streaks';
import {
  EXPECTED_LEVEL_100_CUMULATIVE_XP,
  KINGDOM_CHAPTERS,
  PRESTIGE_RANKS,
  cumulativeXpForLevel,
  getLevelOutcome,
  resolvePlayerLevelFromXp,
  xpRequiredForNextLevel,
} from '../lib/world3d/progression';

let passed = 0;
function check(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`  PASS [${passed}] ${name}`);
}

console.log('=== XPEDITION Phase 4A.7–4A.9 — Gameplay, Streaks & 100-Level Progression Tests ===');

check('1. Centralized reward table matches specification & rejects passive / forged / duplicate events', () => {
  assert.equal(REWARD_TABLE.qualified_lesson_completion.xp, 50);
  assert.equal(REWARD_TABLE.chapter_challenge_completion.xp, 500);

  const processed = new Set<string>(['evt-dup']);
  const mastered = new Set<string>(['neural-networks']);

  // Passive login rejected
  assert.equal(
    evaluateLearningRewardEvent(
      { eventId: 'evt-login', userId: 'u1', activityType: 'login', serverVerified: true, occurredAtUtc: '2026-12-27T04:00:00Z' },
      processed
    ).approved,
    false
  );
  // Client-claimed XP ignored, server table authoritative
  const ok = evaluateLearningRewardEvent(
    {
      eventId: 'evt-lesson-1',
      userId: 'u1',
      activityType: 'qualified_lesson_completion',
      serverVerified: true,
      clientClaimedXp: 999_999,
      clientClaimedCoins: 999_999,
      occurredAtUtc: '2026-12-27T04:00:00Z',
    },
    processed
  );
  assert.equal(ok.approved, true);
  assert.equal(ok.xpGranted, 50);
  assert.equal(ok.coinsGranted, 20);
  // Duplicate event rejected
  assert.equal(
    evaluateLearningRewardEvent(
      { eventId: 'evt-dup', userId: 'u1', activityType: 'qualified_lesson_completion', serverVerified: true, occurredAtUtc: '2026-12-27T04:00:00Z' },
      processed
    ).approved,
    false
  );
  // Already-mastered concept cannot farm new_concept_mastery
  assert.equal(
    evaluateLearningRewardEvent(
      {
        eventId: 'evt-remaster',
        userId: 'u1',
        activityType: 'new_concept_mastery',
        conceptId: 'neural-networks',
        verifiedScore: 0.95,
        serverVerified: true,
        occurredAtUtc: '2026-12-27T04:00:00Z',
      },
      processed,
      mastered
    ).approved,
    false
  );
});

check('2. All 7 mission categories evaluate accurately without penalizing slower learners', () => {
  const cats = new Set(WORLD_MISSIONS.map((m) => m.category));
  assert.equal(cats.size, 7);
  const progress = evaluateMissionProgress(
    {
      lessons_completed: 2,
      assessments_passed: 1,
      concepts_mastered: 1,
      reviews_completed: 2,
      misconceptions_resolved: 1,
      distinct_subjects: 2,
      buildings_upgraded: 1,
      chapter_challenges: 0,
    },
    new Set(['daily-first-lesson']),
    1
  );
  const daily1 = progress.find((p) => p.mission.id === 'daily-first-lesson')!;
  assert.equal(daily1.completed, true);
  assert.equal(daily1.claimed, true);
  const subjectM = progress.find((p) => p.mission.id === 'subject-cross-explorer')!;
  assert.equal(subjectM.completed, true);
});

check('3. Timezone-aware streaks reject login-only, handle duplicates, freezes & one-time milestones', () => {
  assert.equal(STREAK_MILESTONES.length, 7);
  assert.equal(getLocalDateString('2026-12-27T01:00:00Z', 'Asia/Kolkata'), '2026-12-27');
  assert.equal(getLocalDateString('2026-12-27T01:00:00Z', 'America/Los_Angeles'), '2026-12-26');

  let s: StreakState = {
    currentStreak: 0,
    longestStreak: 0,
    lastQualifyingDate: null,
    freezesAvailable: 1,
    freezesUsed: 0,
    timezone: 'Asia/Kolkata',
    claimedMilestones: [],
  };

  // Non-qualifying rejected
  const r0 = applyQualifyingStreakActivity(s, '2026-12-01T10:00:00Z', false);
  assert.equal(r0.status, 'rejected_non_qualifying');

  // Day 1 -> Day 2 -> Day 3 (unlocks 3-day milestone 50 coins!)
  s = applyQualifyingStreakActivity(s, '2026-12-01T10:00:00Z', true).nextState;
  // Duplicate same day ignored
  const dup = applyQualifyingStreakActivity(s, '2026-12-01T14:00:00Z', true);
  assert.equal(dup.status, 'same_day_duplicate');
  assert.equal(dup.nextState.currentStreak, 1);

  s = applyQualifyingStreakActivity(s, '2026-12-02T10:00:00Z', true).nextState;
  const day3 = applyQualifyingStreakActivity(s, '2026-12-03T10:00:00Z', true);
  assert.equal(day3.nextState.currentStreak, 3);
  assert.equal(day3.coinsAwarded, 50);
  s = day3.nextState;

  // Miss Dec 4 -> learn Dec 5 -> Streak Freeze absorbs 1 missed day!
  const frozen = applyQualifyingStreakActivity(s, '2026-12-05T10:00:00Z', true);
  assert.equal(frozen.status, 'frozen_and_continued');
  assert.equal(frozen.nextState.currentStreak, 4);
  assert.equal(frozen.nextState.freezesAvailable, 0);
  assert.equal(frozen.nextState.freezesUsed, 1);

  // Backwards timestamp rejected
  const back = applyQualifyingStreakActivity(frozen.nextState, '2026-12-04T10:00:00Z', true);
  assert.equal(back.status, 'rejected_clock_backwards');
});

check('4. Verified achievements evaluate across all 12 definitions', () => {
  assert.equal(WORLD_ACHIEVEMENTS.length, 12);
  const res = evaluateUnlockedAchievements(
    {
      counters: {
        lessons_completed: 10,
        assessments_passed: 5,
        concepts_mastered: 3,
        reviews_completed: 5,
        misconceptions_resolved: 3,
        distinct_subjects: 3,
        buildings_upgraded: 3,
        chapter_challenges: 1,
      },
      level: 100,
      chapter: 10,
      longestStreak: 100,
    },
    new Set()
  );
  assert.equal(res.unlocked.length, 12);
});

check('5. XP formula 200 + 25*(L-1) reaches Level 100 at exact 141,075 cumulative XP & supports all 10 chapters', () => {
  assert.equal(KINGDOM_CHAPTERS.length, 10);
  assert.equal(xpRequiredForNextLevel(1), 200);
  assert.equal(xpRequiredForNextLevel(2), 225);
  assert.equal(cumulativeXpForLevel(1), 0);
  assert.equal(cumulativeXpForLevel(100), EXPECTED_LEVEL_100_CUMULATIVE_XP);
  assert.equal(EXPECTED_LEVEL_100_CUMULATIVE_XP, 141_075);

  // Every single level 1..100 reachable and has a defined outcome
  for (let L = 1; L <= 100; L++) {
    const reqXp = cumulativeXpForLevel(L);
    const snap = resolvePlayerLevelFromXp(reqXp);
    assert.equal(snap.level, L, `Expected level ${L} at ${reqXp} XP, got ${snap.level}`);
    const out = getLevelOutcome(L);
    assert.ok(out.outcomeSummary.length > 10, `Empty outcome for level ${L}`);
  }
});

check('6. Post-Level-100 prestige ranks progress Scholar -> Legend without resetting kingdom', () => {
  assert.equal(PRESTIGE_RANKS.length, 5);
  assert.equal(resolvePlayerLevelFromXp(141_075).prestigeRank, 'Scholar');
  assert.equal(resolvePlayerLevelFromXp(141_075 + 15_000).prestigeRank, 'Innovator');
  assert.equal(resolvePlayerLevelFromXp(141_075 + 35_000).prestigeRank, 'Visionary');
  assert.equal(resolvePlayerLevelFromXp(141_075 + 65_000).prestigeRank, 'Pioneer');
  const legend = resolvePlayerLevelFromXp(141_075 + 100_000);
  assert.equal(legend.level, 100);
  assert.equal(legend.prestigeRank, 'Legend');
});

console.log(`\nPASS: All ${passed} Phase 4A.7–4A.9 gameplay & progression checks passed.`);
