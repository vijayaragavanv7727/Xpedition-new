# XPEDITION — Phase 4B.1: Security & Database Persistence Report

## 1. Upload & Prompt-Injection Security
- Binary magic-byte checks reject spoofed extensions, Windows PE (`MZ`), ELF (`\x7fELF`), shebang scripts (`#!`), `.exe`, `.bat`, `.ps1`, `.sh`, `.js`, `.html`, `.svg`.
- Extracted student document excerpts are wrapped inside `<UNTRUSTED_STUDENT_DOCUMENTS>` with explicit non-instruction system rules.
- External document analysis consent toggle is exposed directly in XIRA Settings.

## 2. Authentication & API Protection
- All 4 new routes (`/api/xira/workspace/chat`, `/documents`, `/research`, `/exam-prep`) enforce fail-closed `requireServerAuth(request)`, per-user rate limiting (`enforceRateLimits`), bounded request sizes, and PII scrubbing (`scrubPii`).
- Zero client-side service-role keys; zero secrets logged or exposed.

## 3. Additive Database Migration 010 (Pending Owner Approval for Live Supabase)
- Migration: `supabase/migrations/20261227_010_phase4b1_xira_workspace.sql`
- Rollback: `supabase/migrations/20261227_010_phase4b1_xira_workspace.rollback.sql`
- Introduces 6 owner-scoped tables (`xira_conversations`, `xira_messages`, `xira_documents`, `xira_document_chunks`, `xira_research_sources`, `xira_generated_artifacts`) with `ENABLE ROW LEVEL SECURITY`, strict `auth.uid() = user_id` policies for `authenticated` only, and `ON DELETE CASCADE` on `auth.users(id)` for full account-deletion coverage.
- **Not applied to live Supabase** pending explicit owner authorization.
