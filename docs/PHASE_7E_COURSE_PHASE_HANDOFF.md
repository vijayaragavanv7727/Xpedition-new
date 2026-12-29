# XPEDITION — Phase 7E → Phase 7D-R Course Phase Handoff

## 1. Readiness for Phase 7D-R (AI Professor & Five Flagship Video Courses)
- **Non-course platform foundation:** Ready. Auth architecture, XIRA Intelligence, Adaptive Buddy Classroom, Genuine WASM Code Lab (Pyodide + SQLite3), 100-level 3D World, 100 Virtual Labs, Knowledge Passport, Campus Ambassador, Server-Authoritative Assessments/Certificates, and Premium Entitlements are built and verified.
- **Protected Course Scope:** Draft Phase 7D courses are safely hidden from normal navigation behind `NEXT_PUBLIC_COURSES_PREVIEW_ENABLED=false` while preserving:
  - `lib/courses/teachingScriptSchema.ts`
  - `lib/courses/courseCatalog.ts`
  - `lib/courses/certificationEngine.ts` + `/api/courses/assessment` + `/api/certificates/verify` + `/certificates/[certificateId]` + `/verify/[verificationToken]`
  - `lib/ambassadors/ambassadorEngine.ts` (with `requireCourseCompletion: true` prerequisite preserved for Phase 7D-R activation)
  - `app/(app)/admin/course-studio/page.tsx` + `/api/admin/courses`

## 2. Clean Integration Points for Phase 7D-R
- Replace the Phase 7D draft course player (`DualModeCoursePlayer.tsx`) with the owner-approved **Photorealistic Human Professor Classroom** (dark forest-green XPEDITION uniform, wooden/nature studio, interactive smartboard, right-side navigation, bottom controls, 1–2 min automatic recall, exact position recovery).
- Keep the existing server-authoritative assessment grading, verifiable certificates, and Campus Ambassador course-completion prerequisite wired directly to the 5 flagship courses once produced and SME-reviewed.
- Enable `NEXT_PUBLIC_COURSES_PREVIEW_ENABLED=true` only after Phase 7D-R courses pass owner quality review.
