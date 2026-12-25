/**
 * XPEDITION Phase 2D.2 — Deterministic Mathematical Sampler & Chart Calculator
 *
 * Connects interactive math graphs, activation plots, gradient descent trajectories,
 * OLS linear regression, probability distributions, and confusion-matrix analytics
 * directly to `lib/xira/reason/mathEngine.ts`.
 *
 * Security invariant: ZERO eval(), ZERO new Function(), strictly bounded numeric
 * inputs and outputs (non-finite values safely filtered).
 */

import { evaluateSafeArithmetic, solveQuadraticEquation } from '../xira/reason/mathEngine';
import type { MathFunctionFamily, MathGraphSeries } from './types';

export interface SampledMathResult {
  series: MathGraphSeries[];
  equationLatex: string;
  keyReadouts: Array<{ label: string; value: string }>;
  annotations: Array<{ x: number; y: number; label: string }>;
}

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

/**
 * Evaluates a safe expression containing variable `x` via `evaluateSafeArithmetic`
 * (zero eval / Function; strictly recursive-descent parser).
 */
export function evaluateSafeUnaryExpression(expression: string, x: number): number | null {
  if (!Number.isFinite(x)) return null;
  const xStr = x < 0 ? `(${x.toFixed(6)})` : x.toFixed(6);
  const substituted = expression.replace(/\bx\b/gi, xStr);
  const res = evaluateSafeArithmetic(substituted);
  if (!res.solved || typeof res.numericValue !== 'number' || !Number.isFinite(res.numericValue)) {
    return null;
  }
  return res.numericValue;
}

