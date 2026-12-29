'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { Home, BookOpen, Gamepad2, CreditCard, User, Sparkles, FlaskConical, Code2, GraduationCap } from 'lucide-react';
import { XpeditionLogo } from '@/components/XpeditionLogo';

export interface NavItem {
  label: string;
  mobileLabel?: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  matchPrefixes?: string[];
}

export const HOME_PRIMARY_NAV_ITEMS: NavItem[] = [
  { label: 'Home', href: '/home', icon: Home, matchPrefixes: ['/home'] },
  { label: 'Learn / Class', mobileLabel: 'Learn', href: '/learn', icon: BookOpen, matchPrefixes: ['/class', '/learn', '/tutor'] },
  { label: 'World', href: '/world', icon: Gamepad2, matchPrefixes: ['/world'] },
  { label: 'Passport', href: '/passport', icon: CreditCard, matchPrefixes: ['/passport'] },
  { label: 'Profile', href: '/profile', icon: User, matchPrefixes: ['/profile'] },
];

export const HomeDesktopSidebar: React.FC = () => {
  const pathname = usePathname();
  const isXiraActive = pathname === '/xira' || pathname.startsWith('/xira/');
  const isLaboratoryActive =
    pathname === '/laboratory' ||
    pathname.startsWith('/laboratory/') ||
    pathname === '/labs' ||
    pathname.startsWith('/labs/');
  const isCodeLabActive = pathname === '/code-lab' || pathname.startsWith('/code-lab/');
  const isCoursesActive =
    pathname === '/courses' ||
    pathname.startsWith('/courses/') ||
    pathname.startsWith('/certificates/') ||
    pathname.startsWith('/campus-ambassador');

  return (
    <aside
      className="hidden md:flex flex-col justify-between w-[200px] xl:w-[218px] shrink-0 border-r xp-glass-nav h-[100dvh] sticky top-0 select-none z-30 overflow-hidden"
      aria-label="Desktop Primary Navigation"
    >
      {/* Top Section: Brand Logo, 5 Primary Links, Divider & XIRA Shortcut */}
      <div className="p-4 pt-5 space-y-5 relative z-10">
        {/* Official XPEDITION Brand Logo */}
        <div className="px-1.5">
          <Link
            href="/home"
            className="inline-flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14543D] rounded-lg"
          >
            <XpeditionLogo className="gap-2 [&_span]:!text-[18px] xl:[&_span]:!text-[19px] [&_span]:!tracking-[0.11em]" />
          </Link>
        </div>

        {/* 5 Primary Navigation Items */}
        <nav className="space-y-1" aria-label="Main Navigation">
          {HOME_PRIMARY_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href ||
              (item.matchPrefixes && item.matchPrefixes.some((p) => pathname === p || pathname.startsWith(p + '/')));

            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={item.href === '/world' ? false : undefined}
                aria-current={isActive ? 'page' : undefined}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-sans text-[13.5px] font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14543D] ${
                  isActive
                    ? 'bg-[#14543D] text-white shadow-[0_4px_12px_rgba(20,84,61,0.22)]'
                    : 'text-[#142033]/85 hover:text-[#142033] hover:bg-[#ECE8DD]'
                }`}
              >
                <Icon className={`w-[18px] h-[18px] shrink-0 ${isActive ? 'text-white' : 'text-[#334155]'}`} />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Subtle Divider + Separate XIRA AI & Virtual Laboratory Shortcuts */}
        <div className="pt-3 border-t border-[#E4DFD3] space-y-1">
          <Link
            href="/xira"
            aria-current={isXiraActive ? 'page' : undefined}
            className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-sans text-[13.5px] font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14543D] ${
              isXiraActive
                ? 'bg-[#14543D] text-white shadow-[0_4px_12px_rgba(20,84,61,0.22)]'
                : 'text-[#142033]/85 hover:text-[#14543D] hover:bg-[#E3ECE5]/70'
            }`}
          >
            <Sparkles className={`w-[18px] h-[18px] shrink-0 ${isXiraActive ? 'text-white' : 'text-[#14543D]'}`} />
            <span className="truncate">XIRA</span>
          </Link>
          <Link
            href="/laboratory"
            data-testid="sidebar-nav-laboratory"
            aria-current={isLaboratoryActive ? 'page' : undefined}
            className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-sans text-[13.5px] font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14543D] ${
              isLaboratoryActive
                ? 'bg-[#14543D] text-white shadow-[0_4px_12px_rgba(20,84,61,0.22)]'
                : 'text-[#142033]/85 hover:text-[#14543D] hover:bg-[#E3ECE5]/70'
            }`}
          >
            <FlaskConical className={`w-[18px] h-[18px] shrink-0 ${isLaboratoryActive ? 'text-white' : 'text-[#14543D]'}`} />
            <span className="truncate">Laboratory</span>
          </Link>
          <Link
            href="/code-lab"
            data-testid="sidebar-nav-code-lab"
            aria-current={isCodeLabActive ? 'page' : undefined}
            className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-sans text-[13.5px] font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14543D] ${
              isCodeLabActive
                ? 'bg-[#14543D] text-white shadow-[0_4px_12px_rgba(20,84,61,0.22)]'
                : 'text-[#142033]/85 hover:text-[#14543D] hover:bg-[#E3ECE5]/70'
            }`}
          >
            <Code2 className={`w-[18px] h-[18px] shrink-0 ${isCodeLabActive ? 'text-white' : 'text-[#14543D]'}`} />
            <span className="truncate">Code Lab</span>
          </Link>
          {process.env.NEXT_PUBLIC_COURSES_PREVIEW_ENABLED === 'true' && (
            <Link
              href="/courses"
              data-testid="sidebar-nav-courses"
              aria-current={isCoursesActive ? 'page' : undefined}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-sans text-[13.5px] font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14543D] ${
                isCoursesActive
                  ? 'bg-[#14543D] text-white shadow-[0_4px_12px_rgba(20,84,61,0.22)]'
                  : 'text-[#142033]/85 hover:text-[#14543D] hover:bg-[#E3ECE5]/70'
              }`}
            >
              <GraduationCap className={`w-[18px] h-[18px] shrink-0 ${isCoursesActive ? 'text-white' : 'text-[#14543D]'}`} />
              <span className="truncate">Courses</span>
            </Link>
          )}
        </div>
      </div>

      {/* Bottom 3D Nature-Inspired Rune & Forest Illustration */}
      <div className="relative w-full h-[210px] xl:h-[250px] overflow-hidden pointer-events-none mt-auto shrink-0">
        <Image
          src="/images/home/sidebar-rune-forest.webp"
          alt=""
          fill
          sizes="220px"
          className="object-cover object-bottom"
        />
        {/* Seamless cream top blend so illustration merges naturally into sidebar */}
        <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#F8F7F2] via-[#F8F7F2]/65 to-transparent" />
      </div>
    </aside>
  );
};

export const HomeMobileBottomNav: React.FC = () => {
  const pathname = usePathname();

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-40 block md:hidden border-t xp-glass-nav"
      style={{
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
      }}
      aria-label="Mobile Primary Navigation"
    >
      <div className="h-[58px] flex items-center justify-around px-1.5 max-w-lg mx-auto">
        {HOME_PRIMARY_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.href ||
            (item.matchPrefixes && item.matchPrefixes.some((p) => pathname === p || pathname.startsWith(p + '/')));

          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={item.href === '/world' ? false : undefined}
              aria-label={item.label}
              aria-current={isActive ? 'page' : undefined}
              className={`flex-1 h-full min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors active:scale-95 ${
                isActive ? 'text-[#14543D]' : 'text-slate-600 hover:text-[#142033]'
              }`}
            >
              <div
                className={`p-1.5 rounded-lg transition-colors ${
                  isActive ? 'bg-[#E3ECE5] text-[#14543D]' : 'text-slate-600'
                }`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <span
                className={`font-sans text-[10px] leading-tight ${
                  isActive ? 'font-bold text-[#14543D]' : 'font-medium text-slate-600'
                }`}
              >
                {item.mobileLabel || item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
};
