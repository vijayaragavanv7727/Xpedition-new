# XPEDITION — Phase 4B.1: XIRA AI Workspace, Document Intelligence, Research & Exam Prep Architecture

## 1. Unified Embedded + Full-Screen State
- Both the Home-embedded XIRA panel (`components/xira/XiraUnifiedWorkspace.tsx`, `variant="embedded"`) and full-screen `/xira` (`variant="fullscreen"`) share the single owner-scoped store in `lib/xira/workspace/conversationStore.ts`.
- Expanding from Home to `/xira` preserves the active conversation, message history, pinned chats, uploaded documents, and preferences seamlessly.

## 2. Provider Chain & Cost Guardrails (₹0)
- **Primary:** Groq Free Tier (`GROQ_API_KEY`).
- **Fallback:** Gemini Free Tier (`GEMINI_API_KEY`).
- **Deterministic Fallback:** Verified math engine (`lib/xira/reason/mathEngine.ts`) + structured educational fallback when free-tier quotas are unavailable.
- **Identity Transparency:** XIRA identifies itself accurately as XPEDITION's educational AI assistant powered by configured AI providers.
- All 7 experimental/paid AI flags remain `false`.

## 3. Document Upload & Intelligence (`/api/xira/workspace/documents`)
- Supported formats: PDF, DOCX, TXT, PNG, JPEG.
- Magic-byte signature verification + MIME + extension allowlist + 8 MB / 120-page caps.
- Page-aware semantic chunking (`lib/xira/workspace/documentIntelligence.ts`) + top-K lexical retrieval + `<UNTRUSTED_STUDENT_DOCUMENTS>` prompt-injection fencing.
- Honest error reporting for scanned/image-only PDFs (never fabricates text).
- Client-side PDF export via `jspdf` (`lib/xira/workspace/pdfExport.ts`).

## 4. Source-Grounded Educational Research (`/api/xira/workspace/research`)
- Queries strictly free, open public educational/academic APIs: **Wikipedia**, **OpenAlex**, and **arXiv** (`lib/xira/workspace/researchEngine.ts`).
- Returns verified clickable citations with provider labels and publication dates; explicitly reports unavailability when offline (zero fabricated URLs/papers).

## 5. Previous-Year Question Paper (PYQ) Intelligence (`/api/xira/workspace/exam-prep`)
- Extracts actual numbered questions, unit headers, and marks from uploaded past papers (`lib/xira/workspace/examPrepEngine.ts`).
- Computes real recurrence frequencies from uploaded papers, clearly distinguishes actual PYQs from AI-generated practice questions, includes an explicit non-guarantee academic integrity disclaimer, and supports PDF export.
