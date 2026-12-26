import '@/lib/supabase/serverDb';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { requireServerAuth } from '@/lib/auth/serverAuth';
import { currentAuthMode } from '@/lib/auth/authMode';
import { isSessionFreshForSensitiveAction } from '@/lib/auth/sessionManager';
import { readJsonBodyWithLimit } from '@/lib/security/requestBody';
import { API_RATE_LIMITS, enforceRateLimits } from '@/lib/security/apiGuard';
import { defaultSupabasePersistence } from '@/lib/persistence';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Maximum session age (15 minutes) allowed for permanent account-data deletion. */
const DELETE_REAUTH_MAX_AGE_SECONDS = 900;

/**
 * POST /api/user/delete
 * Permanently deletes all application data, attempts, mastery, and memories for the authenticated user.
 *
 * Security Requirements:
 * - Authenticated session is authoritative.
 * - Arbitrary userId in payload is ignored (no IDOR).
 * - Recent authentication (<= 15 min) required in Supabase mode (reauthentication guard).
 * - Explicit confirmation required: { confirm: 'DELETE_MY_ACCOUNT_AND_DATA' }.
 * - Signs out active session.
 */
export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireServerAuth(request);
    if (errorResponse || !user) {
      return errorResponse!;
    }

    const rateLimitResponse = await enforceRateLimits(user.id, API_RATE_LIMITS.userDelete);
    if (rateLimitResponse) {
      return rateLimitResponse;
    }

    const userId = user.id;

    // 2. Require recent authentication in cloud Supabase mode before destructive deletion
    if (currentAuthMode() === 'supabase') {
      const fresh = isSessionFreshForSensitiveAction(
        user.last_sign_in_at,
        DELETE_REAUTH_MAX_AGE_SECONDS
      );
      if (!fresh) {
        return NextResponse.json(
          {
            error: 'Recent sign-in required before deleting your account data. Please sign in again and retry.',
            code: 'REAUTH_REQUIRED',
          },
          { status: 403 }
        );
      }
    }

    // 3. Verify explicit user confirmation with bounded payload size
    const parsedBody = await readJsonBodyWithLimit(request, 4 * 1024);
    if (!parsedBody.ok) {
      return NextResponse.json({ error: parsedBody.error }, { status: parsedBody.status });
    }
    const body = parsedBody.value as Record<string, any>;
    if (!body || body.confirm !== 'DELETE_MY_ACCOUNT_AND_DATA') {
      return NextResponse.json(
        {
          error: 'Explicit confirmation required. Payload must include confirm: "DELETE_MY_ACCOUNT_AND_DATA"',
        },
        { status: 400 }
      );
    }

    // 4. Delete user-owned application data (profiles, attempts, mastery, memories)
    const dataCleared = await defaultSupabasePersistence.clearUserState(userId);
    if (!dataCleared) {
      return NextResponse.json(
        { error: 'Failed to clear user data. Please try again or contact support.' },
        { status: 500 }
      );
    }

    // 5. Invalidate active session if Supabase is connected
    const supabase = createClient();
    if (supabase) {
      try {
        await supabase.auth.signOut();
      } catch (signOutErr) {
        console.warn('[API /api/user/delete] Sign out notice:', signOutErr);
      }
    }

    return NextResponse.json({
      success: true,
      message: 'All learning records, attempts, mastery states, and profile data have been permanently deleted.',
      deletedUserId: userId,
    });
  } catch (err: any) {
    console.error('[API /api/user/delete POST] Error:', err);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
