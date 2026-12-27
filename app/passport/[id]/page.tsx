'use client';

/**
 * Read-Only Public Digital Learning Passport Verification View (/passport/[id])
 *
 * Strictly privacy-first:
 *  - Private by default; invalid or revoked tokens render a clean unavailable card.
 *  - Only displays explicitly opt-in sanitized fields (NEVER email, UUID, notes, or private chats).
 */

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Compass, ShieldCheck, Star, Award, Lock } from 'lucide-react';
import type { PublicPassportSnapshot } from '@/app/api/passport/public/route';
import { SkillDnaRadar } from '@/components/passport/SkillDnaRadar';

export default function PublicPassportPage() {
  const params = useParams();
  const token = typeof params?.id === 'string' ? params.id : '';
  const [loading, setLoading] = useState(true);
  const [snapshot, setSnapshot] = useState<PublicPassportSnapshot | null>(null);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    fetch(`/api/passport/public?token=${encodeURIComponent(token)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.ok && json?.snapshot) {
          setSnapshot(json.snapshot);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F7F2] flex items-center justify-center text-sm text-slate-600">
        Verifying public Passport link…
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div
        data-testid="public-passport-unavailable"
        className="min-h-screen bg-[#F8F7F2] text-[#142033] p-4 sm:p-8 flex flex-col items-center justify-center"
      >
        <div className="w-full max-w-md space-y-4 rounded-3xl border border-[#E2DDD0] bg-white p-6 text-center shadow-md">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-[#E3ECE5] flex items-center justify-center text-[#14543D]">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="font-serif font-extrabold text-xl">Passport Link Unavailable</h1>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            This XPEDITION Learning Passport is private, invalid, or has been revoked by the student.
          </p>
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#14543D] text-white text-xs font-bold"
          >
            <Compass className="w-4 h-4" /> Explore XPEDITION
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="public-passport-verified"
      className="min-h-screen bg-[#F8F7F2] text-[#142033] py-8 px-4 sm:px-6"
    >
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="rounded-3xl bg-white border border-[#DDD7C8] shadow-lg overflow-hidden">
          <div className="bg-gradient-to-r from-[#14543D] to-[#1D6B4E] text-white px-6 py-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-emerald-100">
                <ShieldCheck className="w-4 h-4" />
                <span>XPEDITION Public Learning Passport</span>
              </div>
              <h1 className="text-2xl font-extrabold mt-1">{snapshot.displayName}</h1>
              <p className="text-xs font-mono text-emerald-100/90 mt-0.5">
                Passport ID: {snapshot.xpeditionId} · Member since {snapshot.joinedLabel}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-white/15 text-xs font-bold">
                Level {snapshot.level}
              </span>
              <span className="px-3 py-1 rounded-full bg-amber-300/25 border border-amber-200/40 text-xs font-bold">
                {snapshot.rank}
              </span>
            </div>
          </div>

          <div className="p-6 space-y-5">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-2xl bg-[#FAF8F2] border border-[#E5DFD2] p-3">
                <div className="text-xl font-extrabold text-[#14543D]">{snapshot.xp.toLocaleString()}</div>
                <div className="text-[11px] font-semibold text-slate-500">Total XP</div>
              </div>
              <div className="rounded-2xl bg-[#FAF8F2] border border-[#E5DFD2] p-3">
                <div className="text-xl font-extrabold text-[#14543D]">{snapshot.masteredCount}</div>
                <div className="text-[11px] font-semibold text-slate-500">Mastered</div>
              </div>
              <div className="rounded-2xl bg-[#FAF8F2] border border-[#E5DFD2] p-3">
                <div className="text-xl font-extrabold text-[#14543D]">{snapshot.streak}d</div>
                <div className="text-[11px] font-semibold text-slate-500">Streak</div>
              </div>
            </div>

            {snapshot.skillDna.length >= 6 && (
              <div className="rounded-2xl bg-[#FAF8F2] border border-[#E5DFD2] p-4">
                <h2 className="text-sm font-extrabold text-[#142033] mb-2">Skill DNA Summary</h2>
                <SkillDnaRadar
                  axes={snapshot.skillDna.map((s) => ({ ...s, evidenceNote: '' }))}
                  size={220}
                />
              </div>
            )}

            {snapshot.achievements.filter((a) => a.earned).length > 0 && (
              <div className="space-y-2">
                <h2 className="text-sm font-extrabold text-[#142033] flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-[#14543D]" /> Earned Milestones
                </h2>
                <div className="flex flex-wrap gap-2">
                  {snapshot.achievements
                    .filter((a) => a.earned)
                    .map((a) => (
                      <span
                        key={a.id}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#E3ECE5] text-[#14543D] text-xs font-bold"
                      >
                        <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                        {a.title}
                      </span>
                    ))}
                </div>
              </div>
            )}

            <p className="text-[11px] text-slate-500 border-t border-[#EFECE3] pt-3">
              Internal XPEDITION self-paced learning record published by the student on{' '}
              {new Date(snapshot.publishedAt).toLocaleDateString('en-GB')}. Not an externally accredited certification.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
