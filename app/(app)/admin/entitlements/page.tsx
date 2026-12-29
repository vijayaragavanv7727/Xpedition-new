'use client';

/**
 * XPEDITION Phase 7E-F.1 — Admin Premium Entitlements Console (/admin/entitlements)
 *
 * Strictly server-enforced via /api/entitlements (403 for non-admins).
 * Zero real payments enabled; manages authorized promotional & Ambassador grants only.
 */

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Lock, ShieldAlert, ShieldCheck, Sparkles } from 'lucide-react';
import type { EntitlementGrantRecord } from '@/lib/entitlements/entitlementEngine';

export default function AdminEntitlementsPage() {
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [grants, setGrants] = useState<EntitlementGrantRecord[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const [userId, setUserId] = useState('');
  const [tier, setTier] = useState<'premium_grant' | 'ambassador_reward'>('premium_grant');
  const [durationDays, setDurationDays] = useState(30);
  const [reason, setReason] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadGrants = async () => {
    try {
      const res = await fetch('/api/entitlements?scope=admin');
      if (res.status === 401 || res.status === 403) {
        const data = await res.json().catch(() => ({}));
        setAuthorized(false);
        setErrorMsg(data.error || 'Forbidden: administrator privileges required.');
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setAuthorized(true);
        setGrants(Array.isArray(data.grants) ? data.grants : []);
      }
    } catch {
      setAuthorized(false);
      setErrorMsg('Unable to verify administrator session.');
    }
  };

  useEffect(() => {
    loadGrants();
  }, []);

  const handleGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setNotice(null);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/entitlements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          tier,
          source: tier === 'ambassador_reward' ? 'ambassador_milestone' : 'admin_promo',
          durationDays,
          reason,
          idempotencyKey: idempotencyKey.trim() || `grant-${userId.trim()}-${Date.now()}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Grant failed.');
        return;
      }
      setNotice(
        data.deduplicated
          ? `Idempotent match: existing grant ${data.grant.grantId} returned.`
          : `Issued grant ${data.grant.grantId} (${data.grant.tier}) for ${durationDays} days.`
      );
      setUserId('');
      setReason('');
      setIdempotencyKey('');
      await loadGrants();
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevoke = async (grantId: string) => {
    setNotice(null);
    const res = await fetch('/api/entitlements', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'revoke', grantId, reason: 'Revoked via Admin Entitlements Console' }),
    });
    if (res.ok) {
      setNotice(`Revoked grant ${grantId}.`);
      await loadGrants();
    }
  };

  return (
    <div className="min-h-screen bg-[#f6f8f6] text-[#142033] px-4 py-6 md:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <Link href="/admin" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14543d] hover:underline">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Admin Overview
        </Link>

        <header className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14543d]">
            <ShieldCheck className="w-4 h-4" />
            Server-Authoritative Entitlements · Payments Disabled
          </div>
          <h1 className="text-2xl font-bold">Premium Entitlements Management</h1>
        </header>

        {authorized === false ? (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-6 flex items-start gap-3 text-sm text-amber-900">
            <Lock className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">Administrator Access Required (403)</p>
              <p className="text-xs">{errorMsg}</p>
            </div>
          </div>
        ) : authorized === null ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Verifying administrator permissions...
          </div>
        ) : (
          <div className="space-y-6">
            {notice && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-semibold text-[#14543d]">
                {notice}
              </div>
            )}
            {errorMsg && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-semibold text-rose-800">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleGrant} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              <h2 className="text-sm font-bold flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#14543d]" />
                Issue Authorized Promotional / Ambassador Grant
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <input
                  type="text"
                  required
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                  placeholder="Target Student UUID *"
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900"
                />
                <select
                  value={tier}
                  onChange={(e) => setTier(e.target.value as 'premium_grant' | 'ambassador_reward')}
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900"
                >
                  <option value="premium_grant">Authorized Promotional Grant</option>
                  <option value="ambassador_reward">Campus Ambassador Non-Cash Reward</option>
                </select>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={durationDays}
                  onChange={(e) => setDurationDays(Number(e.target.value))}
                  placeholder="Duration (days)"
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900"
                />
                <input
                  type="text"
                  value={idempotencyKey}
                  onChange={(e) => setIdempotencyKey(e.target.value)}
                  placeholder="Idempotency Key (optional, auto-generated)"
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900"
                />
                <input
                  type="text"
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Audit Reason *"
                  className="md:col-span-2 px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-[#14543d] text-white text-xs font-semibold"
                >
                  {submitting ? 'Issuing...' : 'Issue Grant'}
                </button>
              </div>
            </form>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <h2 className="text-sm font-bold">Entitlement Grants ({grants.length})</h2>
              {grants.length === 0 ? (
                <p className="text-xs text-slate-500">No grants issued in this server session.</p>
              ) : (
                <div className="space-y-2">
                  {grants.map((g) => (
                    <div
                      key={g.grantId}
                      className="rounded-xl border border-slate-200 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <p className="font-bold">
                          {g.grantId} · <span className="text-[#14543d]">{g.tier}</span>
                        </p>
                        <p className="text-slate-500">
                          User: <span className="font-mono">{g.userId}</span> · Expires:{' '}
                          {g.expiresAt ? new Date(g.expiresAt).toLocaleDateString() : 'Never'}
                        </p>
                      </div>
                      {g.revokedAt ? (
                        <span className="text-rose-600 font-semibold">Revoked</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleRevoke(g.grantId)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-amber-300 text-amber-800 font-semibold"
                        >
                          <ShieldAlert className="w-3.5 h-3.5" />
                          Revoke
                        </button>
                      )}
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
