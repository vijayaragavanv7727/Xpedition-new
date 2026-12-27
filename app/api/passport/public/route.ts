import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { requireServerAuth } from '@/lib/auth/serverAuth';
import { readJsonBodyWithLimit } from '@/lib/security/requestBody';
import { createClient as createServerSupabaseClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

const PRIVACY_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate',
  'X-Robots-Tag': 'noindex, nofollow',
};

function createAnonSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export interface PublicPassportSnapshot {
  shareToken: string;
  xpeditionId: string;
  displayName: string;
  level: number;
  rank: string;
  joinedLabel: string;
  xp: number;
  masteredCount: number;
  streak: number;
  visas: Array<{ id: string; label: string; status: string; stars: number; masteredCount: number }>;
  achievements: Array<{ id: string; title: string; earned: boolean }>;
  skillDna: Array<{ axis: string; value: number }>;
  publishedAt: string;
}

// Ephemeral in-memory public snapshot store (mirrors additive Migration 011 schema until hosted SQL is approved)
const PUBLIC_SNAPSHOTS = new Map<string, { ownerId: string; snapshot: PublicPassportSnapshot }>();
const OWNER_TO_TOKEN = new Map<string, string>();

const TOKEN_RE = /^xp_pub_[a-f0-9]{24}$/;

/**
 * GET /api/passport/public?token=xp_pub_...
 * Read-only sanitized public Passport view. NEVER returns email, UUID, notes, or private records.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const token = String(searchParams.get('token') || '').trim();
  if (!TOKEN_RE.test(token)) {
    return NextResponse.json(
      { ok: false, error: 'Passport link is private, invalid, or has been revoked.' },
      { status: 404, headers: PRIVACY_HEADERS }
    );
  }

  // Primary: Hardened zero-enumeration Supabase RPC (Migration 011)
  const anon = createAnonSupabase();
  if (anon) {
    try {
      const { data, error } = await anon.rpc('get_public_passport_by_token', { p_token: token });
      if (!error && Array.isArray(data) && data.length > 0 && data[0]?.sanitized_snapshot) {
        return NextResponse.json(
          { ok: true, snapshot: data[0].sanitized_snapshot, source: 'supabase' },
          { status: 200, headers: PRIVACY_HEADERS }
        );
      }
    } catch {
      // Fall through cleanly to local fallback if Migration 011 is pending
    }
  }

  const record = PUBLIC_SNAPSHOTS.get(token);
  if (!record) {
    return NextResponse.json(
      { ok: false, error: 'Passport link is private or has been revoked.' },
      { status: 404, headers: PRIVACY_HEADERS }
    );
  }

  return NextResponse.json(
    { ok: true, snapshot: record.snapshot, source: 'ephemeral_memory' },
    { status: 200, headers: PRIVACY_HEADERS }
  );
}

/**
 * POST /api/passport/public
 * Authenticated student opt-in publish or revoke of their public Passport link.
 */
export async function POST(request: Request) {
  const { user, errorResponse } = await requireServerAuth(request);
  if (errorResponse || !user) {
    return errorResponse || NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }

  const parsed = await readJsonBodyWithLimit(request, 24 * 1024);
  if (!parsed.ok) {
    return NextResponse.json({ ok: false, error: parsed.error }, { status: parsed.status });
  }
  const body = (parsed.value || {}) as Record<string, any>;
  const action = String(body.action || '').toLowerCase();

  if (action === 'revoke') {
    const existing = OWNER_TO_TOKEN.get(user.id);
    if (existing) {
      PUBLIC_SNAPSHOTS.delete(existing);
      OWNER_TO_TOKEN.delete(user.id);
    }
    try {
      const sb = await createServerSupabaseClient();
      if (sb) {
        await sb
          .from('passport_public_shares')
          .update({ is_active: false, revoked_at: new Date().toISOString(), updated_at: new Date().toISOString() })
          .eq('user_id', user.id)
          .eq('is_active', true);
      }
    } catch {
      // Migration 011 pending on hosted DB
    }
    return NextResponse.json(
      { ok: true, published: false, shareToken: null },
      { status: 200, headers: PRIVACY_HEADERS }
    );
  }

  if (action === 'publish') {
    const existing = OWNER_TO_TOKEN.get(user.id);
    const shareToken = existing || `xp_pub_${crypto.randomBytes(12).toString('hex')}`;

    const snap: PublicPassportSnapshot = {
      shareToken,
      xpeditionId: String(body.xpeditionId || 'XP000000').slice(0, 20),
      displayName: body.showName === false ? 'XPEDITION Learner' : String(body.displayName || 'Explorer').slice(0, 64),
      level: Math.max(1, Math.min(200, Number(body.level) || 1)),
      rank: String(body.rank || 'Explorer').slice(0, 32),
      joinedLabel: String(body.joinedLabel || '').slice(0, 24),
      xp: body.showProgress === false ? 0 : Math.max(0, Number(body.xp) || 0),
      masteredCount: body.showProgress === false ? 0 : Math.max(0, Number(body.masteredCount) || 0),
      streak: body.showProgress === false ? 0 : Math.max(0, Number(body.streak) || 0),
      visas: Array.isArray(body.visas)
        ? body.visas.slice(0, 10).map((v: any) => ({
            id: String(v?.id || ''),
            label: String(v?.label || '').slice(0, 32),
            status: String(v?.status || 'locked'),
            stars: Math.max(0, Math.min(3, Number(v?.stars) || 0)),
            masteredCount: Math.max(0, Number(v?.masteredCount) || 0),
          }))
        : [],
      achievements: Array.isArray(body.achievements)
        ? body.achievements.slice(0, 12).map((a: any) => ({
            id: String(a?.id || ''),
            title: String(a?.title || '').slice(0, 48),
            earned: Boolean(a?.earned),
          }))
        : [],
      skillDna: Array.isArray(body.skillDna)
        ? body.skillDna.slice(0, 6).map((s: any) => ({
            axis: String(s?.axis || '').slice(0, 24),
            value: Math.max(0, Math.min(100, Number(s?.value) || 0)),
          }))
        : [],
      publishedAt: new Date().toISOString(),
    };

    OWNER_TO_TOKEN.set(user.id, shareToken);
    PUBLIC_SNAPSHOTS.set(shareToken, { ownerId: user.id, snapshot: snap });

    let persistedToDb = false;
    try {
      const sb = await createServerSupabaseClient();
      if (sb) {
        const nowIso = new Date().toISOString();
        await sb
          .from('passport_public_shares')
          .update({ is_active: false, revoked_at: nowIso, updated_at: nowIso })
          .eq('user_id', user.id)
          .eq('is_active', true);
        const { error: insErr } = await sb.from('passport_public_shares').insert({
          user_id: user.id,
          share_token: shareToken,
          is_active: true,
          show_name: body.showName !== false,
          show_progress: body.showProgress !== false,
          sanitized_snapshot: snap,
          updated_at: nowIso,
        });
        if (!insErr) persistedToDb = true;
      }
    } catch {
      // Migration 011 pending on hosted DB
    }

    return NextResponse.json(
      { ok: true, published: true, shareToken, snapshot: snap, persistedToDb },
      { status: 200, headers: PRIVACY_HEADERS }
    );
  }

  return NextResponse.json({ ok: false, error: 'Unsupported action. Use publish or revoke.' }, { status: 400 });
}
