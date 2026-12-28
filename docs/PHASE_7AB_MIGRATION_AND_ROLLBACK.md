# XPEDITION — Phase 7A + 7B Database Migration & Rollback Plan

**Date:** 2026-12-28  
**Active Hosted Supabase Project:** `trkiwjifuaaeitvyxwpb`  
**Live Hosted Migrations Applied in Phase 7AB:** **NONE** (100% compatible with existing Migrations `001`–`011`)

---

## 1. Compatibility Status

All Phase 7A + 7B runtime features (`POST /api/xira/workspace/chat`, `POST /api/xira/intelligence`, Neuro-Symbolic verification, Hybrid RAG, Bounded Agents, Intelligent Tutoring, FSRS-4.5, Digital Twin, XAI, Curriculum Intelligence, Knowledge-to-Reality gates, and Offline Foundation) operate cleanly against the existing 60-table hosted Supabase schema (`001`–`011`). **No breaking schema change is required for Preview testing.**

## 2. Optional Additive Migration 012 (Pending Owner Approval)

- **Forward Migration:** `supabase/migrations/012_phase7ab_learning_intelligence.sql`
  - Adds `public.fsrs_review_cards` (RLS owner-only, `anon` revoked)
  - Adds `public.knowledge_to_reality_evidence` (RLS owner-select, `anon` revoked)
- **Rollback Script:** `supabase/migrations/012_phase7ab_learning_intelligence_rollback.sql`
  - Cleanly drops policies and both additive tables without affecting any existing table or student record.

## 3. Git Rollback Checkpoint

- **Pre-Phase 7AB Tag:** `rollback-pre-phase-7ab` at commit `72da8e8`
- To revert cleanly: `git checkout rollback-pre-phase-7ab`
