# XPEDITION Phase 4A.7–4A.8 — Learning-Driven Rewards, Missions, Streaks & Achievements

- **Core Modules:** `lib/world3d/rewards.ts` (`REWARD_CONFIG_VERSION = 2026.12.v1`), `lib/world3d/streaks.ts`
- **Verification:** `test/phase4aGameplayProgression.test.ts` (6/6 PASS) + 500-student simulation lab (Stage 4A.12)

---

## 1. Educational Integrity & Reward Table

Every reward is computed server-side from `REWARD_TABLE` (ignoring client-claimed XP/coin values and rejecting passive logins, clicks, idle time, unassessed video views, duplicate event IDs, low assessment scores, and repeated mastery farming on already-mastered concepts):

| Verified Activity | XP | Coins | Knowledge Crystals | Eligibility Rule |
|---|---:|---:|---:|---|
| Qualified lesson completion | 50 | 20 | 0 | `serverVerified=true` |
| Verified assessment completion | 75 | 30 | 0 | `verifiedScore >= 0.60` |
| Newly demonstrated concept mastery | 100 | 50 | 1 | `verifiedScore >= 0.80`, concept not previously mastered |
| Scheduled review completion | 40 | 15 | 0 | `verifiedScore >= 0.60` |
| Verified misconception resolution | 50 | 25 | 0 | `serverVerified=true` |
| Daily mission completion | 100 | 50 | 0 | Mission target satisfied, claimed once |
| Chapter challenge completion | 500 | 250 | 3 | `verifiedScore >= 0.75` |

Zero real-money purchases, zero paid loot boxes, zero pay-to-win mechanics, zero forced ads.

---

## 2. Mission Categories (7)

`WORLD_MISSIONS` supports `daily`, `weekly`, `subject`, `revision`, `mastery`, `chapter_challenge`, and `kingdom_development` missions achievable across any subject without penalizing slower learners.

---

## 3. Trusted Streaks, Freezes & Verified Achievements

- Streaks require a qualifying verified learning activity (`applyQualifyingStreakActivity`), evaluated strictly against trusted server UTC timestamps and validated IANA timezones (`validateTimezone`).
- Duplicate same-day activities and backwards timestamps are safely rejected.
- Missing 1 day automatically consumes an available Streak Freeze; missing >1 day resets `currentStreak` to `1` without EVER erasing mastery, buildings, coins, crystals, or achievements.
- All 7 configurable one-time milestones (`3d`, `7d`, `14d`, `30d`, `60d`, `100d`, `365d`) and 12 verified achievements (`WORLD_ACHIEVEMENTS`) are implemented and tested.
