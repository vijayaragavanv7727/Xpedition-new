# XPEDITION — Phase 7C Complete 100-Experiment Catalogue Matrix

All **100 unique experiments** are implemented in `lib/labs/experimentCatalog.ts` with dedicated deterministic solvers in `lib/labs/scientificEngine.ts`, interactive 3D scenes in `components/labs3d/VirtualLabScene3D.tsx`, practical assessments, and offline capability:

| Department | IDs | Count | Scientific Engine | Interactive 3D Apparatus | 5-Point Verification | Assessment | Offline |
|---|---|---:|---|---|---|---|---|
| **Physics Laboratory** | `phys_01` – `phys_25` | 25 | `scientificEngine.ts` (Mechanics, Fluids, Thermal, Optics, Waves, EM) | Pendulum, Optics Bench, Coil, Fluid/Thermal | **125/125 PASS** | Verified | Yes |
| **Chemistry Laboratory** | `chem_01` – `chem_20` | 20 | `scientificEngine.ts` (Titration, pH, Buffers, Kinetics, Equilibrium, Electrochem, Beer-Lambert, VSEPR) | Burette, Flask, Beaker, Electrolysis, Spectrometer | **100/100 PASS** | Verified | Yes |
| **Biology Laboratory** | `bio_01` – `bio_15` | 15 | `scientificEngine.ts` (Microscopy, Osmosis, Diffusion, Photosynthesis, Enzymes, DNA, Mitosis, Genetics, Heart) | Compound Microscope, Specimen Chamber, Models | **75/75 PASS** | Verified | Yes |
| **Electronics Laboratory** | `elec_01` – `elec_15` | 15 | `scientificEngine.ts` (Ohm, Series/Parallel, KCL/KVL, RC/RL/RLC, Diode, Rectifiers, BJT, Gates, Flip-Flops, ADC) | Breadboard, Oscilloscope, Multimeter, Coil | **75/75 PASS** | Verified | Yes |
| **Engineering & Robotics** | `eng_01` – `eng_15` | 15 | `scientificEngine.ts` (Gears, Pulleys, Beams, Stress-Strain, Truss, Hydraulics, Pump, Turbine, DC Motor, FK/IK, PID, Conveyor, Solar) | 6-DOF Robot Arm, Bench, Pump, Turbine, Solar | **75/75 PASS** | Verified | Yes |
| **AI & Computer Science** | `ai_01` – `ai_10` | 10 | `scientificEngine.ts` (Linear/Logistic Reg, KNN, K-Means, Gini/Entropy, NN Forward, GD, Backprop, Sorting, A* Pathfinding) | 3D AI Compute Workstation + Live Graphs | **50/50 PASS** | Verified | Yes |
| **TOTAL** | **100 Unique IDs** | **100** | **100% Deterministic** | **12 PBR GLBs + Effects** | **500/500 PASS** | **100%** | **100%** |

**Known Limitations:** Idealized analytical/discrete models (e.g. small-angle pendulum, inviscid Bernoulli, ideal Raoult distillation, dilute activity=1) are documented explicitly on every experiment card and exported PDF report.
