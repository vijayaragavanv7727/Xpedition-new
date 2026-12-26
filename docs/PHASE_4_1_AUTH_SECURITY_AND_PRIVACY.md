# XPEDITION Phase 4.1 — Authentication Security, Privacy & Account Erasure

## 1. Threat Mitigations Verified in Phase 4.1

| Security Control | Implementation | Verification |
|---|---|---|
| **Fail-Closed Server Auth** | `evaluateServerAuth` returns `401` on invalid/expired JWT and `503` when Supabase is unconfigured in production (never a mock user) | Unit tested + live `next start` Chromium `/home` & `/profile` redirect verified |
| **Open-Redirect Defense** | `sanitizeNextPath` rejects protocol-relative, backslash, scheme, encoded slash, CRLF, and auth-loop targets | Unit tested + live HTTP 307 probe on `/auth/callback?next=//evil.com` |
| **Anti-Enumeration Errors** | `AuthCard.tsx` returns neutral messages for invalid credentials, registration conflicts, and password reset requests | Verified in `phase41AuthReliability.test.ts` (#14, #15) |
| **Cryptographic Nonce (GIS)** | 256-bit Web Crypto `rawNonce` hashed with SHA-256 before passing to Google GIS; `rawNonce` validated by Supabase | Verified in `phase41AuthReliability.test.ts` (#1) |
| **Safe Account Linking** | `evaluateIdentityLinkSafety` rejects linking unless both emails match AND both are verified | Verified in `phase41AuthReliability.test.ts` (#16) |
| **Shared-Device Isolation** | `AuthIdentitySync` purges previous learner `localStorage` via `purgeLearnerLocalData` on user switch & logout | Verified in `phase41AuthReliability.test.ts` (#13) |
| **Reauth-Gated Account Deletion** | `POST /api/user/delete` requires valid session, recent sign-in (`<= 15 min`, else `403 REAUTH_REQUIRED`), exact confirmation string `DELETE_MY_ACCOUNT_AND_DATA`, ignores payload `userId`, and executes caller-scoped `xp_delete_user_data_v1()` RPC | Verified in `phase41AuthReliability.test.ts` (#19) & PG16 `phase41IdentityRls.pg.test.ts` (#6) |
| **Strict CSP Without Wildcards** | `next.config.mjs` allows only `https://accounts.google.com` & `https://lh3.googleusercontent.com`; retains `frame-ancestors 'none'` & `X-Frame-Options: DENY` | Verified in `phase41AuthReliability.test.ts` (#21) |
| **Zero Secret / Obsolete Ref Leaks** | `.next/static/**/*.js` scanned across all **113** client bundles for API keys, `service_role`, `GOCSPX-`, and obsolete `sdzxtkksqybwqugsmgpk` | **0 leaks found** |

---

## 2. Privacy & Legal Disclosure Audit

- Updated [`app/privacy/page.tsx`](../app/privacy/page.tsx) (preserving existing dark Trust Center card UI with zero redesign) to disclose:
  - Minimum Google OAuth identity scopes (`openid`, `email`, `profile`) — explicitly stating XPEDITION never requests Gmail, Drive, Contacts, or Calendar access.
  - Cross-product **XPEDITION ID** scope across XPEDITION Web, XIRA AI, XPEDITION World, and future authorized mobile/desktop editions.
- Updated [`lib/legal/legalConfig.ts`](../lib/legal/legalConfig.ts) to version `1.1.0` with explicit boolean verification flags (`legalEntityVerified: false`, `supportEmailVerified: false`) so unverified placeholders (`Xpedition Learning Systems`, `support@xpeditionedu.com`) are transparently tracked as pending owner verification prior to public launch rather than silently presented as finalized legal entities.
- **Note on Full Supabase `auth.users` Row Deletion:** `xp_delete_user_data_v1()` atomically erases 100% of learner data across all `public.*` tables using caller-scoped `auth.uid()` without requiring a client-exposed `service_role` key. Permanently purging the underlying `auth.users` login record itself requires a dedicated server-only admin operation using `SUPABASE_SERVICE_ROLE_KEY` (not yet configured in this zero-cost phase; documented in `PHASE_4_1_OWNER_ACTIONS.md`).
