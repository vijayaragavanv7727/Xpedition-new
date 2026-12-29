# XPEDITION — Phase 7D-R.6 Interactive Classroom Design

- **Primary Components:** `components/professor/ProfessorClassroom.tsx`, `components/professor/ProfessorSmartboard.tsx`, `app/(app)/professor-preview/page.tsx`
- **Feature Flag Protection:** Gated behind `NEXT_PUBLIC_PROFESSOR_PREVIEW_ENABLED` (default `false` in public Preview/Production so unfinished courses remain hidden from ordinary students until Gate 6 owner approval).
- **Layout Alignment with Approved Visual Reference:**
  - **Top Bar:** Official XPEDITION emblem + `Classroom`, `Code Lab`, `Virtual Lab`, `Home` + `Save & Exit`.
  - **Left Stage (32%):** Pre-rendered Professor `<video>` slot (`/professor/clips/<gesture>.mp4`) inside warm walnut studio framing with live synchronized CC captions and honest Colab Gate 2 staging indicator when MP4 clips are not yet rendered.
  - **Center Stage (68%):** Sleek dark-bezel interactive Smartboard with live editable & runnable Python code, live `Output:` box, interactive SVG execution flowchart (`Start → For each item → Execute block → Next item`), and `Highlight Key Ideas` tool.
  - **Right Panel:** Dark forest-green glass panel with `Python Programming · Module 3: Control Flow` progress bar, `Course Content` (`3.1`–`3.6`), chapter quick jump, and `Ask the Professor ✨` (text input + optional Web Speech mic with permission fallback + 4 quick-action chips).
  - **Bottom Bar:** Play/Pause, timeline scrubber (`MM:SS / 18:45`), Volume, `CC`, Speed (`0.75x`–`1.5x`), Fullscreen, plus `Notes`, `Recall` (1–2 min skippable personalized recap), `Ask XIRA`, `Code Lab`, and `Practice` quiz.
