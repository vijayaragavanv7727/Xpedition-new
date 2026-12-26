'use client';

/**
 * Keeps the local "active learner" pointer consistent with the REAL auth session,
 * coordinates single-flight token refreshes, and synchronizes sign-in / sign-out /
 * account-switch events across browser tabs with full listener cleanup.
 *
 *  - Supabase configured: the pointer must equal the Supabase session user.
 *    A mismatch (e.g. another learner signed in on this device) or no session
 *    clears the pointer, so the previous learner's locally cached data is never
 *    shown to anyone else.
 *  - Explicit dev bypass: local learners are allowed (development only).
 *  - Auth unavailable (e.g. production without Supabase): no learner identity.
 */

import { useEffect } from 'react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { currentAuthMode } from '@/lib/auth/authMode';
import { getActiveStoreUser, setActiveStoreUser } from '@/lib/store';
import { purgeLearnerLocalData } from '@/lib/security/learnerStorage';
import {
  createCrossTabAuthSync,
  defaultSessionRefreshCoordinator,
} from '@/lib/auth/sessionManager';

const VISIBILITY_RECHECK_MIN_INTERVAL_MS = 60_000;

export function AuthIdentitySync() {
  useEffect(() => {
    const mode = currentAuthMode();
    if (mode === 'dev_local') return;
    if (mode === 'unavailable' || !isSupabaseConfigured || !supabase) {
      if (getActiveStoreUser()) setActiveStoreUser(null);
      return;
    }

    const client = supabase;
    let cancelled = false;
    let lastVisibilityCheckMs = 0;

    const reconcile = (sessionUserId: string | null) => {
      if (cancelled) return;
      const pointer = getActiveStoreUser();
      if (sessionUserId && pointer !== sessionUserId) {
        // A different learner is now signed in on this device: remove the
        // previous learner's local copy before switching identity.
        if (pointer) purgeLearnerLocalData(pointer);
        setActiveStoreUser(sessionUserId);
        window.dispatchEvent(new CustomEvent('xpedition:identity-changed'));
      } else if (!sessionUserId && pointer) {
        purgeLearnerLocalData(pointer);
        setActiveStoreUser(null);
        window.dispatchEvent(new CustomEvent('xpedition:identity-changed'));
      }
    };

    const crossTab = createCrossTabAuthSync((msg) => {
      if (cancelled) return;
      if (msg.type === 'SIGNED_OUT' || msg.type === 'ACCOUNT_DELETED') {
        reconcile(null);
      } else if (msg.type === 'SIGNED_IN' || msg.type === 'SESSION_REFRESHED') {
        reconcile(msg.userId);
      }
    });

    client.auth
      .getSession()
      .then(({ data }) => reconcile(data?.session?.user?.id ?? null))
      .catch(() => reconcile(null));

    const { data: sub } = client.auth.onAuthStateChange((event, session) => {
      const nextUserId = session?.user?.id ?? null;
      reconcile(nextUserId);
      if (event === 'SIGNED_OUT') {
        crossTab.publish('SIGNED_OUT', null);
      } else if (event === 'SIGNED_IN' && nextUserId) {
        crossTab.publish('SIGNED_IN', nextUserId);
      } else if (event === 'TOKEN_REFRESHED' && nextUserId) {
        crossTab.publish('SESSION_REFRESHED', nextUserId);
      }
    });

    // Throttled visibility re-check: refreshes expiring sessions safely through
    // the single-flight coordinator when a student returns to a backgrounded tab.
    const handleVisibilityChange = () => {
      if (cancelled || document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastVisibilityCheckMs < VISIBILITY_RECHECK_MIN_INTERVAL_MS) return;
      lastVisibilityCheckMs = now;

      client.auth
        .getSession()
        .then(async ({ data }) => {
          const session = data?.session;
          if (!session) {
            reconcile(null);
            return;
          }
          const expiresAtMs = (session.expires_at ?? 0) * 1000;
          if (expiresAtMs > 0 && expiresAtMs - Date.now() < 120_000) {
            await defaultSessionRefreshCoordinator.refresh(client.auth);
          }
        })
        .catch(() => {
          // Transient offline state; keep local state until connectivity resumes
        });
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      sub?.subscription?.unsubscribe();
      crossTab.dispose();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  return null;
}

export default AuthIdentitySync;
