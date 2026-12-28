'use client';

/**
 * XPEDITION Phase 7C.12 — Virtual Laboratories & Engineering Digital Twins Dashboard
 *
 * Route: /labs
 * Features:
 *   - Six modern university laboratory department cards (100 experiments total)
 *   - Search, department filter, difficulty filter, and offline-ready badges
 *   - Interactive 6-System Engineering Digital Twins Control Room (with fault injection
 *     & live simulated telemetry)
 *   - Preserves Mirror-Glass design system and all 5 Appearance Themes
 */

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Search,
  FlaskConical,
  Cpu,
  ArrowRight,
  WifiOff,
  AlertTriangle,
  Activity,
  Sparkles,
} from 'lucide-react';
import { LAB_DEPARTMENTS } from '@/lib/labs/instrumentRegistry';
import { LAB_EXPERIMENTS } from '@/lib/labs/experimentCatalog';
import {
  DIGITAL_TWIN_SYSTEMS,
  simulateDigitalTwin,
  type DigitalTwinId,
  type TwinFaultId,
} from '@/lib/labs/digitalTwinEngine';
import type { LabDepartmentId, LabDifficulty } from '@/lib/labs/types';

export default function VirtualLabsDashboardPage() {
  const [search, setSearch] = useState('');
  const [selectedDept, setSelectedDept] = useState<LabDepartmentId | 'all'>('all');
  const [selectedDiff, setSelectedDiff] = useState<LabDifficulty | 'all'>('all');
  const [viewMode, setViewMode] = useState<'labs' | 'twins'>('labs');

  // Digital Twin interactive state
  const [activeTwinId, setActiveTwinId] = useState<DigitalTwinId>('twin_electrical_generator');
  const [twinFault, setTwinFault] = useState<TwinFaultId>('none');
  const [twinParams, setTwinParams] = useState<Record<string, number>>({});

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
    <div className="min-h-[100dvh] max-w-[1440px] mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5">
      {/* Header Banner */}
      <section className="xp-glass-elevated rounded-3xl p-4 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-600/15 text-[#14543D] text-[11px] font-extrabold">
            <FlaskConical className="w-3.5 h-3.5" />
            <span>XPEDITION 3D Virtual Laboratories</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
            Realistic 3D Scientific Labs &amp; Engineering Digital Twins
          </h1>
          <p className="text-xs sm:text-sm opacity-80 max-w-2xl">
            100 deterministic, equation-driven virtual experiments across 6 university research departments plus 6 interactive simulated engineering digital twins.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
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
              return (
                <Link
                  key={exp.id}
                  href={`/labs/${exp.id}`}
                  className="xp-glass rounded-2xl p-4 flex flex-col justify-between gap-3 hover:shadow-md transition-shadow"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wide">
                      <span style={{ color: dept.accentHex }}>
                        #{exp.catalogNumber} · {dept.shortName}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/5">
                        <WifiOff className="w-3 h-3" />
                        Offline Ready
                      </span>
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
                      Enter 3D Lab <ArrowRight className="w-3.5 h-3.5" />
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

            {/* Primary Output & Efficiency */}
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

            {/* Controls & Fault Injection */}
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

            {/* Virtual Sensor Telemetry */}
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
}
