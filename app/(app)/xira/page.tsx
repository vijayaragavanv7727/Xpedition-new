'use client';

import React, { useEffect, useState } from 'react';
import { getStoreData, UserStoreData } from '@/lib/store';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { XiraUnifiedWorkspace } from '@/components/xira/XiraUnifiedWorkspace';

export default function XiraPage() {
  const [storeData, setStoreData] = useState<UserStoreData | null>(null);
  const [authUserId, setAuthUserId] = useState<string | null>(null);

  useEffect(() => {
    setStoreData(getStoreData());
    if (isSupabaseConfigured && supabase) {
      supabase.auth
        .getSession()
        .then(({ data }) => {
          if (data?.session?.user?.id) {
            setAuthUserId(data.session.user.id);
          }
        })
        .catch(() => {});
    }
  }, []);

  const ownerId = authUserId || storeData?.handle || 'local-session';
  const currentTopic = storeData?.activeSession?.conceptName || storeData?.goalText || undefined;

  return (
    <div className="w-full max-w-[1440px] mx-auto px-3 sm:px-5 py-3 sm:py-4">
      <XiraUnifiedWorkspace
        variant="fullscreen"
        ownerId={ownerId}
        currentTopic={currentTopic}
      />
    </div>
  );
}
