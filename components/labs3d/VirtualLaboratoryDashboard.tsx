'use client';

/**
 * XPEDITION Phase 7C — Dedicated Virtual Laboratory Dashboard
 *
 * Route: /laboratory (with /labs redirecting here)
 * Features:
 *   - Practical Learning Progress bar (cloud-synced via /api/labs/evidence + local cache)
 *   - Continue Experiment quick-resume cards (cross-device continuity)
 *   - Six modern university laboratory departments (Physics, Chemistry, Biology,
 *     Electronics, Engineering & Robotics, AI & Computer Science) — 100 experiments
 *   - Experiment search & difficulty filter
 *   - Interactive 6-System Engineering Digital Twins Control Room
 *   - Mirror-Glass design system + all 5 Appearance Themes
 */

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Search,
  FlaskConical,
  Cpu,
  ArrowRight,
  Download,
  AlertTriangle,
  Activity,
  Sparkles,
  Play,
  CheckCircle2,
  Cloud,
  CloudOff,
  BarChart3,
} from 'lucide-react';
import { LAB_DEPARTMENTS } from '@/lib/labs/instrumentRegistry';
import { getExperimentById, LAB_EXPERIMENTS } from '@/lib/labs/experimentCatalog';
import {
  DIGITAL_TWIN_SYSTEMS,
  simulateDigitalTwin,
  type DigitalTwinId,
  type TwinFaultId,
} from '@/lib/labs/digitalTwinEngine';
import { loadLabObservationsLocally } from '@/lib/labs/labOfflineAndArVr';
import { readQueuedProgressSyncs } from '@/lib/classroom/progressSyncQueue';
import type { LabDepartmentId, LabDifficulty } from '@/lib/labs/types';

export interface LabProgressSummaryRecord {
  experimentId: string;
  observationsCount: number;
  scorePct: number;
  completed: boolean;
  stepIndex: number;
  updatedAt: number;
  source: 'cloud' | 'local';
}

