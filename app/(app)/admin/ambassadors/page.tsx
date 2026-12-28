'use client';

/**
 * XPEDITION Phase 7D.9 — Admin Ambassadors, Certificate Revocation & Audit Console
 * Route: /admin/ambassadors
 */

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Award, CheckCircle2, Lock, ShieldAlert, ShieldCheck, Users } from 'lucide-react';
import type { AmbassadorApplication } from '@/lib/ambassadors/ambassadorEngine';
import type { IssuedCertificateRecord } from '@/lib/courses/certificationEngine';

interface AuditRow {
  id: string;
  actorEmail: string;
  action: string;
  targetId: string;
  detail: string;
  createdAt: string;
}

export default function AdminAmbassadorsPage() {
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [applications, setApplications] = useState<AmbassadorApplication[]>([]);
  const [certificates, setCertificates] = useState<IssuedCertificateRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditRow[]>([]);
  const [actionNote, setActionNote] = useState<string | null>(null);

  const loadData = async () => {
    try {
      const res = await fetch('/api/ambassadors?scope=admin');
      if (res.status === 401 || res.status === 403) {
        const data = await res.json().catch(() => ({}));
        setAuthorized(false);
        setErrorMsg(data.error || 'Forbidden: administrator privileges required.');
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setAuthorized(true);
        setApplications(Array.isArray(data.applications) ? data.applications : []);
        setCertificates(Array.isArray(data.certificates) ? data.certificates : []);
        setAuditLogs(Array.isArray(data.auditLogs) ? data.auditLogs : []);
      }
    } catch {
      setAuthorized(false);
      setErrorMsg('Unable to load admin console.');
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleDecision = async (userId: string, decision: 'approved' | 'rejected' | 'suspended') => {
    setActionNote(null);
    const res = await fetch('/api/ambassadors', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, decision, reason: `Admin decision: ${decision}` }),
    });
    if (res.ok) {
      setActionNote(`Updated ambassador status to ${decision}.`);
      await loadData();
    }
  };

  const handleRevokeCert = async (certificateId: string) => {
    setActionNote(null);
    const res = await fetch('/api/ambassadors', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'revoke_certificate',
        certificateId,
        reason: 'Revoked via XPEDITION Admin Console',
      }),
    });
    if (res.ok) {
      setActionNote(`Revoked certificate ${certificateId}.`);
      await loadData();
    }
  };

  return (
    <div className="min-h-screen bg-[#f6f8f6] text-[#142033] px-4 py-6 md:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14543d]">
              <ShieldCheck className="w-4 h-4" />
              XPEDITION Phase 7D.9 · Growth &amp; Credential Governance
            </div>
            <h1 className="text-2xl font-bold mt-1">Admin Ambassadors &amp; Certificates</h1>
          </div>
          <Link
            href="/admin/course-studio"
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
          >
            Back to Course Studio
          </Link>
        </header>

        {authorized === false ? (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 p-6 flex items-start gap-3 text-sm text-amber-900 dark:text-amber-200">
            <Lock className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">Administrator Access Required (403)</p>
              <p className="text-xs">{errorMsg}</p>
            </div>
          </div>
        ) : authorized === null ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500">
            Verifying administrator permissions...
          </div>
        ) : (
          <div className="space-y-6">
            {actionNote && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-semibold text-[#14543d]">
                {actionNote}
              </div>
            )}

            {/* Applications Queue */}
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h2 className="text-sm font-bold flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#14543d]" />
                Campus Ambassador Applications ({applications.length})
              </h2>
              {applications.length === 0 ? (
                <p className="text-xs text-slate-500">No applications in the current session queue.</p>
              ) : (
                <div className="space-y-3">
                  {applications.map((a) => (
                    <div
                      key={a.ambassadorId}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-0.5">
                        <p className="font-bold text-sm">
                          {a.fullName}{' '}
                          <span className="font-mono text-xs text-slate-500">({a.ambassadorId})</span>
                        </p>
                        <p className="text-slate-600 dark:text-slate-300">
                          {a.collegeName} · {a.department} · Verified Referrals: {a.verifiedReferrals.length}/
                          {a.referralThreshold}
                        </p>
                        <p className="text-slate-500">
                          Status: <strong className="uppercase">{a.status}</strong> · Proof: {a.outreachProofUrlOrSummary}
                        </p>
                      </div>
                      <div className="flex gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleDecision(a.userId, 'approved')}
                          className="px-3 py-1.5 rounded-lg bg-[#14543d] text-white font-semibold"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDecision(a.userId, 'rejected')}
                          className="px-3 py-1.5 rounded-lg border border-rose-300 text-rose-700 font-semibold"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Issued Certificates Governance */}
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h2 className="text-sm font-bold flex items-center gap-1.5">
                <Award className="w-4 h-4 text-[#14543d]" />
                Issued Certificates ({certificates.length})
              </h2>
              {certificates.length === 0 ? (
                <p className="text-xs text-slate-500">No certificates issued in this server session.</p>
              ) : (
                <div className="space-y-2">
                  {certificates.map((c) => (
                    <div
                      key={c.certificateId}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <p className="font-bold">
                          {c.certificateId} — {c.courseTitle}
                        </p>
                        <p className="text-slate-500">
                          {c.studentDisplayName} · Score {c.scorePct}% · Status: {c.status}
                        </p>
                      </div>
                      {c.status === 'active' ? (
                        <button
                          type="button"
                          onClick={() => handleRevokeCert(c.certificateId)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-amber-300 text-amber-800 font-semibold"
                        >
                          <ShieldAlert className="w-3.5 h-3.5" />
                          Revoke
                        </button>
                      ) : (
                        <span className="text-rose-600 font-semibold">Revoked</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Audit Log */}
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h2 className="text-sm font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#14543d]" />
                Admin Audit Log ({auditLogs.length})
              </h2>
              {auditLogs.length === 0 ? (
                <p className="text-xs text-slate-500">No administrative actions logged yet.</p>
              ) : (
                <div className="space-y-1.5 text-xs">
                  {auditLogs.map((log) => (
                    <div key={log.id} className="flex flex-wrap justify-between gap-2 border-b border-slate-100 py-1.5">
                      <span>
                        <strong>{log.action}</strong> ({log.targetId}) — {log.detail}
                      </span>
                      <span className="text-slate-500">
                        {log.actorEmail} · {new Date(log.createdAt).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
