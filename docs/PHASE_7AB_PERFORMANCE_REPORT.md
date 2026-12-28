# XPEDITION — Phase 7A + 7B Performance & Scalability Report

**Date:** 2026-12-28  
**Branch:** `phase-7ab/xira-learning-intelligence`

## Key Performance Measurements

- **Zero Heavy ML Runtime Bloat:** By building pure-TypeScript Hybrid BM25 + Trigram Cosine + RRF RAG, Neuro-Symbolic solvers, and FSRS-4.5 instead of shipping ONNX Runtime / Transformers.js / Pyodide (~15–250 MB), Phase 4's **88.4 kB shared First Load JS** and **53.3% classroom bundle reduction** are completely preserved.
- **Deterministic Execution Latency (Measured in `phase7abBenchmark.test.ts`):**
  - 100 Tutoring plans: `12 ms` (`0.12 ms/case`)
  - 100 Neuro-Symbolic Math/Physics/Chemistry/Unit verifications: `27 ms` (`0.27 ms/case`)
  - 100 Hybrid RAG + Injection scans: `39 ms` (`0.39 ms/case`)
  - 50 Bounded Agent orchestrations: `16 ms` (`0.32 ms/case`)
  - 50 FSRS-4.5 review updates & queues: `7 ms` (`0.14 ms/case`)
  - **All 650 cases combined:** `184 ms` total.
- **Provider & Quota Protection:**
  - Simple conceptual queries take the **1-step Tutor fast path** (zero extra agent calls).
  - Bounded `maxSteps <= 4`, `deadlineMs = 24000`, `28s` total provider deadline on `/api/xira/workspace/chat`, `AbortSignal` cancellation, and deterministic fallback when free-tier Groq/Gemini quotas are exhausted.
- **Mobile Memory & Storage Caps:** Offline lesson cache capped at 30 items, pending sync queue capped at 50 items, FSRS offline card cache capped at 200 items.
