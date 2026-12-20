# XIRA AI — API Reference (`v1`, Developer Preview `0.1.0-preview`)

**Base Path:** `/api/xira/v1/[capability]`  
**Response Headers (All Endpoints):**
- `X-XIRA-Product: XIRA AI`
- `X-XIRA-Version: 0.1.0-preview`
- `X-XIRA-API-Version: v1`
- `Cache-Control: no-store`

---

## 1. Authentication, Rate Limiting & Error Contract

- **Authentication:** Every endpoint requires a valid Supabase authenticated session via `requireServerAuth`. Fails closed with `503` if Supabase env vars are missing, or `401` if unauthenticated.
- **Body Size Limit:** `24 KB` max JSON payload (`413` on overflow).
- **Rate Limits:** Per-learner rate limits enforced via `enforceRateLimits` (`429` with `Retry-After` & rate-limit headers).
- **Standard Envelope:**
```json
{
  "ok": true,
  "data": {},
  "meta": {
    "product": "XIRA AI",
    "version": "0.1.0-preview",
    "apiVersion": "v1",
    "capability": "reason",
    "provider": "deterministic",
    "modelUsed": "xira-reason-math-v0.1",
    "cached": false,
    "latencyMs": 2,
    "deterministicVerified": true
  }
}
```

---

## 2. Endpoints

| Method | Endpoint | Request Body | Behavior |
|---|---|---|---|
| `GET` | `/api/xira/v1/status` | — | Returns product info, `paidAiEnabled`, `sarvamTtsEnabled`, provider health, daily usage snapshot, SLM availability, and knowledge index stats. |
| `GET` | `/api/xira/v1/models` | — | Lists all registered models (Groq, Gemini Free, Experimental SLM, Deterministic engines) with licenses, capabilities, and honest evaluation status. |
| `POST` | `/api/xira/v1/reason` | `{ "query": "derivative of 3x^2 + 4x - 5" }` or `{ "matrixA": [[1,2]], "matrixB": [[3],[4]] }` or `{ "formulaId": "newtons_second_law", "variables": { "m": 5, "a": 3 } }` | Zero-`eval` deterministic calculation with step-by-step verification. |
| `POST` | `/api/xira/v1/knowledge` | `{ "query": "Binary Search", "subject": "Computer Science", "topK": 4, "allowNetwork": true }` | BM25 educational RAG retrieval with OER license metadata, untrusted-data wrapping, and verified URL allowlist. |
| `POST` | `/api/xira/v1/visual-plan` | `{ "conceptName": "Photosynthesis", "stepTitle": "Chloroplast Anatomy", "subject": "Biology", "allowWikimediaRetrieval": true }` | Generates typed `VisualPlan`, validates programmatic `VisualSpec`, optionally attaches CC/PD Wikimedia reference image, and caches result. |
| `POST` | `/api/xira/v1/narration` | `{ "conceptSlug": "photosynthesis", "stepId": "s2", "stepTitle": "Chloroplast", "buddyDialogue": "...", "visualSpec": {} }` | Builds visual-synchronized Buddy narration cues for Browser Web Speech API (`sarvamEnabled: false`). |
| `POST` | `/api/xira/v1/curriculum` | `{ "query": "Gradient Descent", "difficulty": "intermediate" }` | Concept normalization, ambiguity detection, curated check, and adaptive step-count sizing. |
| `POST` | `/api/xira/v1/lesson` | `{ "query": "Database Normalization", "difficulty": "intermediate", "language": "english", "adaptiveProfile": {} }` | Runs curated/cache/staged universal lesson generation pipeline. |
| `POST` | `/api/xira/v1/chat` | `{ "message": "Why does this layer matter?", "stepContext": { ... }, "adaptiveProfile": {} }` | Step-grounded, visual-aware contextual chat with lesson-isolated memory and deterministic math augmentation. |
| `POST` | `/api/xira/v1/explain` | `{ "message": "Explain simpler", "stepContext": { ... } }` | Adaptive concept/diagram explanation grounded in XIRA Knowledge and XIRA Reason. |
| `POST` | `/api/xira/v1/assessment` | `{ "message": "Check my understanding of 3NF", "stepContext": { ... } }` | Conceptual assessment guidance without leaking private data or unverified claims. |
