# XPEDITION — Phase 7A + 7B Architecture & Technology Matrix

**Date:** 2026-12-28  
**Branch:** `phase-7ab/xira-learning-intelligence`  
**Rollback Tag:** `rollback-pre-phase-7ab` (`72da8e8`)  
**Expenditure:** ₹0

---

## 1. Unified Intelligence Architecture

```
Student Input (Web Desktop / Mobile Web / Capacitor Android com.xpedition.app)
   │
   ▼
POST /api/xira/workspace/chat  &  POST /api/xira/intelligence
   ├── Auth & Rate Limit (requireServerAuth + enforceRateLimits + PII scrubber)
   ├── Bounded 10-Capability Agent Orchestrator (lib/xira/agents/agentOrchestrator.ts)
   │     ├── Fast-Path Tutor (1-step for simple questions)
   │     ├── Neuro-Symbolic Verification Engine (lib/xira/reason/neuroSymbolicEngine.ts)
   │     ├── Owner-Isolated Hybrid BM25 + TF-IDF + RRF RAG (lib/xira/knowledge/hybridRagEngine.ts)
   │     ├── Live Free Research: Wikipedia + OpenAlex + arXiv + Crossref (researchEngine.ts)
   │     ├── PYQ & Exam Prep Analytics (examPrepEngine.ts)
   │     └── Verification Agent (cross-checks computed results & citations before LLM)
   ├── Intelligent Tutoring System (lib/xira/tutoring/intelligentTutorEngine.ts)
   │     └── BKT Mastery + Knowledge Graph Prerequisites + Active Misconceptions
   └── Free-Tier LLM Chain: Groq Primary -> Gemini Fallback -> Deterministic Fallback
         (Zero paid AI; all 7 experimental/paid flags remain FALSE)

Student Learning Intelligence Core (Phase 7B)
   ├── Typed Knowledge Graph + Interactive Map (lib/adaptive/knowledgeGraph.ts)
   ├── BKT Mastery + Synthetic Calibration Evaluator (lib/adaptive/bktMastery.ts)
   ├── Deterministic FSRS-4.5 Spaced Repetition (lib/adaptive/fsrsScheduler.ts)
   ├── Student Knowledge Digital Twin + XAI + Analytics (lib/adaptive/studentDigitalTwin.ts)
   ├── 10-Track Curriculum Intelligence (lib/curriculum/curriculumIntelligence.ts)
   ├── Knowledge-to-Reality Foundation (lib/adaptive/knowledgeToReality.ts)
   └── Offline-First Shared Foundation (lib/offline/offlineFirstFoundation.ts)
```

---

## 2. Technology-by-Technology Implementation Matrix

| Technology / Capability | Previous Capability | New Phase 7AB Capability | Actual Implementation Files | Verification Evidence | Remaining Limitations | Production Readiness |
|---|---|---|---|---|---|---|
| **Neuro-Symbolic Reasoning** | Basic arithmetic, linear/quadratic (numeric args), polynomial derivative | Full string & numeric algebra, definite integrals, determinants/dot products, combinatorics/Bayes/stats, 9 physics formulas, Gaussian-elimination chemical balancer, 10-dimension unit converter | `lib/xira/reason/neuroSymbolicEngine.ts`, `lib/xira/reason/mathEngine.ts` | **100/100** deterministic math/science cases passed | Symbolic ODEs/PDEs & arbitrary calculus integrals require future optional WASM SymPy/Pyodide | **Ready (Preview & Offline)** |
| **Hybrid RAG & Document Intelligence** | Simple substring scoring in `documentRetrieval.ts` | Semantic-boundary chunker, SHA-256 deduplication, query rewriting, BM25 + trigram cosine + RRF fusion, context compression, strict owner isolation, prompt-injection neutralization | `lib/xira/knowledge/hybridRagEngine.ts` | **100/100** RAG, isolation & injection cases passed | Scanned image PDFs without text layer still require client OCR or transcription | **Ready (Preview)** |
| **Educational Agentic AI** | Single-pass prompt routing | 10 logical capabilities, fast-path simple routing, bounded 4-step execution, Verification Agent, `AbortSignal` cancellation, deadline & token budgets | `lib/xira/agents/agentOrchestrator.ts` | **50/50** orchestration & cancellation cases passed | Multi-step external tool execution intentionally bounded to read-only educational tools | **Ready (Preview)** |
| **Intelligent Tutoring System** | Basic classroom prompt context | Adaptive difficulty from verified mastery, Socratic mode, 3-level hint ladder, worked examples, misconception remediation, prerequisite recommendations | `lib/xira/tutoring/intelligentTutorEngine.ts` | **100/100** tutoring scenarios passed | Real longitudinal pedagogy effectiveness requires student trials | **Ready (Preview)** |
| **Multimodal Input Engine** | Basic file upload & Web Speech | MIME/size/magic-byte validation, honest `ocr_metadata_only` vs `vision_provider` disclosure, handwriting uncertainty warnings | `lib/xira/multimodal/multimodalInputEngine.ts` | **15/15** validation & honesty cases passed | Direct pixel diagram understanding requires vision-capable provider or Phase 7E OCR | **Ready (Preview)** |
| **Research & PYQ Intelligence** | Wikipedia/OpenAlex/arXiv + basic PYQ extraction | Added Crossref DOI search, APA/IEEE formatter, structured comparative report, marks distribution, Bloom difficulty, syllabus coverage, weak-topic mapping | `lib/xira/workspace/researchEngine.ts`, `lib/xira/workspace/examPrepEngine.ts` | **50/50** research & PYQ cases passed | Paywalled full-text articles are never read; metadata/abstracts only | **Ready (Preview)** |
| **Knowledge Graph & BKT** | Prerequisite DAG + BKT heuristics | 10 typed relationship kinds, cross-disciplinary links, interactive map projection, synthetic BKT calibration evaluator (Brier/log-loss) | `lib/adaptive/knowledgeGraph.ts`, `lib/adaptive/bktMastery.ts` | **100/100** KG & BKT cases passed | BKT parameters remain initial heuristics until real cohort calibration | **Ready (Preview)** |
| **FSRS-4.5 Spaced Repetition** | Exponential forgetting heuristic | Exact FSRS-4.5 power-law forgetting curve, 4-rating scale, difficulty mean reversion, overdue queue, daily cap, exam-date compression | `lib/adaptive/fsrsScheduler.ts` | **50/50** FSRS-4.5 cases passed | Uses open-source FSRS-4.5 default weights pending longitudinal cohort fit | **Ready (Preview & Offline)** |
| **Digital Twin, XAI, Curriculum, K2R, Offline** | Scattered recommendations; no K2R or offline contract | Inspectable Digital Twin, evidence-backed XAI (`exposesChainOfThought=false`), 10 curriculum tracks, 6 verified K2R mappings, offline cache & sync queue | `lib/adaptive/studentDigitalTwin.ts`, `lib/curriculum/curriculumIntelligence.ts`, `lib/adaptive/knowledgeToReality.ts`, `lib/offline/offlineFirstFoundation.ts` | **50/50** cross-feature integration cases passed | K2R 3D buildings integrate in Phase 7F; full IndexedDB offline labs in Phase 7E | **Ready (Preview)** |
