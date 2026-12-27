'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BookOpen, Search, Bell, ChevronDown, User, LogOut, Settings, Award } from 'lucide-react';

import { XpeditionLogo } from '@/components/XpeditionLogo';

interface LearningJourneyTopBarProps {
  learnerName: string;
}

export const LearningJourneyTopBar: React.FC<LearningJourneyTopBarProps> = ({ learnerName }) => {
  const [showSearch, setShowSearch] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [searchValue, setSearchValue] = useState('');
  const router = useRouter();

  const initial = learnerName ? learnerName.charAt(0).toUpperCase() : 'L';

  return (
    <header className="w-full h-11 sm:h-14 md:h-14 bg-[#F8F7F2]/95 backdrop-blur-md border-b border-[#E6E2D8] px-3 sm:px-6 md:px-8 flex items-center justify-between select-none z-20 shrink-0 sticky top-0">
      {/* Left: Mobile-only Logo (avoids duplicate XPEDITION branding next to desktop sidebar) */}
      <Link
        href="/home"
        className="md:hidden inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14543D] rounded-lg"
        aria-label="Xpedition Home"
      >
        <div className="flex items-center gap-2">
          <svg
            className="w-6 h-6 shrink-0 drop-shadow-2xs"
            viewBox="0 0 36 36"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <path d="M18 18 C14 8 8 4 5 7 C2 10 6 16 18 18 Z" fill="#14543D" />
            <path d="M18 18 C22 8 28 4 31 7 C34 10 30 16 18 18 Z" fill="#14543D" />
            <path d="M18 18 C14 28 8 32 5 29 C2 26 6 20 18 18 Z" fill="#14543D" />
            <path d="M18 18 C22 28 28 32 31 29 C34 26 30 20 18 18 Z" fill="#14543D" />
            <circle cx="18" cy="18" r="2.2" fill="#0E3827" />
          </svg>
          <span className="font-sans font-extrabold text-sm tracking-[0.14em] text-[#142033] leading-none">
            XPEDITION
          </span>
        </div>
      </Link>
      <div className="hidden md:flex items-center gap-2 text-xs font-semibold text-[#14543D]">
        <BookOpen className="w-4 h-4" />
        <span className="tracking-wide">Learning Expedition</span>
      </div>

      {/* Right: Search, Notifications, Avatar */}
      <div className="flex items-center gap-1.5 sm:gap-3">
        {/* Search Toggle / Input */}
        <div className="relative">
          {showSearch ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const q = searchValue.trim();
                router.push(q ? `/learn?tab=explore&search=${encodeURIComponent(q)}` : '/learn?tab=explore');
                setShowSearch(false);
              }}
              className="flex items-center bg-white border border-[#D5CFBF] rounded-full px-2.5 py-0.5 sm:px-3 sm:py-1 shadow-sm animate-fadeIn"
            >
              <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 mr-1.5 sm:mr-2 shrink-0" />
              <input
                type="text"
                autoFocus
                value={searchValue}
                onChange={(event) => setSearchValue(event.target.value)}
                placeholder="Search concepts..."
                className="w-28 sm:w-48 text-[11px] sm:text-xs font-sans text-slate-800 placeholder-slate-400 outline-none bg-transparent"
              />
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setShowSearch(true)}
              aria-label="Search concepts"
              className="w-7 h-7 sm:w-9 sm:h-9 rounded-full hover:bg-[#EFECE3] text-slate-600 hover:text-slate-900 flex items-center justify-center transition-colors"
            >
              <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          )}
        </div>

        {/* Notifications */}
        <button
          type="button"
          aria-label="Notifications"
          className="relative w-7 h-7 sm:w-9 sm:h-9 rounded-full hover:bg-[#EFECE3] text-slate-600 hover:text-slate-900 flex items-center justify-center transition-colors"
        >
          <Bell className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <span className="absolute top-1.5 right-1.5 sm:top-2 sm:right-2 w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-rose-500 ring-2 ring-[#FAF8F5]" />
        </button>

        {/* User Avatar & Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowMenu(!showMenu)}
            aria-label="User profile menu"
            className="flex items-center gap-1 p-0.5 sm:p-1 rounded-full hover:bg-[#EFECE3] transition-colors"
          >
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#184E38] text-white flex items-center justify-center font-sans font-bold text-[11px] sm:text-xs shadow-xs">
              {initial}
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
          </button>

          {showMenu && (
            <div
              className="absolute right-0 mt-2 w-48 rounded-2xl bg-white border border-[#EBE7DF] shadow-lg py-2 z-50 animate-fadeIn"
              onMouseLeave={() => setShowMenu(false)}
            >
              <div className="px-4 py-2 border-b border-[#F0ECE1]">
                <p className="font-sans font-bold text-xs text-slate-900 truncate">{learnerName}</p>
                <p className="font-sans text-[11px] text-slate-500">Explorer Account</p>
              </div>
              <Link
                href="/profile"
                className="flex items-center gap-2.5 px-4 py-2 text-xs font-sans text-slate-700 hover:bg-[#F7F4E9] transition-colors"
              >
                <User className="w-4 h-4 text-slate-500" />
                Profile & Goals
              </Link>
              <Link
                href="/passport"
                className="flex items-center gap-2.5 px-4 py-2 text-xs font-sans text-slate-700 hover:bg-[#F7F4E9] transition-colors"
              >
                <Award className="w-4 h-4 text-slate-500" />
                Your Passports
              </Link>
              <Link
                href="/profile#settings"
                className="flex items-center gap-2.5 px-4 py-2 text-xs font-sans text-slate-700 hover:bg-[#F7F4E9] transition-colors"
              >
                <Settings className="w-4 h-4 text-slate-500" />
                Settings
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default LearningJourneyTopBar;
