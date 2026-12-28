'use client';

/**
 * XPEDITION Phase 7D.7 — Server-Authoritative Course Final Assessment
 * Route: /courses/[courseId]/assessment
 */

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  Clock,
  Lock,
} from 'lucide-react';
import { getCourseById } from '@/lib/courses/courseCatalog';
import type {
  AssessmentGradeResult,
  IssuedCertificateRecord,
  SanitizedAssessmentQuestion,
} from '@/lib/courses/certificationEngine';

export default function CourseAssessmentPage() {
  const params = useParams<{ courseId: string }>();
  const courseId = typeof params?.courseId === 'string' ? params.courseId : '';
  const course = getCourseById(courseId);

  const [questions, setQuestions] = useState<SanitizedAssessmentQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [authRequired, setAuthRequired] = useState(false);
  const [grade, setGrade] = useState<AssessmentGradeResult | null>(null);
  const [certificate, setCertificate] = useState<IssuedCertificateRecord | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    if (!courseId) return;
    let active = true;
    setLoading(true);
    fetch(`/api/courses/assessment?courseId=${encodeURIComponent(courseId)}`)
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (Array.isArray(data.questions)) {
          setQuestions(data.questions);
        } else {
          setErrorMsg(data.error || 'Could not load assessment questions.');
        }
      })
      .catch(() => {
        if (active) setErrorMsg('Network error loading assessment.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [courseId]);

  useEffect(() => {
    if (grade || loading) return;
    const timer = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [grade, loading]);

  if (!course) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-8 text-center space-y-4">
        <h1 className="text-xl font-bold">Course not found</h1>
        <Link href="/courses" className="px-4 py-2 rounded-xl bg-[#14543d] text-white text-sm font-semibold">
          Back to Courses
        </Link>
      </div>
    );
  }

  const answeredCount = Object.keys(answers).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setAuthRequired(false);

    try {
      const res = await fetch('/api/courses/assessment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ courseId: course.id, answers }),
      });
      const data = await res.json();

      if (res.status === 401) {
        setAuthRequired(true);
        setErrorMsg(data.error || 'Sign in is required to grade your assessment and issue a certificate.');
        return;
      }

      if (!res.ok) {
        setErrorMsg(data.error || 'Assessment submission failed.');
        return;
      }

      setGrade(data.grade);
      if (data.certificate) {
        setCertificate(data.certificate);
        try {
          const existing = JSON.parse(window.localStorage.getItem('xp_issued_certificates_v1') || '[]');
          const list: IssuedCertificateRecord[] = Array.isArray(existing) ? existing : [];
          const filtered = list.filter((c) => c.certificateId !== data.certificate.certificateId);
          filtered.unshift(data.certificate);
          window.localStorage.setItem('xp_issued_certificates_v1', JSON.stringify(filtered));
          window.localStorage.setItem(
            `xp_cert_${data.certificate.certificateId}`,
            JSON.stringify(data.certificate)
          );
        } catch {
          // ignore localStorage errors
        }
      }
    } catch {
      setErrorMsg('Unable to reach the grading server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const mins = Math.floor(elapsedSec / 60);
  const secs = String(elapsedSec % 60).padStart(2, '0');

  return (
    <div className="min-h-screen bg-[#f6f8f6] text-[#142033] px-4 py-6 md:px-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4">
          <Link
            href={`/courses/${course.id}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14543d] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to {course.title}
          </Link>
          <div className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
            <Clock className="w-3.5 h-3.5" />
            Elapsed: {mins}:{secs}
          </div>
        </div>

        <header className="rounded-2xl border border-emerald-900/15 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14543d]">
            <ShieldCheck className="w-4 h-4" />
            Server-Authoritative Final Assessment · Pass Threshold ≥ {course.certificatePassPct}%
          </div>
          <h1 className="text-2xl font-bold">{course.title} — Certification Exam</h1>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Questions are randomized and graded strictly on the server. Answer keys are never sent to the browser.
            Passing scores issue an official verifiable XPEDITION certificate.
          </p>
        </header>

        {errorMsg && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 p-4 text-sm text-amber-900 dark:text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2">
              <Lock className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
            {authRequired && (
              <Link
                href="/login"
                className="px-4 py-1.5 rounded-lg bg-[#14543d] text-white text-xs font-semibold shrink-0 text-center"
              >
                Sign In
              </Link>
            )}
          </div>
        )}

        {grade ? (
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="space-y-1">
                <div
                  className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full ${
                    grade.passed
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                  }`}
                >
                  {grade.passed ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                  {grade.passed ? 'PASSED — Certificate Earned' : 'NOT PASSED — Review & Retry'}
                </div>
                <h2 className="text-2xl font-bold">
                  Score: {grade.scorePct}% ({grade.correctCount} / {grade.totalQuestions})
                </h2>
                <p className="text-xs text-slate-500">Required passing score: {grade.passThresholdPct}%</p>
              </div>
              {certificate ? (
                <Link
                  href={`/certificates/${encodeURIComponent(certificate.certificateId)}`}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#14543d] text-white text-sm font-semibold hover:bg-[#0f4230] transition"
                >
                  <Award className="w-4 h-4" />
                  View &amp; Download Certificate
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setGrade(null);
                    setAnswers({});
                  }}
                  className="px-4 py-2 rounded-xl bg-[#14543d] text-white text-xs font-semibold"
                >
                  Retake Assessment
                </button>
              )}
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-bold">Question Review</h3>
              {grade.feedback.map((fb, idx) => (
                <div
                  key={fb.questionId}
                  className={`rounded-xl border p-3.5 text-xs space-y-1 ${
                    fb.correct
                      ? 'border-emerald-200 bg-emerald-50/40 dark:border-emerald-900 dark:bg-emerald-950/20'
                      : 'border-rose-200 bg-rose-50/40 dark:border-rose-900 dark:bg-rose-950/20'
                  }`}
                >
                  <div className="font-semibold flex items-center gap-1.5">
                    {fb.correct ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-rose-600" />
                    )}
                    Question {idx + 1}: {fb.correct ? 'Correct' : 'Incorrect'}
                  </div>
                  <p className="text-slate-600 dark:text-slate-300">{fb.explanation}</p>
                </div>
              ))}
            </div>
          </section>
        ) : loading ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500">
            Loading randomized server assessment...
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {questions.map((q, idx) => (
              <fieldset
                key={q.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
              >
                <legend className="text-sm font-bold flex items-center justify-between w-full">
                  <span>
                    {idx + 1}. {q.prompt}
                  </span>
                </legend>
                <div className="space-y-2 pt-1">
                  {q.options.map((opt, optIdx) => {
                    const checked = answers[q.id] === optIdx;
                    return (
                      <label
                        key={optIdx}
                        className={`flex items-center gap-3 p-3 rounded-xl border text-xs cursor-pointer transition ${
                          checked
                            ? 'border-[#14543d] bg-emerald-50/70 dark:bg-emerald-950/40 font-semibold'
                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                        }`}
                      >
                        <input
                          type="radio"
                          name={q.id}
                          checked={checked}
                          onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                          className="accent-[#14543d]"
                        />
                        <span>{opt}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ))}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
              <span className="text-xs text-slate-600 dark:text-slate-300">
                Answered {answeredCount} of {questions.length} questions
              </span>
              <button
                type="submit"
                disabled={submitting || answeredCount < questions.length}
                className="px-6 py-2.5 rounded-xl bg-[#14543d] text-white text-sm font-semibold hover:bg-[#0f4230] disabled:opacity-50 transition"
              >
                {submitting ? 'Grading on Server...' : 'Submit for Server Grading'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
