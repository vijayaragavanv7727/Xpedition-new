# XPEDITION — Phase 7D-R: Production Rendering & Hosting Feasibility Analysis (Gate 8)

## 1. Hybrid Classroom Ratio (Why Full-Screen 100% Video Is Rejected)
In XPEDITION's **Hybrid Interactive Professor Classroom**, the AI Professor does NOT need to be rendered full-screen for 100% of every course minute:
- **Professor On-Camera Segments (~45% of lesson duration):** Introductions, conceptual intuition, common mistakes, student check-ins, and summaries.
- **Interactive Smartboard Primary Segments (~55% of lesson duration):** Live runnable Python/SQL/Git code execution, step-by-step trace visualization, interactive diagrams, and exercises (rendered natively in React with Kokoro audio narration — **0 GPU video rendering seconds, ~15 KB/s audio bandwidth**).

---

## 2. Five Flagship Courses — Scope & Rendering Math

Assume 5 flagship courses averaging **10 lessons × 8 minutes = 80 minutes per course** (**400 total instructional minutes** across all 5 courses):
- **Total Instructional Time:** `400 minutes` (`6.67 hours`)
- **Professor Video Footage Required (45% Hybrid On-Camera Ratio):** `180 minutes` (`3.0 hours` of rendered lip-synced video)
- **Smartboard-Only Audio Narration (55% Ratio):** `220 minutes` (Kokoro-82M CPU/GPU audio only)

### A. GPU Rendering Speed & Colab Pro Quota Comparison
| Engine | Measured / Verified Speed on Colab L4 (22 GB) | GPU Sec per Finished Video Min | Time for 120s Demo (2 min) | Time for 5 Courses (180 min Video) | Colab Pro Feasibility (₹0 extra) |
|---|---|---:|---:|---:|---|
| **EchoMimic V2 Standard** *(Rejected)* | Measured: 794s for 3s (`264.7×` RT) | `15,880 s` (`4.4 hrs/min`) | `8.8 hours` | **`794 hours`** | **IMPOSSIBLE** |
| **EchoMimic V2 Accel** *(Rejected)* | Measured: 160s for 4s (`40×` RT) | `2,400 s` (`40 min/min`) | `1.33 hours` | **`120 hours`** | **IMPOSSIBLE + Rejected Quality** |
| **MuseTalk v1.5 (FP16, batch=8)** *(Selected)* | ~0.8–1.5× RT on L4 (`~1.2×` nominal) | **`~50–90 GPU sec/min`** | **`~2–4 minutes`** | **`~2.5–4.5 GPU hours`** | **HIGHLY FEASIBLE** (fits comfortably within existing Colab Pro compute units) |
| **Kokoro-82M Audio (Measured Run 1)** | Measured: 10.63s for 37.97s (`0.28×` RT) | **`16.8 sec/min`** | **`~34 seconds`** | **`~1.12 hours`** (for all 400 min) | **HIGHLY FEASIBLE** |

*Note: Exact MuseTalk v1.5 `gpuSecPerVideoMin` will be updated with actual measured telemetry as soon as Cell 6 of `xpedition_professor_master_production.ipynb` finishes on Colab L4.*

---

## 3. Storage & Monthly Bandwidth Projections

### A. Storage Footprint (CRF 20, H.264 720p/1080p Web-Optimized `+faststart`)
- **720p Studio Stage Crop / Stream (~800 kbps video + 128 kbps AAC = ~928 kbps = `~6.96 MB/min`):**
  - 120-second demo: **`~13.9 MB`**
  - All 5 courses (`180 min` Professor video): **`~1.25 GB`**
  - Smartboard-only audio (`220 min` AAC 96 kbps = `~0.72 MB/min`): **`~158 MB`**
  - **Total 5-Course Media Storage:** **`~1.41 GB`** (well within free/standard cloud object storage tiers, e.g., Cloudflare R2 free tier 10 GB / Supabase Storage).
- **1080p Full-HD Archive (~1.8 Mbps = `~13.5 MB/min`):**
  - 120-second demo: **`~27 MB`**
  - All 5 courses (`180 min` video): **`~2.43 GB`**

### B. Monthly Streaming Bandwidth Estimate
| Active Students / Month | Avg. Video Watched / Student | Monthly Bandwidth (720p @ ~7 MB/min) | Hosting Strategy (₹0 Target) |
|---:|---:|---:|---|
| 100 students | 60 min/mo | **~42 GB / mo** | Cloudflare R2 / CDN-cached static delivery (zero egress fees on R2 free tier) |
| 500 students | 60 min/mo | **~210 GB / mo** | Cloudflare R2 (unlimited zero-egress via public CDN bucket) + HTTP Range streaming |
| 2,000 students | 60 min/mo | **~840 GB / mo** | Cloudflare R2 + adaptive 480p mobile / 720p desktop ladder |

### C. Mobile & Android WebView Performance
- Encoding with `-movflags +faststart`, `-pix_fmt yuv420p`, H.264 High/Main profile, and `playsInline` ensures hardware-accelerated decoding on mid-range Android devices (0% CPU software decode overhead) and instant first-frame playback over 4G mobile networks.
- **Additional Financial Expenditure:** **₹0** (uses existing Colab Pro, existing Supabase/Vercel Preview, and open-weight Apache-2.0 / MIT models).
