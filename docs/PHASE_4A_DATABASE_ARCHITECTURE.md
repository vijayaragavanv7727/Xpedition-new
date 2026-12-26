# XPEDITION Phase 4A.10 — Secure World Database Architecture & Synchronization

- **Migration:** `supabase/migrations/20261227_009_phase4a_world_kingdom.sql` (additive; verified locally on Docker PostgreSQL 16 — NOT applied to live Supabase)
- **Rollback SQL:** `supabase/migrations/rollbacks/20261227_009_phase4a_world_kingdom_rollback.sql`
- **Offline Cache & Sync Helper:** `lib/world3d/syncStore.ts`
- **PostgreSQL 16 Verification Suite:** `test/phase4aWorldRls.pg.test.ts` (10/10 PASS)

---

## 1. Compact Schema Design (Zero Duplicated 3D Geometry)

All tables use canonical XPEDITION identity `auth.users(id) ON DELETE CASCADE`:
1. `world_kingdom_profiles` — compact progression, `world_seed`, `total_xp`, `level`, `chapter`, `coins`, `knowledge_crystals`, `unlocked_regions`, streak fields, `timezone`, `claimed_streak_milestones`, `preferences`.
2. `world_kingdom_buildings` — `(user_id, building_id)` → `tier (1..4)`.
3. `world_reward_ledger` — immutable reward history with `UNIQUE (user_id, event_id)` idempotency.
4. `world_mission_claims` — one-time claimed missions.
5. `world_achievement_claims` — one-time claimed achievements.

---

## 2. Security Controls Verified on Real PostgreSQL 16

- **Zero Anonymous Access:** `anon` has no `SELECT`, `INSERT`, `UPDATE`, `DELETE`, or RPC `EXECUTE` grants.
- **Zero Direct Client Balance Tampering:** `authenticated` has `SELECT` on own rows ONLY; all mutations run through caller-scoped `SECURITY DEFINER SET search_path = public, pg_temp` RPCs (`xp_world_ensure_kingdom_v1`, `xp_world_claim_learning_reward_v1`, `xp_world_upgrade_building_v1`, `xp_world_delete_my_data_v1`).
- **Concurrency & Double-Spend Defense:** Row-level `FOR UPDATE` locking + `UNIQUE (user_id, event_id)` verified under 5-connection concurrent replay and 5-connection concurrent upgrade double-spend attacks.
- **Offline Integrity:** `lib/world3d/syncStore.ts` supports cached offline exploration & read-only progress viewing while rejecting unverified offline reward minting.
