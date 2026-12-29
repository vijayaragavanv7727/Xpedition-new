'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { DashBackdrop } from '@/components/DashBackdrop';
import { TopBar } from '@/components/TopBar';
import { HomeDesktopSidebar, HomeMobileBottomNav } from '@/components/home/HomeNavigation';

export default function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const pathname = usePathname();
  const isWorldPage = pathname === '/world';
  const isPassportPage = pathname === '/passport';

  // Home, Learn, Passport and Profile render their own canonical layout (same navigation as below)
  if (pathname === '/home' || pathname === '/learn' || pathname === '/profile' || pathname === '/passport') {
    return <>{children}</>;
  }

  // Passport, XIRA, Virtual Laboratory, Code Lab, Courses, Certificates, Campus Ambassador & Admin Studio
  // render in the canonical theme-aware cream/mirror-glass sidebar shell.
  const isWideEduPage =
    pathname === '/laboratory' ||
    pathname.startsWith('/laboratory/') ||
    pathname === '/labs' ||
    pathname.startsWith('/labs/') ||
    pathname === '/code-lab' ||
    pathname.startsWith('/code-lab/') ||
    pathname === '/courses' ||
    pathname.startsWith('/courses/') ||
    pathname.startsWith('/certificates/') ||
    pathname.startsWith('/campus-ambassador') ||
    pathname.startsWith('/admin/');

  if (isPassportPage || pathname === '/xira' || isWideEduPage) {
    return (
      <div className="flex h-[100dvh] overflow-hidden bg-[#F8F7F2] text-[#142033] selection:bg-[#14543D] selection:text-white">
        <HomeDesktopSidebar />
        <main className="relative z-0 flex-1 min-w-0 min-h-0 overflow-y-auto">
          <div
            className={`w-full mx-auto px-3 sm:px-6 lg:px-8 pt-3 md:pt-5 pb-24 md:pb-6 ${
              isWideEduPage ? 'max-w-[1440px]' : 'max-w-[1100px]'
            }`}
          >
            {children}
          </div>
        </main>
        <HomeMobileBottomNav />
      </div>
    );
  }

  // Other app screens (World, Xira, History, Progress, lessons) keep their dark
  // stage and the pathway top bar, with the same primary navigation as Home.
  return (
    <div className="flex h-[100dvh] overflow-hidden bg-ink text-text selection:bg-violet selection:text-white">
      <HomeDesktopSidebar />
      <div className="relative flex-1 min-w-0 flex flex-col">
        {!isWorldPage && <DashBackdrop src="" /* no photo slot shipped: use the CSS backdrop directly (avoids a 404 per page) */ />}

        <header className="flex-none h-14 border-b border-line/40 flex items-center z-50 bg-ink/90 backdrop-blur-md">
          <TopBar />
        </header>

        {isWorldPage ? (
          <main className="flex-1 min-h-0 relative z-10 overflow-hidden w-full pb-[calc(56px+env(safe-area-inset-bottom,0px))] md:pb-0">
            {children}
          </main>
        ) : (
          <main className="flex-1 overflow-y-auto min-h-0 relative z-10">
            <div className="w-full max-w-[640px] lg:max-w-[1080px] mx-auto px-4 sm:px-6 pt-4 pb-24 md:pb-8">
              {children}
            </div>
          </main>
        )}
      </div>

      <HomeMobileBottomNav />
    </div>
  );
}
