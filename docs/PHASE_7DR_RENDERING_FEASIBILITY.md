# XPEDITION — Phase 7D-R: Production Rendering & Hosting Feasibility Analysis (Preflight Corrected)

**Transparency Rule:** Every number below is explicitly labeled **`[MEASURED]`** (from actual Colab L4 runs) or **`[ESTIMATED]`** (pending actual MuseTalk v1.5 120s Colab L4 run).

---

## 1. Verified Measured Baselines vs Estimates

| Component | Measured / Estimated Rate | Status | Source |
|---|---:|---|---|
| **Kokoro-82M (`bm_george`) Audio** | `16.8 sec / min` (`0.28× RT`; 37.97s in 10.63s) | **`[MEASURED]`** | Colab L4 Run 1 (`professor_manifest.json`) |
| **EchoMimic V2 Accelerated** *(Rejected)* | `2,400 GPU sec / min` (`40.0× RT`; 4s in 160s) | **`[MEASURED]`** | Colab L4 Run 2 (Owner Rejected) |
| **EchoMimic V2 Standard** *(Rejected)* | `15,880 GPU sec / min` (`264.7× RT`; 3s in 794s) | **`[MEASURED]`** | Colab L4 Run 2 (Owner Rejected) |
| **MuseTalk v1.5 (1080p, FP16, L4)** *(Selected)* | `~60–110 GPU sec / min` (`~1.0–1.8× RT`) | **`[ESTIMATED]`** | Will be replaced by exact `measuredGpuSecPerVideoMin` from Stage 6 |
| **Web H.264 720p (`+faststart`, ~928 kbps)** | `~6.96 MB / min` | **`[ESTIMATED]`** | Standard CRF 20 H.264 + 128 kbps AAC |
| **Web H.264 1080p (`+faststart`, ~1.9 Mbps)** | `~14.25 MB / min` | **`[ESTIMATED]`** | Standard CRF 20 1080p + 128 kbps AAC |
| **Smartboard-Only Audio (96 kbps AAC)** | `~0.72 MB / min` | **`[ESTIMATED]`** | Standard 96 kbps mono/stereo AAC |

---

## 2. Corrected Full-Length Five-Course Calculations (Hybrid 45% Professor Video / 55% Interactive Smartboard)

Previous calculations assumed compact 80-minute courses. Below are the corrected calculations for **two realistic full-length professional course scopes** across all 5 flagship courses (Python, AI & ML, SQL & DBMS, Git & GitHub, GenAI & Prompt Engineering):

| Scope | Total Instructional Time (5 Courses) | Professor Video (45% Hybrid) | Smartboard Audio-Only (55%) | Kokoro Audio Time `[MEASURED RATE]` | MuseTalk L4 GPU Time `[ESTIMATED: 60–110s/min]` | 720p Storage `[ESTIMATED]` | 1080p Storage `[ESTIMATED]` |
|---|---:|---:|---:|---:|---:|---:|---:|
| **Standard Full Courses (5 hrs / course)** | `1,500 min` (`25 hrs`) | `675 min` (`11.25 hrs`) | `825 min` | `7.0 hrs` (CPU/GPU) | **`11.25 – 20.6 GPU hrs`** | **`5.29 GB`** (`4.70 GB` vid + `0.59 GB` aud) | **`10.21 GB`** |
| **Comprehensive Courses (8 hrs / course)** | `2,400 min` (`40 hrs`) | `1,080 min` (`18.0 hrs`) | `1,320 min` | `11.2 hrs` (CPU/GPU) | **`18.0 – 33.0 GPU hrs`** | **`8.47 GB`** (`7.52 GB` vid + `0.95 GB` aud) | **`16.34 GB`** |

### Why EchoMimic V2 Was Mathematically Impossible for Full-Length Courses `[MEASURED]`
- On Standard 5-hour courses (`675 min` Professor video):
  - EchoMimic V2 Accelerated (`40× RT`): **`450 GPU hours`** (impossible on Colab Pro).
  - EchoMimic V2 Standard (`264.7× RT`): **`2,978 GPU hours`** (`124 continuous days`!).
- **Conclusion:** MuseTalk v1.5 + Hybrid 45%/55% Smartboard is the **only** ₹0 architecture capable of rendering 5 full-length courses within existing Colab Pro compute quotas (`11–33 GPU hours` batched across courses, **not** 450–2,978 hours).

---

## 3. Storage & Bandwidth Feasibility (₹0 Additional Expenditure)
- **Git / Vercel Warning:** Full-length course MP4s (`5.3 – 16.3 GB`) MUST **NOT** be committed into Git or Vercel `public/`. Serve bulk course videos from zero-egress object storage (e.g., Cloudflare R2 free tier: `10 GB` storage, zero egress fees — fits all 5 Standard 720p courses at `5.29 GB` or Comprehensive 720p at `8.47 GB` within the `10 GB` free tier!).
- **Monthly Bandwidth (`[ESTIMATED]` at 720p ~7 MB/min):**
  - 100 active students × 90 min/mo = **`~63 GB / mo`**
  - 500 active students × 90 min/mo = **`~315 GB / mo`**
  - 2,000 active students × 90 min/mo = **`~1.26 TB / mo`**
