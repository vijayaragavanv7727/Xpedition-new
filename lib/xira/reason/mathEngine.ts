/**
 * XIRA Reason — Deterministic Educational Math, Algebra, Calculus, Matrix & Formula Engine
 *
 * Security invariant: ZERO eval(), ZERO new Function(), ZERO child_process,
 * ZERO arbitrary Python/JS/SQL execution. All computation uses a bounded
 * recursive-descent tokenizer/parser and explicit mathematical solvers.
 *
 * Clearly marks all computed results with source: 'deterministic_calculation'
 * so verified numbers are never confused with probabilistic LLM prose.
 */

export interface ReasoningStep {
  stepNumber: number;
  label: string;
  expression: string;
  explanation: string;
}

export interface DeterministicReasonResult {
  solved: boolean;
  source: 'deterministic_calculation';
  verified: boolean;
  kind: 'arithmetic' | 'linear_equation' | 'quadratic_equation' | 'derivative' | 'matrix_multiply' | 'formula' | 'unsupported';
  input: string;
  resultText: string;
  numericValue?: number | number[] | number[][];
  steps: ReasoningStep[];
  error?: string;
}

// ============================================================================
// 1. Safe Recursive-Descent Arithmetic Expression Evaluator (NO eval/Function)
// ============================================================================

type Token =
  | { type: 'num'; value: number }
  | { type: 'id'; value: string }
  | { type: 'op'; value: '+' | '-' | '*' | '/' | '^' }
  | { type: 'lparen' }
  | { type: 'rparen' };

const SAFE_FUNCS: Record<string, (x: number) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  sqrt: (x) => {
    if (x < 0) throw new Error('Square root of negative real number');
    return Math.sqrt(x);
  },
  abs: Math.abs,
  ln: (x) => {
    if (x <= 0) throw new Error('Logarithm undefined for <= 0');
    return Math.log(x);
  },
  log: (x) => {
    if (x <= 0) throw new Error('Logarithm undefined for <= 0');
    return Math.log10(x);
  },
  exp: Math.exp,
  ceil: Math.ceil,
  floor: Math.floor,
};

const SAFE_CONSTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
};

function tokenizeMath(expr: string): Token[] {
  if (expr.length > 160) throw new Error('Expression exceeds maximum safe length (160 chars).');
  const tokens: Token[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        numStr += expr[i++];
      }
      const val = Number(numStr);
      if (!Number.isFinite(val)) throw new Error(`Invalid number "${numStr}"`);
      tokens.push({ type: 'num', value: val });
      continue;
    }
    if (/[a-zA-Z]/.test(ch)) {
      let id = '';
      while (i < expr.length && /[a-zA-Z0-9]/.test(expr[i])) {
        id += expr[i++];
      }
      tokens.push({ type: 'id', value: id.toLowerCase() });
      continue;
    }
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }
    throw new Error(`Unsupported character "${ch}" in expression`);
  }
  return tokens;
}

