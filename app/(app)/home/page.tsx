'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { getStoreData, UserStoreData } from '@/lib/store';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { resolveHomeDashboardData } from '@/lib/home/homeDashboardModel';
import { HomeDesktopSidebar, HomeMobileBottomNav } from '@/components/home/HomeNavigation';
import { HomeDashboardView } from '@/components/home/HomeDashboardView';

export default function HomePage() {
  const [storeData, setStoreData] = useState<UserStoreData | null>(null);
  const [authUser, setAuthUser] = useState<{ user_metadata?: { full_name?: string; name?: string }; email?: string } | null>(null);

  // Load store and authenticated user profile
  useEffect(() => {
    setStoreData(getStoreData());

    if (isSupabaseConfigured && supabase) {
      supabase.auth.getSession().then(({ data }) => {
        if (data?.session?.user) {
          setAuthUser(data.session.user);
        }
      }).catch(() => {});
    }
  }, []);

  // Compute canonical presentation view-model decoupled from content
  const dashboardData = useMemo(() => {
    return resolveHomeDashboardData(storeData, authUser);
  }, [storeData, authUser]);

  // Phase 0 Free-Tier Safeguard: Idle /api/lesson prefetch removed because /class
  // does not consume sessionStorage['xyra_lesson_*'], preventing wasted LLM quota.

  return (
    <div className="xp-home-page relative min-h-[100dvh] w-full bg-[#FAF8F5] text-slate-900 flex flex-col md:flex-row overflow-x-hidden selection:bg-[#184E38] selection:text-white">
      {/* Desktop Left Sidebar (>= 768px) */}
      <HomeDesktopSidebar />

      {/* Main Dashboard Canvas Area */}
      <main className="xp-home-main flex-1 min-h-0 overflow-visible px-3 sm:px-6 md:px-8 lg:px-9 py-2 sm:py-4 lg:py-3.5 pb-[calc(7rem+env(safe-area-inset-bottom,0px))] md:pb-8 max-w-[1400px] w-full box-border min-w-0">
        <div className="xp-home-fit"><HomeDashboardView data={dashboardData} /></div>
      </main>

      {/* Mobile Bottom Navigation Bar (< 1024px) */}
      <HomeMobileBottomNav />
    </div>
  );
}