export const VirtualLaboratoryDashboard: React.FC = () => {
  const [search, setSearch] = useState('');
  const [selectedDept, setSelectedDept] = useState<LabDepartmentId | 'all'>('all');
  const [selectedDiff, setSelectedDiff] = useState<LabDifficulty | 'all'>('all');
  const [viewMode, setViewMode] = useState<'labs' | 'twins'>('labs');

  // Cloud + local merged practical learning progress
  const [progressMap, setProgressMap] = useState<Record<string, LabProgressSummaryRecord>>({});
  const [syncState, setSyncState] = useState<'loading' | 'cloud' | 'local'>('loading');
  const [pendingQueueCount, setPendingQueueCount] = useState(0);

  // Digital Twin interactive state
  const [activeTwinId, setActiveTwinId] = useState<DigitalTwinId>('twin_electrical_generator');
  const [twinFault, setTwinFault] = useState<TwinFaultId>('none');
  const [twinParams, setTwinParams] = useState<Record<string, number>>({});

  useEffect(() => {
    let active = true;
    const merged: Record<string, LabProgressSummaryRecord> = {};

    // 1. Read any local cached observations first for instant offline rendering
    for (const exp of LAB_EXPERIMENTS) {
      const localObs = loadLabObservationsLocally(exp.id);
      if (localObs.length > 0) {
        const latestTs = Date.parse(localObs[localObs.length - 1]?.recordedAt || '') || Date.now();
        merged[exp.id] = {
          experimentId: exp.id,
          observationsCount: localObs.length,
          scorePct: 0,
          completed: false,
          stepIndex: Math.min(exp.procedure.length - 1, localObs.length),
          updatedAt: latestTs,
          source: 'local',
        };
      }
    }
    if (active) {
      setProgressMap({ ...merged });
      setPendingQueueCount(readQueuedProgressSyncs().length);
    }

    // 2. Hydrate authoritative cloud progress from hosted Supabase via /api/labs/evidence
    fetch('/api/labs/evidence', { credentials: 'same-origin', cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        if (data?.ok && Array.isArray(data.records)) {
          for (const rec of data.records) {
            const existing = merged[rec.experimentId];
            if (!existing || rec.updatedAt >= existing.updatedAt || rec.completed) {
              merged[rec.experimentId] = {
                experimentId: rec.experimentId,
                observationsCount: Math.max(
                  Number(rec.observationsCount) || 0,
                  existing?.observationsCount || 0
                ),
                scorePct: Number(rec.scorePct) || 0,
                completed: Boolean(rec.completed),
                stepIndex: Number(rec.stepIndex) || 0,
                updatedAt: Number(rec.updatedAt) || Date.now(),
                source: 'cloud',
              };
            }
          }
          setProgressMap({ ...merged });
          setSyncState(data.persistedToCloud === false ? 'local' : 'cloud');
        } else {
          setSyncState('local');
        }
      })
      .catch(() => {
        if (active) setSyncState('local');
      });

    return () => {
      active = false;
    };
  }, []);

  const practicalStats = useMemo(() => {
    const entries = Object.values(progressMap);
    const completed = entries.filter((e) => e.completed).length;
    const inProgress = entries.filter((e) => !e.completed && e.observationsCount > 0).length;
    const totalObs = entries.reduce((sum, e) => sum + e.observationsCount, 0);
    const scored = entries.filter((e) => e.scorePct > 0);
    const avgScore =
      scored.length > 0
        ? Math.round(scored.reduce((sum, e) => sum + e.scorePct, 0) / scored.length)
        : 0;
    const recentExperiments = entries
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 3)
      .map((rec) => ({ rec, exp: getExperimentById(rec.experimentId) }))
      .filter((x) => Boolean(x.exp));
    return {
      completed,
      inProgress,
      totalObs,
      avgScore,
      completionPct: Math.round((completed / Math.max(1, LAB_EXPERIMENTS.length)) * 100),
      recentExperiments,
    };
  }, [progressMap]);

  const activeTwinDef = useMemo(
    () => DIGITAL_TWIN_SYSTEMS.find((t) => t.id === activeTwinId) || DIGITAL_TWIN_SYSTEMS[0],
    [activeTwinId]
  );

  const twinTelemetry = useMemo(
    () => simulateDigitalTwin(activeTwinId, twinParams, twinFault),
    [activeTwinId, twinParams, twinFault]
  );

  const filteredExperiments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return LAB_EXPERIMENTS.filter((exp) => {
      if (selectedDept !== 'all' && exp.department !== selectedDept) return false;
      if (selectedDiff !== 'all' && exp.difficulty !== selectedDiff) return false;
      if (q) {
        const hay = `${exp.title} ${exp.scientificConcept} ${exp.department} ${exp.aim}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [search, selectedDept, selectedDiff]);

  return (
    <div className="space-y-5" data-testid="virtual-laboratory-dashboard">
      {/* Header Banner */}
      <section className="xp-glass-elevated rounded-3xl p-4 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-600/15 text-[#14543D] text-[11px] font-extrabold">
            <FlaskConical className="w-3.5 h-3.5" />
            <span>XPEDITION 3D Virtual Laboratory</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
            Virtual Laboratories &amp; Engineering Digital Twins
          </h1>
          <p className="text-xs sm:text-sm opacity-80 max-w-2xl">
            100 interactive, equation-driven 3D experiments across 6 university research departments plus 6 simulated engineering digital twins.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('labs')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              viewMode === 'labs' ? 'bg-[#14543D] text-white' : 'bg-black/5 hover:bg-black/10'
            }`}
          >
            <FlaskConical className="w-4 h-4" />
            100 3D Labs
          </button>
          <button
            type="button"
            data-testid="open-digital-twins-tab"
            onClick={() => setViewMode('twins')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              viewMode === 'twins' ? 'bg-[#14543D] text-white' : 'bg-black/5 hover:bg-black/10'
            }`}
          >
            <Cpu className="w-4 h-4" />
            6 Digital Twins
          </button>
        </div>
      </section>

      {/* Practical Learning Progress & Continue Experiment */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Practical Learning Progress Card */}
        <div
          data-testid="practical-learning-progress"
          className="lg:col-span-5 xp-glass rounded-2xl p-4 flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#14543D]" />
              <h2 className="text-sm font-extrabold">Practical Learning Progress</h2>
            </div>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                syncState === 'cloud'
                  ? 'bg-emerald-500/15 text-emerald-700'
                  : 'bg-amber-500/15 text-amber-700'
              }`}
            >
              {syncState === 'cloud' ? (
                <>
                  <Cloud className="w-3 h-3" /> Cloud Synced
                </>
              ) : (
                <>
                  <CloudOff className="w-3 h-3" />{' '}
                  {pendingQueueCount > 0 ? `${pendingQueueCount} Queued` : 'Local Mode'}
                </>
              )}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-black/5 p-2.5">
              <div className="text-base font-extrabold text-[#14543D]">
                {practicalStats.completed}
              </div>
              <div className="text-[10px] font-semibold opacity-75">Completed</div>
            </div>
            <div className="rounded-xl bg-black/5 p-2.5">
              <div className="text-base font-extrabold">{practicalStats.inProgress}</div>
              <div className="text-[10px] font-semibold opacity-75">In Progress</div>
            </div>
            <div className="rounded-xl bg-black/5 p-2.5">
              <div className="text-base font-extrabold">{practicalStats.totalObs}</div>
              <div className="text-[10px] font-semibold opacity-75">Observations</div>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-semibold">
              <span>Laboratory Mastery ({practicalStats.completed}/100)</span>
              <span>
                {practicalStats.avgScore > 0
                  ? `Avg Practical Score: ${practicalStats.avgScore}%`
                  : `${practicalStats.completionPct}%`}
              </span>
            </div>
            <div className="h-2 rounded-full bg-black/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#14543D] transition-all duration-300"
                style={{ width: `${Math.max(practicalStats.completed > 0 ? 4 : 0, practicalStats.completionPct)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Continue Experiment Card */}
        <div
          data-testid="continue-experiment-section"
          className="lg:col-span-7 xp-glass rounded-2xl p-4 flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Play className="w-4 h-4 text-[#14543D]" />
              <h2 className="text-sm font-extrabold">Continue Experiment</h2>
            </div>
            <span className="text-[11px] opacity-70">Cross-device synchronized checkpoints</span>
          </div>

          {practicalStats.recentExperiments.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {practicalStats.recentExperiments.map(({ rec, exp }) => {
                if (!exp) return null;
                return (
                  <Link
                    key={exp.id}
                    href={`/laboratory/${exp.id}`}
                    className="rounded-xl border border-slate-200/70 bg-white/75 hover:bg-white p-2.5 flex flex-col justify-between gap-2 transition-colors"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1 text-[10px] font-bold">
                        <span className="text-[#14543D] uppercase">{exp.department}</span>
                        {rec.completed ? (
                          <span className="inline-flex items-center gap-0.5 text-emerald-700">
                            <CheckCircle2 className="w-3 h-3" /> {rec.scorePct}%
                          </span>
                        ) : (
                          <span className="opacity-70">{rec.observationsCount} obs</span>
                        )}
                      </div>
                      <div className="text-xs font-extrabold line-clamp-2 mt-0.5 text-[#142033]">
                        {exp.title}
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#14543D]">
                      Resume Lab <ArrowRight className="w-3 h-3" />
                    </span>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl bg-black/5 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold">Ready to run your first 3D experiment?</div>
                <p className="text-[11px] opacity-75 mt-0.5">
                  Start with Simple Pendulum &amp; Gravity or Acid-Base Titration — your observations and practical score sync automatically across laptop and mobile.
                </p>
              </div>
              <Link
                href={`/laboratory/${LAB_EXPERIMENTS[0].id}`}
                className="px-3.5 py-2 rounded-xl bg-[#14543D] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
              >
                Start First Lab <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}
        </div>
      </section>

      {viewMode === 'labs' ? (
        <>
          {/* 6 Department Cards */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {LAB_DEPARTMENTS.map((dept) => {
              const active = selectedDept === dept.id;
              return (
                <button
                  key={dept.id}
                  type="button"
                  onClick={() => setSelectedDept(active ? 'all' : dept.id)}
                  className={`text-left xp-glass rounded-2xl p-4 transition-all cursor-pointer border-2 ${
                    active ? 'border-[#14543D] shadow-md' : 'border-transparent hover:border-slate-300/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span
                      className="inline-flex items-center gap-1.5 text-xs font-extrabold px-2.5 py-0.5 rounded-full text-white"
                      style={{ backgroundColor: dept.accentHex }}
                    >
                      {dept.shortName}
                    </span>
                    <span className="text-xs font-bold opacity-75">
                      {dept.experimentCount} Experiments
                    </span>
                  </div>
                  <h2 className="text-sm font-extrabold">{dept.name}</h2>
                  <p className="text-xs opacity-75 mt-0.5 line-clamp-2">{dept.description}</p>
                </button>
              );
            })}
          </section>

          {/* Search & Filters */}
          <section className="xp-glass rounded-2xl p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search 100 experiments (e.g. Pendulum, Titration, Ohm, PID, Backpropagation)…"
                className="w-full rounded-xl border border-slate-300/70 bg-white/85 text-slate-900 pl-9 pr-3 py-2 text-xs"
              />
            </div>
            <select
              aria-label="Filter by Difficulty"
              value={selectedDiff}
              onChange={(e) => setSelectedDiff(e.target.value as LabDifficulty | 'all')}
              className="rounded-xl border border-slate-300/70 bg-white/85 text-slate-900 px-3 py-2 text-xs font-semibold"
            >
              <option value="all">All Difficulties</option>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
            {selectedDept !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedDept('all')}
                className="px-3 py-2 rounded-xl bg-black/5 text-xs font-bold cursor-pointer"
              >
                Show All 6 Depts
              </button>
            )}
          </section>

          {/* Experiment Grid */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredExperiments.map((exp) => {
              const dept = LAB_DEPARTMENTS.find((d) => d.id === exp.department)!;
              const rec = progressMap[exp.id];
              return (
                <Link
                  key={exp.id}
                  href={`/laboratory/${exp.id}`}
                  className="xp-glass rounded-2xl p-4 flex flex-col justify-between gap-3 hover:shadow-md transition-shadow"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wide">
                      <span style={{ color: dept.accentHex }}>
                        #{exp.catalogNumber} · {dept.shortName}
                      </span>
                      {rec?.completed ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700">
                          <CheckCircle2 className="w-3 h-3" />
                          Verified {rec.scorePct}%
                        </span>
                      ) : rec && rec.observationsCount > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700">
                          In Progress ({rec.observationsCount} obs)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/5">
                          <Download className="w-3 h-3" />
                          Available to Download
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-extrabold">{exp.title}</h3>
                    <p className="text-xs opacity-75 line-clamp-2">{exp.aim}</p>
                    <div className="text-[11px] font-mono opacity-80 truncate">
                      {exp.scientificEquations[0]}
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-xs font-bold text-[#14543D] pt-1 border-t border-slate-200/60">
                    <span className="capitalize opacity-75">{exp.difficulty}</span>
                    <span className="inline-flex items-center gap-1">
                      {rec ? 'Continue 3D Lab' : 'Enter 3D Lab'} <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </section>
        </>
      ) : (
        /* 6-System Engineering Digital Twins Control Room */
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4" data-testid="digital-twins-panel">
          <div className="lg:col-span-4 space-y-2">
            {DIGITAL_TWIN_SYSTEMS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setActiveTwinId(t.id);
                  setTwinParams({});
                  setTwinFault('none');
                }}
                className={`w-full text-left xp-glass rounded-2xl p-3.5 border-2 cursor-pointer ${
                  activeTwinId === t.id ? 'border-[#14543D]' : 'border-transparent'
                }`}
              >
                <div className="text-xs font-extrabold">{t.title}</div>
                <p className="text-[11px] opacity-75 mt-0.5">{t.description}</p>
              </button>
            ))}
          </div>

          <div className="lg:col-span-8 xp-glass rounded-3xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold">{activeTwinDef.title}</h2>
                <p className="text-xs opacity-75">{activeTwinDef.simulationDisclosure}</p>
              </div>
              <span
                className={`px-3 py-1 rounded-full text-xs font-extrabold uppercase ${
                  twinTelemetry.operatingState === 'optimal'
                    ? 'bg-emerald-500/15 text-emerald-700'
                    : twinTelemetry.operatingState === 'degraded'
                      ? 'bg-amber-500/15 text-amber-700'
                      : 'bg-rose-500/15 text-rose-700'
                }`}
              >
                {twinTelemetry.operatingState.replace('_', ' ')} · Health {twinTelemetry.healthScorePct}%
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <div className="rounded-2xl border border-slate-200/70 p-3">
                <div className="text-[11px] opacity-70">{twinTelemetry.primaryOutputLabel}</div>
                <div className="text-lg font-extrabold font-mono text-[#14543D]">
                  {twinTelemetry.primaryOutputValue} {twinTelemetry.primaryOutputUnit}
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200/70 p-3">
                <div className="text-[11px] opacity-70">System Efficiency</div>
                <div className="text-lg font-extrabold font-mono">{twinTelemetry.efficiencyPct}%</div>
              </div>
              <div className="rounded-2xl border border-slate-200/70 p-3">
                <div className="text-[11px] opacity-70">Telemetry Mode</div>
                <div className="text-xs font-bold mt-1 flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-[#14543D]" /> Simulated Model
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-2.5">
                {activeTwinDef.parameters.map((pm) => (
                  <label key={pm.key} className="block text-xs space-y-1">
                    <div className="flex justify-between font-bold">
                      <span>{pm.label}</span>
                      <span className="font-mono text-[#14543D]">
                        {twinParams[pm.key] ?? pm.defaultValue} {pm.unit}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={pm.min}
                      max={pm.max}
                      step={pm.step}
                      value={twinParams[pm.key] ?? pm.defaultValue}
                      onChange={(e) =>
                        setTwinParams((prev) => ({ ...prev, [pm.key]: Number(e.target.value) }))
                      }
                      className="w-full accent-[#14543D]"
                    />
                  </label>
                ))}
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                  Fault Simulation &amp; Diagnostics
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activeTwinDef.supportedFaults.map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setTwinFault(f)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold capitalize cursor-pointer ${
                        twinFault === f ? 'bg-rose-600 text-white' : 'bg-black/5 hover:bg-black/10'
                      }`}
                    >
                      {f.replace(/_/g, ' ')}
                    </button>
                  ))}
                </div>
                <div className="rounded-xl bg-black/5 p-2.5 text-xs space-y-1">
                  {twinTelemetry.diagnostics.map((d, i) => (
                    <div key={i}>{d}</div>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-[#14543D]" /> Live Virtual Sensors
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {twinTelemetry.sensors.map((s) => (
                  <div key={s.sensorId} className="rounded-xl border border-slate-200/70 p-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="opacity-75">{s.label}</span>
                      <span
                        className={`text-[10px] font-bold uppercase ${
                          s.status === 'critical'
                            ? 'text-rose-600'
                            : s.status === 'warning'
                              ? 'text-amber-600'
                              : 'text-emerald-600'
                        }`}
                      >
                        {s.status}
                      </span>
                    </div>
                    <div className="text-base font-extrabold font-mono mt-0.5">
                      {s.value} {s.unit}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
