'use client';

/**
 * XPEDITION Phase 7D.4 + 7D.9 — Admin Course Studio Console
 * Route: /admin/course-studio
 *
 * Enforces server-side admin authorization via /api/admin/courses.
 * Standard learners see an honest Access Restricted state (403) while still
 * being able to browse public published courses via /courses.
 */

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Layers, Lock, PlusCircle, ShieldCheck, Users } from 'lucide-react';
import { XPEDITION_COURSES } from '@/lib/courses/courseCatalog';
import type { CourseStudioDraft, StudioStage } from '@/app/api/admin/courses/route';

const STUDIO_STAGES: StudioStage[] = [
  'draft',
  'script',
  'visuals',
  'narration',
  'review',
  'assessment',
  'preview',
  'published',
];

export default function AdminCourseStudioPage() {
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<CourseStudioDraft[]>([]);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Programming');
  const [stage, setStage] = useState<StudioStage>('draft');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch('/api/admin/courses')
      .then(async (res) => {
        if (res.status === 401 || res.status === 403) {
          const data = await res.json().catch(() => ({}));
          setAuthorized(false);
          setStatusMessage(data.error || 'Administrator privileges are required to modify Course Studio.');
          return;
        }
        if (res.ok) {
          const data = await res.json();
          setAuthorized(true);
          setDrafts(Array.isArray(data.drafts) ? data.drafts : []);
        }
      })
      .catch(() => {
        setAuthorized(false);
        setStatusMessage('Unable to verify administrator session.');
      });
  }, []);

  const handleSaveDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/admin/courses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, category, stage }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMessage(data.error || 'Failed to save draft.');
        return;
      }
      setDrafts((prev) => [data.draft, ...prev.filter((d) => d.id !== data.draft.id)]);
      setTitle('');
      setStatusMessage(`Saved "${data.draft.title}" at stage "${data.draft.stage}" (v${data.draft.version}).`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f6f8f6] text-[#142033] px-4 py-6 md:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14543d]">
              <ShieldCheck className="w-4 h-4" />
              XPEDITION Phase 7D.4 · Course Studio &amp; Authoring Pipeline
            </div>
            <h1 className="text-2xl font-bold mt-1">Admin Course Studio</h1>
          </div>
          <div className="flex gap-2">
            <Link
              href="/admin/ambassadors"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
            >
              <Users className="w-3.5 h-3.5" />
              Ambassadors &amp; Governance
            </Link>
            <Link
              href="/courses"
              className="px-3.5 py-2 rounded-xl bg-[#14543d] text-white text-xs font-semibold"
            >
              Student Course View
            </Link>
          </div>
        </header>

        {/* 8-Stage Pipeline Bar */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
            Controlled Publishing Workflow (TeachingScriptV1 Enforced)
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
            {STUDIO_STAGES.map((st, idx) => (
              <div
                key={st}
                className="rounded-xl border border-emerald-900/15 bg-emerald-50/50 dark:bg-emerald-950/20 px-3 py-2 text-center"
              >
                <p className="text-[10px] font-bold text-[#14543d]">Stage {idx + 1}</p>
                <p className="text-xs font-semibold capitalize">{st}</p>
              </div>
            ))}
          </div>
        </section>

        {authorized === false && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 p-5 flex items-start gap-3 text-sm text-amber-900 dark:text-amber-200">
            <Lock className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">Server-Enforced Admin Authorization (403)</p>
              <p className="text-xs">
                {statusMessage ||
                  'Your account does not have administrator privileges. Course creation and publishing are strictly protected on the server.'}
              </p>
            </div>
          </div>
        )}

        {authorized && (
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <h2 className="text-sm font-bold flex items-center gap-1.5">
              <PlusCircle className="w-4 h-4 text-[#14543d]" />
              Create / Update Course Draft
            </h2>
            {statusMessage && <p className="text-xs text-[#14543d] font-semibold">{statusMessage}</p>}
            <form onSubmit={handleSaveDraft} className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="New course title..."
                className="md:col-span-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              >
                <option value="Programming">Programming</option>
                <option value="Artificial Intelligence">Artificial Intelligence</option>
                <option value="Databases">Databases</option>
                <option value="Developer Tools">Developer Tools</option>
              </select>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value as StudioStage)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              >
                {STUDIO_STAGES.filter((s) => s !== 'published').map((s) => (
                  <option key={s} value={s}>
                    Stage: {s}
                  </option>
                ))}
              </select>
              <div className="md:col-span-4 flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-[#14543d] text-white text-xs font-semibold"
                >
                  {saving ? 'Saving...' : 'Save Studio Draft'}
                </button>
              </div>
            </form>

            {drafts.length > 0 && (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <h3 className="text-xs font-bold text-slate-500">Active Drafts</h3>
                {drafts.map((d) => (
                  <div
                    key={d.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-2.5 flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-bold">{d.title}</span>{' '}
                      <span className="text-slate-500">({d.category} · v{d.version})</span>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-[#14543d] font-semibold capitalize">
                      {d.stage}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Published Courses Inventory */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h2 className="text-sm font-bold flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-[#14543d]" />
            Published Catalog ({XPEDITION_COURSES.length} Original Courses)
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {XPEDITION_COURSES.map((c) => {
              const lessonCount = c.modules.reduce((acc, m) => acc + m.lessons.length, 0);
              return (
                <div key={c.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-bold text-sm">{c.title}</p>
                    <p className="text-slate-500">
                      {c.category} · {c.modules.length} modules · {lessonCount} lessons · Instructor: {c.instructor}
                    </p>
                  </div>
                  <Link
                    href={`/courses/${c.id}`}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold hover:border-[#14543d] shrink-0 text-center"
                  >
                    Preview Course
                  </Link>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
