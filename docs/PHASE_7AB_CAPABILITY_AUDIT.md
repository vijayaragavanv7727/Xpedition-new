# XPEDITION — Phase 7A + 7B Existing Intelligence Capability Audit

**Date:** 2026-12-28  
**Baseline Commit:** `72da8e8` (`rollback-pre-phase-7ab`)  
**Branch:** `phase-7ab/xira-learning-intelligence`  
**Expenditure:** ₹0

---

## 1. Existing Intelligence Capability Matrix (Pre-Phase 7AB)

| Capability Area | Existing Implementation Files | Pre-7AB Status | Gap Addressed in Phase 7A + 7B |
|---|---|---|---|
| **AI Provider Routing (Groq + Gemini)** | `lib/xira/core.ts`, `lib/xira/modelRegistry.ts`, `app/api/xira/workspace/chat/route.ts` | **Fully implemented and verified** | Preserved intact; added bounded agent orchestration, cancellation, and token/retry budgets |
| **XIRA Conversation Management** | `app/api/xira/workspace/conversations/route.ts`, `lib/xira/workspace/conversationStore.ts` | **Fully implemented and verified** | Preserved intact; synced with new contextual mode selector |
| **Intelligent Tutoring System (ITS)** | `lib/classroom/XiraClassroomOrchestrator.ts`, `lib/xira/adaptive.ts` | **Partially implemented** | Added unified `lib/xira/tutoring/intelligentTutorEngine.ts` (Socratic mode, 3-level hint ladder, beginner/intermediate/advanced depth, worked examples, misconception & prerequisite integration) |
| **Document Intelligence & RAG** | `lib/xira/workspace/documentIntelligence.ts`, `lib/xira/workspace/documentRetrieval.ts`, `lib/xira/knowledge/ragEngine.ts` | **Partially implemented** | Upgraded with `lib/xira/knowledge/hybridRagEngine.ts` (BM25 + TF-IDF n-gram cosine + RRF hybrid ranking, query rewriting, context compression, SHA-256 deduplication, strict owner isolation, prompt-injection neutralization, confidence scoring) |
| **Neuro-Symbolic Verification** | `lib/xira/reason/mathEngine.ts` | **Partially implemented** | Extended via `lib/xira/reason/neuroSymbolicEngine.ts` (calculus integrals, linear algebra determinants/vectors, probability/statistics/Bayes, physics formulas, Gaussian-elimination chemical equation balancer, dimensional unit converter) |
| **Educational Agentic AI** | `lib/ai/orchestrator.ts` | **Partially implemented** | Built `lib/xira/agents/agentOrchestrator.ts` covering all 10 logical capabilities with fast-path simple routing, bounded 4-step execution, Verification Agent cross-check, cancellation & quota protection |
| **Multimodal Intelligence (OCR/Voice/Images)** | `lib/xira/voice.ts`, `lib/audio/buddySpeechController.ts`, `lib/xira/vision/*` | **Partially implemented** | Built `lib/xira/multimodal/multimodalInputEngine.ts` with honest modality/uncertainty reporting, magic-byte validation, and on-demand mic/camera consent |
| **Research Intelligence** | `lib/xira/workspace/researchEngine.ts`, `app/api/xira/workspace/research/route.ts` | **Partially implemented** | Extended with Crossref + PubMed public APIs, comparative literature matrix, research gap analysis, APA/IEEE citation formatter, and strict unread-full-text disclosure |
| **Exam & PYQ Intelligence** | `lib/xira/workspace/examPrepEngine.ts`, `app/api/xira/workspace/exam-prep/route.ts` | **Partially implemented** | Extended with marks distribution, Bloom difficulty estimation, syllabus coverage, BKT weak-topic mapping, and mock exam builder clearly separating actual PYQ vs AI practice |
| **Knowledge Graph** | `lib/adaptive/knowledgeGraph.ts`, `lib/concepts/conceptRegistry.ts` | **Partially implemented** | Extended with typed multi-relationships (subtopic, application, misconception, formula, experiment, assessment, curriculum outcome, practical skill) + cross-disciplinary edges + DAG cycle validation |
| **Bayesian Knowledge Tracing (BKT)** | `lib/adaptive/bktMastery.ts` | **Fully implemented and verified** | Added synthetic calibration evaluator (Brier score & log-loss, explicitly labeled synthetic) + prerequisite mastery propagation checks |
| **Spaced Repetition (FSRS)** | `lib/adaptive/spacedRepetition.ts` | **Partially implemented** (FSRS-inspired) | Added true deterministic **FSRS-4.5** scheduler (`lib/adaptive/fsrsScheduler.ts`) with retrievability `R(t,S)`, 4-rating scale, overdue priority, daily cap, and exam-date compression |
| **Student Knowledge Digital Twin & XAI** | `lib/adaptive/recommendationEngine.ts`, `lib/adaptive/learningEvidence.ts` | **Missing / Partial** | Built `lib/adaptive/studentDigitalTwin.ts` (inspectable, user-correctable estimated knowledge model + evidence-backed XAI explanations + honest empty-state analytics) |
| **Curriculum Intelligence** | `lib/curriculum/curriculumCatalog.ts` | **Partially implemented** | Built `lib/curriculum/curriculumIntelligence.ts` (10 curriculum tracks, unit/chapter/topic/outcome hierarchy, custom syllabus mapping) |
| **Misconception Intelligence** | `lib/adaptive/misconceptionDetector.ts` | **Partially implemented** | Extended with structured remediation plans (contrasting examples, corrective questions, follow-up verification) reusable by Phase 7C Misconception Lab |
| **Knowledge-to-Reality Foundation** | *(None prior)* | **Missing** | Built `lib/adaptive/knowledgeToReality.ts` (Concept → Lesson → Assessment → Verified Mastery → Practical → World → Passport) with 6 representative mappings |
| **Offline-First Foundation** | `android-web-shell/offline.html`, `lib/android/nativeBridge.ts` | **Partially implemented** | Built `lib/offline/offlineFirstFoundation.ts` (cached metadata, saved lessons, local deterministic math, local FSRS, pending sync queue, honest online-only disclosure) |
| **Local XIRA SLM Adapters (0.1 / 0.2)** | `lib/xira/slmAdapter.ts`, `xira/model-lab/` | **Experimental / Rejected** | Kept strictly disabled (`XIRA_SLM_ENABLED=false`, `XIRA_SLM_RELEASE_GATE_PASSED=false`) |
| **Generative Image Pipeline** | `lib/xira/vision/generative/*` | **Experimental / Blocked by ₹0 GPU** | Kept strictly disabled (`XIRA_GENERATIVE_IMAGE_ENABLED=false`) |