export function evaluateSafeArithmetic(expression: string): DeterministicReasonResult {
  const clean = expression.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').trim();
  try {
    const tokens = tokenizeMath(clean);
    if (tokens.length === 0) {
      throw new Error('Empty mathematical expression.');
    }

    let pos = 0;
    let depth = 0;
    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    const parseExpr = (): number => {
      let left = parseTerm();
      while (peek()?.type === 'op' && (peek() as any).value in { '+': 1, '-': 1 }) {
        const op = (consume() as any).value;
        const right = parseTerm();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    };

    const parseTerm = (): number => {
      let left = parsePower();
      while (peek()?.type === 'op' && (peek() as any).value in { '*': 1, '/': 1 }) {
        const op = (consume() as any).value;
        const right = parsePower();
        if (op === '/' && right === 0) throw new Error('Division by zero is undefined.');
        left = op === '*' ? left * right : left / right;
      }
      return left;
    };

    const parsePower = (): number => {
      const base = parseUnary();
      if (peek()?.type === 'op' && (peek() as any).value === '^') {
        consume();
        const exp = parsePower();
        if (Math.abs(exp) > 100) throw new Error('Exponent magnitude exceeds safe bound (100).');
        return Math.pow(base, exp);
      }
      return base;
    };

    const parseUnary = (): number => {
      if (peek()?.type === 'op' && ((peek() as any).value === '-' || (peek() as any).value === '+')) {
        const op = (consume() as any).value;
        const v = parseUnary();
        return op === '-' ? -v : v;
      }
      return parsePrimary();
    };

    const parsePrimary = (): number => {
      depth++;
      if (depth > 40) throw new Error('Expression nesting depth limit exceeded.');
      try {
        const tok = peek();
        if (!tok) throw new Error('Unexpected end of expression.');
        if (tok.type === 'num') {
          consume();
          return tok.value;
        }
        if (tok.type === 'id') {
          consume();
          if (tok.value in SAFE_CONSTS) return SAFE_CONSTS[tok.value];
          if (tok.value in SAFE_FUNCS) {
            if (peek()?.type !== 'lparen') throw new Error(`Expected "(" after function ${tok.value}`);
            consume();
            const arg = parseExpr();
            if (peek()?.type !== 'rparen') throw new Error(`Expected ")" after argument of ${tok.value}`);
            consume();
            return SAFE_FUNCS[tok.value](arg);
          }
          throw new Error(`Unknown identifier "${tok.value}"`);
        }
        if (tok.type === 'lparen') {
          consume();
          const val = parseExpr();
          if (peek()?.type !== 'rparen') throw new Error('Unmatched "("');
          consume();
          return val;
        }
        throw new Error('Unexpected token in expression.');
      } finally {
        depth--;
      }
    };

    const value = parseExpr();
    if (pos !== tokens.length) throw new Error('Unexpected trailing tokens in expression.');
    if (!Number.isFinite(value)) throw new Error('Computed result is not a finite real number.');

    const rounded = Math.round(value * 1e8) / 1e8;
    return {
      solved: true,
      source: 'deterministic_calculation',
      verified: true,
      kind: 'arithmetic',
      input: clean,
      resultText: String(rounded),
      numericValue: rounded,
      steps: [
        { stepNumber: 1, label: 'Parse Expression', expression: clean, explanation: 'Tokenized using safe precedence rules (parentheses, exponents, multiply/divide, add/subtract).' },
        { stepNumber: 2, label: 'Deterministic Evaluation', expression: `${clean} = ${rounded}`, explanation: `Exact computed numeric value is ${rounded}.` },
      ],
    };
  } catch (err: any) {
    return {
      solved: false,
      source: 'deterministic_calculation',
      verified: false,
      kind: 'arithmetic',
      input: clean,
      resultText: '',
      steps: [],
      error: String(err?.message || 'Unable to evaluate expression'),
    };
  }
}

// ============================================================================
// 2. Linear & Quadratic Equation Solvers
// ============================================================================

export function solveLinearEquation(a: number, b: number, c: number): DeterministicReasonResult {
  const eq = `${a}x + (${b}) = ${c}`;
  if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(c) || a === 0) {
    return {
      solved: false,
      source: 'deterministic_calculation',
      verified: false,
      kind: 'linear_equation',
      input: eq,
      resultText: '',
      steps: [],
      error: 'Coefficient a must be a non-zero finite number.',
    };
  }
  const rhs = c - b;
  const x = Math.round((rhs / a) * 1e6) / 1e6;
  return {
    solved: true,
    source: 'deterministic_calculation',
    verified: true,
    kind: 'linear_equation',
    input: eq,
    resultText: `x = ${x}`,
    numericValue: x,
    steps: [
      { stepNumber: 1, label: 'Isolate variable term', expression: `${a}x = ${c} - (${b}) = ${rhs}`, explanation: `Subtract ${b} from both sides.` },
      { stepNumber: 2, label: 'Divide by coefficient', expression: `x = ${rhs} / ${a} = ${x}`, explanation: `Divide both sides by ${a}.` },
      { stepNumber: 3, label: 'Verify solution', expression: `${a}(${x}) + (${b}) = ${Math.round((a * x + b) * 1e6) / 1e6}`, explanation: 'Substituted x back into the original equation.' },
    ],
  };
}

