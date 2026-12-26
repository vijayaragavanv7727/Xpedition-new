/**
 * XPEDITION Phase 4.1 — Google Identity Services (GIS) + Nonce Helper
 *
 * Enables Google ID-token sign-in directly on the XPEDITION origin
 * (`supabase.auth.signInWithIdToken({ provider: 'google', token, nonce })`)
 * when `NEXT_PUBLIC_GOOGLE_CLIENT_ID` is configured — displaying "Sign in to
 * XPEDITION with Google" without requiring a paid Supabase Custom Domain.
 *
 * Security & Resilience:
 * - Generates a fresh 256-bit cryptographic random nonce per sign-in attempt.
 * - Sends `hashedNonce = SHA-256(rawNonce)` to Google GIS and passes `rawNonce`
 *   to Supabase `signInWithIdToken` so Supabase validates `SHA-256(rawNonce) === jwt.nonce`.
 * - Loads Google's official `https://accounts.google.com/gsi/client` script lazily
 *   only when invoked (zero initial bundle overhead).
 * - Automatically signals fallback to standard PKCE `signInWithOAuth` whenever
 *   GIS is unconfigured, blocked by browser settings/extensions, or dismissed.
 */

export interface GoogleNoncePair {
  rawNonce: string;
  hashedNonce: string;
}

export interface GoogleGisAttemptResult {
  status: 'token' | 'fallback_to_oauth' | 'cancelled';
  idToken?: string;
  rawNonce?: string;
  reason?: string;
}

/**
 * Returns the configured Google OAuth Web Client ID if present and valid.
 */
export function getConfiguredGoogleClientId(): string | null {
  const raw = (process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '').trim();
  if (!raw) return null;
  if (raw.includes('YOUR_') || raw.includes('PLACEHOLDER')) return null;
  if (!raw.endsWith('.apps.googleusercontent.com')) return null;
  return raw;
}

export function isGoogleGisConfigured(): boolean {
  return getConfiguredGoogleClientId() !== null;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Computes SHA-256 hex digest using standard Web Crypto API (browser & Node 20+).
 */
export async function sha256Hex(input: string): Promise<string> {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj?.subtle) {
    throw new Error('Web Crypto API is unavailable for nonce hashing');
  }
  const encoded = new TextEncoder().encode(input);
  const digest = await cryptoObj.subtle.digest('SHA-256', encoded);
  return bytesToHex(new Uint8Array(digest));
}

/**
 * Generates a cryptographic nonce pair for Google Identity Services + Supabase
 * `signInWithIdToken` replay protection.
 */
export async function generateGoogleNonce(): Promise<GoogleNoncePair> {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj?.getRandomValues || !cryptoObj?.subtle) {
    throw new Error('Web Crypto API is unavailable for nonce generation');
  }
  const randomBytes = new Uint8Array(32);
  cryptoObj.getRandomValues(randomBytes);
  const rawNonce = bytesToHex(randomBytes);
  const hashedNonce = await sha256Hex(rawNonce);
  return { rawNonce, hashedNonce };
}

/**
 * Verifies that `hashedNonce` matches `SHA-256(rawNonce)`.
 */
export async function verifyGoogleNoncePair(
  rawNonce: string,
  hashedNonce: string
): Promise<boolean> {
  if (!rawNonce || !hashedNonce) return false;
  try {
    const expected = await sha256Hex(rawNonce);
    return expected === hashedNonce;
  } catch {
    return false;
  }
}

let gsiScriptPromise: Promise<boolean> | null = null;

/**
 * Lazily loads the official Google Identity Services script once on demand.
 */
export function loadGoogleGsiScript(timeoutMs = 5000): Promise<boolean> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(false);
  }
  const win = window as unknown as { google?: { accounts?: { id?: unknown } } };
  if (win.google?.accounts?.id) {
    return Promise.resolve(true);
  }
  if (gsiScriptPromise) return gsiScriptPromise;

  gsiScriptPromise = new Promise<boolean>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      if (!ok) gsiScriptPromise = null;
      resolve(ok);
    };

    const timer = window.setTimeout(() => finish(false), timeoutMs);

    if (existing) {
      existing.addEventListener('load', () => {
        window.clearTimeout(timer);
        finish(Boolean(win.google?.accounts?.id));
      });
      existing.addEventListener('error', () => {
        window.clearTimeout(timer);
        finish(false);
      });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => {
      window.clearTimeout(timer);
      finish(Boolean(win.google?.accounts?.id));
    };
    script.onerror = () => {
      window.clearTimeout(timer);
      finish(false);
    };
    document.head.appendChild(script);
  });

  return gsiScriptPromise;
}

/**
 * Attempts a FedCM-enabled Google Identity Services ID-token prompt with a fresh
 * SHA-256 nonce. Returns `fallback_to_oauth` cleanly if GIS is unavailable,
 * blocked, suppressed by cooldown, or times out — never trapping the user.
 */
export async function attemptGoogleGisIdToken(
  clientId: string,
  timeoutMs = 6000
): Promise<GoogleGisAttemptResult> {
  try {
    const loaded = await loadGoogleGsiScript(Math.min(timeoutMs, 4000));
    if (!loaded) {
      return { status: 'fallback_to_oauth', reason: 'gsi_script_unavailable' };
    }

    const win = window as unknown as {
      google?: {
        accounts?: {
          id?: {
            initialize: (cfg: Record<string, unknown>) => void;
            prompt: (
              cb: (notification: {
                isNotDisplayed?: () => boolean;
                isSkippedMoment?: () => boolean;
                isDismissedMoment?: () => boolean;
                getNotDisplayedReason?: () => string;
                getSkippedReason?: () => string;
                getDismissedReason?: () => string;
              }) => void
            ) => void;
          };
        };
      };
    };

    const gsi = win.google?.accounts?.id;
    if (!gsi) {
      return { status: 'fallback_to_oauth', reason: 'gsi_api_missing' };
    }

    const { rawNonce, hashedNonce } = await generateGoogleNonce();

    return await new Promise<GoogleGisAttemptResult>((resolve) => {
      let settled = false;
      const done = (result: GoogleGisAttemptResult) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        resolve(result);
      };

      const timer = window.setTimeout(() => {
        done({ status: 'fallback_to_oauth', reason: 'gsi_prompt_timeout' });
      }, timeoutMs);

      gsi.initialize({
        client_id: clientId,
        nonce: hashedNonce,
        use_fedcm_for_prompt: true,
        auto_select: false,
        cancel_on_tap_outside: true,
        callback: (response: { credential?: string }) => {
          if (response?.credential) {
            done({
              status: 'token',
              idToken: response.credential,
              rawNonce,
            });
          } else {
            done({ status: 'fallback_to_oauth', reason: 'empty_credential' });
          }
        },
      });

      gsi.prompt((notification) => {
        if (notification?.isNotDisplayed?.()) {
          done({
            status: 'fallback_to_oauth',
            reason: notification.getNotDisplayedReason?.() || 'not_displayed',
          });
          return;
        }
        if (notification?.isSkippedMoment?.()) {
          done({
            status: 'fallback_to_oauth',
            reason: notification.getSkippedReason?.() || 'skipped',
          });
          return;
        }
        if (notification?.isDismissedMoment?.()) {
          const reason = notification.getDismissedReason?.() || 'dismissed';
          if (reason === 'credential_returned') return;
          done({ status: 'fallback_to_oauth', reason });
        }
      });
    });
  } catch (err) {
    return {
      status: 'fallback_to_oauth',
      reason: err instanceof Error ? err.message : 'gsi_exception',
    };
  }
}