export function sampleMathFunctionFamily(params: {
  family: MathFunctionFamily;
  xRange: [number, number];
  values?: Record<string, number>;
  showDerivative?: boolean;
  showGradientSteps?: boolean;
  expression?: string;
  samples?: number;
}): SampledMathResult {
  const xMin = clamp(params.xRange[0], -50, 49);
  const xMax = clamp(params.xRange[1], xMin + 0.5, 50);
  const steps = Math.max(24, Math.min(params.samples ?? 48, 60));
  const v = params.values || {};
  const series: MathGraphSeries[] = [];
  const keyReadouts: Array<{ label: string; value: string }> = [];
  const annotations: Array<{ x: number; y: number; label: string }> = [];
  let equationLatex = '';

  const xs: number[] = [];
  for (let i = 0; i <= steps; i++) {
    xs.push(xMin + ((xMax - xMin) * i) / steps);
  }

  const evalPoint = (fn: (x: number) => number): Array<{ x: number; y: number }> =>
    xs
      .map((x) => ({ x: round3(x), y: fn(x) }))
      .filter((p) => Number.isFinite(p.y) && Math.abs(p.y) <= 1e4)
      .map((p) => ({ x: p.x, y: round3(p.y) }));

  switch (params.family) {
    case 'linear': {
      const m = clamp(v.m ?? 1.5, -10, 10);
      const b = clamp(v.b ?? 1, -10, 10);
      const fn = (x: number) => m * x + b;
      series.push({ label: `y = ${round3(m)}x + ${round3(b)}`, points: evalPoint(fn), accent: 'cyan' });
      equationLatex = `y = ${round3(m)}x ${b >= 0 ? '+' : '-'} ${Math.abs(round3(b))}`;
      keyReadouts.push({ label: 'Slope (m)', value: String(round3(m)) });
      keyReadouts.push({ label: 'Y-Intercept (b)', value: String(round3(b)) });
      if (Math.abs(m) > 1e-6) {
        const xInt = round3(-b / m);
        keyReadouts.push({ label: 'X-Intercept', value: String(xInt) });
        if (xInt >= xMin && xInt <= xMax) annotations.push({ x: xInt, y: 0, label: `Root (${xInt}, 0)` });
      }
      annotations.push({ x: 0, y: b, label: `(0, ${round3(b)})` });
      break;
    }

    case 'quadratic': {
      const a = clamp(v.a ?? 1, -5, 5);
      const b = clamp(v.b ?? -2, -10, 10);
      const c = clamp(v.c ?? -3, -10, 10);
      const safeA = Math.abs(a) < 0.05 ? 0.5 : a;
      const fn = (x: number) => safeA * x * x + b * x + c;
      series.push({ label: 'f(x)', points: evalPoint(fn), accent: 'cyan' });
      if (params.showDerivative) {
        series.push({ label: "f'(x)", points: evalPoint((x) => 2 * safeA * x + b), accent: 'amber' });
      }
      equationLatex = `f(x) = ${round3(safeA)}x^2 ${b >= 0 ? '+' : '-'} ${Math.abs(round3(b))}x ${c >= 0 ? '+' : '-'} ${Math.abs(round3(c))}`;
      const vx = round3(-b / (2 * safeA));
      const vy = round3(fn(vx));
      annotations.push({ x: vx, y: vy, label: `Vertex (${vx}, ${vy})` });
      keyReadouts.push({ label: 'Vertex', value: `(${vx}, ${vy})` });
      const quadRes = solveQuadraticEquation(safeA, b, c);
      keyReadouts.push({ label: 'Real Roots', value: quadRes.solved ? quadRes.resultText : 'No real roots' });
      break;
    }

    case 'polynomial': {
      const a = clamp(v.a ?? 0.25, -3, 3);
      const b = clamp(v.b ?? 0, -5, 5);
      const c = clamp(v.c ?? -2, -8, 8);
      const d = clamp(v.d ?? 0, -8, 8);
      const fn = (x: number) => a * x * x * x + b * x * x + c * x + d;
      series.push({ label: 'P(x)', points: evalPoint(fn), accent: 'violet' });
      if (params.showDerivative) {
        series.push({ label: "P'(x)", points: evalPoint((x) => 3 * a * x * x + 2 * b * x + c), accent: 'amber' });
      }
      equationLatex = `P(x) = ${round3(a)}x^3 + ${round3(b)}x^2 + ${round3(c)}x + ${round3(d)}`;
      keyReadouts.push({ label: 'Degree', value: Math.abs(a) > 0.01 ? '3 (Cubic)' : '2 (Quadratic)' });
      keyReadouts.push({ label: 'P(0)', value: String(round3(d)) });
      break;
    }

    case 'trigonometric': {
      const amp = clamp(v.amplitude ?? 2, 0.2, 5);
      const freq = clamp(v.frequency ?? 1, 0.25, 4);
      const phase = clamp(v.phase ?? 0, -3.14, 3.14);
      series.push({ label: 'A·sin(ωx + φ)', points: evalPoint((x) => amp * Math.sin(freq * x + phase)), accent: 'cyan' });
      series.push({ label: 'A·cos(ωx + φ)', points: evalPoint((x) => amp * Math.cos(freq * x + phase)), accent: 'violet' });
      equationLatex = `y = ${round3(amp)}\\sin(${round3(freq)}x + ${round3(phase)})`;
      keyReadouts.push({ label: 'Amplitude (A)', value: String(round3(amp)) });
      keyReadouts.push({ label: 'Period (2π/ω)', value: String(round3((2 * Math.PI) / freq)) });
      break;
    }

    case 'exponential': {
      const a = clamp(v.a ?? 1, 0.2, 4);
      const k = clamp(v.k ?? 0.5, -2, 2);
      series.push({ label: 'a·e^(kx)', points: evalPoint((x) => a * Math.exp(k * x)), accent: 'emerald' });
      equationLatex = `f(x) = ${round3(a)}e^{${round3(k)}x}`;
      keyReadouts.push({ label: 'Initial Value f(0)', value: String(round3(a)) });
      keyReadouts.push({ label: 'Growth/Decay k', value: k >= 0 ? `+${round3(k)} (Growth)` : `${round3(k)} (Decay)` });
      break;
    }

    case 'logarithmic': {
      const a = clamp(v.a ?? 2, 0.2, 5);
      const shift = clamp(v.shift ?? 0, -3, 3);
      const pts = xs
        .filter((x) => x - shift > 0.08)
        .map((x) => ({ x: round3(x), y: round3(a * Math.log(x - shift)) }));
      series.push({ label: 'a·ln(x - s)', points: pts, accent: 'cyan' });
      equationLatex = `f(x) = ${round3(a)}\\ln(x ${shift >= 0 ? '-' : '+'} ${Math.abs(round3(shift))})`;
      keyReadouts.push({ label: 'Vertical Asymptote', value: `x = ${round3(shift)}` });
      keyReadouts.push({ label: 'Domain', value: `x > ${round3(shift)}` });
      break;
    }

    case 'derivative': {
      const x0 = clamp(v.x0 ?? 1.5, xMin + 0.5, xMax - 0.5);
      const a = clamp(v.a ?? 0.5, -2, 2);
      const safeA = Math.abs(a) < 0.1 ? 0.5 : a;
      const fn = (x: number) => safeA * x * x;
      const dfn = (x: number) => 2 * safeA * x;
      const y0 = fn(x0);
      const slope = dfn(x0);
      series.push({ label: `f(x) = ${round3(safeA)}x²`, points: evalPoint(fn), accent: 'cyan' });
      series.push({ label: `Tangent at x=${round3(x0)}`, points: evalPoint((x) => y0 + slope * (x - x0)), accent: 'amber' });
      series.push({ label: `f'(x) = ${round3(2 * safeA)}x`, points: evalPoint(dfn), accent: 'violet' });
      equationLatex = `f(x) = ${round3(safeA)}x^2,\\; f'(${round3(x0)}) = ${round3(slope)}`;
      annotations.push({ x: round3(x0), y: round3(y0), label: `Slope = ${round3(slope)}` });
      keyReadouts.push({ label: 'Tangent Point', value: `(${round3(x0)}, ${round3(y0)})` });
      keyReadouts.push({ label: 'Instantaneous Slope', value: String(round3(slope)) });
      break;
    }

    case 'gradient_descent': {
      const lr = clamp(v.lr ?? 0.25, 0.05, 0.95);
      const startX = clamp(v.startX ?? -3.5, -4.5, 4.5);
      const fn = (x: number) => 0.5 * x * x + 0.5;
      const grad = (x: number) => x;
      series.push({ label: 'Loss L(w) = 0.5w² + 0.5', points: evalPoint(fn), accent: 'cyan' });
      const traj: Array<{ x: number; y: number }> = [];
      let w = startX;
      for (let step = 0; step < 8; step++) {
        traj.push({ x: round3(w), y: round3(fn(w)) });
        w = w - lr * grad(w);
        if (!Number.isFinite(w) || Math.abs(w) > 10) break;
      }
      series.push({ label: `GD Trajectory (η=${round3(lr)})`, points: traj, accent: 'amber' });
      const last = traj[traj.length - 1];
      annotations.push({ x: last.x, y: last.y, label: `Step ${traj.length - 1}: w=${last.x}` });
      equationLatex = `w_{t+1} = w_t - ${round3(lr)} \\nabla L(w_t)`;
      keyReadouts.push({ label: 'Learning Rate η', value: String(round3(lr)) });
      keyReadouts.push({ label: 'Final w (7 steps)', value: String(last.x) });
      keyReadouts.push({ label: 'Final Loss', value: String(last.y) });
      break;
    }

    case 'activation': {
      const alpha = clamp(v.alpha ?? 0.1, 0.01, 0.4);
      series.push({ label: 'Sigmoid σ(x)', points: evalPoint((x) => 1 / (1 + Math.exp(-x))), accent: 'cyan' });
      series.push({ label: 'Tanh(x)', points: evalPoint((x) => Math.tanh(x)), accent: 'violet' });
      series.push({ label: 'ReLU max(0,x)', points: evalPoint((x) => Math.max(0, x)), accent: 'emerald' });
      series.push({ label: `Leaky ReLU (α=${round3(alpha)})`, points: evalPoint((x) => (x >= 0 ? x : alpha * x)), accent: 'amber' });
      equationLatex = `\\sigma(x)=\\frac{1}{1+e^{-x}},\\; \\text{ReLU}(x)=\\max(0,x)`;
      keyReadouts.push({ label: 'σ(0)', value: '0.500' });
      keyReadouts.push({ label: 'tanh(0)', value: '0.000' });
      keyReadouts.push({ label: `Leaky slope (x<0)`, value: String(round3(alpha)) });
      break;
    }
  }

  // Optional deterministic custom expression overlay via safe recursive-descent parser
  if (params.expression && params.expression.trim().length > 0 && series.length === 0) {
    const pts = xs
      .map((x) => ({ x: round3(x), y: evaluateSafeUnaryExpression(params.expression!, x) }))
      .filter((p): p is { x: number; y: number } => p.y !== null && Math.abs(p.y) <= 1e4)
      .map((p) => ({ x: p.x, y: round3(p.y) }));
    if (pts.length >= 2) {
      series.push({ label: params.expression.slice(0, 32), points: pts, accent: 'cyan' });
      equationLatex = `f(x) = ${params.expression}`;
    }
  }

  return { series, equationLatex, keyReadouts, annotations };
}

