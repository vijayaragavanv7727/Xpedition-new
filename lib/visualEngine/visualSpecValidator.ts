/**
 * XPEDITION Phase 1 — Visual Specification Validator & Safe Fallback
 *
 * Validates structural and mathematical invariants of AI-generated visual specs,
 * rejects raw HTML/JS/event-handler payloads, and constructs clean educational
 * fallback specs when an unsupported or malformed spec arrives.
 */

import type {
  ComparisonSpecData,
  DataStructureSpecData,
  DecisionTreeSpecData,
  FlowchartSpecData,
  HierarchySpecData,
  InteractiveChartSpecData,
  InteractiveChartType,
  LabeledComponentSpecData,
  LayeredArchitectureSpecData,
  MathFunctionFamily,
  MathGraphSpecData,
  NetworkDiagramSpecData,
  Procedural3DScenePreset,
  Procedural3DSpecData,
  ProcessDiagramSpecData,
  ProgrammaticVisualKind,
  ProgrammaticVisualSpec,
  ScientificSimulationPreset,
  ScientificSimulationSpecData,
  StepTransformationSpecData,
  TimelineSpecData,
  VisualAnimationStage,
  VisualInteractionControl,
  VisualNumericParameter,
  VisualOverlayPin,
  VisualSourceAttribution,
} from './types';

/** Phase 1 core 12 SVG visual kinds (preserved for strict backward compatibility). */
export const SUPPORTED_VISUAL_KINDS: ReadonlySet<ProgrammaticVisualKind> = new Set([
  'flowchart',
  'process_diagram',
  'hierarchy',
  'timeline',
  'comparison',
  'math_graph',
  'network_diagram',
  'decision_tree',
  'data_structure',
  'layered_architecture',
  'labeled_component',
  'step_transformation',
]);

/** Phase 2D complete 15 visual kinds (12 core SVG + interactive_chart + scientific_simulation + procedural_3d). */
export const SUPPORTED_VISUAL_KINDS_V2: ReadonlySet<ProgrammaticVisualKind> = new Set([
  ...SUPPORTED_VISUAL_KINDS,
  'interactive_chart',
  'scientific_simulation',
  'procedural_3d',
]);

export const ALLOWED_MATH_FAMILIES: ReadonlySet<MathFunctionFamily> = new Set([
  'linear',
  'quadratic',
  'polynomial',
  'trigonometric',
  'exponential',
  'logarithmic',
  'derivative',
  'gradient_descent',
  'activation',
]);

export const ALLOWED_CHART_TYPES: ReadonlySet<InteractiveChartType> = new Set([
  'bar',
  'line',
  'scatter_regression',
  'probability_normal',
  'probability_binomial',
  'probability_poisson',
  'confusion_matrix',
]);

export const ALLOWED_SIMULATION_PRESETS: ReadonlySet<ScientificSimulationPreset> = new Set([
  'cs_sorting',
  'cs_binary_search',
  'cs_stack_queue',
  'cs_graph_traversal',
  'cs_neural_forward',
  'cs_gradient_descent',
  'physics_projectile',
  'physics_newtons_laws',
  'physics_kinematics',
  'physics_wave_interference',
  'physics_pendulum',
  'physics_circuit_ohm',
  'physics_em_induction',
  'chem_atomic_bohr',
  'chem_molecular_bonding',
  'bio_cell_structure',
  'bio_dna_replication',
  'bio_photosynthesis',
  'bio_blood_circulation',
  'eng_gear_torque',
  'eng_electrical_power',
]);

export const ALLOWED_3D_SCENE_PRESETS: ReadonlySet<Procedural3DScenePreset> = new Set([
  'water_molecule',
  'co2_molecule',
  'methane_molecule',
  'atom_bohr_3d',
  'dna_double_helix',
  'solar_system_orbits',
  'gear_mechanism',
  'plant_cell_3d',
]);

