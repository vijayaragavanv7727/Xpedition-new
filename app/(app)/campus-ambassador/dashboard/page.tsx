'use client';

/**
 * XPEDITION Phase 7D.8 — Campus Ambassador Dashboard
 * Route: /campus-ambassador/dashboard
 */

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Award, Copy, FileBadge2, ShieldCheck, Users } from 'lucide-react';
import {
  getAmbassadorRecognitionTier,
  type AmbassadorApplication,
} from '@/lib/ambassadors/ambassadorEngine';
import { buildVerificationMatrix } from '@/lib/courses/certificationEngine';

export default function CampusAmbassadorDashboardPage() {
  const [app, setApp] = useState<AmbassadorApplication | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await fetch('/api/ambassadors');
        if (res.ok) {
          const data = await res.json();
          if (data.application && active) {
            setApp(data.application);
            setLoading(false);
            return;
          }
        }
      } catch {
        // fallback to localStorage below
      }
      try {
        const raw = window.localStorage.getItem('xp_ambassador_app_v1');
        if (raw && active) setApp(JSON.parse(raw));
      } catch {
        // ignore
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  const qrMatrix = useMemo(
    () => buildVerificationMatrix(app ? `XPEDITION-REF:${app.referralCode}` : 'XPEDITION-AMB'),
    [app]
  );

  const handleCopy = async () => {
    if (!app) return;
    const url = `${window.location.origin}/courses?ref=${encodeURIComponent(app.referralCode)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-8 text-sm text-slate-500">
        Loading Ambassador Dashboard...
      </div>
    );
  }

  if (!app) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-8 text-center space-y-4">
        <Users className="w-10 h-10 text-[#14543d]" />
        <h1 className="text-xl font-bold">No Ambassador Application Found</h1>
        <p className="text-sm text-slate-600 max-w-md">
          Submit your Campus Ambassador application to receive your unique Ambassador ID, referral code, and progress
          tracker.
        </p>
        <Link href="/campus-ambassador" className="px-5 py-2.5 rounded-xl bg-[#14543d] text-white text-sm font-semibold">
          Apply Now
        </Link>
      </div>
    );
  }

  const verifiedCount = app.verifiedReferrals.length;
  const pct = Math.min(100, Math.round((verifiedCount / Math.max(1, app.referralThreshold)) * 100));
  const tierInfo = getAmbassadorRecognitionTier(verifiedCount);

  return (
    <div className="min-h-screen bg-[#f6f8f6] text-[#142033] px-4 py-6 md:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <Link
          href="/campus-ambassador"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14543d] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Program Overview
        </Link>

        <section className="rounded-2xl border border-emerald-900/15 bg-white dark:bg-slate-900 p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-50 text-[#14543d]">
                Status: {app.status.replace('_', ' ')}
              </span>
              <span className="text-xs font-mono text-slate-500">{app.ambassadorId}</span>
            </div>
            <h1 className="text-2xl font-bold">{app.fullName}</h1>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {app.collegeName} · {app.department} ({app.yearOfStudy})
            </p>
          </div>
          <div className="text-right space-y-1">
            <p className="text-xs text-slate-500">Recognition Tier (Non-Cash)</p>
            <p className="text-base font-bold text-[#14543d] flex items-center md:justify-end gap-1.5">
              <Award className="w-4 h-4" />
              {tierInfo.tier}
            </p>
          </div>
        </section>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Referral Link & QR */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <h2 className="text-sm font-bold">Your Campus Referral Code &amp; QR</h2>
            <div className="flex items-center gap-4">
              <svg
                width="92"
                height="92"
                viewBox="0 0 21 21"
                aria-label="Ambassador Referral QR"
                className="border border-slate-200 rounded-xl p-1 bg-white shrink-0"
              >
                {qrMatrix.map((row, r) =>
                  row.map((on, c) =>
                    on ? <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#14543d" /> : null
                  )
                )}
              </svg>
              <div className="space-y-2 flex-1 min-w-0">
                <p className="text-xs text-slate-500">Referral Code</p>
                <p className="text-lg font-mono font-bold text-[#14543d]">{app.referralCode}</p>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#14543d] text-white text-xs font-semibold"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {copied ? 'Copied!' : 'Copy Campus Invite Link'}
                </button>
              </div>
            </div>
            <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex justify-between text-xs">
                <span>Verified Peer Sign-Ups</span>
                <span className="font-bold">
                  {verifiedCount} / {app.referralThreshold}
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div className="h-full bg-[#14543d]" style={{ width: `${pct}%` }} />
              </div>
              <p className="text-[11px] text-slate-500">
                Self-referrals and duplicate sign-ups are automatically excluded.
              </p>
            </div>
          </section>

          {/* Digital Appointment Letter & Non-Cash Perks */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <h2 className="text-sm font-bold flex items-center gap-1.5">
              <FileBadge2 className="w-4 h-4 text-[#14543d]" />
              Digital Appointment Letter &amp; Recognition
            </h2>
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/20 p-4 text-xs space-y-2">
              <div className="flex items-center gap-1.5 font-bold text-[#14543d]">
                <ShieldCheck className="w-4 h-4" />
                {app.status === 'approved'
                  ? 'Official Appointment Active'
                  : 'Pending Admin Approval & Referral Milestone'}
              </div>
              <p className="text-slate-600 dark:text-slate-300">
                {app.status === 'approved'
                  ? `${app.fullName} (${app.ambassadorId}) is officially appointed as an XPEDITION Campus Ambassador for ${app.collegeName}.`
                  : `Once reviewed and approved by XPEDITION admins, your official digital appointment letter for ${app.collegeName} will activate here.`}
              </p>
            </div>
            <ul className="list-disc pl-5 text-xs text-slate-600 dark:text-slate-300 space-y-1">
              {tierInfo.nonCashPerks.map((perk, idx) => (
                <li key={idx}>{perk}</li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
