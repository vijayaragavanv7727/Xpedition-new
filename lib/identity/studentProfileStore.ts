'use client';

/**
 * XPEDITION Phase 4B.3 — Unified Student Identity, Profile & Preferences Store
 *
 * Single authoritative source of truth unifying Home, Profile, Passport, Classroom,
 * XIRA, and World without exposing private auth UUIDs or tokens.
 */

import { getStoreData, saveLearnerProfile, type UserStoreData } from '@/lib/store';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import {
  isValidAppearanceTheme,
  saveAppearanceThemePreference,
  type AppearanceThemePreference,
} from '@/lib/ui/appearanceTheme';

export interface StudentGoalItem {
  id: string;
  title: string;
  progress: number; // 0..100
  completed: boolean;
}

export interface StudentPreferences {
  displayNameOverride?: string;
  appearanceTheme?: AppearanceThemePreference;
  institution: string;
  courseOrDegree: string;
  yearOfStudy: string;
  location: string;
  interests: string[];
  customAvatarDataUrl: string | null;
  preferredSubjects: string[];
  explanationDepth: 'concise' | 'balanced' | 'deep';
  visualPreference: 'illustrations' | 'simulations' | 'balanced';
  narrationEnabled: boolean;
  narrationSpeed: number; // 0.75..1.5
  narrationAutoplay: boolean;
  captionsEnabled: boolean;
  reducedMotion: boolean;
  highReadability: boolean;
  notifications: {
    studySessions: boolean;
    revisionReminders: boolean;
    milestones: boolean;
    streaks: boolean;
    achievements: boolean;
    worldEvents: boolean;
  };
  privacy: {
    publicPassportEnabled: boolean;
    publicShareToken: string | null;
    showNameOnPublic: boolean;
    showProgressOnPublic: boolean;
    allowAchievementCards: boolean;
    profileDiscoverable: boolean;
  };
  goals: StudentGoalItem[];
}

export interface UnifiedStudentIdentity {
  internalUserId: string;
  displayName: string;
  email: string | null;
  emailVerified: boolean;
  authProvider: 'google' | 'email' | 'local';
  googleAvatarUrl: string | null;
  avatarUrl: string | null;
  xpeditionId: string;
  joinedAtIso: string;
  joinedLabel: string;
  preferences: StudentPreferences;
}

const DEFAULT_PREFS: StudentPreferences = {
  institution: '',
  courseOrDegree: '',
  yearOfStudy: '',
  location: '',
  interests: [],
  customAvatarDataUrl: null,
  preferredSubjects: [],
  explanationDepth: 'balanced',
  visualPreference: 'balanced',
  narrationEnabled: true,
  narrationSpeed: 1.0,
  narrationAutoplay: false,
  captionsEnabled: true,
  reducedMotion: false,
  highReadability: false,
  notifications: {
    studySessions: true,
    revisionReminders: true,
    milestones: true,
    streaks: true,
    achievements: true,
    worldEvents: false,
  },
  privacy: {
    publicPassportEnabled: false,
    publicShareToken: null,
    showNameOnPublic: true,
    showProgressOnPublic: true,
    allowAchievementCards: true,
    profileDiscoverable: false,
  },
  goals: [],
};

function prefsKey(userId: string): string {
  const safe = (userId || 'local').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48);
  return `xp_unified_profile_prefs_v1_${safe}`;
}

/**
 * Deterministic, stable public-facing XPEDITION ID (e.g., XP102934) that NEVER exposes raw UUIDs.
 */
export function derivePublicXpeditionId(seed: string): string {
  let h = 2166136261;
  const s = (seed || 'xpedition-learner').trim();
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const num = (h >>> 0) % 900000 + 100000;
  return `XP${num}`;
}

export function formatMemberSince(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Recent Member';
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch {
    return 'Recent Member';
  }
}

