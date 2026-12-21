# XPEDITION Phase 2C — XIRA Vision & Real Classroom Browser Verification Report

**Date:** 2026-12-21  
**Browser Engine:** Real Headless Chromium (Playwright) against local XPEDITION server (`127.0.0.1:3098`)  
**Screenshots Directory:** `test/artifacts/phase2c-browser/`

---

## 1. Real Browser Classroom Verification (**6 / 6 PASSED**)

| Check | Viewport | Route / Concept | Measured Result | Screenshot |
|---|---|---|---|---|
| **B1** | `1920×1080` | `/login` | Clean render, `scrollW=1920/1920` (0 overflow) | `login-1920x1080.png` |
| **B2** | `1920×1080` | `/class?concept=neural_network_basics&step=2` | **Activation Functions** (`step-02-activation-functions.jpeg`, `naturalWidth=1536px`), Buddy left (`x=116`) < XIRA right (`x=1608`), single-line `POWERED BY XIRA AI` badge, `scrollW=1920/1920` | `neural-step2-1920x1080.png` |
| **B3** | `1920×1080` | `/class?concept=neural_network_basics&step=3` | **Forward Propagation** (`step-03-forward-propagation.png`, `naturalWidth=1672px`, zero Activation mismatch), `PoweredByXIRA=true`, `scrollW=1920/1920` | `neural-step3-1920x1080.png` |
| **B4** | `1920×1080` | `/class?concept=binary_search` | Curated Binary Search Smart Board (`29` SVG elements), Buddy left, XIRA right, `scrollW=1920/1920` | `binary-search-1920x1080.png` |
| **B5** | `1280×720` | `/class?concept=dc_motor` | Responsive laptop viewport, DC Motor classroom rendered cleanly, `scrollW=1280/1280` | `dc-motor-1280x720.png` |
| **B6** | `390×844` | `/class?concept=neural_network_basics&step=2` | Mobile responsive stacking, readable content, `scrollW=390/390` (0 horizontal scroll) | `neural-mobile-390x844.png` |

Visual inspection of rendered PNGs (`neural-step2-1920x1080.png`, `neural-step3-1920x1080.png`, `binary-search-1920x1080.png`) confirmed:
- Buddy remains on the left, Smart Board centered, XIRA on the right, toolbar cleanly centered at bottom.
- Caught and fixed minor 2-line wrap on the `POWERED BY XIRA AI` header pill during screenshot review.
- All 10 original Neural Networks images verified intact on disk and unoverwritten.

## 2. XIRA Vision AI Image-Generation Provider Evaluation & Hardening
- **Evaluation Verdict:** No zero-cost, zero-card production-reliable developer API for FLUX/SDXL exists without billing or restrictive quotas. Consumer subscriptions are NOT automated against terms.
- **License Audit:**
  - `black-forest-labs/FLUX.1-schnell`: **Apache 2.0** (commercial weights permitted; requires >= 12 GB VRAM GPU).
  - `black-forest-labs/FLUX.1-dev`: **Non-Commercial License** (excluded from commercial weight hosting).
  - `stabilityai/sdxl-base-1.0`: **CreativeML Open RAIL++-M** (requires >= 8–12 GB VRAM GPU).
- **Actual AI-Generated Images Produced:** **0** (`COMFYUI_ENABLED=false`, `PAID_AI_ENABLED=false`). Honestly classified as **unconfigured / unavailable** under zero-cost policy.
- **Hardened Workflow (`lib/xira/vision/imageGenAdapter.ts`):**
  - `buildEducationalImagePrompt()` explicitly forbids AI-rendered text so scientific labels are always overlaid programmatically.
  - Enforces bounded request queue (`maxQueueSize=6`), in-flight deduplication, SHA-256 caching, strict output validation (`image/png|jpeg|webp` only, untrusted AI SVG rejected, `<= 4 MB`, `384–2048px`, cloud metadata SSRF blocked), deterministic-math bypass (mathematical graphs never use AI raster images), and instant fallback to programmatic SVG + licensed Wikimedia Commons OER (`CC BY 2.0` live-verified in `1,626 ms`).