export function solveQuadraticEquation(a: number, b: number, c: number): DeterministicReasonResult {
  const eq = `${a}x^2 + (${b})x + (${c}) = 0`;
  if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(c) || a === 0) {
    return {
      solved: false,
      source: 'deterministic_calculation',
      verified: false,
      kind: 'quadratic_equation',
      input: eq,
      resultText: '',
      steps: [],
      error: 'Quadratic coefficient a must be non-zero.',
    };
  }
  const disc = b * b - 4 * a * c;
  if (disc < 0) {
    return {
      solved: true,
      source: 'deterministic_calculation',
      verified: true,
      kind: 'quadratic_equation',
      input: eq,
      resultText: `No real roots (discriminant Δ = ${disc} < 0)`,
      steps: [
        { stepNumber: 1, label: 'Compute Discriminant', expression: `Δ = (${b})^2 - 4(${a})(${c}) = ${disc}`, explanation: 'A negative discriminant indicates two complex conjugate roots.' },
      ],
    };
  }
  const sqrtD = Math.sqrt(disc);
  const r1 = Math.round(((-b + sqrtD) / (2 * a)) * 1e6) / 1e6;
  const r2 = Math.round(((-b - sqrtD) / (2 * a)) * 1e6) / 1e6;
  return {
    solved: true,
    source: 'deterministic_calculation',
    verified: true,
    kind: 'quadratic_equation',
    input: eq,
    resultText: disc === 0 ? `x = ${r1} (repeated root)` : `x1 = ${r1}, x2 = ${r2}`,
    numericValue: disc === 0 ? [r1] : [r1, r2],
    steps: [
      { stepNumber: 1, label: 'Compute Discriminant', expression: `Δ = (${b})^2 - 4(${a})(${c}) = ${disc}`, explanation: 'Determines number and nature of real roots.' },
      { stepNumber: 2, label: 'Apply Quadratic Formula', expression: `x = (-${b} ± √${disc}) / (2 * ${a})`, explanation: `Computed exact real roots: ${disc === 0 ? r1 : `${r1} and ${r2}`}.` },
    ],
  };
}

// ============================================================================
// 3. Symbolic Polynomial Derivative (Power Rule)
// ============================================================================

export function differentiatePolynomial(polyInput: string): DeterministicReasonResult {
  const clean = polyInput.replace(/\s+/g, '').replace(/^d\/dx\(?/i, '').replace(/\)$/, '');
  // Match terms like +3x^2, -4x, +x^3, -5
  const termRegex = /([+-]?(?:\d+(?:\.\d+)?))?(x)(?:\^(\d+))?|([+-]?\d+(?:\.\d+)?)/gi;
  const derivedTerms: string[] = [];
  const steps: ReasoningStep[] = [];
  let match: RegExpExecArray | null;
  let stepNo = 1;
  let matchedChars = 0;

  while ((match = termRegex.exec(clean)) !== null) {
    if (!match[0]) break;
    matchedChars += match[0].length;
    if (match[2]) {
      // x term
      const rawCoeff = match[1];
      const coeff = rawCoeff === undefined || rawCoeff === '' || rawCoeff === '+' ? 1 : rawCoeff === '-' ? -1 : Number(rawCoeff);
      const power = match[3] ? Number(match[3]) : 1;
      const newCoeff = coeff * power;
      const newPower = power - 1;
      let termStr = '';
      if (newPower === 0) termStr = `${newCoeff}`;
      else if (newPower === 1) termStr = `${newCoeff}x`;
      else termStr = `${newCoeff}x^${newPower}`;
      derivedTerms.push(newCoeff >= 0 && derivedTerms.length > 0 ? `+ ${termStr}` : termStr);
      steps.push({
        stepNumber: stepNo++,
        label: `Power rule on ${match[0]}`,
        expression: `d/dx(${match[0]}) = ${termStr}`,
        explanation: `Multiply coefficient ${coeff} by exponent ${power} and reduce exponent to ${newPower}.`,
      });
    } else if (match[4]) {
      steps.push({
        stepNumber: stepNo++,
        label: `Constant rule on ${match[4]}`,
        expression: `d/dx(${match[4]}) = 0`,
        explanation: 'The derivative of any constant is 0.',
      });
    }
  }

  if (matchedChars === 0 || steps.length === 0) {
    return {
      solved: false,
      source: 'deterministic_calculation',
      verified: false,
      kind: 'derivative',
      input: polyInput,
      resultText: '',
      steps: [],
      error: 'Provide a polynomial in x such as "3x^2 + 4x - 5".',
    };
  }

  const resultText = derivedTerms.length > 0 ? derivedTerms.join(' ').replace(/\+\s*-/g, '- ') : '0';
  return {
    solved: true,
    source: 'deterministic_calculation',
    verified: true,
    kind: 'derivative',
    input: polyInput,
    resultText: `d/dx = ${resultText}`,
    steps,
  };
}

