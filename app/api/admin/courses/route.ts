/**
 * XPEDITION Phase 7D.4 + 7D.9 — Admin Course Studio API
 *
 * Strictly enforces server-side admin role checks (403 for non-admin learners).
 * Supports Draft -> Script -> Visuals -> Narration -> Review -> Assessment -> Preview -> Published / Rollback.
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { XPEDITION_COURSES } from '@/lib/courses/courseCatalog';
import { validateTeachingScript, type TeachingScriptV1 } from '@/lib/courses/teachingScriptSchema';
import { appendAdminAuditLog, isAuthorizedAdmin } from '@/lib/ambassadors/ambassadorEngine';

export type StudioStage =
  | 'draft'
  | 'script'
  | 'visuals'
  | 'narration'
  | 'review'
  | 'assessment'
  | 'preview'
  | 'published'
  | 'rolled_back';

export interface CourseStudioDraft {
  id: string;
  title: string;
  category: string;
  stage: StudioStage;
  version: number;
  instructor: 'XPEDITION AI Instructor';
  scriptValidated: boolean;
  updatedBy: string;
  updatedAt: string;
}

const studioGlobal = globalThis as unknown as {
  __xpeditionStudioDrafts?: Map<string, CourseStudioDraft>;
};

function getDraftMap(): Map<string, CourseStudioDraft> {
  if (!studioGlobal.__xpeditionStudioDrafts) {
    studioGlobal.__xpeditionStudioDrafts = new Map();
  }
  return studioGlobal.__xpeditionStudioDrafts;
}

export async function GET() {
  const supabase = createClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Authentication service is not configured.' }, { status: 503 });
  }

  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData?.user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  if (!isAuthorizedAdmin(authData.user.email, authData.user.app_metadata)) {
    return NextResponse.json({ error: 'Forbidden: administrator privileges required.' }, { status: 403 });
  }

  return NextResponse.json({
    publishedCourses: XPEDITION_COURSES.map((c) => ({
      id: c.id,
      title: c.title,
      category: c.category,
      modules: c.modules.length,
      lessons: c.modules.reduce((acc, m) => acc + m.lessons.length, 0),
      instructor: c.instructor,
      priceLabel: c.priceLabel,
    })),
    drafts: Array.from(getDraftMap().values()),
  });
}

export async function POST(request: NextRequest) {
  const supabase = createClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Authentication service is not configured.' }, { status: 503 });
  }

  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData?.user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const user = authData.user;
  if (!isAuthorizedAdmin(user.email, user.app_metadata)) {
    return NextResponse.json({ error: 'Forbidden: administrator privileges required.' }, { status: 403 });
  }

  let body: {
    id?: string;
    title?: string;
    category?: string;
    stage?: StudioStage;
    sampleScript?: TeachingScriptV1;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const title = (body.title || '').trim();
  const stage: StudioStage = body.stage || 'draft';
  if (title.length < 3) {
    return NextResponse.json({ error: 'Course title must be at least 3 characters.' }, { status: 400 });
  }

  let scriptValidated = false;
  if (body.sampleScript) {
    const check = validateTeachingScript(body.sampleScript);
    if (!check.valid) {
      return NextResponse.json(
        { error: 'TeachingScriptV1 validation failed.', validationErrors: check.errors },
        { status: 400 }
      );
    }
    scriptValidated = true;
  } else if (stage === 'published') {
    return NextResponse.json(
      { error: 'A validated TeachingScriptV1 is required before publishing.' },
      { status: 400 }
    );
  }

  const id = (body.id || `draft-${Date.now()}`).trim();
  const map = getDraftMap();
  const prev = map.get(id);
  const draft: CourseStudioDraft = {
    id,
    title,
    category: (body.category || 'Programming').trim(),
    stage,
    version: (prev?.version || 0) + 1,
    instructor: 'XPEDITION AI Instructor',
    scriptValidated,
    updatedBy: user.email || user.id,
    updatedAt: new Date().toISOString(),
  };

  map.set(id, draft);
  appendAdminAuditLog({
    actorEmail: user.email || user.id,
    action: `course_studio_${stage}`,
    targetId: id,
    detail: `Updated "${title}" to stage ${stage} (v${draft.version})`,
  });

  return NextResponse.json({ ok: true, draft });
}
