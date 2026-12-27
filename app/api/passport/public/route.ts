import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { requireServerAuth } from '@/lib/auth/serverAuth';
import { readJsonBodyWithLimit } from '@/lib/security/requestBody';

export const runtime = 'nodejs';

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
      { status: 404, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const record = PUBLIC_SNAPSHOTS.get(token);
  if (!record) {
    return NextResponse.json(
      { ok: false, error: 'Passport link is private or has been revoked.' },
      { status: 404, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  return NextResponse.json(
    { ok: true, snapshot: record.snapshot },
    { status: 200, headers: { 'Cache-Control': 'public, max-age=60' } }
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
    return NextResponse.json({ ok: true, published: false, shareToken: null }, { status: 200 });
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

    return NextResponse.json(
      { ok: true, published: true, shareToken, snapshot: snap },
      { status: 200 }
    );
  }

  return NextResponse.json({ ok: false, error: 'Unsupported action. Use publish or revoke.' }, { status: 400 });
}