// ============================================================================
// 4. Deterministic Matrix Multiplication Verifier
// ============================================================================

export function multiplyMatrices(A: number[][], B: number[][]): DeterministicReasonResult {
  const rowsA = A.length;
  const colsA = A[0]?.length || 0;
  const rowsB = B.length;
  const colsB = B[0]?.length || 0;

  if (rowsA === 0 || colsA === 0 || rowsB === 0 || colsB === 0 || rowsA > 6 || colsB > 6) {
    return {
      solved: false,
      source: 'deterministic_calculation',
      verified: false,
      kind: 'matrix_multiply',
      input: `${rowsA}x${colsA} * ${rowsB}x${colsB}`,
      resultText: '',
      steps: [],
      error: 'Matrices must be non-empty and at most 6x6 for step-by-step classroom verification.',
    };
  }
  if (colsA !== rowsB) {
    return {
      solved: false,
      source: 'deterministic_calculation',
      verified: false,
      kind: 'matrix_multiply',
      input: `${rowsA}x${colsA} * ${rowsB}x${colsB}`,
      resultText: '',
      steps: [],
      error: `Incompatible dimensions: A is ${rowsA}x${colsA} and B is ${rowsB}x${colsB} (cols of A must equal rows of B).`,
    };
  }

  const C: number[][] = Array.from({ length: rowsA }, () => Array(colsB).fill(0));
  const steps: ReasoningStep[] = [];
  let sIdx = 1;

  for (let i = 0; i < rowsA; i++) {
    for (let j = 0; j < colsB; j++) {
      const products: string[] = [];
      let sum = 0;
      for (let k = 0; k < colsA; k++) {
        const aVal = Number(A[i][k]);
        const bVal = Number(B[k][j]);
        if (!Number.isFinite(aVal) || !Number.isFinite(bVal)) {
          return {
            solved: false,
            source: 'deterministic_calculation',
            verified: false,
            kind: 'matrix_multiply',
            input: `${rowsA}x${colsA} * ${rowsB}x${colsB}`,
            resultText: '',
            steps: [],
            error: 'Matrix entries must be finite numbers.',
          };
        }
        sum += aVal * bVal;
        products.push(`(${aVal}×${bVal})`);
      }
      C[i][j] = Math.round(sum * 1e6) / 1e6;
      if (steps.length < 9) {
        steps.push({
          stepNumber: sIdx++,
          label: `Entry C[${i + 1}][${j + 1}]`,
          expression: `${products.join(' + ')} = ${C[i][j]}`,
          explanation: `Dot product of row ${i + 1} of A with column ${j + 1} of B.`,
        });
      }
    }
  }

  return {
    solved: true,
    source: 'deterministic_calculation',
    verified: true,
    kind: 'matrix_multiply',
    input: `${rowsA}x${colsA} * ${rowsB}x${colsB}`,
    resultText: JSON.stringify(C),
    numericValue: C,
    steps,
  };
}

// ============================================================================
// 5. Scientific & CS Formula Verifier
// ============================================================================

