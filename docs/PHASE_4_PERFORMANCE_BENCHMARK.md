# XPEDITION Phase 4 — Complete Before vs. After Performance Benchmark

> **Baseline Checkpoint:** `ae1565c` | **Optimized Branch:** `phase-4/performance-optimization`  
> **Test Environment:** Local Windows 11 laptop (16 GB RAM, integrated Intel graphics), Next.js `14.2.35` production build (`next start`), Headless Chromium (`1920x1080` & `390x844`), isolated Docker `postgres:16-alpine`.  
> **Measurement Limitations:** All browser numbers are controlled local laboratory measurements (`n = 3` visits per route: 1 cold + 2 warm median; `n = 3` per PG query) — NOT real-user field Core Web Vitals (CrUX) or remote network latency.

---

## 1. Next.js Production Build JavaScript Bundle Comparison (`next build` First Load JS)

| Metric (First Load JS, gzipped) | Test Environment | Baseline (`ae1565c`) | Optimized (Phase 4) | Absolute Diff | % Diff | Measurements (`n`) | Limitations |
|---|---|---:|---:|---:|---:|---:|---|
| **`/class/[conceptId]`** | Next.js 14.2.35 `next build` | `619 kB` | **`289 kB`** | **`-330 kB`** | **`-53.3%`** | 1 build each | Gzipped static initial chunks (lazy chunks load on demand) |
| **`/class`** | Next.js 14.2.35 `next build` | `619 kB` | **`297 kB`** | **`-322 kB`** | **`-52.0%`** | 1 build each | Same |
| **`/learn/[conceptId]`** | Next.js 14.2.35 `next build` | `571 kB` | **`442 kB`** | **`-129 kB`** | **`-22.6%`** | 1 build each | `jspdf` deferred to PDF export button click |
| **`/xira`** | Next.js 14.2.35 `next build` | `443 kB` | **`249 kB`** | **`-194 kB`** | **`-43.8%`** | 1 build each | `Three.js` removed via lazy `BuddyScene` |
| **`/teach`** | Next.js 14.2.35 `next build` | `703 kB` | **`561 kB`** | **`-142 kB`** | **`-20.2%`** | 1 build each | Same |
| **`/history`** | Next.js 14.2.35 `next build` | `381 kB` | **`186 kB`** | **`-195 kB`** | **`-51.2%`** | 1 build each | Same |
| **`/design-system`** | Next.js 14.2.35 `next build` | `300 kB` | **`105 kB`** | **`-195 kB`** | **`-65.0%`** | 1 build each | Same |
| **`/world`** | Next.js 14.2.35 `next build` | `96.7 kB` | `97.2 kB` | `+0.5 kB` | `+0.5%` | 1 build each | +0.5 kB for `React.memo` + `visibilitychange` hook |
| **Shared JS by all routes** | Next.js 14.2.35 `next build` | `87.8 kB` | `88.2 kB` | `+0.4 kB` | `+0.5%` | 1 build each | Within ~0.4 kB parity; zero regressions on unaffected pages |
| **Middleware** | Next.js 14.2.35 `next build` | `81.2 kB` | `81.2 kB` | `0.0 kB` | `0.0%` | 1 build each | Unchanged |

---

## 2. Chromium Runtime Performance Comparison (Warm Median, `1920x1080`, `n = 3`)

