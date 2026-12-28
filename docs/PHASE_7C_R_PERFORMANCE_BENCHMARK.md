# XPEDITION — Phase 7C-R Performance Benchmark Report

**Date:** 2026-12-28  
**Test Environment:** Local compiled Next.js 14.2.35 production build (`next start`), headless Chromium with ANGLE SwiftShader WebGL (desktop `1366×860` and mobile portrait `390×844` Android UA emulation).  
**Honesty Disclosure:** Browser mobile emulation is **NOT** physical Android hardware testing. Physical Android verification remains required by the owner on the updated Preview deployment.

---

## 1. Automated Stabilization Suite (`test/phase7crStabilization.test.ts`)

| Category | Cases Executed | Result | Measured Duration |
|---|---:|---|---:|
| Universal Topic-Routing (112 valid STEM/CS/Unicode/special-char + 12 XSS/SQLi/malformed rejections) | 124 | **124/124 PASS** | included in 48 ms |
| Non-Blocking Assessment Prep (35 cold + 35 versioned cache hits + parallel single-flight) | 36 | **36/36 PASS** | max **4 ms** |
| Navigation SWR Cache & Cross-User Isolation (50 repeated navs across 5 pages) | 52 | **52/52 PASS** | **5 fetches** for 50 navs |
| World Progressive 3D & Data Abstraction Image Relevance Guards | 5 | **5/5 PASS** | included in 48 ms |
| **Total Phase 7C-R Suite** | **217** | **217/217 PASS** | **48 ms** |

---

## 2. Live Chromium Navigation Measurements (Compiled Production Build)

### Cold Navigation (DOMContentLoaded)
| Route | Measured Time (ms) |
|---|---:|
| `/home` | 808 ms |
| `/learn` | 376 ms |
| `/laboratory` | 857 ms |
| `/passport` | 511 ms |
| `/profile` | 232 ms |
| `/xira` | 443 ms |

### Warm Navigation (54 Full-Page Samples: 9 Cycles × 6 Core Routes)
- **Sample Count:** 54
- **Median:** **567 ms**
- **p95:** **1,372 ms**
- **Console / Page Errors:** **0**

---

## 3. End-to-End Browser Topic-Routing Checks

| Topic | Measured Load (ms) | Invalid-ID Error Shown? | Status |
|---|---:|---|---|
| `Database Management Systems (DBMS & SQL)` | 938 ms | No | **PASS** |
| `Data Structures & Algorithms (DSA)` | 967 ms | No | **PASS** |
| `C++` | 511 ms | No | **PASS** |
| `C#` | 493 ms | No | **PASS** |
| `AI & DS` | 680 ms | No | **PASS** |
| `Curated Neural Networks` (`neural_network_basics`) | 1,012 ms | No | **PASS** |

---

## 4. World Progressive 3D Loading & 20-Cycle Stability

| Scenario | Before (Physical Android Report) | After (Measured in Chromium SwiftShader) |
|---|---|---|
| Mobile Portrait (`390×844`, Android UA) | ~120,000 ms blank/black screen | **2,965 ms** to interactive genuine 3D (`data-quality="low"`, Academy Hall + Workshop + Villagers + Waterfall rendered) |
| Desktop (`1366×860`) | Monolithic Suspense blocked all meshes | **8,712 ms** under CPU SwiftShader; Stage 2 terrain & waterfall visible immediately |
| 20 Repeated World Entry/Exit Cycles | Unverified | **20/20 completed**, 0 crashes, 0 page errors (median 6,720 ms, p95 12,234 ms under software SwiftShader) |

---

## 5. Regression Suites & Hosted Supabase Cloud Sync

- **Live Hosted Supabase (`trkiwjifuaaeitvyxwpb`) Cloud Sync & RLS Verification:** **12/12 PASS** (disposable test users provisioned, real GoTrue sign-in, Classroom hyphenated-slug write + idempotent upsert, Virtual Lab write + idempotent re-submit, cross-device readback confirming `Rows=1`, cross-user RLS read/write blocked, disposable users deleted).
- `test/phase7cVirtualLabs.test.ts`: **1,000/1,000 PASS**
- `test/phase7abBenchmark.test.ts`: **650/650 PASS**
- `test/phase6AndroidApp.test.ts`: **8/8 PASS**
- `npm run typecheck`: **0 errors**
- `npm run lint`: **0 errors**
- `npm run build`: **Clean production build (exit code 0)**
