# XPEDITION — Phase 4B.1: Document Intelligence Specification

- **Endpoint:** `POST /api/xira/workspace/documents`
- **Engine:** `lib/xira/workspace/documentIntelligence.ts`
- **Supported Formats:** PDF (`%PDF-`), DOCX (`PK\x03\x04` → `word/document.xml` via `zlib`), TXT (UTF-8), PNG (`\x89PNG`), JPEG (`\xFF\xD8\xFF`).
- **Limits:** 8 MB max size, 120 pages max, 1,200-char overlapping page-aware chunks (`150`-char overlap), top-5 chunk retrieval per query.
- **Security:** Binary magic-byte checks, executable/script rejection, `<UNTRUSTED_STUDENT_DOCUMENTS>` prompt-injection fencing, user consent toggle in XIRA Settings.
- **PDF Export:** Client-side study export via `jspdf` (`lib/xira/workspace/pdfExport.ts`).