export function computeScientificFormula(
  formulaId: 'newtons_second_law' | 'kinetic_energy' | 'ohms_law' | 'gradient_descent_step' | 'binary_search_steps',
  vars: Record<string, number>
): DeterministicReasonResult {
  switch (formulaId) {
    case 'newtons_second_law': {
      const { m, a } = vars;
      const F = Math.round(m * a * 1e6) / 1e6;
      return {
        solved: Number.isFinite(F),
        source: 'deterministic_calculation',
        verified: Number.isFinite(F),
        kind: 'formula',
        input: `F = m * a (m=${m} kg, a=${a} m/s^2)`,
        resultText: `F = ${F} N`,
        numericValue: F,
        steps: [{ stepNumber: 1, label: "Newton's Second Law", expression: `F = ${m} × ${a} = ${F} N`, explanation: 'Net force equals mass multiplied by acceleration.' }],
      };
    }
    case 'kinetic_energy': {
      const { m, v } = vars;
      const KE = Math.round(0.5 * m * v * v * 1e6) / 1e6;
      return {
        solved: Number.isFinite(KE),
        source: 'deterministic_calculation',
        verified: Number.isFinite(KE),
        kind: 'formula',
        input: `KE = 0.5 * m * v^2 (m=${m} kg, v=${v} m/s)`,
        resultText: `KE = ${KE} J`,
        numericValue: KE,
        steps: [{ stepNumber: 1, label: 'Kinetic Energy', expression: `KE = 0.5 × ${m} × (${v})^2 = ${KE} J`, explanation: 'Kinetic energy scales linearly with mass and quadratically with speed.' }],
      };
    }
    case 'ohms_law': {
      const { I, R } = vars;
      const V = Math.round(I * R * 1e6) / 1e6;
      return {
        solved: Number.isFinite(V),
        source: 'deterministic_calculation',
        verified: Number.isFinite(V),
        kind: 'formula',
        input: `V = I * R (I=${I} A, R=${R} Ω)`,
        resultText: `V = ${V} V`,
        numericValue: V,
        steps: [{ stepNumber: 1, label: "Ohm's Law", expression: `V = ${I} × ${R} = ${V} V`, explanation: 'Voltage drop equals current times resistance.' }],
      };
    }
    case 'gradient_descent_step': {
      const { w, lr, grad } = vars;
      const wNext = Math.round((w - lr * grad) * 1e6) / 1e6;
      return {
        solved: Number.isFinite(wNext),
        source: 'deterministic_calculation',
        verified: Number.isFinite(wNext),
        kind: 'formula',
        input: `w_new = w - lr * grad (w=${w}, lr=${lr}, grad=${grad})`,
        resultText: `w_new = ${wNext}`,
        numericValue: wNext,
        steps: [{ stepNumber: 1, label: 'Parameter Update', expression: `w_new = ${w} - (${lr} × ${grad}) = ${wNext}`, explanation: 'Step opposite the gradient scaled by learning rate.' }],
      };
    }
    case 'binary_search_steps': {
      const n = Math.max(1, Math.floor(vars.n));
      const maxSteps = Math.ceil(Math.log2(n)) + 1;
      return {
        solved: Number.isFinite(maxSteps),
        source: 'deterministic_calculation',
        verified: Number.isFinite(maxSteps),
        kind: 'formula',
        input: `max comparisons for n=${n}`,
        resultText: `At most ${maxSteps} comparisons (O(log2 n))`,
        numericValue: maxSteps,
        steps: [{ stepNumber: 1, label: 'Halving Bound', expression: `ceil(log2(${n})) + 1 = ${maxSteps}`, explanation: 'Each comparison halves the remaining sorted search interval.' }],
      };
    }
  }
}

/**
 * Convenience dispatcher that detects arithmetic, linear equations, or simple derivatives
 * from a learner's natural query string without ever running eval().
 */
export function reasonAboutQuery(query: string): DeterministicReasonResult {
  const q = query.trim();

  // 1. Derivative request: "derivative of 3x^2 + 4x - 5" or "d/dx (x^3 + 2x)"
  const derivMatch = q.match(/(?:derivative\s+of|differentiate|d\/dx)\s*\(?([0-9xX^+\-.\s]+)\)?/i);
  if (derivMatch?.[1]) {
    return differentiatePolynomial(derivMatch[1]);
  }

  // 2. Linear equation: "solve 2x + 5 = 17" or "3x - 4 = 11"
  const linMatch = q.match(/([+-]?\d+(?:\.\d+)?)\s*x\s*([+-]\s*\d+(?:\.\d+)?)?\s*=\s*([+-]?\d+(?:\.\d+)?)/i);
  if (linMatch && !q.includes('^')) {
    const a = Number(linMatch[1]);
    const b = linMatch[2] ? Number(linMatch[2].replace(/\s+/g, '')) : 0;
    const c = Number(linMatch[3]);
    return solveLinearEquation(a, b, c);
  }

  // 3. Pure math expression (arithmetic/functions)
  const cleanedExpr = q.replace(/^(?:calculate|compute|evaluate|what is|solve)\s+/i, '').replace(/\?$/, '').trim();
  if (/^[0-9a-zA-Z+\-*/^().\s×÷−]+$/.test(cleanedExpr) && /[0-9]/.test(cleanedExpr) && /[+\-*/^×÷−(]/.test(cleanedExpr)) {
    return evaluateSafeArithmetic(cleanedExpr);
  }

  return {
    solved: false,
    source: 'deterministic_calculation',
    verified: false,
    kind: 'unsupported',
    input: q,
    resultText: '',
    steps: [],
    error: 'Query is not a direct deterministic mathematical expression; use conceptual explanation.',
  };
}
