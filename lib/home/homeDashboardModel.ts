/**
 * Xpedition Home Dashboard Presentation View-Model
 *
 * Transforms canonical learner state and adaptive intelligence into a decoupled
 * presentation model for the Home/Dashboard UI.
 *
 * Invariants:
 * 1. Zero duplicate intelligence/mastery engines — delegates directly to resolveHomeState().
 * 2. Learner display name is derived from authenticated profile with a neutral fallback ("Learner").
 * 3. Concept visuals and learning cards are dynamic and support any course (Physics, Python, Biology, Math, etc.).
 * 4. Sample reference assets (DC Motor, Magnetic Fields) serve as high-fidelity visual representations.
 */

import { UserStoreData } from '../store';
import { buildPassportView, PASSPORT_SUBJECTS } from '../passport/passportView';
import { getCanonicalConcept } from '../concepts/conceptRegistry';
import { resolveHomeState, HomeState } from './homeState';

export interface ConceptVisualProps {
  conceptId: string;
  title: string;
  subject: string;
  topic?: string;
  visualAsset?: string;
  durationMinutes?: number;
}

export interface ContinueLearningCardData {
  conceptId: string;
  title: string;
  subject: string;
  topic: string;
  durationLabel: string;
  route: string;
  buttonLabel: string;
  visualAsset: string;
  badgeLabel: string;
}

export interface NextUpCardData {
  conceptId: string;
  title: string;
  subject: string;
  durationLabel: string;
  route: string;
  buttonLabel: string;
  visualAsset: string;
  badgeLabel: string;
  iconType?: string;
}

export interface ProgressCardData {
  percentage: number;
  level: number;
  levelTitle: string;
  currentXp: number;
  targetXp: number;
  streak: number;
}

export interface FocusItem {
  id: string;
  label: string;
  completed: boolean;
  route: string;
}

export interface RecentActivityItem {
  id: string;
  title: string;
  subject: string;
  statusText: string;
  relativeTime: string;
  completed: boolean;
  route: string;
}

export interface HomeAchievementItem {
  id: string;
  title: string;
  subtitle: string;
  earned: boolean;
  tier: 'streak' | 'master' | 'quest' | 'explorer';
  progressLabel: string;
}

export interface HomeNotificationItem {
  id: string;
  title: string;
  description: string;
  route: string;
  kind: 'revision' | 'streak' | 'achievement' | 'welcome';
}

export interface HomeSubjectShortcut {
  id: string;
  label: string;
  fullLabel: string;
  route: string;
}

export interface LearningJourneyCardData {
  hasActiveJourney: boolean;
  conceptId: string;
  subject: string;
  title: string;
  nextConceptLabel: string;
  progressPercent: number;
  thumbnail: string;
  route: string;
  ctaLabel: string;
}

export interface PassportCardData {
  hasPassport: boolean;
  subjectTitle: string;
  statusBadge: string;
  route: string;
  coverImage: string;
  emptyStateText?: string;
  emptyStateCta?: string;
}

export interface HomeDashboardData {
  learnerName: string;
  greetingTitle: string;
  quoteSubtitle: string;
  continueLearning: ContinueLearningCardData;
  nextUp: NextUpCardData;
  progress: ProgressCardData;
  todaysFocus: FocusItem[];
  passports: PassportCardData[];
  worldCta: {
    title: string;
    description: string;
    route: string;
    buttonLabel: string;
    imageAsset: string;
  };
  learningJourney: LearningJourneyCardData;
  recentActivity: RecentActivityItem[];
  achievements: HomeAchievementItem[];
  notifications: HomeNotificationItem[];
  subjects: HomeSubjectShortcut[];
}

/**
 * Resolves the appropriate concept visual asset path.
 * Supports supplied sample assets while gracefully accommodating any curriculum subject.
 */
