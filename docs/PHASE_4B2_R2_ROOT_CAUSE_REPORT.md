# XPEDITION — Phase 4B.2-R2: Root Cause Audit Report

## Actual Root Causes of Owner-Reported Defects
1. **Disconnected `ProgrammaticVisualStage` & `VisualSpecV2` Synthesizer:** During Phase 4B.2-R1, `ClassroomLayout.tsx` mounted `SmartBoardVisualRenderer` directly on Stages 1–2 instead of routing through `synthesizeVisualSpecV2` + `ProgrammaticVisualStage`. Any non-authored/dynamically generated concept (such as **Photosynthesis**) fell through to `SemanticLessonRenderer` (a generic lesson roadmap), completely disconnecting the already-built **`bio_photosynthesis` Chloroplast Simulator**, **19 STEM/CS simulations**, **9 math chart families**, and **8 interactive 3D presets**.
2. **Disconnected Multimedia Orchestrator (`POST /api/xira/v1/multimedia`):** `SmartBoardMultimediaView` (YouTube Official IFrame + Wikimedia + Openverse + NASA) was only mounted inside `ProgrammaticVisualStage`, so Physics and Biology lessons never fetched or displayed verified educational videos or OER illustrations.
3. **Missing Supplementary Concept Block Diagrams:** No dedicated concept-mechanism block diagram engine existed alongside the primary visual.

## Resolution
- Built `MultimodalVisualWorkspace.tsx` reconnecting curated Neural Network illustrations, `synthesizeVisualSpecV2` + `ProgrammaticVisualStage`, authored renderers, live `POST /api/xira/v1/multimedia` (`SmartBoardMultimediaView`), and `ConceptBlockDiagram` in one unified dual-visual Smart Board workspace.
- Synchronized live visual status back into `ClassroomLayout` so Buddy and XIRA reference only actually rendered visuals.