| Route & Metric | Test Environment | Baseline | Optimized | Absolute Diff | % Diff | `n` | Limitations |
|---|---|---:|---:|---:|---:|---:|---|
| `/class/neural_network_basics` — **JS Transfer** | Chromium 1920x1080, `next start` | `2528.7 KB` | **`1283.8 KB`** | `-1244.9 KB` | **`-49.2%`** | 3 | Local loopback |
| `/class/neural_network_basics` — **Img Transfer** | Chromium 1920x1080, `next start` | `3806.3 KB` | **`2807.3 KB`** | `-999.0 KB` | **`-26.2%`** | 3 | Removed global World PNG preload |
| `/class/neural_network_basics` — **Total Transfer** | Chromium 1920x1080, `next start` | `6762.2 KB` | **`4517.3 KB`** | `-2244.9 KB` | **`-33.2%`** | 3 | Local loopback |
| `/class/neural_network_basics` — **Warm FCP** | Chromium 1920x1080, `next start` | `1158 ms` | **`260 ms`** | `-898 ms` | **`-77.5%`** | 3 | Lab metric (not field CrUX) |
| `/class/neural_network_basics` — **Warm LCP** | Chromium 1920x1080, `next start` | `1382 ms` | **`260 ms`** | `-1122 ms` | **`-81.2%`** | 3 | Target `<= 2500 ms` met |
| `/class/neural_network_basics` — **Warm TBT** | Chromium 1920x1080, `next start` | `116.0 ms` | **`0.0 ms`** | `-116.0 ms` | **`-100.0%`** | 3 | Long-task observer (>50ms) |
| `/class/neural_network_basics` — **Script Duration** | Chromium CDP `Performance.getMetrics` | `214.5 ms` | **`54.5 ms`** | `-160.0 ms` | **`-74.6%`** | 3 | Main-thread JS execution |
| `/class/neural_network_basics` — **JS Heap Used** | Chromium CDP `JSHeapUsedSize` | `6.97 MB` | **`4.81 MB`** | `-2.16 MB` | **`-31.0%`** | 3 | Post-load snapshot |
| `/class/neural_network_basics` — **Next-Step Interaction** | Chromium cold click-to-settle | `475 ms` | **`186 ms`** | `-289 ms` | **`-60.8%`** | 1 | Target `<= 200 ms` met |
| `/class/quadratic_equations` — **JS Transfer** | Chromium 1920x1080, `next start` | `2528.7 KB` | **`1330.8 KB`** | `-1197.9 KB` | **`-47.4%`** | 3 | Local loopback |
| `/class/quadratic_equations` — **Warm LCP** | Chromium 1920x1080, `next start` | `1158 ms` | **`340 ms`** | `-818 ms` | **`-70.6%`** | 3 | Lab metric |
| `/class/quadratic_equations` — **JS Heap Used** | Chromium CDP | `6.92 MB` | **`5.06 MB`** | `-1.86 MB` | **`-26.9%`** | 3 | Post-load snapshot |
| `/learn/neural_network_basics` — **JS Transfer** | Chromium 1920x1080, `next start` | `2113.2 KB` | **`1718.4 KB`** | `-394.8 KB` | **`-18.7%`** | 3 | `jspdf` deferred |
| `/learn/neural_network_basics` — **Total Transfer** | Chromium 1920x1080, `next start` | `3480.0 KB` | **`2085.2 KB`** | `-1394.8 KB` | **`-40.1%`** | 3 | Removed global World PNG preload |
| `/learn/neural_network_basics` — **Warm LCP** | Chromium 1920x1080, `next start` | `434 ms` | **`152 ms`** | `-282 ms` | **`-65.0%`** | 3 | Lab metric |
| `/xira` — **JS Transfer** | Chromium 1920x1080, `next start` | `1988.7 KB` | **`1249.6 KB`** | `-739.1 KB` | **`-37.2%`** | 3 | `Three.js` removed |
| `/xira` — **Warm LCP** | Chromium 1920x1080, `next start` | `476 ms` | **`110 ms`** | `-366 ms` | **`-76.9%`** | 3 | Lab metric |
| `/premium` — **JS Transfer** | Chromium 1920x1080, `next start` | `1947.7 KB` | **`1208.1 KB`** | `-739.6 KB` | **`-38.0%`** | 3 | `Three.js` removed |
| `/login` — **Img Transfer** | Chromium 1920x1080, `next start` | `1057.0 KB` | **`58.0 KB`** | `-999.0 KB` | **`-94.5%`** | 3 | Removed unused World preload |
| `/world` — **Warm LCP** | Chromium 1920x1080, `next start` | `706 ms` | **`142 ms`** | `-564 ms` | **`-79.9%`** | 3 | COC artwork preserved (`2130.4 KB` unchanged) |
| `/learn` — **Warm LCP** | Chromium 1920x1080, `next start` | `1104 ms` | **`240 ms`** | `-864 ms` | **`-78.3%`** | 3 | Lab metric |
| `/experience` (redirects `/onboarding`) — **Warm TBT** | Chromium 1920x1080, `next start` | `464.5 ms` | **`19.5 ms`** | `-445.0 ms` | **`-95.8%`** | 3 | Lab metric |

All 12 routes recorded **CLS `<= 0.03`** (well under the `<= 0.1` target).

---

## 3. AI, Lesson Engine, Adaptive Graph & PostgreSQL Benchmarks

| Subsystem & Metric | Test Environment | Baseline | Optimized | Absolute Diff | % Diff | `n` | Limitations |
|---|---|---:|---:|---:|---:|---:|---|
| **XIRA `explainOrChat` (5 concurrent identical)** | Node.js mocked orchestrator (`P4.1`) | `5` LLM calls | **`1` LLM call** | `-4` calls | **`-80.0%`** | 5 concurrent | Single-flight dedup (mocked provider, zero API quota spent) |
| **XIRA `explainOrChat` (warm public repeat)** | Node.js mocked orchestrator (`P4.1`) | `~40 ms` + 1 LLM call | **`< 1 ms` + 0 LLM calls** | `-1` call | **`-100%` calls** | 1 warm hit | Public non-personalized keys only; private keys strictly user-scoped |
| **Concept Understanding (8 concepts batch)** | Node.js CPU (`P4.2`) | `4.060 ms` (cold) | **`0.006 ms`** (warm avg) | `-4.054 ms` | **`-99.9%`** | 50 batches | Pure deterministic LRU cache (`MAX = 256`) |
| **Adaptive Recommendations (full DAG ranking)** | Node.js CPU (`P4.3`) | Uncached BFS per call | **`0.136 ms/call`** (`27.18 ms` / 200 calls) | Memoized DAG | Sub-ms | 200 runs | Synthetic 2-concept learner mastery profile |
| **PG16 `Q1` Recent Classroom Sessions** | Docker PG 16 (`4,000` rows, `n=3`) | `0.724 ms` (`Seq Scan`) | **`0.066 ms`** (`Index Scan`) | `-0.658 ms` | **`-90.9%`** | 3 | Local synthetic dataset (`72` -> `1` buffer hit) |
| **PG16 `Q2` Recent Learner Evidence** | Docker PG 16 (`5,000` rows, `n=3`) | `1.021 ms` (`Seq Scan`) | **`0.083 ms`** (`Index Scan`) | `-0.938 ms` | **`-91.9%`** | 3 | Local synthetic dataset (`108` -> `3` buffer hits) |
| **PG16 `Q3` Weakest Mastery Concepts** | Docker PG 16 (`2,000` rows, `n=3`) | `0.447 ms` (`Seq Scan`) | **`0.115 ms`** (`Index Scan`) | `-0.332 ms` | **`-74.3%`** | 3 | Local synthetic dataset (`72` -> `10` buffer hits) |
| **PG16 `Q4` Expired Multimedia Cache Scan** | Docker PG 16 (`2,500` rows, `n=3`) | `0.522 ms` (`Seq Scan`) | **`0.101 ms`** (`Index Scan`) | `-0.421 ms` | **`-80.7%`** | 3 | Local synthetic dataset (`108` -> `10` buffer hits) |
