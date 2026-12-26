# XPEDITION Phase 4.6 — Supabase & PostgreSQL 16 Optimization Report

> **Engine Verified:** Real Docker `postgres:16-alpine` (isolated test database; **live Supabase untouched**)  
> **Migration Added:** `supabase/migrations/20261227_007_phase4_performance_indexes.sql` (strictly additive)  
> **Rollback Verified:** `supabase/rollback_phase4_performance.sql`  
> **Security Preservation:** **65 / 65** real PostgreSQL 16 checks passed across Migrations `001`–`007` (zero RLS policies weakened; zero client privilege expansion).

---

## 1. Synthetic Benchmark Dataset (`test/phase4PgExplainBenchmark.pg.test.ts`)

Seeded `13,500` representative synthetic rows across two authenticated learners (`USER_A`, `USER_B`) with `ANALYZE` executed before both pre-migration (`001`–`006`) and post-migration (`001`–`007`) measurements (`n = 3` runs per query, median reported):
- `public.classroom_sessions`: `4,000` rows
- `public.learner_evidence_events`: `5,000` rows
- `public.learner_concept_mastery`: `2,000` rows
- `public.xira_multimedia_resources`: `2,500` rows (`500` expired + `2,000` live)

---

## 2. Real PostgreSQL 16 `EXPLAIN (ANALYZE, BUFFERS)` Before vs. After Migration `007`

| Query | Baseline Plan (`001`–`006`) | Optimized Plan (`001`–`007`) | Baseline Latency (ms) | Optimized Latency (ms) | Delta (ms) | Change (%) | Shared Hit Blocks |
|---|---|---|---:|---:|---:|---:|---|
| **`Q1` Recent Classroom Sessions** (`WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 10`) | `Limit > Sort > Result > Seq Scan` | `Limit > Result > Index Scan` (`idx_classroom_sessions_user_updated`) | `0.724` | **`0.066`** | `-0.658` | **`-90.9%`** | `72` -> **`1`** |
| **`Q2` Recent Learner Evidence** (`WHERE user_id = $1 ORDER BY occurred_at DESC LIMIT 20`) | `Limit > Sort > Result > Seq Scan` | `Limit > Result > Index Scan` (`idx_learner_evidence_user_occurred`) | `1.021` | **`0.083`** | `-0.938` | **`-91.9%`** | `108` -> **`3`** |
| **`Q3` Weakest Mastery Concepts** (`WHERE user_id = $1 ORDER BY p_mastery ASC LIMIT 10`) | `Limit > Sort > Result > Seq Scan` | `Limit > Result > Index Scan` (`idx_learner_mastery_user_pmastery`) | `0.447` | **`0.115`** | `-0.332` | **`-74.3%`** | `72` -> **`10`** |
| **`Q4` Expired Multimedia Cache Scan** (`WHERE expires_at <= NOW() ORDER BY expires_at ASC LIMIT 200`) | `Limit > Sort > Seq Scan` | `Limit > Index Scan` (`idx_xira_multimedia_expires`) | `0.522` | **`0.101`** | `-0.421` | **`-80.7%`** | `108` -> **`10`** |

> **Measurement Note:** Absolute latencies are sub-millisecond on local Docker `13,500`-row synthetic tables cached in shared buffers; the key production scalability win is eliminating `Seq Scan + Sort` (`72–108` buffer hits) in favor of O(log N) `Index Scan` (`1–10` buffer hits), which scales gracefully as production row counts grow 10x–100x.

---

## 3. Migration `007` Objects & Security Verification

### Indexes Added (9 Total, Zero Table/Column/RLS Modifications)
1. `idx_classroom_sessions_user_updated` ON `public.classroom_sessions (user_id, updated_at DESC)`
2. `idx_classroom_sessions_user_concept` ON `public.classroom_sessions (user_id, concept_id)`
3. `idx_learner_evidence_user_occurred` ON `public.learner_evidence_events (user_id, occurred_at DESC)`
4. `idx_learner_mastery_user_pmastery` ON `public.learner_concept_mastery (user_id, p_mastery ASC)`
5. `idx_xira_multimedia_expires` ON `public.xira_multimedia_resources (expires_at)`
6. `idx_xira_expl_cache_expires` ON `public.xira_explanation_cache (expires_at)`
7. `idx_xira_public_gen_expires` ON `public.xira_public_generated_visuals (expires_at)`
8. `idx_xira_gen_jobs_expires` ON `public.xira_generative_image_jobs (expires_at)`
9. `idx_xira_private_uploads_expires` ON `public.xira_private_image_uploads (expires_at)`

### Bounded Cache Retention Pruner (`xp_prune_expired_caches_v1`)
- `SECURITY DEFINER`, pinned `SET search_path = public, pg_temp`, bounded `p_limit` (`1..5000`), prunes expired rows across multimedia, explanation cache, public generated visuals, private uploads, and recommendations without locking full tables.
- **Security Checks Verified (`M7.2`–`M7.4`):**
  - `anon` role execution: **DENIED** (`REVOKE ALL FROM PUBLIC, anon, authenticated`).
  - `authenticated` role execution: **DENIED**.
  - `service_role` execution (`p_limit = 300`): pruned exact `300` expired multimedia rows while preserving all `2,000` live rows untouched.
  - Rollback (`rollback_phase4_performance.sql`) and clean reapplication verified without data loss.
- **All 61 Existing RLS Checks Preserved:** `phase4Rls.pg.test.ts` (`33/33`), `phase3AdaptiveRls.pg.test.ts` (`18/18`), `phase3a1MultimediaRls.pg.test.ts` (`5/5`), `phase3a2GenerativeRls.pg.test.ts` (`5/5`) — all passed with Migration `007` loaded.