export function resolveConceptVisual(conceptId: string, subject?: string, isNextUp = false): string {
  const normId = (conceptId || '').toLowerCase();
  const normSub = (subject || '').toLowerCase();

  if (normId.includes('neural_network') || normId.includes('neuralnetwork')) {
    return '/images/neural-network/step-01-one-neuron.png';
  }
  if (normId.includes('motor') || normId.includes('commutat') || normId.includes('mechanic') || normId.includes('torque')) {
    return '/images/home/home-dc-motor.png';
  }
  if (normId.includes('magnet') || normId.includes('field') || normId.includes('induction') || normId.includes('flux')) {
    return '/images/home/home-magnetic-fields.png';
  }
  // Otherwise show the concept's subject stamp (a motor picture on a heart or
  // periodic-table card misrepresents the lesson).
  const canonicalSubject = getCanonicalConcept(conceptId)?.subject?.toLowerCase() ?? '';
  const stamp = PASSPORT_SUBJECTS.find((s) => {
    const name = s.subject.toLowerCase();
    return canonicalSubject === name || (!canonicalSubject && normSub.includes(name));
  });
  if (stamp) return `/images/passport/stamp-${stamp.slug}.png`;
  if (!canonicalSubject && normSub.includes('physics')) {
    return isNextUp ? '/images/home/home-magnetic-fields.png' : '/images/home/home-dc-motor.png';
  }
  return '/images/passport/cover-front.png';
}

/** Subject shown on a lesson card: the concept's canonical subject when known. */
function subjectForConcept(conceptId: string | undefined, fallback: string): string {
  return (conceptId && getCanonicalConcept(conceptId)?.subject) || fallback;
}

/**
 * Derives the complete HomeDashboardData presentation model.
 */
