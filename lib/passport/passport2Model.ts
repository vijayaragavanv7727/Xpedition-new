/**
 * XPEDITION Phase 4B.3 — Digital Learning Passport 2.0 & Skill DNA View Model
 *
 * Pure, deterministic, 100% derived from genuine learner evidence (`buildPassportView`).
 * Zero fabricated badges, zero invented mastery scores, honest empty states for new students.
 */

import type { UserStoreData } from '@/lib/store';
import { buildPassportView, type PassportView } from '@/lib/passport/passportView';
import { listCanonicalConcepts } from '@/lib/concepts/conceptRegistry';

export interface VisaStampItem {
  id: string;
  label: string;
  subjectKey: string;
  color: string;
  bgTint: string;
  stars: 0 | 1 | 2 | 3;
  status: 'earned' | 'in_progress' | 'locked';
  masteredCount: number;
  exploredCount: number;
  bestMastery: number;
  requirement: string;
  earnedAt: number | null;
}

export interface SkillDnaAxis {
  axis: string;
  value: number; // 0..100
  evidenceNote: string;
}

export interface AchievementBadgeItem {
  id: string;
  title: string;
  description: string;
  requirement: string;
  category: 'streak' | 'mastery' | 'subject' | 'quest' | 'explorer';
  color: string;
  earned: boolean;
  progressPercent: number;
  earnedDetail: string | null;
}

export interface JourneyTimelineEvent {
  id: string;
  title: string;
  detail: string;
  timestamp: number | null;
  dateLabel: string;
  kind: 'joined' | 'lesson' | 'stamp' | 'mastery' | 'streak';
}

export interface Passport2Data {
  base: PassportView;
  explorerRank: string;
  overallProgressPercent: number;
  masteredCount: number;
  inProgressCount: number;
  notStartedCount: number;
  visas: VisaStampItem[];
  passportSkillDna: SkillDnaAxis[];
  profileSkillDna: SkillDnaAxis[];
  achievements: AchievementBadgeItem[];
  earnedAchievementCount: number;
  timeline: JourneyTimelineEvent[];
  daysSinceJoined: number;
}

const VISA_DEFINITIONS = [
  { id: 'ai_ds', label: 'AI & DS', matchSubjects: ['Artificial Intelligence', 'Data Science'], color: '#1E66B3', bgTint: '#EAF2FB' },
  { id: 'math', label: 'Mathematics', matchSubjects: ['Mathematics'], color: '#7B3FA0', bgTint: '#F4ECFA' },
  { id: 'physics', label: 'Physics', matchSubjects: ['Physics', 'Engineering'], color: '#C98A1A', bgTint: '#FCF5E5' },
  { id: 'chemistry', label: 'Chemistry', matchSubjects: ['Chemistry'], color: '#BE343E', bgTint: '#FCECEE' },
  { id: 'biology', label: 'Biology', matchSubjects: ['Biology'], color: '#2B7A3D', bgTint: '#E9F5EC' },
  { id: 'programming', label: 'Programming', matchSubjects: ['Programming', 'Computer Science'], color: '#2B649A', bgTint: '#EBF2FA' },
  { id: 'english', label: 'English', matchSubjects: ['English'], color: '#7C43A8', bgTint: '#F4EEFA' },
  { id: 'history_gk', label: 'History & GK', matchSubjects: ['History', 'Geography', 'Economics', 'Astronomy'], color: '#8C6239', bgTint: '#F6F0E8' },
] as const;

export function deriveExplorerRank(level: number, masteredCount: number): string {
  if (level >= 15 || masteredCount >= 12) return 'Grand Scholar';
  if (level >= 10 || masteredCount >= 8) return 'Pathfinder';
  if (level >= 5 || masteredCount >= 4) return 'Voyager';
  if (level >= 2 || masteredCount >= 1) return 'Explorer';
  return 'Initiate Explorer';
}