/** Exact deterministic Ordinary Least Squares (OLS) linear regression. */
export function computeOlsRegression(points: Array<{ x: number; y: number }>): {
  slope: number;
  intercept: number;
  rSquared: number;
  linePoints: Array<{ x: number; y: number }>;
} | null {
  const valid = points.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
  if (valid.length < 2) return null;
  const n = valid.length;
  const meanX = valid.reduce((acc, p) => acc + p.x, 0) / n;
  const meanY = valid.reduce((acc, p) => acc + p.y, 0) / n;
  let num = 0;
  let den = 0;
  for (const p of valid) {
    num += (p.x - meanX) * (p.y - meanY);
    den += (p.x - meanX) * (p.x - meanX);
  }
  if (Math.abs(den) < 1e-10) return null;
  const slope = num / den;
  const intercept = meanY - slope * meanX;
  const ssTot = valid.reduce((acc, p) => acc + (p.y - meanY) ** 2, 0);
  const ssRes = valid.reduce((acc, p) => acc + (p.y - (slope * p.x + intercept)) ** 2, 0);
  const rSquared = ssTot > 1e-10 ? Math.max(0, 1 - ssRes / ssTot) : 1;
  const minX = Math.min(...valid.map((p) => p.x));
  const maxX = Math.max(...valid.map((p) => p.x));
  return {
    slope: round3(slope),
    intercept: round3(intercept),
    rSquared: round3(rSquared),
    linePoints: [
      { x: round3(minX), y: round3(slope * minX + intercept) },
      { x: round3(maxX), y: round3(slope * maxX + intercept) },
    ],
  };
}