export function resolveHomeDashboardData(
  storeData: UserStoreData | null,
  authUser?: { user_metadata?: { full_name?: string; name?: string }; email?: string } | null
): HomeDashboardData {
  // 1. Resolve Learner Display Name
  const rawName =
    authUser?.user_metadata?.full_name ||
    authUser?.user_metadata?.name ||
    storeData?.learnerProfile?.name ||
    (storeData?.handle && storeData.handle !== 'Learner' && storeData.handle !== 'Explorer' ? storeData.handle : null);

  const learnerName = rawName || 'Learner';

  // 2. Resolve Canonical Home State from existing intelligence
  const baseStore: UserStoreData = storeData || {
    handle: 'Learner',
    activeGraphId: 'graph_default',
    graphs: [],
    goalText: 'Physics & Applied Mechanics',
    concepts: [],
    quests: [],
    attempts: [],
    rewardsCount: 0,
    flowState: 'unknown',
  };

  const homeState: HomeState = resolveHomeState(baseStore);
  const attempts = baseStore.attempts || [];
  const concepts = baseStore.concepts || [];
  const activeSession = baseStore.activeSession;

  // 3. Time-aware greeting
  const hour = new Date().getHours();
  let timeOfDay = 'Good morning';
  if (hour >= 12 && hour < 17) timeOfDay = 'Good afternoon';
  else if (hour >= 17) timeOfDay = 'Good evening';

  const greetingTitle = `${timeOfDay}, ${learnerName} 👋`;
  const quoteSubtitle = '“A little progress each day leads to big results.”';

  // 4. Continue Learning Card Data
  const isDefaultOrEmpty = !activeSession?.conceptName && concepts.length === 0;
  
  // Use student's real concept when present; fall back cleanly to approved sample concept
  const currentTitle = isDefaultOrEmpty
    ? 'Neural Networks'
    : activeSession?.conceptName || homeState.mission.conceptName || 'Neural Networks';

  const currentSubject = isDefaultOrEmpty
    ? 'Artificial Intelligence'
    : subjectForConcept(
        activeSession?.conceptId || homeState.mission.conceptId,
        baseStore.goalText?.includes('Physics') ? 'Physics' : baseStore.goalText || 'Artificial Intelligence'
      );

  const currentTopic = isDefaultOrEmpty
    ? 'Neural Networks'
    : homeState.mission.experienceTypeLabel || 'Core Concept';

  const durationMin = homeState.mission.estimatedMinutes || 8;
  const currentConceptId = isDefaultOrEmpty ? 'neural_network_basics' : homeState.mission.conceptId;
  const currentRoute = `/class?concept=${encodeURIComponent(currentConceptId)}`;

  // Nothing recorded on this concept yet: the learner is starting it, not resuming.
  const hasStartedCurrent =
    !isDefaultOrEmpty &&
    (activeSession?.conceptId === currentConceptId || attempts.some((a) => a.conceptId === currentConceptId));

  const continueLearning: ContinueLearningCardData = {
    conceptId: currentConceptId,
    title: currentTitle,
    subject: currentSubject,
    topic: currentTopic,
    durationLabel: hasStartedCurrent ? `${durationMin} min left` : `${durationMin} min`,
    route: currentRoute,
    // A learner with nothing recorded yet is starting, not resuming.
    buttonLabel: hasStartedCurrent ? 'Resume Lesson' : 'Start Lesson',
    visualAsset: resolveConceptVisual(currentConceptId, currentSubject, false),
    badgeLabel: hasStartedCurrent ? 'Continue Learning' : isDefaultOrEmpty ? 'Suggested First Lesson' : 'Start Learning',
  };

  // 5. Next Up Card Data
  const nextConceptFromPathway = homeState.pathway.concepts.find(
    (c) => c.id !== homeState.mission.conceptId && !c.isMastered
  );

  const nextTitle = isDefaultOrEmpty
    ? 'Lorentz Force & Magnetic Fields'
    : nextConceptFromPathway?.name || 'Lorentz Force & Magnetic Fields';

  const nextSubject = isDefaultOrEmpty
    ? 'Physics'
    : subjectForConcept(nextConceptFromPathway?.id, currentSubject);

  const nextUp: NextUpCardData = {
    conceptId: isDefaultOrEmpty ? 'electromagnetic_force' : (nextConceptFromPathway?.id || 'electromagnetic_force'),
    title: nextTitle,
    subject: nextSubject,
    durationLabel: '5 min',
    route: `/class?concept=${encodeURIComponent(isDefaultOrEmpty ? 'electromagnetic_force' : (nextConceptFromPathway?.id || 'electromagnetic_force'))}`,
    buttonLabel: 'Start',
    visualAsset: resolveConceptVisual(isDefaultOrEmpty ? 'electromagnetic_force' : (nextConceptFromPathway?.id || 'electromagnetic_force'), nextSubject, true),
    badgeLabel: 'Next Up',
    iconType: 'magnet',
  };

  // 6. Your Progress Card Data: always the learner's real figures (the same
  //    XP / level formula the Passport uses); a new learner sees zeros.
  const stats = homeState.stats;
  const progressLevel = stats.level;
  const progressLevelTitle =
    progressLevel >= 7
      ? 'Knowledge Explorer'
      : progressLevel >= 4
        ? 'Rising Explorer'
        : progressLevel >= 2
          ? 'Pathfinder'
          : 'Apprentice';

  const progress: ProgressCardData = {
    percentage: attempts.length > 0 ? stats.masteryPercentage : 0,
    level: progressLevel,
    levelTitle: progressLevelTitle,
    currentXp: stats.xp,
    targetXp: stats.xp + stats.progressToNextLevel,
    streak: stats.streak,
  };

  // 7. Today's Focus Checklist: ticked ONLY by genuine verified learning evidence.
  const isLessonComplete = Boolean(activeSession && activeSession.currentIndex >= activeSession.totalLength);
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const answersToday = attempts.filter((a) => a.timestamp >= startOfToday.getTime()).length;
  const exploredTopicsToday = new Set(
    attempts.filter((a) => a.timestamp >= startOfToday.getTime()).map((a) => a.conceptId)
  ).size;

  const todaysFocus: FocusItem[] = [
    {
      id: 'focus-lesson',
      label: isDefaultOrEmpty ? 'Start your first lesson' : `Complete ${currentTitle}`,
      completed: isLessonComplete,
      route: isDefaultOrEmpty ? '/learn?tab=explore' : currentRoute,
    },
    {
      id: 'focus-practice',
      label: 'Practice 5 questions',
      completed: answersToday >= 5,
      route: '/quest',
    },
    {
      id: 'focus-explore',
      label: 'Explore 1 new topic',
      completed: exploredTopicsToday >= 1,
      route: '/learn?tab=explore',
    },
  ];

  // 8. My Learning Journey (Single focused resume card or new-learner empty state)
  const sessionProgressPct =
    activeSession && activeSession.totalLength > 0
      ? Math.min(100, Math.round((activeSession.currentIndex / activeSession.totalLength) * 100))
      : attempts.length > 0
        ? Math.min(100, stats.masteryPercentage)
        : 0;

  const learningJourney: LearningJourneyCardData = {
    hasActiveJourney: !isDefaultOrEmpty,
    conceptId: currentConceptId,
    subject: currentSubject,
    title: currentTitle,
    nextConceptLabel: nextConceptFromPathway?.name
      ? `Next: ${nextConceptFromPathway.name}`
      : isDefaultOrEmpty
        ? 'Pick any topic to begin'
        : `Next: ${nextTitle}`,
    progressPercent: sessionProgressPct,
    thumbnail: resolveConceptVisual(currentConceptId, currentSubject, false),
    route: isDefaultOrEmpty ? '/learn?tab=explore' : currentRoute,
    ctaLabel: isDefaultOrEmpty ? 'Explore Topics' : 'Continue',
  };

  // 9. Canonical 8 Subjects Row
  const subjects: HomeSubjectShortcut[] = [
    { id: 'ai-ds', label: 'AI & DS', fullLabel: 'Artificial Intelligence & Data Science', route: '/learn?tab=explore&subject=ai-ds' },
    { id: 'mathematics', label: 'Mathematics', fullLabel: 'Mathematics', route: '/learn?tab=explore&subject=mathematics' },
    { id: 'physics', label: 'Physics', fullLabel: 'Physics', route: '/learn?tab=explore&subject=physics' },
    { id: 'chemistry', label: 'Chemistry', fullLabel: 'Chemistry', route: '/learn?tab=explore&subject=chemistry' },
    { id: 'biology', label: 'Biology', fullLabel: 'Biology', route: '/learn?tab=explore&subject=biology' },
    { id: 'programming', label: 'Programming', fullLabel: 'Programming', route: '/learn?tab=explore&subject=programming' },
    { id: 'english', label: 'English', fullLabel: 'English', route: '/learn?tab=explore&subject=english' },
    { id: 'history-gk', label: 'History & GK', fullLabel: 'History & General Knowledge', route: '/learn?tab=explore&subject=history-gk' },
  ];

  // 10. Recent Activity (Strictly from actual recorded sessions & attempts)
  const formatRelTime = (ts: number): string => {
    const diffMs = Math.max(0, Date.now() - ts);
    const mins = Math.floor(diffMs / 60000);
    if (mins < 60) return mins <= 1 ? 'Just now' : `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    return days === 1 ? 'Yesterday' : `${days}d ago`;
  };

  const recentActivityMap = new Map<string, RecentActivityItem>();
  if (activeSession?.conceptId && activeSession.conceptName) {
    recentActivityMap.set(activeSession.conceptId, {
      id: `act_session_${activeSession.conceptId}`,
      title: activeSession.conceptName,
      subject: subjectForConcept(activeSession.conceptId, currentSubject),
      statusText: `Step ${Math.min(activeSession.currentIndex + 1, Math.max(1, activeSession.totalLength))} of ${Math.max(1, activeSession.totalLength)}`,
      relativeTime: formatRelTime((activeSession as { updatedAt?: number }).updatedAt || Date.now()),
      completed: isLessonComplete,
      route: `/class?concept=${encodeURIComponent(activeSession.conceptId)}`,
    });
  }

  const sortedAttempts = [...attempts].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  for (const att of sortedAttempts) {
    if (recentActivityMap.size >= 3) break;
    if (!att.conceptId || recentActivityMap.has(att.conceptId)) continue;
    const conceptObj = concepts.find((c) => c.id === att.conceptId);
    const mastered = Boolean(conceptObj && (conceptObj.masteryPercentage || 0) >= 80);
    recentActivityMap.set(att.conceptId, {
      id: `act_${att.id || att.conceptId}`,
      title: att.conceptName || conceptObj?.name || att.conceptId,
      subject: subjectForConcept(att.conceptId, currentSubject),
      statusText: mastered ? 'Completed' : att.isCorrect ? 'Practiced' : 'In progress',
      relativeTime: formatRelTime(att.timestamp || Date.now()),
      completed: mastered,
      route: `/class?concept=${encodeURIComponent(att.conceptId)}`,
    });
  }
  const recentActivity = Array.from(recentActivityMap.values());

  // 11. Achievements (Verified earned vs locked from genuine learner evidence)
  const masteredCount = concepts.filter((c) => (c.masteryPercentage || 0) >= 80).length;
  const completedQuestsCount = (baseStore.quests || []).filter((q: any) => q.completed || q.status === 'completed').length;
  const uniqueSubjectsStarted = new Set(
    concepts.map((c) => subjectForConcept(c.id, '')).filter(Boolean)
  ).size;

  const achievements: HomeAchievementItem[] = [
    {
      id: 'ach-streak',
      title: 'Learning Streak',
      subtitle: stats.streak > 0 ? `${stats.streak} Day${stats.streak === 1 ? '' : 's'}` : 'Locked · 0 Days',
      earned: stats.streak >= 3,
      tier: 'streak',
      progressLabel: `${stats.streak}/3 days`,
    },
    {
      id: 'ach-master',
      title: 'Concept Master',
      subtitle: masteredCount > 0 ? `${masteredCount} Mastered` : 'Locked · 0 Mastered',
      earned: masteredCount >= 1,
      tier: 'master',
      progressLabel: `${masteredCount}/1 concept`,
    },
    {
      id: 'ach-quest',
      title: 'Quest Finisher',
      subtitle: completedQuestsCount > 0 ? `${completedQuestsCount} Quests` : 'Locked · 0 Quests',
      earned: completedQuestsCount >= 1,
      tier: 'quest',
      progressLabel: `${completedQuestsCount}/1 quest`,
    },
    {
      id: 'ach-explorer',
      title: 'Explorer',
      subtitle: uniqueSubjectsStarted > 0 ? `${uniqueSubjectsStarted} Subject${uniqueSubjectsStarted === 1 ? '' : 's'}` : 'Locked · 0 Subjects',
      earned: uniqueSubjectsStarted >= 2,
      tier: 'explorer',
      progressLabel: `${uniqueSubjectsStarted}/2 subjects`,
    },
  ];

  // 12. Real Notifications (Strictly derived from genuine learner state — zero fabricated items)
  const notifications: HomeNotificationItem[] = [];
  const fadingConcepts = concepts.filter((c) => (c.retentionRisk || 0) > 0.35);
  if (fadingConcepts.length > 0) {
    notifications.push({
      id: 'notif-revision',
      title: 'Revision Recommended',
      description: `${fadingConcepts[0].name} is ready for a quick refresh to keep mastery strong.`,
      route: `/class?concept=${encodeURIComponent(fadingConcepts[0].id)}`,
      kind: 'revision',
    });
  }
  if (stats.streak > 0) {
    notifications.push({
      id: 'notif-streak',
      title: `${stats.streak}-Day Learning Streak`,
      description: 'Complete one concept or 5 practice questions today to maintain your streak.',
      route: '/quest',
      kind: 'streak',
    });
  }
  const earnedCount = achievements.filter((a) => a.earned).length;
  if (earnedCount > 0) {
    notifications.push({
      id: 'notif-achievements',
      title: `${earnedCount} Achievement${earnedCount === 1 ? '' : 's'} Unlocked`,
      description: 'View your verified badges and skill records in your Learning Passport.',
      route: '/passport',
      kind: 'achievement',
    });
  }

  // 13. Your Passports Card Data: subject stamps the learner's record supports.
  const passportView = buildPassportView(baseStore);
  const passports: PassportCardData[] = passportView.subjects
    .filter((subject) => subject.state !== 'not_started')
    .sort((a, b) => (a.state === b.state ? 0 : a.state === 'mastered' ? -1 : 1))
    .slice(0, 4)
    .map((subject) => ({
      hasPassport: true,
      subjectTitle: subject.subject,
      statusBadge: subject.state === 'mastered' ? 'Mastered' : 'In progress',
      route: '/passport',
      coverImage: '/images/home/home-passport-preview.png',
    }));

  // 14. Explore the World Banner
  const worldCta = {
    title: 'Explore the World',
    description: 'Discover new places, cultures and real-world connections.',
    route: '/world',
    buttonLabel: 'Go to World',
    imageAsset: '/images/home/home-explore-world.jpg',
  };

  return {
    learnerName,
    greetingTitle,
    quoteSubtitle,
    continueLearning,
    nextUp,
    progress,
    todaysFocus,
    passports,
    worldCta,
    learningJourney,
    recentActivity,
    achievements,
    notifications,
    subjects,
  };
}
