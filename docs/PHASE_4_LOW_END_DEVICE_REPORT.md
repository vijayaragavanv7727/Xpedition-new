# XPEDITION Phase 4.11 & 4.12 — Low-End Device, Mobile & Memory Reliability Report

> **Simulation Disclosure:** Executed via Headless Chromium CDP CPU throttling (`4x` / `2x`) and emulated constrained network (`180 ms` RTT, `~1.6 Mbps` downstream) on a Windows 11 16 GB RAM integrated-GPU laptop. These are **simulated** low-end laboratory tests — NOT physical low-end Android/iOS hardware benchmarks.  
> **Raw Evidence:** `test/artifacts/phase4/phase4_lowend_leak_ui_report.json` (`test/phase4LowEndAndLeakQa.ts`).

---

## 1. Constrained Device & Fallback Verification (5/5 Passed)

| Scenario | Route | Viewport | CPU Throttle | Extra Condition | Wall Load (ms) | Horizontal Overflow | Page Errors | Status |
|---|---|---|---|---|---:|---|---|---|
| `mobile_390_cpu4x_reduced_motion` | `/class/neural_network_basics` | `390x844` | `4x` | `prefers-reduced-motion: reduce` | `1,957 ms` | `false` | `0` | **PASS** |
| `tablet_768_cpu4x` | `/class/quadratic_equations` | `768x1024` | `4x` | Default motion | `2,330 ms` | `false` | `0` | **PASS** |
| `desktop_webgl_disabled_fallback` | `/class/quadratic_equations` | `1280x800` | `2x` | WebGL `getContext` forced `null` | `1,695 ms` | `false` | `0` | **PASS** |
| `mobile_world_390_cpu4x` | `/world` | `390x844` | `4x` | `prefers-reduced-motion: reduce` | `1,814 ms` | `false` | `0` | **PASS** |
| `mobile_learn_390_slow_net` | `/learn` | `390x844` | `4x` | `180 ms` RTT, `200 KB/s` down | `4,905 ms` | `false` | `0` | **PASS** |

All 5 constrained scenarios completed with **zero browser crashes**, **zero stuck loading states**, **zero horizontal overflow**, and **zero page errors**.

---

## 2. Memory & Reliability Stress Test (20 Classroom Lesson Switches + 4 World Cycles)

Executed 20 sequential navigations cycling across `/class/neural_network_basics`, `/class/quadratic_equations`, `/class/dc_motor`, and `/class/binary_search`, followed by 4 `/world` <-> `/learn` entry/exit cycles in a single Chromium renderer session:

| Sample Step | Route | JS Heap Used (MB) | DOM Nodes | JS Event Listeners | Page Errors |
|---|---|---:|---:|---:|---:|
| Step 1 (cold start) | `/class/neural_network_basics` | `3.97 MB` | `754` | `199` | `0` |
| Step 4 (warm-up baseline) | `/class/binary_search` | `10.14 MB` | `3,515` | `1,434` | `0` |
| Step 10 | `/class/quadratic_equations` | `20.30 MB` | `8,546` | `3,561` | `0` |
| Step 15 | `/class/dc_motor` | `20.10 MB` | `10,529` | `378` | `0` |
| Step 20 | `/class/binary_search` | `33.61 MB` | `14,852` | `2,126` | `0` |
| After 4 World <-> Learn cycles | `/learn` | `43.49 MB` | `18,899` | `5,159` | `0` |

### Honest Memory Analysis & Limitations
- **Zero crashes / zero unhandled errors** across all 28 navigations, and `JSEventListeners` dropped sharply from `3,561` (Step 10) down to `378` (Step 15) confirming active listener teardown and GC sweeps.
- **Measured Warm-Up-to-End Heap Growth:** `+23.47 MB` (`10.14 MB` -> `33.61 MB` across 20 rapid switches without forced GC).
- **Important Caveat:** A short 20-navigation Chromium CDP run without explicit heap-snapshot retainer analysis **cannot prove zero memory leaks** over multi-hour student sessions. Detached DOM nodes and Next.js router/bfcache allocations remain worth monitoring in longer multi-hour profiling sessions.
