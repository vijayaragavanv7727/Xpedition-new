'use client';

import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Cloud,
  CloudFog,
  CloudRain,
  Coins,
  Compass,
  Gem,
  HelpCircle,
  Map as MapIcon,
  Moon,
  ScrollText,
  Sliders,
  Sun,
  Sunrise,
  Sunset,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  KINGDOM_BUILDINGS,
  type BuildingTier,
  type KingdomBuildingDefinition,
} from '@/lib/world3d/buildings';
import {
  KINGDOM_CHAPTERS,
  type PlayerLevelSnapshot,
} from '@/lib/world3d/progression';
import type { MissionProgressView } from '@/lib/world3d/rewards';
import {
  STREAK_MILESTONES,
  WORLD_ACHIEVEMENTS,
  type AchievementDefinition,
} from '@/lib/world3d/streaks';
import type { TimeOfDayMode, WeatherMode } from '@/lib/world3d/environment';
import type { WorldAudioPreferences } from '@/lib/world3d/audio';

export type WorldDrawerTab = 'missions' | 'map' | 'achievements' | 'settings' | null;

interface WorldHudDrawerProps {
  activeTab: WorldDrawerTab;
  onClose: () => void;
  levelSnap: PlayerLevelSnapshot;
  coins: number;
  crystals: number;
  streak: number;
  longestStreak: number;
  streakFreezes: number;
  buildingTiers: Record<string, BuildingTier>;
  missions: MissionProgressView[];
  unlockedAchievements: AchievementDefinition[];
  timeOfDay: TimeOfDayMode;
  weather: WeatherMode;
  audioPrefs: WorldAudioPreferences;
  onChangeTimeOfDay: (mode: TimeOfDayMode) => void;
  onChangeWeather: (mode: WeatherMode) => void;
  onChangeAudio: (patch: Partial<WorldAudioPreferences>) => void;
  onFocusBuilding: (def: KingdomBuildingDefinition) => void;
}

