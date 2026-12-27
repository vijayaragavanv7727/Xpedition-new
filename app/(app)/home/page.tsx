'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { getStoreData, UserStoreData } from '@/lib/store';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { resolveHomeDashboardData } from '@/lib/home/homeDashboardModel';
import { HomeDesktopSidebar, HomeMobileBottomNav } from '@/components/home/HomeNavigation';
import { HomeDashboardView } from '@/components/home/HomeDashboardView';

export default function HomePage() {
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

  const dashboardData = useMemo(() => {
    return resolveHomeDashboardData(storeData, authUser);
  }, [storeData, authUser]);

  const ownerId = authUser?.id || storeData?.handle || 'local-session';

  return (
    <div className="xp-home-page relative min-h-[100dvh] xl:h-[100dvh] xl:overflow-hidden w-full bg-[#F8F7F2] text-[#142033] flex flex-col md:flex-row overflow-x-hidden selection:bg-[#14543D] selection:text-white">
      {/* Desktop Left Sidebar (>= 768px) */}
      <HomeDesktopSidebar />

      {/* Main Dashboard Canvas */}
      <main className="xp-home-main flex-1 min-w-0 min-h-0 xl:h-full xl:overflow-hidden px-3 sm:px-4 lg:px-5 xl:px-6 py-2.5 pb-[calc(5.2rem+env(safe-area-inset-bottom,0px))] md:pb-3 lg:py-2.5 xl:py-3.5 box-border flex flex-col">
        <div className="w-full max-w-[1680px] mx-auto flex-1 min-h-0 flex flex-col">
          <HomeDashboardView data={dashboardData} ownerId={ownerId} />
        </div>
      </main>

      {/* Mobile Bottom Navigation Bar (< 768px) */}
      <HomeMobileBottomNav />
    </div>
  );
}