/** Deterministic Normal PDF / Binomial PMF / Poisson PMF calculators. */
export function sampleProbabilityDistribution(
  kind: 'probability_normal' | 'probability_binomial' | 'probability_poisson',
  params: Record<string, number>
): { labels: string[]; values: number[]; mean: number; stdDev: number } {
  if (kind === 'probability_normal') {
    const mu = clamp(params.mean ?? 0, -5, 5);
    const sigma = clamp(params.stdDev ?? 1, 0.3, 3);
    const labels: string[] = [];
    const values: number[] = [];
    for (let i = -12; i <= 12; i++) {
      const x = round3(mu + (i / 4) * sigma);
      const pdf = (1 / (sigma * Math.sqrt(2 * Math.PI))) * Math.exp(-0.5 * ((x - mu) / sigma) ** 2);
      labels.push(String(x));
      values.push(round3(pdf));
    }
    return { labels, values, mean: round3(mu), stdDev: round3(sigma) };
  }

  if (kind === 'probability_binomial') {
    const n = Math.round(clamp(params.n ?? 10, 2, 20));
    const p = clamp(params.p ?? 0.5, 0.05, 0.95);
    const labels: string[] = [];
    const values: number[] = [];
    const comb = (nn: number, kk: number) => {
      let c = 1;
      for (let i = 1; i <= kk; i++) c = (c * (nn - kk + i)) / i;
      return c;
    };
    for (let k = 0; k <= n; k++) {
      labels.push(String(k));
      values.push(round3(comb(n, k) * Math.pow(p, k) * Math.pow(1 - p, n - k)));
    }
    return { labels, values, mean: round3(n * p), stdDev: round3(Math.sqrt(n * p * (1 - p))) };
  }

  // Poisson PMF
  const lambda = clamp(params.lambda ?? 4, 0.5, 12);
  const maxK = Math.min(20, Math.max(10, Math.ceil(lambda * 2.5)));
  const labels: string[] = [];
  const values: number[] = [];
  let fact = 1;
  for (let k = 0; k <= maxK; k++) {
    if (k > 1) fact *= k;
    labels.push(String(k));
    values.push(round3((Math.pow(lambda, k) * Math.exp(-lambda)) / fact));
  }
  return { labels, values, mean: round3(lambda), stdDev: round3(Math.sqrt(lambda)) };
}

/** Deterministic Confusion Matrix metrics. */
export function computeConfusionMetrics(cm: { tp: number; fp: number; fn: number; tn: number }) {
  const tp = Math.max(0, Math.round(cm.tp));
  const fp = Math.max(0, Math.round(cm.fp));
  const fn = Math.max(0, Math.round(cm.fn));
  const tn = Math.max(0, Math.round(cm.tn));
  const total = Math.max(1, tp + fp + fn + tn);
  const accuracy = (tp + tn) / total;
  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  return {
    total,
    accuracy: round3(accuracy),
    precision: round3(precision),
    recall: round3(recall),
    f1: round3(f1),
  };
}
