# XPEDITION Phase 3A.1 — 62-Concept Educational Multimedia Benchmark Report

- **Date:** 2026-12-26
- **Test Harness:** `test/phase3a1MultimediaBenchmark.test.ts`
- **Machine-Readable Artifact:** `test/artifacts/phase3a1/benchmark_report.json`

---

## 1. Benchmark Composition (62 Distinct Concepts Across 12 Subjects + Special Categories)

| Subject / Category | Count | Representative Concepts Tested |
|---|---:|---|
| Physics | 6 | Electromagnetic Induction, Projectile Motion, Doppler Effect, Newton's Laws, Simple Pendulum, Quantum Tunneling (unseen) |
| Chemistry | 5 | Chemical Bonding, Acid-Base Titration, Atomic Structure, Electrolysis of Water (unseen), Crystal Lattice Defects (unseen) |
| Biology | 5 | Blood Circulation, Photosynthesis, Cell Division Mitosis, DNA Replication, Synaptic Plasticity (unseen) |
| Mathematics | 5 | Calculus Derivatives, Trigonometry Unit Circle, Probability Distributions, Quadratic Equations, Fourier Series (unseen) |
| Computer Science | 5 | Sorting Algorithms, Operating Systems Virtual Memory, Binary Search, Graph Traversal BFS/DFS, Raft Consensus (unseen) |
| Artificial Intelligence | 5 | Neural Networks, Gradient Descent, Activation Functions, Transformer Self-Attention (unseen), Confusion Matrix |
| Mechanical Engineering | 5 | Internal Combustion Engine, Robotics Kinematics, Gear Torque Ratios, Carnot Cycle (unseen), Wind Turbine Aerodynamics (unseen) |
| Electrical Engineering | 5 | Electrical Circuits Ohm's Law, Kirchhoff Laws, DC Electric Motor, MOSFET Transistor (unseen), AC Transformer |
| Astronomy | 5 | Solar System, Black Hole Accretion, Solar Eclipse Geometry, James Webb Telescope (unseen), Exoplanet Transit (unseen) |
| Environmental Science | 4 | Water Cycle, Carbon Cycle, Renewable Solar PV (unseen), Coral Reef Bleaching (limited) |
| History | 4 | Industrial Revolution, French Revolution, Indus Valley Civilization, Treaty of Westphalia (limited) |
| Geography | 4 | Plate Tectonics, River Delta Formation, Monsoon Winds (unseen), Karst Topography (limited) |
| Tamil, Ambiguous & Abstract | 4 | `ஒளிச்சேர்க்கை` (Tamil), `மின்காந்த தூண்டல்` (Tamil), `Python` (ambiguous), Kantian Deontology Ethics (abstract/no-video) |
| **Total** | **62** | Beginner, intermediate, and advanced levels included across all domains |

---

## 2. Deterministic & Fixture Benchmark Metrics (Offline — 0 External Quota Spent)

| Metric | Measured Result | Notes |
|---|---:|---|
| Appropriate Media-Type Selection | **62 / 62 (100.0%)** | Improved from initial 49/62 (79.0%) after resolving two genuine router bugs (History/Geography experiment-video misrouting and plural `activation functions` / CS `architecture` collisions). |
| Attribution & License Completeness | **62 / 62 (100.0%)** | Every selected resource includes creator/org, license name, and attribution text. |
| Fallback Success Rate | **62 / 62 (100.0%)** | 100% of concepts resolve cleanly even when all external networks are disabled. |
| Duplicate External Primary Rate | **0.0%** | Cross-step lesson deduplication verified in `Q01` across 3-step Electromagnetic Induction lesson. |
| Avg Deterministic Cold Latency | **1.09 ms** | Pure local intent + query planning + deterministic/OER/fixture selection. |
| Avg Deterministic Warm Latency | **0.46 ms** | Warm metadata cache hit (`2.4×` faster even offline). |
| Provider API Calls per Offline Lesson | **0** | Zero external network or LLM calls required for baseline operation. |

---

## 3. Actual Live External Provider Verification (Strictly Separated from Fixtures)

| Provider | Query Executed | Live Status | Candidates Returned | Latency | Top Retrieved Asset & License |
|---|---|---|---:|---:|---|
| **Wikimedia Commons** | `Four stroke engine animation` | **ok (live)** | 7 | 1,542 ms | `4-Stroke-Engine-with-airflows` (`gif_animation`, `CC BY-SA 3.0`, `commons.wikimedia.org/wiki/File:4-Stroke-Engine-with-airflows.gif`) |
| **Wikimedia Commons** | `Photosynthesis chloroplast diagram` | `error` | 0 | 3,164 ms | `cirrussearch-too-busy-error` (live upstream Wikimedia CirrusSearch load shedding; safely handled) |
| **Wikimedia Commons** | `Electromagnetic induction Faraday` | `error` | 0 | 404 ms | `cirrussearch-too-busy-error` (safely handled) |
| **NASA Library** | `Saturn rings Cassini` | **ok (live)** | 6 | 1,017 ms | `The Edge of the Night` (`static_image`, `Public Domain (NASA Media Usage Guidelines)`, `images.nasa.gov/details/PIA17199`) |
| **NASA Library** | `James Webb Space Telescope Carina Nebula` | **ok (live)** | 3 | 405 ms | `James Webb Space Telescope NIRCam Image of the "Cosmic Cliffs" in Carina Nebula` (`static_image`, `Public Domain (NASA)`) |
| **Openverse** | `plant leaf chloroplast` | **ok (live)** | 6 | 1,440 ms | `Leaf #2 - IMG_0439` (`static_image`, `CC BY 2.0`) |
| **YouTube Data API v3** | 10 educational concepts (`test/phase3a1YouTubeLive.test.ts`) | **ok (live 10/10)** | 40 raw / 40 ranked | **476.2 ms cold → 0.043 ms warm** | Khan Academy India (`yU--8Zk57-Y`), TED-Ed (`JGO_zDWmkvk`), Amoeba Sisters (`CMiPYHNNg28`), Cognito (`31nyaBdC-q8`), Alt Shift X (`h4OnBYrbCjY`), etc. (1,010 / 10,000 free daily units) |
| **Live Cache Verification** | NASA `Saturn Rings` via orchestrator | **ok (live → warm)** | 6 | **354 ms cold → 1 ms warm** | **354× latency reduction** on warm cache hit; 1 live API call total across both requests |

---

## 4. Human-Review Rubric & Ranking Honesty

A 5-point rubric (Topical Fidelity, Pedagogical Clarity, License/Attribution Accuracy, Absence of Distracting Clutter, Visual Accessibility) was applied to the live retrieved sample:
- **Strong Match (5/5):** Wikimedia `4-Stroke-Engine-with-airflows.gif` (directly animates all four engine strokes + airflows, CC BY-SA 3.0), NASA `Cosmic Cliffs in Carina Nebula` (authentic JWST NIRCam image, NASA Public Domain), PhET `Faraday's Law` & `Projectile Motion` (CC BY 4.0).
- **Partial Match (3/5):** Openverse `Leaf #2 - IMG_0439` (genuine plant leaf photograph under CC BY 2.0, useful macro visual context for photosynthesis, but does not show microscopic chloroplasts — reinforcing why XPEDITION keeps the deterministic chloroplast diagram as primary and marks external media `metadataRelevanceOnly: true`).
- **Automated Ranking Limitation:** Lexical/metadata scoring cannot inspect raw pixels or audio tracks to certify scientific accuracy. All external assets display an explicit disclaimer advising learners to cross-check details with Buddy and the deterministic diagram.
