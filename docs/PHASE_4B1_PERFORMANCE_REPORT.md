# XPEDITION — Phase 4B.1 Performance Report

- **3D Nature-Fantasy Asset Budget:**
  - `hero-academy-panorama.webp`: `110 KB` (`1344×756`)
  - `sidebar-rune-forest.webp`: `40.3 KB` (`480×640`)
  - `hero-buddy-waving.webp`: `25.8 KB` (`391×447` transparent cutout)
  - **Total new image payload:** `176 KB` (optimized WebP via `sharp`, `priority` on hero LCP image).
- **Bundle Footprint (`next build`):**
  - `/home`: `10.1 kB` route chunk (`408 kB` First Load JS including shared runtime + embedded XIRA Markdown/KaTeX).
  - `/xira`: `887 B` route chunk (`263 kB` First Load JS).
  - `jspdf` is dynamically imported (`await import('jspdf')`) only when the student clicks **Export PDF**, keeping initial page load fast.
- **Zero-Cost Guardrails:** All 7 experimental/paid AI feature flags remain `false`.
