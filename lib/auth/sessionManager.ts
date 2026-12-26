/**
 * XPEDITION Phase 4.1 — Session Reliability, Single-Flight Refresh & Cross-Tab Sync
 *
 * Prevents:
 * - Concurrent refresh-token reuse revocation when multiple components/tabs refresh at once.
 * - Retry storms on HTTP 429 rate-limit or 400/401 invalid-credential errors.
 * - Stale identities lingering in sibling tabs after logout or account switch.
 * - Memory leaks from uncleaned BroadcastChannel / window listeners.
 */

export interface RefreshableAuthClient {
  refreshSession: () => Promise<{ data?: { session?: unknown; user?: unknown } | null; error?: unknown }>;
}

export interface RetryOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

export type AuthSyncEventType =
  | 'SIGNED_IN'
  | 'SIGNED_OUT'
  | 'SESSION_REFRESHED'
  | 'ACCOUNT_DELETED';

export interface AuthSyncMessage {
  type: AuthSyncEventType;
  userId: string | null;
  timestamp: number;
  senderId: string;
}

const AUTH_SYNC_CHANNEL_NAME = 'xpedition_auth_sync_v1';
const AUTH_SYNC_STORAGE_KEY = 'xpedition_auth_sync_event_v1';

/**
 * Classifies whether an authentication error is transient (safe to retry with
 * bounded exponential backoff) vs terminal / rate-limited (MUST NOT retry).
 */
export function isTransientAuthError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { status?: number; code?: string; message?: string; name?: string };

  // NEVER retry rate limits (429) or client auth failures (400, 401, 403, 422)
  if (typeof err.status === 'number') {
    if (err.status === 429) return false;
    if (err.status >= 400 && err.status < 500) return false;
    if (err.status >= 500) return true;
    if (err.status === 0) return true;
  }

  const code = (err.code || '').toLowerCase();
  if (
    code.includes('rate_limit') ||
    code.includes('invalid_credentials') ||
    code.includes('invalid_grant') ||
    code.includes('refresh_token_already_used') ||
    code.includes('user_not_found')
  ) {
    return false;
  }

  const msg = (err.message || '').toLowerCase();
  if (msg.includes('rate limit') || msg.includes('too many requests') || msg.includes('429')) {
    return false;
  }

  return (
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('network error') ||
    msg.includes('timeout') ||
    msg.includes('timed out') ||
    msg.includes('econnreset') ||
    msg.includes('temporarily unavailable')
  );
}

/**
 * Executes an async auth operation with bounded exponential backoff ONLY for
 * transient network/5xx errors. Terminal errors and HTTP 429 return immediately.
 */
export async function retryTransientAuthCall<T>(
  operation: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const maxAttempts = Math.max(1, Math.min(options.maxAttempts ?? 3, 5));
  const baseDelayMs = Math.max(10, options.baseDelayMs ?? 150);
  const maxDelayMs = Math.max(baseDelayMs, options.maxDelayMs ?? 1200);
  const sleepFn =
    options.sleep ??
    ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));

  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const result = await operation();
      // Support Supabase `{ data, error }` return shapes without throwing
      if (
        result &&
        typeof result === 'object' &&
        'error' in result &&
        (result as { error?: unknown }).error
      ) {
        const resErr = (result as { error?: unknown }).error;
        if (attempt < maxAttempts && isTransientAuthError(resErr)) {
          const delay = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, attempt - 1));
          await sleepFn(delay);
          continue;
        }
      }
      return result;
    } catch (err) {
      lastError = err;
      if (attempt >= maxAttempts || !isTransientAuthError(err)) {
        throw err;
      }
      const delay = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, attempt - 1));
      await sleepFn(delay);
    }
  }
  throw lastError;
}

/**
 * Creates a single-flight session refresh coordinator.
 * Concurrent calls to `refresh()` share the same in-flight promise so refresh
 * token rotation never races against itself.
 */
export function createSessionRefreshCoordinator() {
  let inflight: Promise<{ data?: { session?: unknown; user?: unknown } | null; error?: unknown }> | null = null;
  let refreshCount = 0;

  return {
    async refresh(
      client: RefreshableAuthClient,
      retryOpts?: RetryOptions
    ): Promise<{ data?: { session?: unknown; user?: unknown } | null; error?: unknown }> {
      if (inflight) {
        return inflight;
      }
      refreshCount += 1;
      inflight = retryTransientAuthCall(() => client.refreshSession(), retryOpts).finally(() => {
        inflight = null;
      });
      return inflight;
    },
    getRefreshCallCount(): number {
      return refreshCount;
    },
    isRefreshing(): boolean {
      return inflight !== null;
    },
  };
}

export const defaultSessionRefreshCoordinator = createSessionRefreshCoordinator();

/**
 * Evaluates whether the user's current session is fresh enough for sensitive
 * operations (e.g., permanent account deletion).
 */
export function isSessionFreshForSensitiveAction(
  lastSignInAt: string | null | undefined,
  maxAgeSeconds = 900,
  nowMs: number = Date.now()
): boolean {
  if (!lastSignInAt) return false;
  const parsedMs = Date.parse(lastSignInAt);
  if (!Number.isFinite(parsedMs)) return false;
  const ageMs = nowMs - parsedMs;
  if (ageMs < -60_000) return false; // reject suspicious far-future timestamp
  return ageMs <= maxAgeSeconds * 1000;
}

/**
 * Subscribes to cross-tab authentication state broadcasts via BroadcastChannel
 * with `localStorage` fallback. Returns `{ publish, dispose }` with guaranteed
 * cleanup of all listeners.
 */
export function createCrossTabAuthSync(
  onMessage: (msg: AuthSyncMessage) => void
): {
  publish: (type: AuthSyncEventType, userId: string | null) => void;
  dispose: () => void;
} {
  const senderId = `tab_${Math.random().toString(36).slice(2, 10)}`;
  let channel: BroadcastChannel | null = null;
  let disposed = false;

  const handleIncoming = (msg: AuthSyncMessage | null) => {
    if (disposed || !msg || msg.senderId === senderId) return;
    onMessage(msg);
  };

  if (typeof window !== 'undefined') {
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        channel = new BroadcastChannel(AUTH_SYNC_CHANNEL_NAME);
        channel.onmessage = (event: MessageEvent<AuthSyncMessage>) => {
          handleIncoming(event.data ?? null);
        };
      } catch {
        channel = null;
      }
    }
  }

  const onStorage = (event: StorageEvent) => {
    if (event.key !== AUTH_SYNC_STORAGE_KEY || !event.newValue) return;
    try {
      const parsed = JSON.parse(event.newValue) as AuthSyncMessage;
      handleIncoming(parsed);
    } catch {
      // Ignore malformed cross-tab messages
    }
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage);
  }

  const publish = (type: AuthSyncEventType, userId: string | null) => {
    if (disposed) return;
    const msg: AuthSyncMessage = {
      type,
      userId,
      timestamp: Date.now(),
      senderId,
    };
    if (channel) {
      try {
        channel.postMessage(msg);
      } catch {
        // Ignore closed channel errors
      }
    }
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(AUTH_SYNC_STORAGE_KEY, JSON.stringify(msg));
      } catch {
        // Storage may be unavailable in private browsing
      }
    }
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    if (channel) {
      try {
        channel.close();
      } catch {
        // Ignore close errors
      }
      channel = null;
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage);
    }
  };

  return { publish, dispose };
}
