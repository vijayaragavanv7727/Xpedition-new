'use client';

import React, { useEffect, useState, useMemo, Suspense } from 'react';
import { getStoreData, UserStoreData } from '@/lib/store';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { resolveLearningJourneyData } from '@/lib/learningJourney/learningJourneyModel';
import { LearningJourneyView } from '@/components/learningJourney';

function LearnPageContent() {
  const [storeData, setStoreData] = useState<UserStoreData | null>(null);
  const [authUser, setAuthUser] = useState<{
    id?: string;
    user_metadata?: { full_name?: string; name?: string };
    email?: string;
  } | null>(null);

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

  const journeyData = useMemo(() => {
    return resolveLearningJourneyData(storeData, authUser);
  }, [storeData, authUser]);

  const ownerId = authUser?.id || storeData?.handle || 'local-session';

  return <LearningJourneyView data={journeyData} storeData={storeData} ownerId={ownerId} />;
}

export default function LearnPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8F7F2] flex items-center justify-center font-sans text-slate-600">
          Loading Learn / Class...
        </div>
      }
    >
      <LearnPageContent />
    </Suspense>
  );
}
