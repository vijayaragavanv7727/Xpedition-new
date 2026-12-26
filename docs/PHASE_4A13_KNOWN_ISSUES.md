# XPEDITION Phase 4A.13 — Known Issues, Limitations & Honest Boundaries

- **Release-Blocking Critical/High Security or Licensing Defects:** **0**

1. **Colab Pro AI 3D Mesh Generation Requires Owner Execution:** Local hardware is Intel integrated graphics (non-CUDA). `xira/world-graphics-lab/xira_world_3d_colab_lab.ipynb` is prepared and tested locally (`3/3` CPU rubric tests), but actual TripoSR / SF3D / InstantMesh GPU runs must be executed by the owner in Google Colab Pro.
2. **Physical Android Device Testing Pending:** Mobile layout (`59 FPS`, `121` textures, `0` overflow) was verified in Desktop Chromium `390×844` simulation, NOT on a physical Android smartphone.
3. **Artistic Ceiling vs. Multi-Artist Commercial Studios:** Although shared Stylized-PBR AO+Rim shading, original concept art, 8 archetypes, butterflies, and alpine horizon silhouettes significantly elevate quality and achieved a `5.2×` Level 100 FPS jump (`9 -> 47 FPS`), hand-sculpted ZBrush/Substance Painter hero characters & foliage remain an incremental post-4A.13 polish opportunity.
4. **Live Supabase / GitHub / Vercel Deferred:** Migration `009`, GitHub push, and Vercel deployment remain strictly local awaiting explicit owner authorization.
5. **Short-Duration Entry/Exit Stability Only:** `2` entry/exit cycles verified; multi-hour soak testing not claimed.
