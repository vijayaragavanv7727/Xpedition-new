'use client';

/**
 * XPEDITION Phase 7E-F.1 — Unified Administrative Overview (/admin)
 *
 * Strictly server-enforced via /api/entitlements?scope=admin (403 for non-admins).
 * Preserves student privacy: zero access to private student XIRA chats or documents.
 */

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Award, Layers, Lock, ShieldCheck, Sparkles, Users } from 'lucide-react';

export default function AdminOverviewPage() {
  const [status, setStatus] = useState<'loading' | 'authorized' | 'forbidden'>('loading');
  const [message, setMessage] = useState<string>('');
  const [grantCount, setGrantCount] = useState<number>(0);
  const [auditCount, setAuditCount] = useState<number>(0);

  useEffect(() => {
    fetch('/api/entitlements?scope=admin')
      .then(async (res) => {
        if (res.status === 401 || res.status === 403) {
          const data = await res.json().catch(() => ({}));
          setStatus('forbidden');
          setMessage(data.error || 'Administrator privileges are required.');
          return;
        }
        if (res.ok) {
          const data = await res.json();
          setStatus('authorized');
          setGrantCount(Array.isArray(data.grants) ? data.grants.length : 0);
          setAuditCount(Array.isArray(data.auditLogs) ? data.auditLogs.length : 0);
        }
      })
      .catch(() => {
        setStatus('forbidden');
        setMessage('Unable to verify administrator session.');
      });
  }, []);

  return (
    <div className="min-h-screen bg-[#f6f8f6] text-[#142033] px-4 py-6 md:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <header className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14543d]">
            <ShieldCheck className="w-4 h-4" />
            XPEDITION Administrative Governance
          </div>
          <h1 className="text-2xl font-bold">Admin Console Overview</h1>
          <p className="text-xs text-slate-600">
            Server-enforced administrative controls. Private student conversations, notes, and documents are never exposed here.
          </p>
        </header>

        {status === 'loading' && (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Verifying administrator permissions...
          </div>
        )}

        {status === 'forbidden' && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-6 flex items-start gap-3 text-sm text-amber-900">
            <Lock className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">Administrator Access Restricted (Fail-Closed 403)</p>
              <p className="text-xs">{message}</p>
            </div>
          </div>
        )}

        {status === 'authorized' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Link
              href="/admin/entitlements"
              className="rounded-2xl border border-slate-200 bg-white p-5 hover:border-[#14543d] transition space-y-2"
            >
              <Sparkles className="w-5 h-5 text-[#14543d]" />
              <h2 className="text-sm font-bold">Premium Entitlements</h2>
              <p className="text-xs text-slate-600">
                Manage authorized promotional and Ambassador non-cash grants, expiration, and revocation ({grantCount} active/logged).
              </p>
            </Link>

            <Link
              href="/admin/ambassadors"
              className="rounded-2xl border border-slate-200 bg-white p-5 hover:border-[#14543d] transition space-y-2"
            >
              <Users className="w-5 h-5 text-[#14543d]" />
              <h2 className="text-sm font-bold">Ambassadors &amp; Certificates</h2>
              <p className="text-xs text-slate-600">
                Review Campus Ambassador applications, verify referrals, revoke credentials, and inspect audit logs ({auditCount} entries).
              </p>
            </Link>

            <Link
              href="/admin/course-studio"
              className="rounded-2xl border border-slate-200 bg-white p-5 hover:border-[#14543d] transition space-y-2"
            >
              <Layers className="w-5 h-5 text-[#14543d]" />
              <h2 className="text-sm font-bold">Course Studio (Phase 7D-R)</h2>
              <p className="text-xs text-slate-600">
                Preserved authoring pipeline reserved for Phase 7D-R flagship courses. Public draft courses remain gated.
              </p>
            </Link>
          </div>
        )}

        <div className="rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-600 flex items-center gap-2">
          <Award className="w-4 h-4 text-[#14543d] shrink-0" />
          Real payments remain disabled (`paymentsEnabled: false`). Commercial billing belongs to Phase 9.
        </div>
      </div>
    </div>
  );
}
