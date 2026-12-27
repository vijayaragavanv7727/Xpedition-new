# XPEDITION — Phase 5 Infrastructure Capacity Model & Disaster Recovery Runbook

**Target Supabase Project:** `trkiwjifuaaeitvyxwpb` (Org: College Projects)  
**Target Vercel Team / Project:** `solo-5eb0` / `xpedition-new`  
**Expenditure Constraint:** ₹0 additional expenditure (Free-Tier Only; all 7 paid/experimental AI flags disabled)

---

## 1. Phase 5.5 — Infrastructure Capacity Model (100 to 10,000 Registered Students)

### Key Measured & Documented Assumptions
- **Active Student Ratios (clearly labeled assumptions):**
  - Daily Active Users (DAU): ~25% of registered students.
  - Peak Concurrent Users (PCU): ~10% of DAU.
- **Per-Student Monthly Footprint (measured from compact JSONB / normalized schema):**
  - Database rows per active student (profile + mastery + attempts + World state + XIRA history + Passport share): ~180 KB/student initial, ~45 KB/month growth.
  - Shared educational content (`universal_lessons`, `xira_multimedia_resources`, shared 3D GLB/WebP World assets): amortized across all students (~15–40 MB total).
  - Average XIRA + Lesson AI requests per DAU/day: ~6 requests (~1,800 tokens/req -> ~10,800 tokens/DAU/day), assuming ~60% shared lesson cache hit rate after warm-up.
  - Bandwidth per DAU/day (excluding YouTube iframe video streams served directly by YouTube CDN): ~4.5 MB/DAU/day (~135 MB/DAU/month).

### Capacity Scaling Matrix

| Registered Students | Est. DAU (25%) | Peak Concurrent | Est. DB Size (Year 1) | Est. Monthly Bandwidth | Est. Daily AI Requests | Est. Daily AI Tokens | First Likely Free-Tier Bottleneck |
|---:|---:|---:|---:|---:|---:|---:|---|
| **100** | 25 | 3–5 | ~45 MB | ~3.4 GB | ~150 / day | ~270K / day | Within all free-tier ceilings |
| **500** | 125 | 12–15 | ~185 MB | ~16.9 GB | ~750 / day | ~1.35M / day | Groq/Gemini free-tier RPM/TPD spikes during class hours |
| **1,000** | 250 | 25–30 | ~360 MB | ~33.8 GB | ~1,500 / day | ~2.7M / day | **Free-tier AI TPD/RPM + Supabase 500 MB DB / 5 GB egress** |
| **5,000** | 1,250 | 125 | ~1.7 GB | ~169 GB | ~7,500 / day | ~13.5M / day | **Exceeds Supabase Free (500 MB DB / 5 GB egress), Vercel Hobby (100 GB), & Free AI quotas** |
| **10,000** | 2,500 | 250 | ~3.4 GB | ~338 GB | ~15,000 / day | ~27M / day | **Requires paid Pro tiers (Supabase Pro + Vercel Pro + Paid AI API)** |

### Important Free-Tier & Commercial Plan Notices (Release Blockers for Public Commercial Launch)
1. **Vercel Hobby Plan:** Non-commercial personal/hobby use only. Before commercial public launch or monetization, upgrading to Vercel Pro is required by Vercel's Terms of Service.
2. **Supabase Free Plan:** 500 MB database storage, 1 GB file storage, 5 GB egress, pauses after 7 days of inactivity, **no automatic daily backups or Point-in-Time Recovery (PITR)**.
3. **Free AI Providers (Groq / Gemini):** Subject to daily token/request limits and model deprecation; deterministic fallbacks prevent hard crashes but cannot sustain 1,000+ DAU without upgraded quotas.

---

## 2. Phase 5.8 — Disaster Recovery & Incident Runbook

### Verified Isolated PostgreSQL 16.16 Rehearsal Evidence
- **Rehearsal Date:** 2026-12-27
- **Engine:** `PostgreSQL 16.16` (Docker `postgres:16-alpine`)
- **Backup (`pg_dump`):** `155,970 bytes`, SHA-256 `a742343844a46bca...`
- **Restore (`psql` into clean `xpedition_dr_restore`):** **PASS** — all **36 public tables** restored cleanly with zero errors.
- **Measured Local Restore Time (RTO for schema + test data):** < 3 seconds.

### Mandatory Hosted Backup Procedure (Before Any Live Migration)
Because Supabase Free does **not** include automated backups or PITR, the owner MUST run a verified backup before applying Migrations `002`–`011`:
```powershell
# Store outside Git repo (e.g., C:\Users\VIJAYA RAGAVAN\Backups\xpedition\)
$ts = Get-Date -Format "yyyyMMdd_HHmmss"
pg_dump "$env:SUPABASE_DB_URL" --format=plain --no-owner --no-privileges -f "C:\Users\VIJAYA RAGAVAN\Backups\xpedition\xpedition_trkiwjifuaaeitvyxwpb_$ts.sql"
Get-FileHash "C:\Users\VIJAYA RAGAVAN\Backups\xpedition\xpedition_trkiwjifuaaeitvyxwpb_$ts.sql" -Algorithm SHA256
```

### Incident Recovery Matrix
| Incident | Immediate Action | Recovery / Rollback |
|---|---|---|
| **Failed Vercel Deployment** | Do not merge to `main`. Inspect build/runtime logs. | Instant rollback in Vercel Dashboard to previous `Ready` deployment or `git checkout rollback-pre-phase-5`. |
| **Failed Live Migration** | Stop subsequent migrations immediately. Capture exact PostgreSQL error. | Verify transaction rollback; run matching `*_rollback.sql` ONLY for the failed additive migration — never drop populated student tables blindly. |
| **Accidental Data Deletion / Corruption** | Pause write traffic (maintenance notice). | Restore from latest SHA-256 verified `pg_dump` into staging DB first, inspect row counts, then restore targeted tables. |
| **Expired / Revoked API Credentials** | Check `/api/health` (`aiProviders` / `database`). | Rotate key in provider dashboard -> update Vercel Env Vars -> redeploy Preview -> verify `/api/health`. |
| **AI Provider Outage / Quota Exhausted** | Verify `Groq -> Gemini -> Deterministic` fallback in `/api/xira/workspace/chat`. | Deterministic educational fallback serves honest retry guidance; zero paid overages triggered. |
