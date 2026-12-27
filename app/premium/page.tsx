'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Compass } from 'lucide-react';

/**
 * Phase 4B Final UI Refinement:
 * Premium navigation & standalone paid/career marketing pages are removed.
 * Existing /premium URLs redirect gracefully to /home while keeping XIRA
 * accessible as a core learning assistant.
 */
export default function PremiumRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      router.replace('/home');
    }, 120);
    return () => window.clearTimeout(timer);
  }, [router]);

  return (
    <main className="min-h-screen bg-[#F8F7F2] text-[#142033] flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-3xl bg-white border border-[#E6E2D8] p-8 text-center shadow-sm space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-[#E3ECE5] text-[#14543D] flex items-center justify-center mx-auto">
          <Compass className="w-6 h-6" />
        </div>
        <h1 className="font-serif text-2xl font-black text-[#142033]">
          All Learning Tools Are Built In
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          XPEDITION&apos;s adaptive lessons, Smart Board, Buddy, and XIRA assistant are included directly in your learning workspace. Redirecting you to Home…
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <Link
            href="/home"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#14543D] text-white text-xs font-bold hover:bg-[#104230] transition-colors"
          >
            Go to Home <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/learn"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#DCE5DC] bg-[#F8F7F2] text-[#14543D] text-xs font-bold hover:bg-[#E3ECE5] transition-colors"
          >
            Explore Lessons
          </Link>
        </div>
      </div>
    </main>
  );
}