const UNSAFE_MARKUP_RE =
  /<\s*script\b|javascript:|on[a-z]+\s*=|<\s*iframe\b|<\s*object\b|<\s*embed\b|\beval\s*\(|\bnew\s+Function\b|gl_FragColor|void\s+main\s*\(/i;

function hasUnsafeString(value: unknown, depth = 0): boolean {
  if (depth > 8 || value == null) return false;
  if (typeof value === 'string') return UNSAFE_MARKUP_RE.test(value);
  if (Array.isArray(value)) return value.some((item) => hasUnsafeString(item, depth + 1));
  if (typeof value === 'object') {
    return Object.values(value as Record<string, unknown>).some((v) => hasUnsafeString(v, depth + 1));
  }
  return false;
}

export interface VisualValidationResult {
  valid: boolean;
  errors: string[];
  sanitized?: ProgrammaticVisualSpec;
}

function cleanStr(val: unknown, maxLen: number, fallback = ''): string {
  const s = String(val ?? '')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return (s || fallback).slice(0, maxLen);
}

function isSafeExternalHttpsUrl(raw: unknown): boolean {
  if (typeof raw !== 'string' || !raw.trim()) return false;
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== 'https:') return false;
    const h = u.hostname.toLowerCase();
    if (h === 'localhost' || h === '127.0.0.1' || h.startsWith('10.') || h.startsWith('192.168.') || h.startsWith('169.254.')) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function sanitizeV2Envelope(obj: Record<string, unknown>, errors: string[], depth: number): Partial<ProgrammaticVisualSpec> {
  const extra: Partial<ProgrammaticVisualSpec> = {};
  if (obj.specVersion === '2.0' || obj.specVersion === '1.0') {
    extra.specVersion = obj.specVersion;
  }
  if (obj.conceptIdentity && typeof obj.conceptIdentity === 'object') {
    const ci = obj.conceptIdentity as Record<string, unknown>;
    extra.conceptIdentity = {
      conceptSlug: cleanStr(ci.conceptSlug, 80, 'concept'),
      conceptName: cleanStr(ci.conceptName, 100, 'Concept'),
      subject: cleanStr(ci.subject, 64, 'General'),
      ...(ci.learningObjective ? { learningObjective: cleanStr(ci.learningObjective, 200) } : {}),
    };
  }
  if (obj.sceneDescription) extra.sceneDescription = cleanStr(obj.sceneDescription, 280);
  if (Array.isArray(obj.educationalLabels)) {
    extra.educationalLabels = obj.educationalLabels.slice(0, 16).map((l) => cleanStr(l, 64)).filter(Boolean);
  }
  if (obj.numericParameters && typeof obj.numericParameters === 'object') {
    const cleanParams: Record<string, VisualNumericParameter> = {};
    const entries = Object.entries(obj.numericParameters as Record<string, any>).slice(0, 6);
    for (const [k, p] of entries) {
      const key = cleanStr(k, 24);
      const min = Number(p?.min);
      const max = Number(p?.max);
      const step = Number(p?.step);
      const val = Number(p?.value);
      if (!key || !Number.isFinite(min) || !Number.isFinite(max) || !Number.isFinite(step) || !Number.isFinite(val)) {
        errors.push(`Numeric parameter "${k}" has non-finite bounds.`);
        continue;
      }
      if (min >= max || step <= 0 || Math.abs(min) > 1e5 || Math.abs(max) > 1e5) {
        errors.push(`Numeric parameter "${k}" bounds out of safe range.`);
        continue;
      }
      cleanParams[key] = {
        label: cleanStr(p?.label, 48, key),
        min,
        max,
        step,
        value: Math.max(min, Math.min(max, val)),
        ...(p?.unit ? { unit: cleanStr(p.unit, 16) } : {}),
      };
    }
    if (Object.keys(cleanParams).length > 0) extra.numericParameters = cleanParams;
  }
  if (Array.isArray(obj.animationStages)) {
    extra.animationStages = (obj.animationStages as any[]).slice(0, 12).map((st, idx): VisualAnimationStage => ({
      id: cleanStr(st?.id, 32, `stage_${idx + 1}`),
      label: cleanStr(st?.label, 64, `Stage ${idx + 1}`),
      ...(st?.highlightTarget ? { highlightTarget: cleanStr(st.highlightTarget, 48) } : {}),
      ...(st?.narrationCue ? { narrationCue: cleanStr(st.narrationCue, 180) } : {}),
      ...(Number.isFinite(Number(st?.durationMs))
        ? { durationMs: Math.max(600, Math.min(10000, Number(st.durationMs))) }
        : {}),
    }));
  }
  if (Array.isArray(obj.interactionControls)) {
    extra.interactionControls = (obj.interactionControls as any[]).slice(0, 8).map((c, idx): VisualInteractionControl => ({
      id: cleanStr(c?.id, 32, `ctrl_${idx + 1}`),
      kind: ['slider', 'toggle', 'step', 'preset'].includes(c?.kind) ? c.kind : 'slider',
      label: cleanStr(c?.label, 48, `Control ${idx + 1}`),
      ...(c?.paramKey ? { paramKey: cleanStr(c.paramKey, 24) } : {}),
    }));
  }
  if (Array.isArray(obj.narrationSync)) {
    extra.narrationSync = (obj.narrationSync as any[]).slice(0, 12).map((n, idx) => ({
      cueIndex: Math.max(0, Math.min(20, Number(n?.cueIndex) || idx)),
      targetId: cleanStr(n?.targetId, 48, `stage_${idx + 1}`),
      spokenFocus: cleanStr(n?.spokenFocus, 180),
    }));
  }
  if (Array.isArray(obj.overlayPins)) {
    extra.overlayPins = (obj.overlayPins as any[]).slice(0, 8).map((p, idx): VisualOverlayPin => ({
      id: cleanStr(p?.id, 24, `pin_${idx + 1}`),
      label: cleanStr(p?.label, 42, `Label ${idx + 1}`),
      detail: cleanStr(p?.detail, 140),
      xPercent: Math.max(8, Math.min(92, Number(p?.xPercent) || 20 + ((idx * 17) % 65))),
      yPercent: Math.max(10, Math.min(90, Number(p?.yPercent) || 22 + ((idx * 19) % 60))),
    }));
  }
  if (obj.sourceAttribution && typeof obj.sourceAttribution === 'object') {
    const sa = obj.sourceAttribution as Record<string, unknown>;
    const cleanAttr: VisualSourceAttribution = {
      provider: cleanStr(sa.provider, 48, 'XIRA Vision'),
      title: cleanStr(sa.title, 120, 'Educational Visual'),
      license: cleanStr(sa.license, 64, 'CC0 / XPEDITION'),
      ...(sa.author ? { author: cleanStr(sa.author, 80) } : {}),
      ...(isSafeExternalHttpsUrl(sa.licenseUrl) ? { licenseUrl: String(sa.licenseUrl).trim() } : {}),
      ...(isSafeExternalHttpsUrl(sa.sourceUrl) ? { sourceUrl: String(sa.sourceUrl).trim() } : {}),
      ...(sa.disclaimer ? { disclaimer: cleanStr(sa.disclaimer, 180) } : {}),
    };
    extra.sourceAttribution = cleanAttr;
  }
  if (depth === 0 && obj.fallbackSpec && typeof obj.fallbackSpec === 'object') {
    const fb = validateVisualSpecInternal(obj.fallbackSpec, 1);
    if (fb.valid && fb.sanitized) {
      extra.fallbackSpec = fb.sanitized;
    }
  }
  return extra;
}

export function validateVisualSpec(raw: unknown): VisualValidationResult {
  return validateVisualSpecInternal(raw, 0);
}

function validateVisualSpecInternal(raw: unknown, depth: number): VisualValidationResult {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: ['Visual spec must be a non-null object.'] };
  }
  if (hasUnsafeString(raw)) {
    return { valid: false, errors: ['Visual spec contains unsafe HTML/JS/script/shader content.'] };
  }

  const obj = raw as Record<string, unknown>;
  const kind = String(obj.kind || '') as ProgrammaticVisualKind;
  if (!SUPPORTED_VISUAL_KINDS_V2.has(kind)) {
    errors.push(`Unsupported visual kind "${kind}".`);
    return { valid: false, errors };
  }

  const title = cleanStr(obj.title, 120);
  const caption = cleanStr(obj.caption, 220, title);
  const altText = cleanStr(obj.altText, 220, caption || title);
  const explanation = cleanStr(obj.explanation, 320, caption || title);
  if (!title) errors.push('Visual spec title is required.');

  const data = obj.data;
  if (!data || typeof data !== 'object') {
    errors.push('Visual spec data must be an object.');
    return { valid: false, errors };
  }
  const d = data as Record<string, any>;
  const v2Extra = sanitizeV2Envelope(obj, errors, depth);
  const rawMb = obj.multimediaBundle as Record<string, unknown> | undefined;
  const multimediaBundle =
    rawMb &&
    typeof rawMb === 'object' &&
    typeof rawMb.stepId === 'string' &&
    typeof rawMb.conceptId === 'string' &&
    !hasUnsafeString(rawMb)
      ? (rawMb as unknown as ProgrammaticVisualSpec['multimediaBundle'])
      : undefined;
  const rawGen = obj.generatedImage as Record<string, unknown> | undefined;
  const generatedImage =
    rawGen && typeof rawGen === 'object' && typeof rawGen.imageId === 'string' && !hasUnsafeString(rawGen)
      ? (rawGen as unknown as ProgrammaticVisualSpec['generatedImage'])
      : undefined;
  const generativeStatus =
    typeof obj.generativeStatus === 'string' &&
    ['disabled', 'unconfigured', 'unavailable', 'experimental', 'verified', 'quota_exhausted'].includes(obj.generativeStatus)
      ? (obj.generativeStatus as ProgrammaticVisualSpec['generativeStatus'])
      : undefined;
  const wrap = (cleanData: any, providerId: ProgrammaticVisualSpec['providerId'] = 'programmatic_svg'): VisualValidationResult =>
    errors.length === 0
      ? {
          valid: true,
          errors: [],
          sanitized: {
            ...v2Extra,
            ...(multimediaBundle ? { multimediaBundle } : {}),
            ...(generatedImage ? { generatedImage } : {}),
            ...(generativeStatus ? { generativeStatus } : {}),
            kind,
            title,
            caption,
            altText,
            explanation,
            data: cleanData,
            providerId,
          },
        }
      : { valid: false, errors };

  switch (kind) {
    case 'flowchart': {
      const nodes = Array.isArray(d.nodes) ? d.nodes : [];
      const edges = Array.isArray(d.edges) ? d.edges : [];
      if (nodes.length < 2 || nodes.length > 10) errors.push('Flowchart requires 2..10 nodes.');
      const nodeIds = new Set(nodes.map((n: any) => String(n?.id || '').trim()).filter(Boolean));
      if (nodeIds.size !== nodes.length) errors.push('Flowchart node IDs must be unique and non-empty.');
      for (const e of edges) {
        if (!nodeIds.has(String(e?.from || '')) || !nodeIds.has(String(e?.to || ''))) {
          errors.push(`Flowchart edge (${e?.from} -> ${e?.to}) references missing node.`);
        }
      }
      if (errors.length === 0) {
        const cleanData: FlowchartSpecData = {
          direction: d.direction === 'vertical' ? 'vertical' : 'horizontal',
          nodes: nodes.map((n: any) => ({
            id: cleanStr(n.id, 32),
            label: cleanStr(n.label, 48, 'Step'),
            sublabel: n.sublabel ? cleanStr(n.sublabel, 72) : undefined,
            accent: ['cyan', 'violet', 'emerald', 'amber', 'rose', 'slate'].includes(n.accent) ? n.accent : 'cyan',
          })),
          edges: edges.map((e: any) => ({
            from: cleanStr(e.from, 32),
            to: cleanStr(e.to, 32),
            label: e.label ? cleanStr(e.label, 36) : undefined,
          })),
        };
        return wrap(cleanData, 'programmatic_svg');
      }
      break;
    }

    case 'process_diagram': {
      const stages = Array.isArray(d.stages) ? d.stages : [];
      if (stages.length < 2 || stages.length > 8) errors.push('Process diagram requires 2..8 stages.');
      if (errors.length === 0) {
        const cleanData: ProcessDiagramSpecData = {
          cyclic: Boolean(d.cyclic),
          stages: stages.map((s: any, idx: number) => ({
            step: Number(s?.step) || idx + 1,
            title: cleanStr(s?.title, 48, `Stage ${idx + 1}`),
            detail: cleanStr(s?.detail, 120, ''),
            formula: s?.formula ? cleanStr(s.formula, 80) : undefined,
          })),
        };
        return wrap(cleanData, 'programmatic_svg');
      }
      break;
    }

    case 'hierarchy': {
      const nodes = Array.isArray(d.nodes) ? d.nodes : [];
      if (nodes.length < 2 || nodes.length > 12) errors.push('Hierarchy requires 2..12 nodes.');
      if (errors.length === 0) {
        const cleanData: HierarchySpecData = {
          rootLabel: cleanStr(d.rootLabel, 64, title),
          nodes: nodes.map((n: any, idx: number) => ({
            id: cleanStr(n?.id, 32, `h_${idx + 1}`),
            label: cleanStr(n?.label, 48, `Node ${idx + 1}`),
            detail: n?.detail ? cleanStr(n.detail, 90) : undefined,
            parentId: n?.parentId ? cleanStr(n.parentId, 32) : null,
          })),
        };
        return wrap(cleanData, 'programmatic_svg');
      }
      break;
    }

    case 'timeline': {
      const events = Array.isArray(d.events) ? d.events : [];
      if (events.length < 2 || events.length > 8) errors.push('Timeline requires 2..8 events.');
      if (errors.length === 0) {
        const cleanData: TimelineSpecData = {
          events: events.map((ev: any, idx: number) => ({
            period: cleanStr(ev?.period, 32, `Phase ${idx + 1}`),
            title: cleanStr(ev?.title, 60, `Milestone ${idx + 1}`),
            detail: cleanStr(ev?.detail, 140, ''),
          })),
        };
        return wrap(cleanData, 'programmatic_svg');
      }
      break;
    }

    case 'comparison': {
      const rows = Array.isArray(d.rows) ? d.rows : [];
      if (rows.length < 2 || rows.length > 7) errors.push('Comparison diagram requires 2..7 rows.');
      if (errors.length === 0) {
        const cleanData: ComparisonSpecData = {
          leftTitle: cleanStr(d.leftTitle, 48, 'Option A'),
          rightTitle: cleanStr(d.rightTitle, 48, 'Option B'),
          rows: rows.map((r: any, idx: number) => ({
            dimension: cleanStr(r?.dimension, 48, `Criterion ${idx + 1}`),
            left: cleanStr(r?.left, 110, '—'),
            right: cleanStr(r?.right, 110, '—'),
          })),
        };
        return wrap(cleanData, 'programmatic_svg');
      }
      break;
    }

    case 'math_graph': {
      const series = Array.isArray(d.series) ? d.series : [];
      const xRange = Array.isArray(d.xRange) && d.xRange.length === 2 ? d.xRange.map(Number) : [-5, 5];
      const yRange = Array.isArray(d.yRange) && d.yRange.length === 2 ? d.yRange.map(Number) : [-5, 5];
      if (!Number.isFinite(xRange[0]) || !Number.isFinite(xRange[1]) || xRange[0] >= xRange[1]) {
        errors.push('Math graph requires valid xRange [min, max] with min < max.');
      }
      if (!Number.isFinite(yRange[0]) || !Number.isFinite(yRange[1]) || yRange[0] >= yRange[1]) {
        errors.push('Math graph requires valid yRange [min, max] with min < max.');
      }
      if (series.length < 1 || series.length > 4) errors.push('Math graph requires 1..4 series.');
      const cleanSeries = series.map((s: any, idx: number) => {
        const pts = (Array.isArray(s?.points) ? s.points : [])
          .map((pt: any) => ({ x: Number(pt?.x), y: Number(pt?.y) }))
          .filter((pt: { x: number; y: number }) => Number.isFinite(pt.x) && Number.isFinite(pt.y));
        if (pts.length < 2) errors.push(`Math graph series ${idx + 1} needs at least 2 finite numeric points.`);
        return {
          label: cleanStr(s?.label, 40, `f${idx + 1}(x)`),
          points: pts.slice(0, 60),
          accent: (['cyan', 'violet', 'emerald', 'amber'].includes(s?.accent) ? s.accent : 'cyan') as 'cyan' | 'violet' | 'emerald' | 'amber',
        };
      });
      if (errors.length === 0) {
        const cleanData: MathGraphSpecData = {
          xLabel: cleanStr(d.xLabel, 32, 'x'),
          yLabel: cleanStr(d.yLabel, 32, 'y'),
          equationLatex: d.equationLatex ? cleanStr(d.equationLatex, 120) : undefined,
          xRange: [xRange[0], xRange[1]],
          yRange: [yRange[0], yRange[1]],
          series: cleanSeries,
          annotations: Array.isArray(d.annotations)
            ? d.annotations
                .filter((a: any) => Number.isFinite(Number(a?.x)) && Number.isFinite(Number(a?.y)))
                .slice(0, 5)
                .map((a: any) => ({ x: Number(a.x), y: Number(a.y), label: cleanStr(a.label, 36) }))
            : [],
          ...(ALLOWED_MATH_FAMILIES.has(d.functionFamily) ? { functionFamily: d.functionFamily } : {}),
          ...(typeof d.expression === 'string' && d.expression.trim().length <= 80
            ? { expression: cleanStr(d.expression, 80) }
            : {}),
          ...(d.params && typeof d.params === 'object'
            ? {
                params: Object.fromEntries(
                  Object.entries(d.params)
                    .slice(0, 6)
                    .filter(([, val]) => Number.isFinite(Number(val)) && Math.abs(Number(val)) <= 1e4)
                    .map(([k, val]) => [cleanStr(k, 24), Number(val)])
                ),
              }
            : {}),
          ...(typeof d.showDerivative === 'boolean' ? { showDerivative: d.showDerivative } : {}),
          ...(typeof d.showGradientSteps === 'boolean' ? { showGradientSteps: d.showGradientSteps } : {}),
        };
        return wrap(cleanData, 'programmatic_svg');
      }
      break;
    }

    case 'interactive_chart': {
      const chartType = String(d.chartType || '') as InteractiveChartType;
      if (!ALLOWED_CHART_TYPES.has(chartType)) {
        errors.push(`Unsupported interactive chartType "${chartType}".`);
        break;
      }
      if (chartType === 'bar' || chartType === 'line') {
        const cats = Array.isArray(d.categories) ? d.categories.slice(0, 12).map((c: any) => cleanStr(c, 28)) : [];
        const vals = Array.isArray(d.values) ? d.values.slice(0, 12).map(Number) : [];
        if (cats.length < 2 || vals.length !== cats.length || vals.some((n: number) => !Number.isFinite(n))) {
          errors.push('Bar/line chart requires matching 2..12 categories and finite numeric values.');
          break;
        }
        const cleanData: InteractiveChartSpecData = {
          chartType,
          xLabel: cleanStr(d.xLabel, 36, 'Category'),
          yLabel: cleanStr(d.yLabel, 36, 'Value'),
          categories: cats,
          values: vals,
          ...(d.unit ? { unit: cleanStr(d.unit, 16) } : {}),
        };
        return wrap(cleanData, 'programmatic_svg');
      }
      if (chartType === 'scatter_regression') {
        const pts = (Array.isArray(d.points) ? d.points : [])
          .slice(0, 40)
          .map((p: any) => ({ x: Number(p?.x), y: Number(p?.y), ...(p?.label ? { label: cleanStr(p.label, 24) } : {}) }))
          .filter((p: { x: number; y: number }) => Number.isFinite(p.x) && Number.isFinite(p.y));
        if (pts.length < 3) {
          errors.push('Scatter regression chart requires at least 3 finite (x, y) points.');
          break;
        }
        return wrap(
          {
            chartType,
            xLabel: cleanStr(d.xLabel, 36, 'x'),
            yLabel: cleanStr(d.yLabel, 36, 'y'),
            points: pts,
          } satisfies InteractiveChartSpecData,
          'programmatic_svg'
        );
      }
      if (chartType === 'confusion_matrix') {
        const cm = d.confusionMatrix || {};
        const nums = [cm.tp, cm.fp, cm.fn, cm.tn].map(Number);
        if (nums.some((n) => !Number.isFinite(n) || n < 0 || n > 1e6)) {
          errors.push('Confusion matrix requires non-negative finite tp, fp, fn, tn counts.');
          break;
        }
        return wrap(
          {
            chartType,
            xLabel: cleanStr(d.xLabel, 36, 'Predicted'),
            yLabel: cleanStr(d.yLabel, 36, 'Actual'),
            confusionMatrix: {
              tp: Math.round(nums[0]),
              fp: Math.round(nums[1]),
              fn: Math.round(nums[2]),
              tn: Math.round(nums[3]),
              positiveLabel: cleanStr(cm.positiveLabel, 24, 'Positive'),
              negativeLabel: cleanStr(cm.negativeLabel, 24, 'Negative'),
            },
          } satisfies InteractiveChartSpecData,
          'programmatic_svg'
        );
      }
      // Probability distribution
      const dp: Record<string, number> = {};
      if (d.distributionParams && typeof d.distributionParams === 'object') {
        for (const [k, val] of Object.entries(d.distributionParams).slice(0, 4)) {
          const num = Number(val);
          if (Number.isFinite(num) && Math.abs(num) <= 100) dp[cleanStr(k, 20)] = num;
        }
      }
      return wrap(
        {
          chartType,
          xLabel: cleanStr(d.xLabel, 36, 'Outcome'),
          yLabel: cleanStr(d.yLabel, 36, 'Probability'),
          distributionParams: dp,
        } satisfies InteractiveChartSpecData,
        'programmatic_svg'
      );
    }

    case 'scientific_simulation': {
      const preset = String(d.preset || '') as ScientificSimulationPreset;
      if (!ALLOWED_SIMULATION_PRESETS.has(preset)) {
        errors.push(`Unsupported scientific simulation preset "${preset}".`);
        break;
      }
      const allowedDomains = ['computer_science', 'physics', 'chemistry', 'biology', 'engineering', 'artificial_intelligence'];
      const domain = allowedDomains.includes(d.domain) ? d.domain : 'physics';
      const initParams: Record<string, number> = {};
      if (d.initialParams && typeof d.initialParams === 'object') {
        for (const [k, val] of Object.entries(d.initialParams).slice(0, 6)) {
          const num = Number(val);
          if (!Number.isFinite(num) || Math.abs(num) > 1e5) {
            errors.push(`Simulation parameter "${k}" is out of safe numeric bounds.`);
          } else {
            initParams[cleanStr(k, 24)] = num;
          }
        }
      }
      const cleanData: ScientificSimulationSpecData = {
        preset,
        domain,
        summary: cleanStr(d.summary, 200, caption),
        simplificationNote: cleanStr(d.simplificationNote, 200, 'Idealized educational model for conceptual clarity.'),
        initialParams: initParams,
        ...(d.units && typeof d.units === 'object'
          ? {
              units: Object.fromEntries(
                Object.entries(d.units)
                  .slice(0, 6)
                  .map(([k, u]) => [cleanStr(k, 24), cleanStr(u, 16)])
              ),
            }
          : {}),
      };
      return wrap(cleanData, 'interactive_simulation');
    }

    case 'procedural_3d': {
      const scenePreset = String(d.scenePreset || '') as Procedural3DScenePreset;
      if (!ALLOWED_3D_SCENE_PRESETS.has(scenePreset)) {
        errors.push(`Unsupported procedural 3D scenePreset "${scenePreset}".`);
        break;
      }
      const allowedDomains = ['chemistry', 'biology', 'physics', 'engineering', 'astronomy'];
      const domain = allowedDomains.includes(d.domain) ? d.domain : 'chemistry';
      const hotspots = (Array.isArray(d.hotspots) ? d.hotspots : [])
        .slice(0, 8)
        .map((h: any, idx: number) => ({
          id: cleanStr(h?.id, 24, `hs_${idx + 1}`),
          label: cleanStr(h?.label, 42, `Feature ${idx + 1}`),
          detail: cleanStr(h?.detail, 140),
        }));
      const cleanData: Procedural3DSpecData = {
        scenePreset,
        domain,
        geometrySummary: cleanStr(d.geometrySummary, 200, caption),
        simplificationNote: cleanStr(d.simplificationNote, 200, 'Low-poly schematic educational 3D model.'),
        hotspots: hotspots.length >= 1 ? hotspots : [{ id: 'hs_1', label: title, detail: caption }],
      };
      return wrap(cleanData, 'procedural_3d');
    }

    case 'network_diagram': {
      const layers = Array.isArray(d.layers) ? d.layers : [];
      const nodes = Array.isArray(d.nodes) ? d.nodes : [];
      if (layers.length < 2 && nodes.length < 2) {
        errors.push('Network diagram requires at least 2 layers or 2 nodes.');
      }
      if (errors.length === 0) {
        const cleanData: NetworkDiagramSpecData = layers.length >= 2
          ? {
              layers: layers.slice(0, 5).map((l: any, idx: number) => ({
                name: cleanStr(l?.name, 36, `Layer ${idx + 1}`),
                nodes: (Array.isArray(l?.nodes) ? l.nodes : ['N1', 'N2']).slice(0, 5).map((n: any) => cleanStr(n, 24, 'Node')),
              })),
            }
          : {
              nodes: nodes.slice(0, 8).map((n: any, idx: number) => ({
                id: cleanStr(n?.id, 24, `n${idx + 1}`),
                label: cleanStr(n?.label, 32, `Node ${idx + 1}`),
              })),
              edges: (Array.isArray(d.edges) ? d.edges : []).slice(0, 16).map((e: any) => ({
                from: cleanStr(e?.from, 24),
                to: cleanStr(e?.to, 24),
                label: e?.label ? cleanStr(e.label, 24) : undefined,
              })),
            };
        return wrap(cleanData, 'programmatic_svg');
      }
      break;
    }

    case 'decision_tree': {
      const nodes = Array.isArray(d.nodes) ? d.nodes : [];
      if (nodes.length < 3 || nodes.length > 9) errors.push('Decision tree requires 3..9 nodes.');
      if (errors.length === 0) {
        const cleanData: DecisionTreeSpecData = {
          nodes: nodes.map((n: any, idx: number) => ({
            id: cleanStr(n?.id, 24, `dt_${idx + 1}`),
            questionOrOutcome: cleanStr(n?.questionOrOutcome, 72, 'Decision'),
            yesTargetId: n?.yesTargetId ? cleanStr(n.yesTargetId, 24) : undefined,
            noTargetId: n?.noTargetId ? cleanStr(n.noTargetId, 24) : undefined,
            isLeaf: Boolean(n?.isLeaf),
          })),
        };
        return wrap(cleanData, 'programmatic_svg');
      }
      break;
    }

    case 'data_structure': {
      const items = Array.isArray(d.items) ? d.items : [];
      if (items.length < 2 || items.length > 10) errors.push('Data structure visual requires 2..10 items.');
      const st = ['array', 'stack', 'queue', 'linked_list', 'tree', 'hash_table'].includes(d.structureType)
        ? d.structureType
        : 'array';
      if (errors.length === 0) {
        const cleanData: DataStructureSpecData = {
          structureType: st,
          items: items.map((it: any, idx: number) => ({
            key: it?.key !== undefined ? cleanStr(it.key, 24) : String(idx),
            value: cleanStr(it?.value, 32, '?'),
            pointer: it?.pointer ? cleanStr(it.pointer, 24) : undefined,
            highlight: Boolean(it?.highlight),
          })),
          operationNote: d.operationNote ? cleanStr(d.operationNote, 120) : undefined,
        };
        return wrap(cleanData, 'programmatic_svg');
      }
      break;
    }

    case 'layered_architecture': {
      const layers = Array.isArray(d.layers) ? d.layers : [];
      if (layers.length < 2 || layers.length > 7) errors.push('Layered architecture requires 2..7 layers.');
      if (errors.length === 0) {
        const cleanData: LayeredArchitectureSpecData = {
          layers: layers.map((l: any, idx: number) => ({
            level: Number(l?.level) || idx + 1,
            name: cleanStr(l?.name, 48, `Layer ${idx + 1}`),
            responsibility: cleanStr(l?.responsibility, 120, ''),
            components: Array.isArray(l?.components) ? l.components.slice(0, 5).map((c: any) => cleanStr(c, 32)) : [],
          })),
        };
        return wrap(cleanData, 'programmatic_svg');
      }
      break;
    }

    case 'labeled_component': {
      const parts = Array.isArray(d.parts) ? d.parts : [];
      if (parts.length < 2 || parts.length > 8) errors.push('Labeled component diagram requires 2..8 parts.');
      const shape = ['cell', 'system_box', 'circuit', 'organ', 'wave', 'atom', 'generic'].includes(d.subjectShape)
        ? d.subjectShape
        : 'generic';
      if (errors.length === 0) {
        const cleanData: LabeledComponentSpecData = {
          subjectShape: shape,
          parts: parts.map((p: any, idx: number) => ({
            id: cleanStr(p?.id, 24, `part_${idx + 1}`),
            name: cleanStr(p?.name, 42, `Part ${idx + 1}`),
            role: cleanStr(p?.role, 120, ''),
            xPercent: Math.max(12, Math.min(88, Number(p?.xPercent) || 20 + ((idx * 18) % 65))),
            yPercent: Math.max(15, Math.min(85, Number(p?.yPercent) || 22 + ((idx * 21) % 60))),
          })),
        };
        return wrap(cleanData, 'programmatic_svg');
      }
      break;
    }

    case 'step_transformation': {
      const stages = Array.isArray(d.stages) ? d.stages : [];
      if (stages.length < 2 || stages.length > 6) errors.push('Step transformation requires 2..6 stages.');
      if (errors.length === 0) {
        const cleanData: StepTransformationSpecData = {
          stages: stages.map((s: any, idx: number) => ({
            label: cleanStr(s?.label, 42, `Step ${idx + 1}`),
            before: cleanStr(s?.before, 64, 'Input'),
            operation: cleanStr(s?.operation, 64, 'Transform'),
            after: cleanStr(s?.after, 64, 'Output'),
          })),
        };
        return wrap(cleanData, 'programmatic_svg');
      }
      break;
    }
  }

  return { valid: false, errors: errors.length ? errors : ['Invalid visual spec payload.'] };
}

/** Deterministic educational fallback when a visual spec is unsupported or malformed. */
export function buildSafeFallbackVisualSpec(params: {
  title: string;
  conceptName: string;
  keyIdea: string;
  summary: string;
  workedExample?: string;
}): ProgrammaticVisualSpec {
  return {
    kind: 'process_diagram',
    title: cleanStr(params.title, 100, params.conceptName),
    caption: cleanStr(params.keyIdea, 180, params.summary),
    altText: `Structured learning flow diagram for ${cleanStr(params.title, 80, params.conceptName)}`,
    explanation: cleanStr(params.summary, 280),
    providerId: 'programmatic_svg',
    data: {
      cyclic: false,
      stages: [
        { step: 1, title: 'Core Concept', detail: cleanStr(params.conceptName, 90) },
        { step: 2, title: 'Mechanism', detail: cleanStr(params.summary, 110) },
        { step: 3, title: 'Key Takeaway', detail: cleanStr(params.keyIdea, 110) },
        ...(params.workedExample
          ? [{ step: 4, title: 'Example', detail: cleanStr(params.workedExample, 110) }]
          : []),
      ],
    },
  };
}