---

## 2. Technology Evaluation (₹0, Serverless & Mobile Compatible)

| Technology | Decision | License | Rationale & Deployment Implications |
|---|---|---|---|
| **TypeScript + Next.js 14 + React 18** | **Adopted (Core)** | MIT | Unified web + Capacitor Android runtime; zero extra deployment cost |
| **Custom Zero-Eval Neuro-Symbolic TS Engine** | **Adopted** | Project MIT | Zero server-side arbitrary code execution risk; sub-millisecond latency on Vercel Hobby & offline Android; covers arithmetic, algebra, calculus, matrices, stats, physics, chemistry balancing, and units |
| **Pure-TS Hybrid BM25 + TF-IDF Cosine + RRF** | **Adopted** | Project MIT | Eliminates ~150–400 MB ONNX/Transformers.js model downloads on Vercel 50 MB serverless limit and mobile RAM; deterministic, sub-5ms retrieval, ₹0 vector DB cost |
| **Pure-TS FSRS-4.5 Algorithm** | **Adopted** | MIT-compatible | Exact FSRS-4.5 power-law forgetting curve & stability equations; zero external dependency bloat; works offline |
| **PostgreSQL (Existing Supabase `trkiwjifuaaeitvyxwpb`)** | **Adopted** | PostgreSQL | Reuses existing 60-table RLS-protected schema; `pgvector` evaluated and deferred (not needed for per-student document collections of 1–50 docs where hybrid BM25+TF-IDF runs in <3 ms without index memory overhead) |
| **Web Speech API (Browser/Android WebView)** | **Adopted (Optional)** | W3C Standard | Zero-cost on-device/browser speech recognition & synthesis with explicit user-initiated permission |
| **SymPy / SciPy / Pyodide / ONNX Runtime / Tesseract.js** | **Evaluated — Deferred for Server** | BSD/MIT/Apache | Pyodide (~15 MB WASM), ONNX/Transformers.js (~80–250 MB weights), and Tesseract.js (~12 MB traineddata) would regress Phase 4's 53.3% JS bundle optimization and risk Vercel Hobby cold-start/memory limits. Deferred to lazy opt-in Phase 7C/7E modules only where client compute justifies payload |
