# XPEDITION — Hosted Supabase Migration Approval Package (Migrations 012, 013, 014)

- **Target Project Reference:** `trkiwjifuaaeitvyxwpb` (Org: College Projects)
- **Current Hosted State:** Migrations `001`–`011` applied. Migrations `012`, `013`, and `014` have **NOT** been applied to hosted Supabase.
- **Status:** `BLOCKED` pending explicit owner authorization.

---

## 1. Exact Pending Migrations (In Order)

| Order | Migration File | Rollback File | Tables Added |
|---|---|---|---|
| 1 | `supabase/migrations/012_phase7ab_learning_intelligence.sql` | `012_phase7ab_learning_intelligence_rollback.sql` | `fsrs_review_cards`, `knowledge_to_reality_evidence` |
| 2 | `supabase/migrations/013_phase7d_courses_certification_ambassadors.sql` | `013_phase7d_courses_certification_ambassadors_rollback.sql` | `courses`, `course_modules`, `course_lessons`, `course_enrollments`, `course_assessment_attempts`, `issued_certificates`, `ambassador_applications`, `ambassador_referrals`, `admin_audit_logs` |
| 3 | `supabase/migrations/014_phase7e_entitlements_and_hardening.sql` | `014_phase7e_entitlements_and_hardening_rollback.sql` | `user_entitlement_grants`, `ambassador_eligibility_config` |

## 2. Data Preservation & Rollback Safety
- All three migrations are **100% additive** (`CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`, `ENABLE ROW LEVEL SECURITY`).
- Zero existing tables, columns, or student rows are altered or dropped.
- **Mandatory Pre-Rollout Step:** Capture a fresh hosted schema + data backup outside Git before applying `012` → `013` → `014`.
- **Rollback Plan:** Execute `014_..._rollback.sql` → `013_..._rollback.sql` → `012_..._rollback.sql` in reverse order; drops only the newly added tables.

## 3. Isolated Docker PostgreSQL 16 Verification Evidence
Executed locally on `postgres:16-alpine` (Docker `29.10.1`) with Supabase `auth.users` / `auth.uid()` and `anon`/`authenticated`/`service_role` stubs:
- **Forward Apply (`012` → `013` → `014`):** `0` errors; `13` public tables created; **`13/13` tables confirmed RLS-enabled**.
- **Reverse Rollback (`014` → `013` → `012`):** `0` errors; `0` tables remaining.
- **Clean Reapply (`012` → `013` → `014`):** `0` errors; `13` tables recreated cleanly.
