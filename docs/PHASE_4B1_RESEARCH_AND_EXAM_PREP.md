# XPEDITION — Phase 4B.1: Research & Exam Prep (PYQ) Intelligence

## 1. Source-Grounded Research
- **Endpoint:** `POST /api/xira/workspace/research`
- **Engine:** `lib/xira/workspace/researchEngine.ts`
- **Open ₹0 Providers:** Wikipedia API, OpenAlex Academic Works API, arXiv Public API.
- **Non-Fabrication Guarantee:** Every citation carries `verificationStatus: 'verified_live'`, clickable URL, provider, and publication date when available. Offline/empty results explicitly report unavailability.

## 2. Previous-Year Question Paper (PYQ) Analysis
- **Endpoint:** `POST /api/xira/workspace/exam-prep`
- **Engine:** `lib/xira/workspace/examPrepEngine.ts`
- **Capabilities:** Extracts actual numbered questions, unit labels, and marks from uploaded past papers; calculates recurrence frequency across uploaded papers; separates `actual_pyq` from `ai_practice`; generates unit-wise revision notes and a model practice paper exportable as PDF with an explicit non-guarantee academic integrity notice.
