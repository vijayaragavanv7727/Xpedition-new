/**
 * XPEDITION Phase 7D.7 — Server-Authoritative Course Assessment & Certificate Issuance API
 *
 * GET  /api/courses/assessment?courseId=<id>  -> Randomized questions (NO answer keys)
 * POST /api/courses/assessment                -> Fail-closed Supabase auth, server-side grading,
 *                                                idempotent certificate issuance on pass (>= 70%)
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import {
  createCertificateRecord,
  gradeCourseAssessment,
  registerIssuedCertificateInMemory,
  selectRandomizedAssessment,
  type IssuedCertificateRecord,
} from '@/lib/courses/certificationEngine';

export async function GET(request: NextRequest) {
  const courseId = request.nextUrl.searchParams.get('courseId') || '';
  if (!courseId) {
    return NextResponse.json({ error: 'courseId query parameter is required.' }, { status: 400 });
  }

  const questions = selectRandomizedAssessment(courseId);
  if (!questions) {
    return NextResponse.json({ error: 'Course not found.' }, { status: 404 });
  }

  return NextResponse.json({
    courseId,
    questions,
    passThresholdPct: 70,
    serverGraded: true,
  });
}

export async function POST(request: NextRequest) {
  const supabase = createClient();
  if (!supabase) {
    return NextResponse.json(
      { error: 'Authentication service is not configured.' },
      { status: 503 }
    );
  }

  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData?.user) {
    return NextResponse.json(
      { error: 'Please sign in to submit your final course assessment and earn a verifiable certificate.' },
      { status: 401 }
    );
  }

  let body: { courseId?: string; answers?: Record<string, number> };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const courseId = typeof body.courseId === 'string' ? body.courseId.trim() : '';
  const answers = body.answers && typeof body.answers === 'object' ? body.answers : {};

  if (!courseId) {
    return NextResponse.json({ error: 'courseId is required.' }, { status: 400 });
  }

  const grade = gradeCourseAssessment(courseId, answers);
  if (!grade) {
    return NextResponse.json({ error: 'Course not found.' }, { status: 404 });
  }

  const user = authData.user;
  const studentDisplayName =
    (user.user_metadata?.full_name as string | undefined) ||
    (user.user_metadata?.name as string | undefined) ||
    (user.email ? user.email.split('@')[0] : 'XPEDITION Learner');

  let certificate: IssuedCertificateRecord | null = null;
  let persistedToCloud = false;

  if (grade.passed) {
    const certSlug = `cert__${courseId}`;

    // Idempotency: check if learner already holds an active certificate for this course
    try {
      const { data: existingRow } = await supabase
        .from('learner_lesson_progress')
        .select('progress_data')
        .eq('user_id', user.id)
        .eq('concept_slug', certSlug)
        .maybeSingle();

      const existingCert = (existingRow?.progress_data as { certificate?: IssuedCertificateRecord } | null)
        ?.certificate;

      if (existingCert && existingCert.status === 'active') {
        certificate = existingCert;
        persistedToCloud = true;
      } else {
        certificate = createCertificateRecord({
          courseId: grade.courseId,
          courseTitle: grade.courseTitle,
          studentUserId: user.id,
          studentDisplayName,
          scorePct: grade.scorePct,
        });

        const { error: upsertErr } = await supabase.from('learner_lesson_progress').upsert(
          {
            user_id: user.id,
            concept_slug: certSlug,
            progress_pct: 100,
            completed: true,
            progress_data: {
              kind: 'xpedition_certificate_v1',
              certificate,
              lastScorePct: grade.scorePct,
              updatedAt: new Date().toISOString(),
            },
          },
          { onConflict: 'user_id,concept_slug' }
        );

        persistedToCloud = !upsertErr;
      }
    } catch {
      if (!certificate) {
        certificate = createCertificateRecord({
          courseId: grade.courseId,
          courseTitle: grade.courseTitle,
          studentUserId: user.id,
          studentDisplayName,
          scorePct: grade.scorePct,
        });
      }
    }

    if (certificate) {
      registerIssuedCertificateInMemory(certificate);
    }
  }

  return NextResponse.json({
    grade,
    certificate,
    persistedToCloud,
  });
}
