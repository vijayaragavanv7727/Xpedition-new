'use client';

/**
 * XPEDITION Phase 7D-R — Gated AI Professor Classroom Reference Preview
 * Route: /professor-preview
 *
 * Protected behind NEXT_PUBLIC_PROFESSOR_PREVIEW_ENABLED (disabled by default
 * for normal students in public deployments; accessible for owner review when enabled).
 */

import React from 'react';
import Link from 'next/link';
import { Lock } from 'lucide-react';
import { ProfessorClassroom } from '@/components/professor/ProfessorClassroom';

export default function ProfessorPreviewPage() {
  const enabled =
    process.env.NEXT_PUBLIC_PROFESSOR_PREVIEW_ENABLED === 'true' ||
    process.env.NODE_ENV === 'development';

  if (!enabled) {
    return (
      <div className="min-h-screen bg-[#081611] text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl border border-emerald-400/20 bg-[#0b1f18] p-8 text-center space-y-4">
          <Lock className="w-8 h-8 text-emerald-400 mx-auto" />
          <h1 className="text-xl font-bold">AI Professor Classroom — Owner Review Only</h1>
          <p className="text-xs text-slate-300 leading-relaxed">
            The Phase 7D-R AI Professor reference classroom is currently gated behind{' '}
            <code className="text-emerald-300">NEXT_PUBLIC_PROFESSOR_PREVIEW_ENABLED</code> until Colab Gate 2–5
            verification and owner approval are complete.
          </p>
          <Link
            href="/home"
            className="inline-block px-5 py-2 rounded-xl bg-[#14543D] text-white text-xs font-semibold"
          >
            Return to Home
          </Link>
        </div>
      </div>
    );
  }

  return <ProfessorClassroom />;
}
