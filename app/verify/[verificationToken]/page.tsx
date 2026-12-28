'use client';

/**
 * XPEDITION Phase 7D.7 — Public Certificate Verification Page
 * Route: /verify/[verificationToken]
 *
 * Accessible without authentication. Restricted public disclosure only.
 */

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { CheckCircle2, ShieldAlert, XCircle } from 'lucide-react';
import type { PublicCertificateVerification } from '@/lib/courses/certificationEngine';

export default function PublicCertificateVerifyPage() {
  const params = useParams<{ verificationToken: string }>();
  const token = typeof params?.verificationToken === 'string' ? decodeURIComponent(params.verificationToken) : '';

  const [result, setResult] = useState<PublicCertificateVerification | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    let active = true;
    fetch(`/api/certificates/verify?token=${encodeURIComponent(token)}`)
      .then((r) => r.json())
      .then((data: PublicCertificateVerification) => {
        if (active) setResult(data);
      })
      .catch(() => {
        if (active) setResult({ found: false, valid: false, status: 'not_found' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <main className="min-h-screen bg-[#f6f8f6] text-[#142033] flex items-center justify-center p-6">
      <div className="max-w-lg w-full rounded-3xl border border-emerald-900/15 bg-white p-8 shadow-lg space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#14543d] text-white flex items-center justify-center font-black">
            X
          </div>
          <div>
            <p className="text-xs font-black tracking-widest uppercase text-[#14543d]">XPEDITION</p>
            <h1 className="text-lg font-bold">Public Certificate Verification</h1>
          </div>
        </div>

        {loading ? (
          <p className="text-sm text-slate-500">Verifying credential authenticity...</p>
        ) : result?.valid ? (
          <div className="space-y-4">
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 flex items-center gap-3 text-emerald-900">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
              <div>
                <p className="font-bold text-sm">Authentic Active Certificate</p>
                <p className="text-xs text-emerald-800">Issued by {result.issuer}</p>
              </div>
            </div>
            <dl className="grid grid-cols-1 gap-3 text-sm border-t border-slate-100 pt-4">
              <div>
                <dt className="text-xs text-slate-500">Recipient</dt>
                <dd className="font-bold">{result.studentDisplayName}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Course Completed</dt>
                <dd className="font-bold">{result.courseTitle}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Certificate ID</dt>
                <dd className="font-mono text-xs font-semibold">{result.certificateId}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Issued Date</dt>
                <dd className="text-xs font-semibold">
                  {result.issuedAt ? new Date(result.issuedAt).toLocaleDateString() : '—'}
                </dd>
              </div>
            </dl>
          </div>
        ) : result?.status === 'revoked' ? (
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3 text-amber-900">
            <ShieldAlert className="w-6 h-6 text-amber-600 shrink-0" />
            <div className="space-y-1 text-xs">
              <p className="font-bold text-sm">Certificate Revoked</p>
              <p>Certificate {result.certificateId} is no longer valid.</p>
              {result.revocationReason && <p>Reason: {result.revocationReason}</p>}
            </div>
          </div>
        ) : (
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-3 text-rose-900">
            <XCircle className="w-6 h-6 text-rose-600 shrink-0" />
            <div className="space-y-1 text-xs">
              <p className="font-bold text-sm">Credential Not Found</p>
              <p>
                No active XPEDITION certificate matched token <span className="font-mono">{token.slice(0, 16)}…</span>.
              </p>
            </div>
          </div>
        )}

        <div className="pt-2 border-t border-slate-100 flex justify-between items-center text-xs">
          <span className="text-slate-400">Restricted public disclosure</span>
          <Link href="/courses" className="font-semibold text-[#14543d] hover:underline">
            Explore XPEDITION Courses →
          </Link>
        </div>
      </div>
    </main>
  );
}
