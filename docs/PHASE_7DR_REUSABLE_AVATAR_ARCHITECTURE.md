# XPEDITION — Phase 7D-R: Reusable AI Professor Architecture (Gate 2)

## 1. System Overview (Architecture C-V2)
Instead of generating a new 8-second Google Flow video for every 8 seconds of course narration (which is financially and operationally unscalable), XPEDITION separates **Visual Motion**, **Audio Narration**, **Audio-Driven Lip-Sync**, and **Interactive Classroom Content** into four independent layers:

```
┌──────────────────────────────────────────────────────────────────────┐
│ 1. Master Visual Motion Source (Owner-Approved Google Flow Video)    │
│    xira/professor-lab/inputs/XPEDITION_Professor_Master.mp4          │
│    1920x1080 · 24.0 fps · 8.000s · H.264 · Original Watermark Kept   │
└───────────────────────────────┬──────────────────────────────────────┘
                                │
                                ▼
┌──────────────────────────────────────────────────────────────────────┐
│ 2. Anti-Loop Motion Base Builder (professor_video_engine.py)         │
│    Eased Forward + Reverse Ping-Pong (0.30s xfade) matching audio    │
│    duration — eliminates abrupt 8-second jump-cuts                   │
└───────────────────────────────┬──────────────────────────────────────┘
                                │
        ┌───────────────────────┴───────────────────────┐
        ▼                                               ▼
┌────────────────────────────────────┐   ┌─────────────────────────────┐
│ 3. Kokoro-82M Voice (Apache-2.0)   │   │ 4. MuseTalk v1.5 Lip-Sync   │
│    bm_george · en-gb · 24 kHz      │──▶│    Isolated Py 3.10 Colab   │
│    Natural lecturer pacing/pauses  │   │    L4 GPU · FP16 · 24 fps   │
└────────────────────────────────────┘   └──────────────┬──────────────┘
                                                        │
                                                        ▼
┌──────────────────────────────────────────────────────────────────────┐
│ 5. Hybrid Interactive Classroom (ProfessorClassroom + Smartboard)    │
│    - Pre-rendered Professor MP4 (+faststart) on Left Studio Stage    │
│    - Live Runnable Python / Flowcharts / Diagrams on Center Board    │
│    - XIRA-Connected Ask Professor (Beginner/Int/Adv + Misconceptions)│
│    - Notes · Flashcards · Practice Quiz · Skippable 1–2 Min Recall   │
└──────────────────────────────────────────────────────────────────────┘
```

## 2. Honest Assessment of the 8-Second Single-Clip Limitation
- **Can 1 single 8-second clip work for the 120-second proof-of-concept demo?**
  - **Yes, with mitigation:** Combining our **eased ping-pong cross-dissolve motion base** (`0.30s xfade`, removing hard jump-cuts) with **Hybrid Stage cuts** (where student attention shifts between the Professor and the live Interactive Smartboard across 8 segments) makes the 120-second demonstration visually smooth and testable **without consuming any additional Google Flow credits**.
- **Is 1 single 8-second clip enough for 5 full multi-hour courses?**
  - **No — honest engineering disclosure:** Over 15–20 minute lectures, a single 8-second base gesture will eventually feel repetitive.
  - **Minimum Recommended Reusable Motion Library (After 120s Demo Approval):** **4 total 8-second clips** (1 existing Master + **3 additional Flow clips** requested ONLY after the owner approves the 120-second demo):
    1. `master_explain.mp4` *(Existing — `XPEDITION_Professor_Master.mp4`)*
    2. `listen_and_nod.mp4` *(Attentive listening / pause / student question beat)*
    3. `gesture_toward_board.mp4` *(Subtle turn & gesture toward the right smartboard)*
    4. `emphatic_summary.mp4` *(Confident summary & key takeaway emphasis)*
  - With 4 reusable 8-second clips (32 seconds of distinct natural motion), switching clips at every chapter/sentence transition eliminates perceived looping across arbitrarily long courses!

## 3. Reusable Engine Files
- **Master Reference:** `xira/professor-lab/inputs/XPEDITION_Professor_Master.mp4`
- **Manifest v2.0:** `xira/professor-lab/professor_manifest.json`
- **Reusable Python Engine:** `xira/professor-lab/professor_video_engine.py`
- **Consolidated Colab Pro Notebook:** `xira/professor-lab/xpedition_professor_master_production.ipynb`
- **Interactive Classroom UI:** `components/professor/ProfessorClassroom.tsx` & `components/professor/ProfessorSmartboard.tsx`
- **XIRA-Connected Ask API:** `app/api/professor/ask/route.ts`