function clampPct(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

export function buildPassport2Data(
  store: UserStoreData,
  joinedAtIso?: string,
  now: number = Date.now()
): Passport2Data {
  const base = buildPassportView(store, now);
  const totalCatalog = Math.max(1, listCanonicalConcepts().length);

  const masteredCount = base.totals.mastered;
  const inProgressCount = Math.max(0, base.totals.conceptsLearned - masteredCount);
  const notStartedCount = Math.max(0, totalCatalog - masteredCount - inProgressCount);
  const overallProgressPercent =
    base.journeyProgress !== null
      ? clampPct(base.journeyProgress)
      : masteredCount > 0
        ? clampPct((masteredCount / totalCatalog) * 100)
        : 0;

  // Build 8 Knowledge Visa Stamps from actual recorded subject evidence
  const visas: VisaStampItem[] = VISA_DEFINITIONS.map((def) => {
    const matchedSubjects = base.subjects.filter((s) =>
      def.matchSubjects.some((m) => s.subject.toLowerCase() === m.toLowerCase())
    );
    const allConcepts = matchedSubjects.flatMap((s) => s.concepts);
    const mastered = matchedSubjects.reduce((acc, s) => acc + s.masteredCount, 0);
    const explored = allConcepts.length;
    const bestMastery = allConcepts.length ? Math.max(...allConcepts.map((c) => c.mastery.percent)) : 0;
    const lastEvidenceAt = allConcepts.length
      ? Math.max(...allConcepts.map((c) => c.lastEvidenceAt ?? 0))
      : null;

    const status: VisaStampItem['status'] =
      mastered > 0 ? 'earned' : explored > 0 ? 'in_progress' : 'locked';
    const stars: 0 | 1 | 2 | 3 =
      mastered >= 3 ? 3 : mastered >= 1 ? 2 : explored > 0 ? 1 : 0;

    return {
      id: def.id,
      label: def.label,
      subjectKey: def.matchSubjects[0],
      color: def.color,
      bgTint: def.bgTint,
      stars,
      status,
      masteredCount: mastered,
      exploredCount: explored,
      bestMastery,
      requirement: `Master at least 1 concept in ${def.label} with solo assessment evidence.`,
      earnedAt: status === 'earned' && lastEvidenceAt ? lastEvidenceAt : null,
    };
  });

  const visaById = (id: string) => visas.find((v) => v.id === id);
  const soloRate =
    base.totals.practice > 0
      ? clampPct((base.totals.assessment / Math.max(1, base.totals.practice)) * 100)
      : 0;
  const avgMastery = base.journeyProgress ?? 0;
  const handsOnScore = clampPct(Math.min(100, base.totals.interactive * 12));

  // Passport 6-Axis Skill DNA (exact reference axes)
  const passportSkillDna: SkillDnaAxis[] = [
    { axis: 'Reasoning', value: clampPct(avgMastery), evidenceNote: `Derived from verified concept mastery (${masteredCount} mastered).` },
    { axis: 'Programming', value: visaById('programming')?.bestMastery ?? 0, evidenceNote: 'Based on recorded Programming & CS mastery.' },
    { axis: 'Mathematics', value: visaById('math')?.bestMastery ?? 0, evidenceNote: 'Based on recorded Mathematics mastery.' },
    { axis: 'Application', value: handsOnScore, evidenceNote: `Derived from ${base.totals.interactive} hands-on lab/simulation attempts.` },
    { axis: 'Creativity', value: clampPct(Math.min(100, visas.filter((v) => v.exploredCount > 0).length * 14)), evidenceNote: 'Cross-subject exploration breadth across Knowledge Visas.' },
    { axis: 'Problem Solving', value: clampPct(Math.max(soloRate, avgMastery)), evidenceNote: `Based on ${base.totals.assessment} solo assessment attempts.` },
  ];

  // Profile 6-Axis Skill DNA (exact reference axes)
  const profileSkillDna: SkillDnaAxis[] = [
    { axis: 'AI & DS', value: visaById('ai_ds')?.bestMastery ?? 0, evidenceNote: 'Based on recorded AI & Data Science mastery.' },
    { axis: 'Programming', value: visaById('programming')?.bestMastery ?? 0, evidenceNote: 'Based on recorded Programming mastery.' },
    { axis: 'Mathematics', value: visaById('math')?.bestMastery ?? 0, evidenceNote: 'Based on recorded Mathematics mastery.' },
    { axis: 'Problem Solving', value: clampPct(Math.max(soloRate, avgMastery)), evidenceNote: `Based on ${base.totals.assessment} solo assessment attempts.` },
    { axis: 'Creativity', value: clampPct(Math.min(100, visas.filter((v) => v.exploredCount > 0).length * 14)), evidenceNote: 'Cross-subject exploration breadth.' },
    { axis: 'Communication', value: visaById('english')?.bestMastery ?? clampPct(Math.min(100, base.totals.conceptsLearned * 8)), evidenceNote: 'Derived from English & concept articulation progress.' },
  ];

  // Verified Achievement Collection (zero fake badges!)
  const achievements: AchievementBadgeItem[] = [
    {
      id: 'streak_7',
      title: '7-Day Streak',
      description: 'Maintain active study momentum for 7 consecutive days.',
      requirement: 'Reach a 7-day learning streak.',
      category: 'streak',
      color: '#1E66B3',
      earned: base.streak >= 7,
      progressPercent: clampPct((base.streak / 7) * 100),
      earnedDetail: base.streak >= 7 ? `${base.streak}-day active streak` : null,
    },
    {
      id: 'first_expedition',
      title: 'First Expedition',
      description: 'Record your very first learning attempt inside XPEDITION.',
      requirement: 'Complete 1 practice or classroom checkpoint.',
      category: 'explorer',
      color: '#14543D',
      earned: base.totals.practice > 0,
      progressPercent: base.totals.practice > 0 ? 100 : 0,
      earnedDetail: base.totals.practice > 0 ? `${base.totals.practice} attempts recorded` : null,
    },
    {
      id: 'python_explorer',
      title: 'Code Explorer',
      description: 'Explore and practice concepts in Programming & Computer Science.',
      requirement: 'Complete at least 1 Programming concept.',
      category: 'subject',
      color: '#2B7A3D',
      earned: (visaById('programming')?.exploredCount ?? 0) > 0,
      progressPercent: (visaById('programming')?.exploredCount ?? 0) > 0 ? 100 : 0,
      earnedDetail: (visaById('programming')?.exploredCount ?? 0) > 0 ? `${visaById('programming')?.exploredCount} concept(s) explored` : null,
    },
    {
      id: 'chemistry_basics',
      title: 'Chemistry Basics',
      description: 'Explore chemical bonding, reactions, or molecular geometry.',
      requirement: 'Record verified activity in Chemistry.',
      category: 'subject',
      color: '#7B3FA0',
      earned: (visaById('chemistry')?.exploredCount ?? 0) > 0,
      progressPercent: (visaById('chemistry')?.exploredCount ?? 0) > 0 ? 100 : 0,
      earnedDetail: (visaById('chemistry')?.exploredCount ?? 0) > 0 ? 'Chemistry activity verified' : null,
    },
    {
      id: 'quiz_champion',
      title: 'Quest Champion',
      description: 'Demonstrate independent mastery through solo assessments.',
      requirement: 'Complete 10+ solo assessment questions.',
      category: 'quest',
      color: '#C98A1A',
      earned: base.totals.assessment >= 10,
      progressPercent: clampPct((base.totals.assessment / 10) * 100),
      earnedDetail: base.totals.assessment >= 10 ? `${base.totals.assessment} solo answers` : null,
    },
    {
      id: 'biology_learner',
      title: 'Biology Learner',
      description: 'Explore life sciences, cells, genetics, or photosynthesis.',
      requirement: 'Record verified activity in Biology.',
      category: 'subject',
      color: '#3E8E2F',
      earned: (visaById('biology')?.exploredCount ?? 0) > 0,
      progressPercent: (visaById('biology')?.exploredCount ?? 0) > 0 ? 100 : 0,
      earnedDetail: (visaById('biology')?.exploredCount ?? 0) > 0 ? 'Biology activity verified' : null,
    },
    {
      id: 'concept_master',
      title: 'Concept Master',
      description: 'Achieve verified independent mastery on at least one concept.',
      requirement: 'Master 1+ concept with solo evidence.',
      category: 'mastery',
      color: '#14543D',
      earned: masteredCount >= 1,
      progressPercent: masteredCount >= 1 ? 100 : 0,
      earnedDetail: masteredCount >= 1 ? `${masteredCount} concept(s) mastered` : null,
    },
    {
      id: 'multi_subject',
      title: 'Polymath Explorer',
      description: 'Study concepts across 3 or more distinct academic subjects.',
      requirement: 'Explore 3+ subjects in XPEDITION.',
      category: 'explorer',
      color: '#2B649A',
      earned: visas.filter((v) => v.exploredCount > 0).length >= 3,
      progressPercent: clampPct((visas.filter((v) => v.exploredCount > 0).length / 3) * 100),
      earnedDetail:
        visas.filter((v) => v.exploredCount > 0).length >= 3
          ? `${visas.filter((v) => v.exploredCount > 0).length} subjects explored`
          : null,
    },
  ];

  // Chronological Learning Journey Timeline (strictly real recorded events!)
  const joinedTs = joinedAtIso ? new Date(joinedAtIso).getTime() : store.graphs?.[0]?.createdAt || now;
  const safeJoinedTs = Number.isFinite(joinedTs) ? joinedTs : now;
  const daysSinceJoined = Math.max(1, Math.floor((now - safeJoinedTs) / (24 * 60 * 60 * 1000)) + 1);

  const fmtDate = (ts: number) =>
    new Date(ts).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

  const timeline: JourneyTimelineEvent[] = [
    {
      id: 'ev_joined',
      title: 'Joined XPEDITION',
      detail: 'Issued personal Digital Learning Passport.',
      timestamp: safeJoinedTs,
      dateLabel: fmtDate(safeJoinedTs),
      kind: 'joined',
    },
  ];

  const sortedAttempts = [...(store.attempts || [])]
    .filter((a) => !a.isVoid && Number.isFinite(a.timestamp))
    .sort((a, b) => a.timestamp - b.timestamp);

  if (sortedAttempts.length > 0) {
    const first = sortedAttempts[0];
    timeline.push({
      id: 'ev_first_lesson',
      title: `Started ${first.conceptName || first.conceptId}`,
      detail: 'Recorded first verified learning checkpoint.',
      timestamp: first.timestamp,
      dateLabel: fmtDate(first.timestamp),
      kind: 'lesson',
    });
  }

  for (const v of visas) {
    if (v.status === 'earned' && v.earnedAt) {
      timeline.push({
        id: `ev_visa_${v.id}`,
        title: `Earned ${v.label} Knowledge Visa`,
        detail: `${v.masteredCount} concept(s) mastered in ${v.label}.`,
        timestamp: v.earnedAt,
        dateLabel: fmtDate(v.earnedAt),
        kind: 'stamp',
      });
    }
  }

  if (base.streak >= 3) {
    timeline.push({
      id: 'ev_streak',
      title: `${base.streak}-Day Learning Streak`,
      detail: 'Consistent daily learning momentum.',
      timestamp: now,
      dateLabel: fmtDate(now),
      kind: 'streak',
    });
  }

  timeline.sort((a, b) => (b.timestamp ?? 0) - (a.timestamp ?? 0));

  return {
    base,
    explorerRank: deriveExplorerRank(base.level, masteredCount),
    overallProgressPercent,
    masteredCount,
    inProgressCount,
    notStartedCount,
    visas,
    passportSkillDna,
    profileSkillDna,
    achievements,
    earnedAchievementCount: achievements.filter((a) => a.earned).length,
    timeline,
    daysSinceJoined,
  };
}
