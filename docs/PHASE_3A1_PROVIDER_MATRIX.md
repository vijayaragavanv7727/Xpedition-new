# XPEDITION Phase 3A.1 — Multimedia Provider Matrix, Licensing & Quota Policy

- **Date:** 2026-12-26
- **Policy:** ₹0 additional expenditure; zero scraping; zero rehosting of copyrighted videos; explicit `'unknown'` when rights are indeterminable.

---

## 1. Provider Capability & Compliance Matrix

| Provider | ID | Auth Required | Live Verification Status (2026-12-26) | Supported Media | License & Attribution Policy | Embedding Permission | Commercial Use | Conservative Daily Cap & Cache TTL |
|---|---|---|---|---|---|---|---|---|
| **Wikimedia Commons** | `wikimedia_commons` | None (User-Agent header required) | **Verified Live** (`4-Stroke-Engine-with-airflows.gif`, CC BY-SA 3.0, 7 results, 1,542 ms; note: CirrusSearch intermittently returned `cirrussearch-too-busy-error` on 2 queries, handled cleanly by error/fallback guard) | Static photos, scientific illustrations, SVG diagrams, animated GIFs, WebM/OGV videos | Allowlist only: CC0, Public Domain, CC BY, CC BY-SA (NC/ND/fair-use rejected); mandatory author + license deed URL | `allowed` (direct `upload.wikimedia.org`) | `allowed` | 500 req/day · 24h TTL |
| **NASA Image & Video Library** | `nasa_library` | None (Official public API `images-api.nasa.gov`) | **Verified Live** (Saturn rings: 6 results, 1,017 ms; JWST Carina Nebula: 3 results, 405 ms; live cache cold 354 ms → warm 1 ms) | Astronomy, planetary science, space engineering & satellite imagery | NASA Media Usage Guidelines (US Gov Public Domain), with automated third-party copyright check flagging non-PD credits as `commercialUsePermission: 'unknown'` | `allowed` (`images-assets.nasa.gov`) | `allowed` (pure NASA) / `unknown` (third-party credit) | 400 req/day · 24h TTL |
| **Openverse** | `openverse` | None for anonymous tier (OAuth optional for higher limits) | **Verified Live** (`plant leaf chloroplast`: 6 results, 1,440 ms, `CC BY 2.0`) | Openly licensed educational photography & illustrations | API filtered strictly to `cc0,pdm,by,by-sa`, `mature=false`; creator, license & landing URL mandatory | `allowed` (HTTPS verified) | `allowed` | 80 req/day (under ~100/day anonymous tier) · 12h TTL |
| **YouTube Data API v3 + Official IFrame Player** | `youtube_official` | `YOUTUBE_API_KEY` (configured server-side in `.env.local`) | **Verified Live (10/10 concepts, 40/40 embeddable public videos, 476.2 ms cold → 0.043 ms warm, 1,010/10,000 daily units)** — see `docs/PHASE_3A1_YOUTUBE_LIVE_VERIFICATION.md` | Educational & experiment videos (`videoEmbeddable=true`, `privacyStatus=public`, 20s–1800s) | Standard YouTube License or CC BY 3.0 via official `youtube-nocookie.com/embed/{id}`; zero scraping, zero downloading/rehosting; official controls/branding/ads preserved | `allowed` (verified via `videos.list` `status.embeddable`) | `unknown` (Standard) / `allowed` (CC BY) | 60 searches/day (conservative within 10,000 free units/day where `search.list` = 100 units) · **≤ 6h metadata TTL** (enforced in code & SQL RPC) |
| **Curated OER (PhET, OpenStax, MIT OCW)** | `oer_curated` | None | **Verified Deterministic Catalog** | PhET HTML5 interactive simulations (embeddable); OpenStax & MIT OCW external links | PhET: CC BY 4.0; OpenStax: CC BY 4.0; MIT OCW: CC BY-NC-SA 4.0 (`non_commercial`, `external_link_only`) | `allowed` (PhET only) / `external_link_only` (OpenStax, MIT OCW) | `allowed` (PhET/OpenStax) / `non_commercial` (MIT OCW) | Local catalog · 168h TTL |
| **XPEDITION Deterministic Visual Engines** | `xpedition_deterministic` | None (local) | **Verified Deterministic** (12 SVG diagrams, math graphs, 19 simulations, 8 3D presets) | Math graphs, interactive simulations, procedural 3D, diagrams, text fallback | Original XPEDITION programmatic visual specifications | `allowed` | `allowed` | Unlimited local · 0 API cost |

---

## 2. Explicit Compliance Guardrails

1. **YouTube API Services Terms:** Never scrapes web HTML or unauthorized transcripts; never downloads or rehosts streams; never hides official player controls, YouTube branding, attribution, or ads; never autoplays audio or plays in the background; caps metadata TTL at ≤ 6 hours both in `quotaCache.ts` and `xp_upsert_multimedia_resource_v1`.
2. **Wikimedia Commons Policy:** Sends descriptive `User-Agent` header (`XIRA-Vision/0.1`), enforces `upload.wikimedia.org` / `commons.wikimedia.org` host allowlists, rejects NC/ND/stock-watermarked media, and detects `cirrussearch-too-busy-error` cleanly.
3. **NASA Third-Party Rights:** Inspects `secondary_creator` and `description` for third-party copyright notices (`©`, `copyright`, `Getty`, `AP Photo`, `courtesy of`) and downgrades `commercialUsePermission` to `'unknown'` whenever detected.
4. **OER Embedding Restraint:** OpenStax and MIT OCW are strictly rendered as attributed external source links (`external_link_only`) rather than assumed embeddable.