export function loadStudentPreferences(userId: string): StudentPreferences {
  if (typeof window === 'undefined') return { ...DEFAULT_PREFS };
  try {
    const raw = window.localStorage.getItem(prefsKey(userId));
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_PREFS,
      ...parsed,
      notifications: { ...DEFAULT_PREFS.notifications, ...(parsed?.notifications || {}) },
      privacy: { ...DEFAULT_PREFS.privacy, ...(parsed?.privacy || {}) },
      goals: Array.isArray(parsed?.goals) ? parsed.goals.slice(0, 12) : [],
      interests: Array.isArray(parsed?.interests) ? parsed.interests.slice(0, 10) : [],
      preferredSubjects: Array.isArray(parsed?.preferredSubjects) ? parsed.preferredSubjects.slice(0, 10) : [],
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export async function loadUnifiedStudentIdentity(store?: UserStoreData): Promise<UnifiedStudentIdentity> {
  const s = store ?? getStoreData();
  let internalUserId = 'local-session';
  let email: string | null = null;
  let emailVerified = false;
  let authProvider: 'google' | 'email' | 'local' = 'local';
  let googleAvatarUrl: string | null = null;
  let authDisplayName: string | null = null;
  let joinedAtIso = new Date(s.graphs?.[0]?.createdAt || Date.now()).toISOString();
  let cloudMeta: Record<string, any> = {};

  if (isSupabaseConfigured && supabase) {
    try {
      const { data } = await supabase.auth.getUser();
      const u = data?.user;
      if (u) {
        internalUserId = u.id;
        email = u.email ?? null;
        emailVerified = Boolean(u.email_confirmed_at);
        const providerRaw = String(u.app_metadata?.provider || u.identities?.[0]?.provider || 'email').toLowerCase();
        authProvider = providerRaw === 'google' ? 'google' : 'email';
        cloudMeta = (u.user_metadata || {}) as Record<string, any>;
        googleAvatarUrl = typeof cloudMeta.avatar_url === 'string'
          ? cloudMeta.avatar_url
          : typeof cloudMeta.picture === 'string'
            ? cloudMeta.picture
            : null;
        authDisplayName =
          (typeof cloudMeta.full_name === 'string' && cloudMeta.full_name.trim()) ||
          (typeof cloudMeta.name === 'string' && cloudMeta.name.trim()) ||
          null;
        if (u.created_at) joinedAtIso = u.created_at;
      }
    } catch {
      // Fall back safely to local store
    }
  }

  const localPrefs = loadStudentPreferences(internalUserId);
  const cloudTheme = isValidAppearanceTheme(cloudMeta.xp_appearance_theme)
    ? cloudMeta.xp_appearance_theme
    : undefined;
  if (cloudTheme && !localPrefs.appearanceTheme) {
    saveAppearanceThemePreference(cloudTheme);
  }
  const mergedPrefs: StudentPreferences = {
    ...localPrefs,
    appearanceTheme: localPrefs.appearanceTheme || cloudTheme || 'nature',
    institution: localPrefs.institution || (typeof cloudMeta.xp_institution === 'string' ? cloudMeta.xp_institution : ''),
    courseOrDegree: localPrefs.courseOrDegree || (typeof cloudMeta.xp_course === 'string' ? cloudMeta.xp_course : ''),
    yearOfStudy: localPrefs.yearOfStudy || (typeof cloudMeta.xp_year === 'string' ? cloudMeta.xp_year : ''),
    location: localPrefs.location || (typeof cloudMeta.xp_location === 'string' ? cloudMeta.xp_location : ''),
  };

  const storeName = s.learnerProfile?.name?.trim();
  const nonGenericStoreName =
    storeName && !/^(learner|explorer|student)$/i.test(storeName) ? storeName : null;
  const savedDisplayName =
    typeof mergedPrefs.displayNameOverride === 'string' && mergedPrefs.displayNameOverride.trim().length >= 2
      ? mergedPrefs.displayNameOverride.trim()
      : null;
  const emailPrefix = email ? email.split('@')[0] : null;
  const displayName = savedDisplayName || nonGenericStoreName || authDisplayName || storeName || emailPrefix || 'Explorer';

  const avatarUrl = mergedPrefs.customAvatarDataUrl || googleAvatarUrl || null;

  return {
    internalUserId,
    displayName,
    email,
    emailVerified,
    authProvider,
    googleAvatarUrl,
    avatarUrl,
    xpeditionId: derivePublicXpeditionId(internalUserId !== 'local-session' ? internalUserId : displayName),
    joinedAtIso,
    joinedLabel: formatMemberSince(joinedAtIso),
    preferences: mergedPrefs,
  };
}

export async function persistUnifiedStudentProfile(params: {
  internalUserId: string;
  displayName: string;
  language: 'english' | 'tanglish' | 'tamil';
  dailyMinutes: number;
  startingLevel: string;
  learningMode: 'tutor' | 'read' | 'quest';
  preferences: StudentPreferences;
}): Promise<{ ok: boolean; persistedToCloud: boolean; error?: string }> {
  const cleanName = params.displayName.replace(/[<>"'`]/g, '').trim().slice(0, 64);
  if (!cleanName || cleanName.length < 2) {
    return { ok: false, persistedToCloud: false, error: 'Display name must be at least 2 characters.' };
  }

  const cleanPrefs: StudentPreferences = {
    ...params.preferences,
    displayNameOverride: cleanName,
    institution: params.preferences.institution.replace(/[<>"'`]/g, '').trim().slice(0, 100),
    courseOrDegree: params.preferences.courseOrDegree.replace(/[<>"'`]/g, '').trim().slice(0, 100),
    yearOfStudy: params.preferences.yearOfStudy.replace(/[<>"'`]/g, '').trim().slice(0, 32),
    location: params.preferences.location.replace(/[<>"'`]/g, '').trim().slice(0, 80),
  };

  try {
    saveLearnerProfile({
      name: cleanName,
      language: params.language,
      dailyMinutes: Math.max(10, Math.min(240, Math.round(params.dailyMinutes))),
      startingLevel: params.startingLevel,
      learningMode: params.learningMode,
      voiceMuted: !cleanPrefs.narrationEnabled,
    });

    if (typeof window !== 'undefined') {
      window.localStorage.setItem(prefsKey(params.internalUserId), JSON.stringify(cleanPrefs));
      window.localStorage.setItem('xp_pref_reminders', String(cleanPrefs.notifications.studySessions));
      window.localStorage.setItem('xp_pref_reduced_motion', String(cleanPrefs.reducedMotion));
    }

    let persistedToCloud = false;
    if (isSupabaseConfigured && supabase && params.internalUserId !== 'local-session') {
      const { error } = await supabase.auth.updateUser({
        data: {
          full_name: cleanName,
          xp_institution: cleanPrefs.institution,
          xp_course: cleanPrefs.courseOrDegree,
          xp_year: cleanPrefs.yearOfStudy,
          xp_location: cleanPrefs.location,
          xp_appearance_theme: cleanPrefs.appearanceTheme || 'nature',
        },
      });
      if (!error) persistedToCloud = true;
    }

    return { ok: true, persistedToCloud };
  } catch (err: any) {
    return { ok: false, persistedToCloud: false, error: err?.message || 'Could not save profile changes.' };
  }
}

/**
 * Validates and optimizes a user-selected avatar image file (PNG/JPEG/WebP, <= 2 MB)
 * into a crisp 256x256 JPEG/WebP data URL without external uploads or paid storage.
 */
export async function optimizeAvatarFile(file: File): Promise<{ ok: boolean; dataUrl?: string; error?: string }> {
  const allowed = new Set(['image/jpeg', 'image/png', 'image/webp']);
  if (!allowed.has(file.type)) {
    return { ok: false, error: 'Please choose a JPG, PNG, or WebP image.' };
  }
  if (file.size > 2 * 1024 * 1024) {
    return { ok: false, error: 'Avatar image must be 2 MB or smaller.' };
  }

  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onerror = () => resolve({ ok: false, error: 'Could not read image file.' });
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => resolve({ ok: false, error: 'Invalid or corrupted image file.' });
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ ok: false, error: 'Canvas unavailable in this browser.' });
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const out = canvas.toDataURL('image/webp', 0.85);
        resolve({ ok: true, dataUrl: out });
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}
