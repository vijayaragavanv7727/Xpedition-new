/**
 * /api/xira/workspace/conversations — RLS-Enforced Cloud Persistence for XIRA Conversations
 *
 * Uses existing Migration 010 tables (`public.xira_conversations`, `public.xira_messages`).
 * Security invariants:
 * - Fail-closed authentication (`requireServerAuth`) on every verb.
 * - Strict owner scoping (`eq('user_id', user.id)`) reinforced by PostgreSQL RLS.
 * - Deleting a conversation NEVER deletes uploaded documents (`xira_documents.conversation_id` is ON DELETE SET NULL).
 * - Deleting all conversations requires explicit `confirm=DELETE_ALL`.
 */

import { NextResponse } from 'next/server';
import { requireServerAuth } from '@/lib/auth/serverAuth';
import { readJsonBodyWithLimit } from '@/lib/security/requestBody';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request) {
  const { user, errorResponse } = await requireServerAuth(request);
  if (errorResponse || !user) {
    return errorResponse || NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }

  const sb = createClient();
  if (!sb) {
    return NextResponse.json({ ok: true, conversations: [], source: 'local_only' }, { headers: { 'Cache-Control': 'no-store' } });
  }

  const { data: convs, error } = await sb
    .from('xira_conversations')
    .select('id, title, mode, pinned, archived, created_at, updated_at')
    .eq('user_id', user.id)
    .eq('archived', false)
    .order('pinned', { ascending: false })
    .order('updated_at', { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json({ ok: false, error: 'Could not load conversations.' }, { status: 500 });
  }

  return NextResponse.json(
    { ok: true, conversations: convs || [], source: 'supabase' },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(request: Request) {
  const { user, errorResponse } = await requireServerAuth(request);
  if (errorResponse || !user) {
    return errorResponse || NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }

  const parsed = await readJsonBodyWithLimit(request, 64 * 1024);
  if (!parsed.ok) {
    return NextResponse.json({ ok: false, error: parsed.error }, { status: parsed.status });
  }
  const body = (parsed.value || {}) as Record<string, any>;
  const sb = createClient();
  if (!sb) {
    return NextResponse.json({ ok: true, persisted: false }, { status: 200 });
  }

  const rawId = typeof body.id === 'string' && UUID_RE.test(body.id) ? body.id : undefined;
  const title = String(body.title || 'New Chat').replace(/[<>"'`]/g, '').trim().slice(0, 120) || 'New Chat';
  const rawMode = String(body.mode || 'chat');
  const mode = rawMode === 'research' || rawMode === 'document' || rawMode === 'exam_prep' ? rawMode : 'chat';
  const pinned = Boolean(body.pinned);

  const payload: Record<string, any> = {
    user_id: user.id,
    title,
    mode,
    pinned,
    updated_at: new Date().toISOString(),
  };
  if (rawId) payload.id = rawId;

  const { data, error } = await sb
    .from('xira_conversations')
    .upsert(payload, { onConflict: 'id' })
    .select('id, title, mode, pinned, created_at, updated_at')
    .single();

  if (error) {
    return NextResponse.json({ ok: false, error: 'Could not save conversation.' }, { status: 500 });
  }

  return NextResponse.json({ ok: true, persisted: true, conversation: data }, { status: 200 });
}

export async function PATCH(request: Request) {
  const { user, errorResponse } = await requireServerAuth(request);
  if (errorResponse || !user) {
    return errorResponse || NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }

  const parsed = await readJsonBodyWithLimit(request, 8 * 1024);
  if (!parsed.ok) {
    return NextResponse.json({ ok: false, error: parsed.error }, { status: parsed.status });
  }
  const body = (parsed.value || {}) as Record<string, any>;
  const id = String(body.id || '').trim();
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ ok: false, error: 'Valid conversation id required.' }, { status: 400 });
  }

  const patch: Record<string, any> = { updated_at: new Date().toISOString() };
  if (typeof body.title === 'string') {
    const cleanTitle = body.title.replace(/[<>"'`]/g, '').trim().slice(0, 120);
    if (cleanTitle.length < 1) {
      return NextResponse.json({ ok: false, error: 'Title cannot be empty.' }, { status: 400 });
    }
    patch.title = cleanTitle;
  }
  if (typeof body.pinned === 'boolean') {
    patch.pinned = body.pinned;
  }

  const sb = createClient();
  if (!sb) {
    return NextResponse.json({ ok: true, persisted: false }, { status: 200 });
  }

  const { data, error } = await sb
    .from('xira_conversations')
    .update(patch)
    .eq('id', id)
    .eq('user_id', user.id)
    .select('id, title, mode, pinned, updated_at')
    .maybeSingle();

  if (error) {
    return NextResponse.json({ ok: false, error: 'Could not update conversation.' }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ ok: false, error: 'Conversation not found.' }, { status: 404 });
  }

  return NextResponse.json({ ok: true, persisted: true, conversation: data }, { status: 200 });
}

export async function DELETE(request: Request) {
  const { user, errorResponse } = await requireServerAuth(request);
  if (errorResponse || !user) {
    return errorResponse || NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const id = String(searchParams.get('id') || '').trim();
  const deleteAll = searchParams.get('all') === 'true';
  const confirm = String(searchParams.get('confirm') || '');

  const sb = createClient();
  if (!sb) {
    return NextResponse.json({ ok: true, deleted: true, persisted: false }, { status: 200 });
  }

  if (deleteAll) {
    if (confirm !== 'DELETE_ALL') {
      return NextResponse.json(
        { ok: false, error: 'Explicit confirm=DELETE_ALL is required to delete all conversations.' },
        { status: 400 }
      );
    }
    const { error } = await sb.from('xira_conversations').delete().eq('user_id', user.id);
    if (error) {
      return NextResponse.json({ ok: false, error: 'Could not delete conversations.' }, { status: 500 });
    }
    return NextResponse.json({ ok: true, deletedAll: true }, { status: 200 });
  }

  if (!UUID_RE.test(id)) {
    return NextResponse.json({ ok: false, error: 'Valid conversation id required.' }, { status: 400 });
  }

  const { data, error } = await sb
    .from('xira_conversations')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id)
    .select('id')
    .maybeSingle();

  if (error) {
    return NextResponse.json({ ok: false, error: 'Could not delete conversation.' }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ ok: false, error: 'Conversation not found.' }, { status: 404 });
  }

  return NextResponse.json({ ok: true, deletedId: data.id }, { status: 200 });
}
