'use client';

import React, { useEffect, useState, useMemo, Suspense } from 'react';
import { getStoreData, UserStoreData } from '@/lib/store';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { resolveLearningJourneyData } from '@/lib/learningJourney/learningJourneyModel';
import { LearningJourneyView } from '@/components/learningJourney';

function LearnPageContent() {
  const [storeData, setStoreData] = useState<UserStoreData | null>(null);
  const [authUser, setAuthUser] = useState<{
    user_metadata?: { full_name?: string; name?: string };
    email?: string;
  } | null>(null);

  // Load canonical user store and Supabase session
  useEffect(() => {
    setStoreData(getStoreData());

    if (isSupabaseConfigured && supabase) {
      supabase.auth
        .getSession()
        .then(({ data }) => {
          if (data?.session?.user) {
            setAuthUser(data.session.user);
          }
        })
        .catch(() => {});
    }
  }, []);

  // Resolve presentation view-model
  const journeyData = useMemo(() => {
    return resolveLearningJourneyData(storeData, authUser);
  }, [storeData, authUser]);

  // Phase 0 Free-Tier Safeguard: Idle /api/lesson prefetch removed because /class
  // does not consume sessionStorage['xyra_lesson_*'], preventing wasted LLM quota.

  return <LearningJourneyView data={journeyData} />;
}

export default function LearnPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center font-sans text-slate-500">Loading your journey...</div>}>
      <LearnPageContent />
    </Suspense>
  );
}

