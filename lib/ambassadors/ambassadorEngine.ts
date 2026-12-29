/**
 * XPEDITION Phase 7D.8 + 7D.9 — Campus Ambassador Engine & Server-Side Admin Guard
 *
 * Rules:
 *   - Non-cash recognition only (badges, digital appointment letter, Passport highlight,
 *     priority mentorship/event invites — NO cash payouts or commissions).
 *   - Privacy-respecting outreach proof: LinkedIn OR alternative campus outreach proof.
 *   - Anti-abuse: strict self-referral and duplicate-credit prevention.
 *   - Admin guard fails closed (403) unless user matches ADMIN_EMAILS or app_metadata.role === 'admin'.
 */

import { computeDeterministicHexHash } from '@/lib/courses/certificationEngine';

export type AmbassadorStatus = 'pending' | 'under_review' | 'approved' | 'rejected' | 'suspended';

export interface AmbassadorApplication {
  ambassadorId: string;
  userId: string;
  fullName: string;
  collegeName: string;
  department: string;
  yearOfStudy: string;
  outreachChannel: 'linkedin' | 'campus_club' | 'workshop' | 'other_community';
  outreachProofUrlOrSummary: string;
  motivation: string;
  status: AmbassadorStatus;
  referralCode: string;
  referralThreshold: number;
  verifiedReferrals: string[]; // array of distinct referred user IDs
  rejectionReason?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReferralRecordResult {
  accepted: boolean;
  reason?: string;
  verifiedCount: number;
  thresholdMet: boolean;
}

export interface AmbassadorEligibilityConfig {
  requireCourseCompletion: boolean;
  minimumCompletedCourses: number;
  referralThreshold: number;
}

export function getAmbassadorEligibilityConfig(): AmbassadorEligibilityConfig {
  return {
    requireCourseCompletion: process.env.AMBASSADOR_REQUIRE_COURSE_COMPLETION !== 'false',
    minimumCompletedCourses: Math.max(
      1,
      Number(process.env.AMBASSADOR_MIN_COMPLETED_COURSES || '1') || 1
    ),
    referralThreshold: getConfiguredReferralThreshold(),
  };
}

export function evaluateAmbassadorEligibility(input: {
  completedCourseCount: number;
  verifiedReferralCount: number;
  config?: AmbassadorEligibilityConfig;
}): { eligibleForActivation: boolean; unmetRequirements: string[] } {
  const cfg = input.config || getAmbassadorEligibilityConfig();
  const unmet: string[] = [];
  if (cfg.requireCourseCompletion && input.completedCourseCount < cfg.minimumCompletedCourses) {
    unmet.push(
      `Complete at least ${cfg.minimumCompletedCourses} verified XPEDITION course(s) (planned Phase 7D-R prerequisite)`
    );
  }
  if (input.verifiedReferralCount < cfg.referralThreshold) {
    unmet.push(
      `Reach ${cfg.referralThreshold} verified learner referrals (currently ${input.verifiedReferralCount})`
    );
  }
  return { eligibleForActivation: unmet.length === 0, unmetRequirements: unmet };
}

export function getConfiguredReferralThreshold(): number {
  const raw = Number(process.env.AMBASSADOR_REFERRAL_THRESHOLD || '5');
  if (!Number.isFinite(raw) || raw < 1 || raw > 100) return 5;
  return Math.floor(raw);
}

/**
 * Strict server-side admin authorization check. Fails closed for all normal learners.
 */
export function isAuthorizedAdmin(
  userEmail: string | null | undefined,
  appMetadata?: Record<string, unknown> | null
): boolean {
  if (appMetadata && appMetadata.role === 'admin') {
    return true;
  }
  const configured = (process.env.ADMIN_EMAILS || process.env.XPEDITION_ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (configured.length === 0 || !userEmail) {
    return false;
  }
  return configured.includes(userEmail.trim().toLowerCase());
}

export function createAmbassadorApplication(input: {
  userId: string;
  fullName: string;
  collegeName: string;
  department: string;
  yearOfStudy: string;
  outreachChannel: AmbassadorApplication['outreachChannel'];
  outreachProofUrlOrSummary: string;
  motivation: string;
}): { ok: true; application: AmbassadorApplication } | { ok: false; error: string } {
  const fullName = input.fullName.trim();
  const collegeName = input.collegeName.trim();
  const department = input.department.trim();
  const proof = input.outreachProofUrlOrSummary.trim();
  const motivation = input.motivation.trim();

  if (fullName.length < 2) return { ok: false, error: 'Please enter your full name.' };
  if (collegeName.length < 3) return { ok: false, error: 'Please enter your college or university name.' };
  if (department.length < 2) return { ok: false, error: 'Please enter your department or stream.' };
  if (proof.length < 8) {
    return {
      ok: false,
      error: 'Please provide a LinkedIn link or a brief description of your campus outreach proof.',
    };
  }
  if (motivation.length < 15) {
    return { ok: false, error: 'Please share at least one sentence on how you plan to help students on campus.' };
  }

  const now = new Date().toISOString();
  const year = now.slice(0, 4);
  const hash = computeDeterministicHexHash(`${input.userId}:${collegeName}:${now}`).toUpperCase();
  const ambassadorId = `XP-AMB-${year}-${hash.slice(0, 6)}`;
  const referralCode = `XP${hash.slice(6, 12)}`;

  return {
    ok: true,
    application: {
      ambassadorId,
      userId: input.userId,
      fullName,
      collegeName,
      department,
      yearOfStudy: input.yearOfStudy.trim() || 'Undergraduate',
      outreachChannel: input.outreachChannel,
      outreachProofUrlOrSummary: proof,
      motivation,
      status: 'pending',
      referralCode,
      referralThreshold: getConfiguredReferralThreshold(),
      verifiedReferrals: [],
      createdAt: now,
      updatedAt: now,
    },
  };
}

/**
 * Record a referral with strict self-referral and duplicate-credit prevention.
 */
export function recordVerifiedReferral(
  app: AmbassadorApplication,
  referredUserId: string
): ReferralRecordResult {
  const cleanReferred = referredUserId.trim();
  if (!cleanReferred) {
    return {
      accepted: false,
      reason: 'Referred user identifier is required.',
      verifiedCount: app.verifiedReferrals.length,
      thresholdMet: app.verifiedReferrals.length >= app.referralThreshold,
    };
  }
  if (cleanReferred === app.userId) {
    return {
      accepted: false,
      reason: 'Self-referrals are not permitted.',
      verifiedCount: app.verifiedReferrals.length,
      thresholdMet: app.verifiedReferrals.length >= app.referralThreshold,
    };
  }
  if (app.verifiedReferrals.includes(cleanReferred)) {
    return {
      accepted: false,
      reason: 'Duplicate referral credit is not permitted for the same learner.',
      verifiedCount: app.verifiedReferrals.length,
      thresholdMet: app.verifiedReferrals.length >= app.referralThreshold,
    };
  }

  app.verifiedReferrals.push(cleanReferred);
  app.updatedAt = new Date().toISOString();

  return {
    accepted: true,
    verifiedCount: app.verifiedReferrals.length,
    thresholdMet: app.verifiedReferrals.length >= app.referralThreshold,
  };
}

export function getAmbassadorRecognitionTier(verifiedCount: number): {
  tier: string;
  nonCashPerks: string[];
} {
  if (verifiedCount >= 25) {
    return {
      tier: 'XPEDITION Campus Fellow',
      nonCashPerks: [
        'Digital Appointment Letter & Verified Fellow Badge in Knowledge Passport',
        'Featured Campus Impact Recognition',
        'Priority access to new AI courses and beta features',
      ],
    };
  }
  if (verifiedCount >= 10) {
    return {
      tier: 'Senior Campus Ambassador',
      nonCashPerks: [
        'Digital Appointment Letter & Senior Ambassador Badge in Knowledge Passport',
        'Campus Workshop Host Kit',
        'Early access to upcoming virtual laboratories',
      ],
    };
  }
  if (verifiedCount >= 5) {
    return {
      tier: 'Verified Campus Ambassador',
      nonCashPerks: [
        'Official Digital Appointment Letter',
        'Verified Ambassador Badge in Knowledge Passport',
        'Shareable Campus Referral QR Code',
      ],
    };
  }
  return {
    tier: 'Campus Applicant',
    nonCashPerks: [
      'Complete 5 verified peer sign-ups and admin approval to unlock your Digital Appointment Letter',
    ],
  };
}

export function reviewAmbassadorApplication(
  app: AmbassadorApplication,
  decision: 'approved' | 'rejected' | 'suspended' | 'under_review',
  reviewerEmail: string,
  reason?: string
): AmbassadorApplication {
  return {
    ...app,
    status: decision,
    reviewedBy: reviewerEmail,
    reviewedAt: new Date().toISOString(),
    rejectionReason: decision === 'rejected' || decision === 'suspended' ? reason?.trim() || 'Reviewed by admin' : undefined,
    updatedAt: new Date().toISOString(),
  };
}

// In-process store for preview/local server coordination
const ambGlobal = globalThis as unknown as {
  __xpeditionAmbassadorsByUser?: Map<string, AmbassadorApplication>;
  __xpeditionAdminAuditLog?: Array<{
    id: string;
    actorEmail: string;
    action: string;
    targetId: string;
    detail: string;
    createdAt: string;
  }>;
};

export function saveAmbassadorInMemory(app: AmbassadorApplication): void {
  if (!ambGlobal.__xpeditionAmbassadorsByUser) {
    ambGlobal.__xpeditionAmbassadorsByUser = new Map();
  }
  ambGlobal.__xpeditionAmbassadorsByUser.set(app.userId, app);
}

export function getAmbassadorByUserInMemory(userId: string): AmbassadorApplication | null {
  return ambGlobal.__xpeditionAmbassadorsByUser?.get(userId) || null;
}

export function listAllAmbassadorsInMemory(): AmbassadorApplication[] {
  return Array.from(ambGlobal.__xpeditionAmbassadorsByUser?.values() || []);
}

export function appendAdminAuditLog(entry: {
  actorEmail: string;
  action: string;
  targetId: string;
  detail: string;
}): void {
  if (!ambGlobal.__xpeditionAdminAuditLog) {
    ambGlobal.__xpeditionAdminAuditLog = [];
  }
  ambGlobal.__xpeditionAdminAuditLog.unshift({
    id: `AUD-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    ...entry,
    createdAt: new Date().toISOString(),
  });
}

export function listAdminAuditLogs() {
  return ambGlobal.__xpeditionAdminAuditLog || [];
}