export function WorldHudDrawer({
  activeTab,
  onClose,
  levelSnap,
  coins,
  crystals,
  streak,
  longestStreak,
  streakFreezes,
  buildingTiers,
  missions,
  unlockedAchievements,
  timeOfDay,
  weather,
  audioPrefs,
  onChangeTimeOfDay,
  onChangeWeather,
  onChangeAudio,
  onFocusBuilding,
}: WorldHudDrawerProps) {
  if (!activeTab) return null;
  const unlockedAchIds = new Set(unlockedAchievements.map((a) => a.id));

  return (
    <aside
      data-hud="world-drawer"
      aria-label="Kingdom Panel"
      className="absolute top-16 bottom-16 sm:bottom-14 right-2.5 left-2.5 sm:left-auto sm:w-[360px] z-30 rounded-2xl bg-slate-950/94 border border-white/20 text-slate-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_18px_40px_rgba(0,0,0,0.45)] flex flex-col overflow-hidden"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
        <div className="flex items-center gap-2">
          {activeTab === 'missions' && <ScrollText className="w-4 h-4 text-amber-300" />}
          {activeTab === 'map' && <MapIcon className="w-4 h-4 text-sky-300" />}
          {activeTab === 'achievements' && <Award className="w-4 h-4 text-amber-300" />}
          {activeTab === 'settings' && <Sliders className="w-4 h-4 text-emerald-300" />}
          <h2 className="text-xs font-bold uppercase tracking-wider text-white">
            {activeTab === 'missions' && 'Missions & Inventory'}
            {activeTab === 'map' && 'Kingdom Map (10 Chapters)'}
            {activeTab === 'achievements' && 'Achievements & Streaks'}
            {activeTab === 'settings' && 'Atmosphere & Audio'}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          aria-label="Close panel"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs">
        {activeTab === 'missions' && (
          <>
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-amber-500/10 border border-amber-400/25 p-2 text-center">
                <Coins className="w-3.5 h-3.5 text-amber-300 mx-auto" />
                <div className="font-bold text-amber-100 mt-0.5">{coins}</div>
                <div className="text-[10px] text-slate-400">Coins</div>
              </div>
              <div className="rounded-xl bg-sky-500/10 border border-sky-400/25 p-2 text-center">
                <Gem className="w-3.5 h-3.5 text-sky-300 mx-auto" />
                <div className="font-bold text-sky-100 mt-0.5">{crystals}</div>
                <div className="text-[10px] text-slate-400">Crystals</div>
              </div>
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-400/25 p-2 text-center">
                <Compass className="w-3.5 h-3.5 text-emerald-300 mx-auto" />
                <div className="font-bold text-emerald-100 mt-0.5">{streakFreezes}</div>
                <div className="text-[10px] text-slate-400">Freezes</div>
              </div>
            </div>

            <div className="space-y-2">
              {missions.map((m) => (
                <div
                  key={m.mission.id}
                  className="rounded-xl bg-white/5 border border-white/10 p-2.5 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[9px] uppercase tracking-wider text-sky-300 font-semibold">
                        {m.mission.category.replace('_', ' ')}
                      </span>
                      <div className="font-semibold text-white">{m.mission.title}</div>
                    </div>
                    {m.completed && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    )}
                  </div>
                  <p className="text-[11px] text-slate-300">{m.mission.description}</p>
                  <div className="flex items-center justify-between text-[10px] text-slate-400">
                    <span>
                      Progress: {m.current}/{m.target}
                    </span>
                    <span className="text-amber-200">
                      +{m.mission.rewardXp} XP • +{m.mission.rewardCoins} Coins
                      {m.mission.rewardCrystals > 0 ? ` • +${m.mission.rewardCrystals} Crystal` : ''}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {activeTab === 'map' && (
          <>
            <div className="rounded-xl bg-sky-500/10 border border-sky-400/25 p-2.5 space-y-1">
              <div className="flex justify-between font-semibold text-white">
                <span>
                  Chapter {levelSnap.chapter.chapter}: {levelSnap.chapter.theme}
                </span>
                <span className="text-amber-300">Lv.{levelSnap.level}/100</span>
              </div>
              <p className="text-[11px] text-slate-300">{levelSnap.chapter.summary}</p>
              {levelSnap.prestigeRank !== 'None' && (
                <div className="text-[11px] text-amber-300 font-semibold">
                  Prestige Distinction: {levelSnap.prestigeRank}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                21 Kingdom Families (+ Ancient Ruins)
              </div>
              {KINGDOM_BUILDINGS.map((b) => {
                const isUnlocked = b.unlockLevel <= levelSnap.level;
                const tier = buildingTiers[b.id] ?? 1;
                return (
                  <button
                    key={b.id}
                    type="button"
                    disabled={!isUnlocked}
                    onClick={() => {
                      onFocusBuilding(b);
                      onClose();
                    }}
                    className={`w-full text-left rounded-xl px-2.5 py-2 border transition-colors flex items-center justify-between gap-2 ${
                      isUnlocked
                        ? 'bg-white/5 hover:bg-white/10 border-white/15 cursor-pointer'
                        : 'bg-white/[0.02] border-white/5 opacity-55 cursor-not-allowed'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-white truncate">{b.name}</div>
                      <div className="text-[10px] text-slate-400">
                        Ch.{b.unlockChapter} • Unlocks Lv.{b.unlockLevel}
                      </div>
                    </div>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-sky-500/20 text-sky-200 shrink-0">
                      {isUnlocked ? `Tier ${tier}/${b.maxTier}` : 'Locked'}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-1">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Chapters 1–10 Roadmap
              </div>
              {KINGDOM_CHAPTERS.map((ch) => (
                <div
                  key={ch.chapter}
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] flex justify-between ${
                    ch.chapter <= levelSnap.chapter.chapter
                      ? 'bg-emerald-500/10 text-emerald-100 border border-emerald-400/20'
                      : 'bg-white/[0.02] text-slate-400 border border-white/5'
                  }`}
                >
                  <span>
                    Ch.{ch.chapter}: {ch.theme}
                  </span>
                  <span>
                    Lv.{ch.minLevel}–{ch.maxLevel}
                  </span>
                </div>
              ))}
            </div>
          </>
        )}

        {activeTab === 'achievements' && (
          <>
            <div className="rounded-xl bg-amber-500/10 border border-amber-400/25 p-2.5 flex justify-between items-center">
              <div>
                <div className="font-semibold text-amber-100">Learning Streak</div>
                <div className="text-[11px] text-slate-300">
                  Current: {streak}d • Longest: {longestStreak}d • Freezes: {streakFreezes}
                </div>
              </div>
              <span className="text-xs font-bold text-amber-300">
                {unlockedAchievements.length}/{WORLD_ACHIEVEMENTS.length}
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Streak Milestones
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {STREAK_MILESTONES.map((sm) => (
                  <div
                    key={sm.days}
                    className={`rounded-lg p-2 border text-[10px] ${
                      longestStreak >= sm.days
                        ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-100'
                        : 'bg-white/[0.03] border-white/10 text-slate-400'
                    }`}
                  >
                    <div className="font-bold">{sm.days}-Day Milestone</div>
                    <div className="truncate">{sm.specialReward}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Verified Achievements
              </div>
              {WORLD_ACHIEVEMENTS.map((a) => {
                const earned = unlockedAchIds.has(a.id);
                return (
                  <div
                    key={a.id}
                    className={`rounded-xl p-2.5 border ${
                      earned
                        ? 'bg-amber-500/10 border-amber-400/30'
                        : 'bg-white/[0.03] border-white/10 opacity-70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-white">{a.title}</span>
                      <span className="text-[9px] uppercase font-bold text-amber-300">{a.rarity}</span>
                    </div>
                    <p className="text-[11px] text-slate-300 mt-0.5">{a.description}</p>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {activeTab === 'settings' && (
          <>
            <div className="space-y-2">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Time of Day
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    ['morning', 'Morning', Sunrise],
                    ['day', 'Day', Sun],
                    ['evening', 'Evening', Sunset],
                    ['night', 'Night', Moon],
                  ] as const
                ).map(([id, label, Icon]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onChangeTimeOfDay(id)}
                    className={`rounded-xl py-2 px-1 flex flex-col items-center gap-1 border text-[10px] font-semibold cursor-pointer ${
                      timeOfDay === id
                        ? 'bg-amber-400 text-slate-950 border-amber-300'
                        : 'bg-white/5 text-slate-200 border-white/10 hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Weather
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    ['clear', 'Clear', Sun],
                    ['cloudy', 'Cloudy', Cloud],
                    ['rain', 'Rain', CloudRain],
                    ['mist', 'Mist', CloudFog],
                  ] as const
                ).map(([id, label, Icon]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onChangeWeather(id)}
                    className={`rounded-xl py-2 px-1 flex flex-col items-center gap-1 border text-[10px] font-semibold cursor-pointer ${
                      weather === id
                        ? 'bg-sky-500 text-white border-sky-400'
                        : 'bg-white/5 text-slate-200 border-white/10 hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5 pt-1 border-t border-white/10">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Original Web Audio Soundscape
                </span>
                <button
                  type="button"
                  onClick={() => onChangeAudio({ muted: !audioPrefs.muted })}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-[10px] font-semibold cursor-pointer"
                >
                  {audioPrefs.muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                  {audioPrefs.muted ? 'Muted' : 'Active'}
                </button>
              </div>
              {(
                [
                  ['masterVolume', 'Master Volume'],
                  ['ambientVolume', 'Forest & River Ambience'],
                  ['musicVolume', 'Medieval Harp Pad'],
                  ['effectsVolume', 'Gameplay Effects'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="block space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-300">{label}</span>
                    <span className="text-sky-300 font-mono">{Math.round(audioPrefs[key] * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={audioPrefs[key]}
                    onChange={(e) => onChangeAudio({ [key]: Number(e.target.value) })}
                    className="w-full accent-sky-400 cursor-pointer"
                  />
                </label>
              ))}
            </div>
          </>
        )}
      </div>
    </aside>
  );
}

const ONBOARDING_STEPS = [
  {
    title: '1. Every Lesson Builds Your Kingdom',
    body: 'XPEDITION World is integrated directly into your learning journey. Complete verified lessons and assessments to transform your forest clearing into a 100-level medieval kingdom.',
  },
  {
    title: '2. Earn Server-Verified XP',
    body: 'Advance from Level 1 to Level 100 across 10 Chapters by demonstrating real mastery—not by passive logins or clicking buttons.',
  },
  {
    title: '3. Collect Coins & Knowledge Crystals',
    body: 'Coins fund everyday building upgrades; rare Knowledge Crystals are awarded for new concept mastery and chapter trials.',
  },
  {
    title: '4. Upgrade 21 Modular Buildings',
    body: 'Click any building in 3D to inspect it and upgrade through 4 architectural tiers—adding stone buttresses, corner spires, and golden crystal obelisks.',
  },
  {
    title: '5. Complete Flexible Learning Missions',
    body: 'Daily, weekly, subject, revision, and mastery missions adapt to any subject you choose without penalizing slower paces.',
  },
  {
    title: '6. Build Resilient Learning Streaks',
    body: 'Complete at least one verified learning activity per day to grow your streak and earn Streak Freezes. Missing a day never erases your mastery or buildings.',
  },
  {
    title: '7. Explore Freely in Real-Time 3D',
    body: 'Drag to orbit 360°, scroll or pinch to zoom, switch viewpoints at bottom-left, and customize time of day, weather, audio, and graphics quality anytime.',
  },
];

export function WorldOnboardingModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [step, setStep] = useState(0);
  if (!open) return null;
  const current = ONBOARDING_STEPS[step];

  return (
    <div className="absolute inset-0 z-40 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="max-w-md w-full rounded-2xl bg-slate-900 border border-amber-300/40 p-5 text-slate-100 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-amber-300">
            <BookOpen className="w-4 h-4" />
            <span className="text-xs font-bold uppercase tracking-wider">Kingdom Guide</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-xs text-slate-400 hover:text-white cursor-pointer"
          >
            Skip
          </button>
        </div>

        <div className="space-y-1.5">
          <h3 className="text-base font-bold text-white">{current.title}</h3>
          <p className="text-xs text-slate-300 leading-relaxed">{current.body}</p>
        </div>

        <div className="flex items-center justify-between pt-2">
          <span className="text-[11px] text-slate-400">
            Step {step + 1} of {ONBOARDING_STEPS.length}
          </span>
          <div className="flex items-center gap-2">
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium cursor-pointer"
              >
                Back
              </button>
            )}
            {step < ONBOARDING_STEPS.length - 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s + 1)}
                className="px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold cursor-pointer"
              >
                Next
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setStep(0);
                  onClose();
                }}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
              >
                Enter Kingdom
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export { HelpCircle };
