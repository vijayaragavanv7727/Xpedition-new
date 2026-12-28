'use client';

/**
 * XPEDITION Phase 7A + 7B — User-Facing Learning Intelligence Hub Modal
 *
 * Connects the approved XIRA workspace directly to POST /api/xira/intelligence:
 *   - Student Knowledge Digital Twin & Explainable AI (XAI)
 *   - Deterministic Neuro-Symbolic Math / Physics / Chemistry / Unit Verifier
 *   - FSRS-4.5 Spaced Repetition Review Queue
 *   - 10-Track Curriculum Intelligence & 6 Knowledge-to-Reality Gates
 *
 * Preserves Mirror-Glass design system and all 5 Appearance Themes.
 */

import React, { useEffect, useState } from 'react';
import {
  X,
  Brain,
  Calculator,
  CalendarClock,
  Compass,
  CheckCircle2,
  Lock,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import { getStoreData } from '@/lib/store';

interface XiraLearningIntelligenceModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type IntelTab = 'twin' | 'verifier' | 'fsrs' | 'curriculum';

export const XiraLearningIntelligenceModal: React.FC<XiraLearningIntelligenceModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [tab, setTab] = useState<IntelTab>('twin');
  const [loading, setLoading] = useState(false);
  const [twinData, setTwinData] = useState<any>(null);
  const [tracksData, setTracksData] = useState<any[]>([]);
  const [k2rData, setK2rData] = useState<any[]>([]);
  const [verifyInput, setVerifyInput] = useState('Balance Fe + O2 -> Fe2O3');
  const [verifyResult, setVerifyResult] = useState<any>(null);
  const [fsrsResult, setFsrsResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const callIntelligence = async (payload: Record<string, unknown>) => {
    setError(null);
    const res = await fetch('/api/xira/intelligence', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || 'Request failed');
    }
    return data;
  };

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    const loadOverview = async () => {
      setLoading(true);
      try {
        const store = getStoreData() as unknown as Record<string, any>;
        const rawMastery: Record<string, number> =
          (store?.mastery && typeof store.mastery === 'object' ? store.mastery : null) ||
          (store?.conceptMastery && typeof store.conceptMastery === 'object' ? store.conceptMastery : {}) ||
          {};
        const masteryRecords = Object.entries(rawMastery).map(([slug, val]) => {
          const numVal = typeof val === 'number' ? val : 0;
          return {
            userId: 'current',
            conceptSlug: slug,
            pMastery: Math.max(0.01, Math.min(0.99, numVal > 1 ? numVal / 100 : numVal)),
            evidenceConfidence: numVal > 0 ? 0.65 : 0,
            state: numVal >= 85 ? 'mastered' : numVal > 0 ? 'developing' : 'not_started',
            verifiedAttempts: numVal > 0 ? 3 : 0,
            uniqueCorrectQuestionIds: [],
            weakEngagementCount: 0,
            lastEvidenceAt: null,
            updatedAt: new Date().toISOString(),
          };
        });
        const goalLabel = typeof store?.goal === 'string'
          ? store.goal
          : typeof store?.learningGoal === 'string'
            ? store.learningGoal
            : null;

        const [twinRes, currRes, k2rRes] = await Promise.all([
          callIntelligence({
            action: 'digital_twin',
            learningGoals: goalLabel ? [goalLabel] : [],
            masteryRecords,
          }),
          callIntelligence({ action: 'curriculum_tracks' }),
          callIntelligence({
            action: 'knowledge_to_reality',
            masteryRecords,
            completedConceptSlugs: Object.keys(rawMastery),
            verifiedPracticalExperimentIds: [],
          }),
        ]);

        if (!active) return;
        setTwinData(twinRes.digitalTwin);
        setTracksData(currRes.tracks || []);
        setK2rData(k2rRes.evaluations || []);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load intelligence overview.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadOverview();
    return () => {
      active = false;
    };
  }, [isOpen]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyInput.trim()) return;
    setLoading(true);
    try {
      const data = await callIntelligence({ action: 'verify_math_science', query: verifyInput.trim() });
      setVerifyResult(data.result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleFsrsRate = async (rating: 1 | 2 | 3 | 4) => {
    setLoading(true);
    try {
      const data = await callIntelligence({
        action: 'fsrs_review',
        conceptSlug: 'neural_network_basics',
        title: 'Neural Networks & Backpropagation',
        card: fsrsResult?.card,
        rating,
      });
      setFsrsResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'FSRS scheduling failed.');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="XIRA Learning Intelligence Hub"
      data-testid="phase7ab-intelligence-modal"
      className="fixed inset-0 z-[95] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="xp-glass-elevated rounded-3xl w-full max-w-3xl max-h-[88dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-slate-200/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[#14543D] text-white flex items-center justify-center shrink-0">
              <Brain className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold truncate">
                XIRA Learning Intelligence
              </h2>
              <p className="text-[11px] opacity-75 truncate">
                Digital Twin · Explainable AI · Neuro-Symbolic Verifier · FSRS-4.5
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Learning Intelligence"
            className="p-2 rounded-xl hover:bg-black/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1.5 px-4 py-2.5 border-b border-slate-200/60 overflow-x-auto">
          {(
            [
              ['twin', 'Digital Twin & XAI', Sparkles],
              ['verifier', 'Math/Sci Verifier', Calculator],
              ['fsrs', 'FSRS-4.5 Review', CalendarClock],
              ['curriculum', 'Curriculum & K2R', Compass],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                tab === id
                  ? 'bg-[#14543D] text-white'
                  : 'bg-black/5 hover:bg-black/10'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs sm:text-sm">
          {error && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 text-xs font-medium">
              {error}
            </div>
          )}

          {tab === 'twin' && (
            <div className="space-y-3">
              {loading && !twinData && <p className="opacity-70">Loading estimated knowledge model…</p>}
              {twinData && (
                <>
                  <div className="rounded-2xl bg-emerald-500/10 border border-emerald-600/20 p-3 text-xs leading-relaxed">
                    <strong>Transparency Disclosure:</strong> {twinData.modelDisclosure}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="rounded-2xl border border-slate-200/70 p-3">
                      <div className="text-[11px] opacity-70">Verified Mastery</div>
                      <div className="text-lg font-extrabold">
                        {twinData.analytics?.overallVerifiedMasteryPct != null
                          ? `${twinData.analytics.overallVerifiedMasteryPct}%`
                          : 'Not started'}
                      </div>
                    </div>
                    <div className="rounded-2xl border border-slate-200/70 p-3">
                      <div className="text-[11px] opacity-70">Tracked Concepts</div>
                      <div className="text-lg font-extrabold">{twinData.topicMastery?.length ?? 0}</div>
                    </div>
                    <div className="rounded-2xl border border-slate-200/70 p-3">
                      <div className="text-[11px] opacity-70">Due Revisions</div>
                      <div className="text-lg font-extrabold">{twinData.analytics?.dueRevisionCount ?? 0}</div>
                    </div>
                    <div className="rounded-2xl border border-slate-200/70 p-3">
                      <div className="text-[11px] opacity-70">Active Misconceptions</div>
                      <div className="text-lg font-extrabold">{twinData.analytics?.activeMisconceptionCount ?? 0}</div>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider opacity-75">
                      Explainable Recommendations (Evidence-Backed)
                    </h3>
                    {(twinData.explainableRecommendations || []).map((rec: any) => (
                      <div key={rec.id} className="rounded-2xl border border-slate-200/70 p-3 space-y-1">
                        <div className="font-bold flex items-center justify-between gap-2">
                          <span>{rec.title}</span>
                          <span className="text-[10px] uppercase px-2 py-0.5 rounded-full bg-emerald-600/15 text-emerald-700 font-bold">
                            {rec.priority}
                          </span>
                        </div>
                        <p className="text-xs opacity-85">{rec.whyRecommended}</p>
                        <ul className="text-[11px] opacity-70 list-disc pl-4">
                          {(rec.contributingEvidence || []).map((ev: string, i: number) => (
                            <li key={i}>{ev}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {tab === 'verifier' && (
            <div className="space-y-3">
              <p className="text-xs opacity-80">
                Runs XPEDITION&apos;s deterministic zero-eval Neuro-Symbolic engine (algebra, calculus, matrices, stats, physics, stoichiometry, units).
              </p>
              <form onSubmit={handleVerify} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={verifyInput}
                  onChange={(e) => setVerifyInput(e.target.value)}
                  placeholder="e.g. solve 3x + 5 = 20, Balance Fe + O2 -> Fe2O3, Convert 100 km/h to m/s"
                  className="flex-1 rounded-xl border border-slate-300/80 bg-white/80 text-slate-900 px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="px-4 py-2 rounded-xl bg-[#14543D] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  Verify Deterministically
                </button>
              </form>
              <div className="flex flex-wrap gap-1.5">
                {['Balance Fe + O2 -> Fe2O3', 'solve x^2 - 5x + 6 = 0', 'Convert 100 km/h to m/s', 'C(10, 3)'].map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => setVerifyInput(ex)}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-black/5 hover:bg-black/10 cursor-pointer"
                  >
                    {ex}
                  </button>
                ))}
              </div>
              {verifyResult && (
                <div className="rounded-2xl border border-emerald-600/30 bg-emerald-500/5 p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-emerald-700 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      {verifyResult.verified ? 'Verified Deterministic Result' : 'Not Deterministically Verifiable'}
                    </span>
                    <span className="text-[10px] uppercase opacity-70">{verifyResult.domain}</span>
                  </div>
                  <div className="font-mono text-sm font-bold">{verifyResult.resultText}</div>
                  {Array.isArray(verifyResult.steps) && verifyResult.steps.length > 0 && (
                    <ol className="text-xs space-y-1 list-decimal pl-4 opacity-85">
                      {verifyResult.steps.map((s: any) => (
                        <li key={s.stepNumber}>
                          <strong>{s.label}:</strong> <code>{s.expression}</code> — {s.explanation}
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              )}
            </div>
          )}

          {tab === 'fsrs' && (
            <div className="space-y-3">
              <p className="text-xs opacity-80">
                Test XPEDITION&apos;s deterministic FSRS-4.5 spaced-repetition scheduler (power-law forgetting curve &amp; 4-point rating scale):
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(
                  [
                    [1, '1 · Again', 'bg-rose-600 text-white'],
                    [2, '2 · Hard', 'bg-amber-500 text-slate-950'],
                    [3, '3 · Good', 'bg-[#14543D] text-white'],
                    [4, '4 · Easy', 'bg-sky-600 text-white'],
                  ] as const
                ).map(([rating, label, cls]) => (
                  <button
                    key={rating}
                    type="button"
                    disabled={loading}
                    onClick={() => handleFsrsRate(rating)}
                    className={`py-2 px-3 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50 ${cls}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {fsrsResult?.card && (
                <div className="rounded-2xl border border-slate-200/70 p-3.5 space-y-1 text-xs">
                  <div className="font-bold">Next Review Scheduled in {fsrsResult.card.scheduledDays} day(s)</div>
                  <div>Stability: <strong>{fsrsResult.card.stability} days</strong> · Difficulty: <strong>{fsrsResult.card.difficulty}/10</strong> · Reps: <strong>{fsrsResult.card.reps}</strong></div>
                  <div className="opacity-75">Next Review UTC: {fsrsResult.card.nextReviewAt}</div>
                </div>
              )}
            </div>
          )}

          {tab === 'curriculum' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wider opacity-75 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5" /> Curriculum Tracks ({tracksData.length})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {tracksData.map((t: any) => (
                    <div key={t.id} className="rounded-xl border border-slate-200/70 p-2.5">
                      <div className="font-bold text-xs">{t.name}</div>
                      <div className="text-[11px] opacity-70">{t.level} · {t.subjectArea}</div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wider opacity-75">
                  Knowledge-to-Reality Progression Gates (Phase 7F Ready)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {k2rData.map((ev: any) => (
                    <div key={ev.mapping.id} className="rounded-xl border border-slate-200/70 p-2.5 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-xs">
                          {ev.mapping.academicConcept} → {ev.mapping.worldApplicationTitle}
                        </span>
                        {ev.worldApplicationEligible ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        ) : (
                          <Lock className="w-3.5 h-3.5 opacity-60 shrink-0" />
                        )}
                      </div>
                      <p className="text-[11px] opacity-75">
                        {ev.worldApplicationEligible
                          ? 'Verified mastery & practical lab complete.'
                          : ev.blockingReasons?.[0]}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
