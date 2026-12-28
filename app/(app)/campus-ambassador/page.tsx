'use client';

/**
 * XPEDITION Phase 7D.8 — Campus Ambassador Program Overview & Application
 * Route: /campus-ambassador
 */

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Award,
  CheckCircle2,
  FileBadge2,
  Lock,
  ShieldCheck,
  Users,
  ArrowRight,
} from 'lucide-react';
import type { AmbassadorApplication } from '@/lib/ambassadors/ambassadorEngine';

export default function CampusAmbassadorPage() {
  const [fullName, setFullName] = useState('');
  const [collegeName, setCollegeName] = useState('');
  const [department, setDepartment] = useState('');
  const [yearOfStudy, setYearOfStudy] = useState('2nd Year');
  const [outreachChannel, setOutreachChannel] = useState<AmbassadorApplication['outreachChannel']>('campus_club');
  const [outreachProofUrlOrSummary, setOutreachProofUrlOrSummary] = useState('');
  const [motivation, setMotivation] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [authRequired, setAuthRequired] = useState(false);
  const [submittedApp, setSubmittedApp] = useState<AmbassadorApplication | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setAuthRequired(false);

    try {
      const res = await fetch('/api/ambassadors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          collegeName,
          department,
          yearOfStudy,
          outreachChannel,
          outreachProofUrlOrSummary,
          motivation,
        }),
      });
      const data = await res.json();
      if (res.status === 401) {
        setAuthRequired(true);
        setErrorMsg(data.error || 'Please sign in to submit your Campus Ambassador application.');
        return;
      }
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not submit application.');
        return;
      }
      setSubmittedApp(data.application);
      try {
        window.localStorage.setItem('xp_ambassador_app_v1', JSON.stringify(data.application));
      } catch {
        // ignore storage errors
      }
    } catch {
      setErrorMsg('Network error submitting application.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f6f8f6] text-[#142033] px-4 py-6 md:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <section className="rounded-2xl border border-emerald-900/15 bg-gradient-to-br from-[#0e3f2d] via-[#14543d] to-[#1a6b4e] text-white p-6 md:p-8 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full">
                <Users className="w-3.5 h-3.5" />
                XPEDITION Campus Growth Program
              </span>
              <h1 className="text-2xl md:text-3xl font-bold">Become an XPEDITION Campus Ambassador</h1>
              <p className="text-sm text-emerald-50/90 leading-relaxed">
                Help peers discover free interactive courses, virtual laboratories, and the browser Code Lab. Earn
                official non-cash recognition, a digital appointment letter, and Knowledge Passport leadership badges.
              </p>
            </div>
            <Link
              href="/campus-ambassador/dashboard"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-[#14543d] text-xs font-bold shrink-0 hover:bg-emerald-50 transition"
            >
              Open My Dashboard
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </section>

        {/* Program Highlights */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              icon: FileBadge2,
              title: 'Digital Appointment Letter',
              desc: 'Receive a unique Ambassador ID and verifiable digital appointment letter after admin approval and 5 verified peer sign-ups.',
            },
            {
              icon: Award,
              title: 'Non-Cash Recognition Only',
              desc: 'Earn Knowledge Passport badges, campus leadership tiers, and workshop kits. Zero fees, zero commissions, zero monetary payouts.',
            },
            {
              icon: ShieldCheck,
              title: 'Privacy-Respecting Proof',
              desc: 'Submit a LinkedIn link OR alternative campus outreach proof (club notice, workshop summary, or student community post).',
            },
          ].map((card) => (
            <div
              key={card.title}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2"
            >
              <card.icon className="w-5 h-5 text-[#14543d]" />
              <h2 className="text-sm font-bold">{card.title}</h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{card.desc}</p>
            </div>
          ))}
        </section>

        {/* Application Form */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
          {submittedApp ? (
            <div className="space-y-4 text-center py-6">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
              <h2 className="text-xl font-bold">Application Submitted!</h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
                Your Campus Ambassador ID is{' '}
                <strong className="font-mono text-[#14543d]">{submittedApp.ambassadorId}</strong> and your referral
                code is <strong className="font-mono text-[#14543d]">{submittedApp.referralCode}</strong>.
              </p>
              <Link
                href="/campus-ambassador/dashboard"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#14543d] text-white text-sm font-semibold"
              >
                Go to Ambassador Dashboard
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <h2 className="text-lg font-bold">Campus Ambassador Application</h2>
                <p className="text-xs text-slate-500">
                  Self-referrals and duplicate referral credits are automatically blocked to keep campus recognition fair.
                </p>
              </div>

              {errorMsg && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 p-3.5 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2">
                    <Lock className="w-4 h-4 shrink-0" />
                    {errorMsg}
                  </span>
                  {authRequired && (
                    <Link href="/login" className="px-3 py-1 rounded-lg bg-[#14543d] text-white font-semibold">
                      Sign In
                    </Link>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="space-y-1 block">
                  <span className="text-xs font-semibold">Full Name *</span>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Ananya Sharma"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="text-xs font-semibold">College / University *</span>
                  <input
                    type="text"
                    required
                    value={collegeName}
                    onChange={(e) => setCollegeName(e.target.value)}
                    placeholder="e.g., Saranathan College of Engineering"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="text-xs font-semibold">Department / Stream *</span>
                  <input
                    type="text"
                    required
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="e.g., AI & Data Science"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="text-xs font-semibold">Year of Study</span>
                  <select
                    value={yearOfStudy}
                    onChange={(e) => setYearOfStudy(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  >
                    <option value="1st Year">1st Year</option>
                    <option value="2nd Year">2nd Year</option>
                    <option value="3rd Year">3rd Year</option>
                    <option value="4th Year">4th Year</option>
                    <option value="Postgraduate">Postgraduate</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="space-y-1 block">
                  <span className="text-xs font-semibold">Outreach Channel (LinkedIn Optional)</span>
                  <select
                    value={outreachChannel}
                    onChange={(e) =>
                      setOutreachChannel(e.target.value as AmbassadorApplication['outreachChannel'])
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  >
                    <option value="campus_club">College Club / Study Group</option>
                    <option value="workshop">Campus Workshop / Seminar</option>
                    <option value="linkedin">LinkedIn Profile / Post</option>
                    <option value="other_community">Other Student Community</option>
                  </select>
                </label>
                <label className="space-y-1 block">
                  <span className="text-xs font-semibold">Outreach Proof (URL or Summary) *</span>
                  <input
                    type="text"
                    required
                    value={outreachProofUrlOrSummary}
                    onChange={(e) => setOutreachProofUrlOrSummary(e.target.value)}
                    placeholder="LinkedIn URL or campus club/workshop description"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                  />
                </label>
              </div>

              <label className="space-y-1 block">
                <span className="text-xs font-semibold">How will you help students learn with XPEDITION? *</span>
                <textarea
                  required
                  rows={3}
                  value={motivation}
                  onChange={(e) => setMotivation(e.target.value)}
                  placeholder="Describe your plan to organize study sessions or share free XPEDITION courses & virtual labs..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                />
              </label>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 rounded-xl bg-[#14543d] text-white text-sm font-semibold hover:bg-[#0f4230] disabled:opacity-50 transition"
                >
                  {submitting ? 'Submitting...' : 'Submit Application'}
                </button>
              </div>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
