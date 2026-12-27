# XPEDITION — Phase 4B.2: Security, Performance & Known Issues

- **Security:** All AI/document endpoints enforce fail-closed `requireServerAuth`, rate limiting, magic-byte file checks, and PII scrubbing. Zero secrets exposed; no live Supabase changes.
- **Performance:** Reused optimized WebP assets (`176 KB` total) and lazy-loaded Smart Board visual renderers / tools modal (`next/dynamic`, `ssr: false`).
- **Known Issues:** Image-generator subagents returned transient HTTP 503 capacity errors during Phase 4B.2, so the Learn/Class hero and Classroom wooden studio reuse existing verified WebP/study assets + pure CSS/SVG wooden framing with zero broken images and fast load times.
