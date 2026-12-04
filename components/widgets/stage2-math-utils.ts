import { clampNumber, formatIndoNumber, snapStepNumber } from './math-utils';

export function parseStringParam<T extends string>(
  params: Record<string, string | number | boolean> | undefined,
  key: string,
  allowed: readonly T[],
  fallback: T,
): T {
  if (!params) return fallback;
  const raw = params[key];
  if (typeof raw === 'string' && (allowed as readonly string[]).includes(raw)) {
    return raw as T;
  }
  return fallback;
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x === 0 ? 1 : x;
}

export interface ReducedFraction {
  num: number;
  den: number;
  value: number;
  latex: string;
  display: string;
}

export function reduceFraction(numerator: number, denominator: number): ReducedFraction {
  if (denominator === 0) {
    throw new Error('Penyebut pecahan tidak boleh nol.');
  }
  const sign = (numerator < 0 ? -1 : 1) * (denominator < 0 ? -1 : 1);
  const absNum = Math.abs(Math.round(numerator));
  const absDen = Math.abs(Math.round(denominator));
  if (absNum === 0) {
    return { num: 0, den: 1, value: 0, latex: '0', display: '0' };
  }
  const divisor = gcd(absNum, absDen);
  const num = sign * (absNum / divisor);
  const den = absDen / divisor;
  const value = num / den;
  if (den === 1) {
    const str = String(num);
    return { num, den: 1, value, latex: str, display: str };
  }
  const absReduced = Math.abs(num);
  const prefix = num < 0 ? '-' : '';
  return {
    num,
    den,
    value,
    latex: `${prefix}\\frac{${absReduced}}{${den}}`,
    display: `${prefix}${absReduced}/${den}`,
  };
}

function toLatexDecimal(value: number, maxDecimals = 4): string {
  const safe = Math.abs(value) < 1e-9 ? 0 : value;
  return String(Number(safe.toFixed(maxDecimals)));
}

function formatSignedConstant(val: number): string {
  if (Math.abs(val) < 1e-9) return '';
  return val > 0 ? ` + ${toLatexDecimal(val, 2)}` : ` - ${toLatexDecimal(Math.abs(val), 2)}`;
}

/* -------------------------------------------------------------------------- */
/* Widget 1: Barisan dan Deret (sequence-series-explorer)                     */
/* -------------------------------------------------------------------------- */

export type SequenceMode = 'arithmetic' | 'geometric';
export type SequenceStatusKind =
  'arith-inc' | 'arith-dec' | 'arith-const' | 'geom-convergent' | 'geom-divergent';

export interface SequenceTerm {
  index: number;
  value: number;
}

export interface SequenceSeriesModel {
  mode: SequenceMode;
  a: number;
  diff: number;
  ratio: number;
  n: number;
  terms: SequenceTerm[];
  un: number;
  sn: number;
  isConvergent: boolean;
  sInfinity: number | null;
  unLatex: string;
  snLatex: string;
  sInfLatex: string | null;
  statusKind: SequenceStatusKind;
  statusLabel: string;
}

export function computeSequenceSeriesModel(
  mode: SequenceMode,
  rawA: number,
  rawDiff: number,
  rawRatio: number,
  rawN: number,
): SequenceSeriesModel {
  const a = Math.round(clampNumber(rawA, -6, 8));
  const diff = Math.round(clampNumber(rawDiff, -4, 5));
  const ratio = snapStepNumber(rawRatio, -1.5, 2, 0.25);
  const n = Math.round(clampNumber(rawN, 1, 8));

  const terms: SequenceTerm[] = [];

  for (let i = 1; i <= n; i++) {
    const val =
      mode === 'arithmetic' ? a + (i - 1) * diff : Number((a * Math.pow(ratio, i - 1)).toFixed(6));
    terms.push({ index: i, value: val });
  }

  const un = terms[terms.length - 1]!.value;
  const sn =
    mode === 'arithmetic'
      ? (n / 2) * (2 * a + (n - 1) * diff)
      : Math.abs(ratio - 1) < 1e-9
        ? n * a
        : Number(((a * (Math.pow(ratio, n) - 1)) / (ratio - 1)).toFixed(6));

  const isConvergent = mode === 'geometric' && Math.abs(ratio) < 1 - 1e-9;
  const sInfinity = isConvergent ? Number((a / (1 - ratio)).toFixed(6)) : null;

  const aLatex = toLatexDecimal(a, 0);
  const bLatex = diff < 0 ? `(${diff})` : `${diff}`;
  const rLatex = ratio < 0 ? `(${toLatexDecimal(ratio, 2)})` : toLatexDecimal(ratio, 2);
  const unValLatex = toLatexDecimal(un, 3);
  const snValLatex = toLatexDecimal(sn, 3);

  let unLatex = '';
  let snLatex = '';
  let sInfLatex: string | null = null;
  let statusKind: SequenceStatusKind;
  let statusLabel: string;

  if (mode === 'arithmetic') {
    unLatex = `U_{${n}} = ${aLatex} + (${n} - 1) \\cdot ${bLatex} = ${unValLatex}`;
    snLatex = `S_{${n}} = \\frac{${n}}{2}\\left(2(${aLatex}) + (${n} - 1)\\cdot ${bLatex}\\right) = ${snValLatex}`;

    if (diff > 0) {
      statusKind = 'arith-inc';
      statusLabel = `Aritmetika naik (b = +${diff})`;
    } else if (diff < 0) {
      statusKind = 'arith-dec';
      statusLabel = `Aritmetika turun (b = ${diff})`;
    } else {
      statusKind = 'arith-const';
      statusLabel = 'Aritmetika konstan (b = 0)';
    }
  } else {
    unLatex = `U_{${n}} = ${aLatex} \\cdot ${rLatex}^{${n - 1}} = ${unValLatex}`;
    if (Math.abs(ratio - 1) < 1e-9) {
      snLatex = `S_{${n}} = ${n} \\cdot ${aLatex} = ${snValLatex}`;
    } else {
      snLatex = `S_{${n}} = ${aLatex} \\cdot \\frac{${rLatex}^{${n}} - 1}{${toLatexDecimal(ratio, 2)} - 1} = ${snValLatex}`;
    }

    if (isConvergent && sInfinity !== null) {
      const denomLatex = toLatexDecimal(1 - ratio, 2);
      sInfLatex = `S_{\\infty} = \\frac{${aLatex}}{1 - ${rLatex}} = \\frac{${aLatex}}{${denomLatex}} = ${toLatexDecimal(sInfinity, 3)}`;
      statusKind = 'geom-convergent';
      statusLabel = `Konvergen (|r| = ${formatIndoNumber(Math.abs(ratio), 2)} < 1)`;
    } else {
      sInfLatex = `|r| = ${toLatexDecimal(Math.abs(ratio), 2)} \\ge 1 \\Rightarrow S_{\\infty} \\text{ tidak ada (divergen)}`;
      statusKind = 'geom-divergent';
      statusLabel = `Divergen (|r| = ${formatIndoNumber(Math.abs(ratio), 2)} ≥ 1)`;
    }
  }

  // Silence unused import lint if needed — formatIndoNumber is used above
  return {
    mode,
    a,
    diff,
    ratio,
    n,
    terms,
    un,
    sn,
    isConvergent,
    sInfinity,
    unLatex,
    snLatex,
    sInfLatex,
    statusKind,
    statusLabel,
  };
}

/* -------------------------------------------------------------------------- */
/* Widget 2: Garis Bilangan PtLSV & Nilai Mutlak                              */
/* -------------------------------------------------------------------------- */

export type InequalityMode = 'ptlsv' | 'abs';
export type InequalityOp = 'lt' | 'lte' | 'gt' | 'gte';
export type InequalitySolutionKind =
  'ray' | 'between' | 'outside' | 'point' | 'all' | 'all-except' | 'empty';

export interface SolutionInterval {
  from: number | null; // null => -infinity
  to: number | null; // null => +infinity
  fromInclusive: boolean;
  toInclusive: boolean;
}

export interface InequalityBoundaryPoint {
  value: number;
  inclusive: boolean;
  label: string;
}

export interface InequalityNumberlineModel {
  mode: InequalityMode;
  op: InequalityOp;
  effectiveOp: InequalityOp;
  flipped: boolean;
  a: number;
  b: number;
  c: number;
  p: number;
  k: number;
  testX: number;
  solutionKind: InequalitySolutionKind;
  intervals: SolutionInterval[];
  boundaries: InequalityBoundaryPoint[];
  satisfiesTest: boolean;
  initialLatex: string;
  stepLatex: string;
  solutionSetLatex: string;
  testEvalLatex: string;
}

export function opToLatex(op: InequalityOp): string {
  switch (op) {
    case 'lt':
      return '\\lt';
    case 'lte':
      return '\\le';
    case 'gt':
      return '\\gt';
    case 'gte':
      return '\\ge';
  }
}

export function opToSymbol(op: InequalityOp): string {
  switch (op) {
    case 'lt':
      return '<';
    case 'lte':
      return '≤';
    case 'gt':
      return '>';
    case 'gte':
      return '≥';
  }
}

export function flipInequalityOp(op: InequalityOp): InequalityOp {
  switch (op) {
    case 'lt':
      return 'gt';
    case 'lte':
      return 'gte';
    case 'gt':
      return 'lt';
    case 'gte':
      return 'lte';
  }
}

export function normalizeNonZeroA(value: number, prev?: number): number {
  const rounded = Math.round(clampNumber(value, -4, 4));
  if (rounded !== 0) return rounded;
  if (prev !== undefined && prev > 0) return -1;
  return 1;
}

function compareOp(lhs: number, rhs: number, op: InequalityOp): boolean {
  const eps = 1e-9;
  switch (op) {
    case 'lt':
      return lhs < rhs - eps;
    case 'lte':
      return lhs <= rhs + eps;
    case 'gt':
      return lhs > rhs + eps;
    case 'gte':
      return lhs >= rhs - eps;
  }
}

function formatLinearAxPlusB(a: number, b: number): string {
  const aPart = a === 1 ? 'x' : a === -1 ? '-x' : `${a}x`;
  return `${aPart}${formatSignedConstant(b)}`;
}

function formatAbsInner(p: number): string {
  if (p === 0) return '|x|';
  return p > 0 ? `|x - ${p}|` : `|x + ${Math.abs(p)}|`;
}

export interface InequalityInput {
  mode: InequalityMode;
  op: InequalityOp;
  a: number;
  b: number;
  c: number;
  p: number;
  k: number;
  testX: number;
}

export function computeInequalityNumberlineModel(
  input: InequalityInput,
): InequalityNumberlineModel {
  const mode = input.mode;
  const op = input.op;
  const a = normalizeNonZeroA(input.a);
  const b = Math.round(clampNumber(input.b, -8, 8));
  const c = Math.round(clampNumber(input.c, -10, 10));
  const p = Math.round(clampNumber(input.p, -5, 5));
  const k = Math.round(clampNumber(input.k, 0, 6));
  const testX = snapStepNumber(input.testX, -10, 10, 0.5);

  if (mode === 'ptlsv') {
    const flipped = a < 0;
    const effectiveOp = flipped ? flipInequalityOp(op) : op;
    const rhsStep = c - b;
    const bound = reduceFraction(rhsStep, a);
    const inclusive = effectiveOp === 'lte' || effectiveOp === 'gte';
    const isLeftRay = effectiveOp === 'lt' || effectiveOp === 'lte';

    const intervals: SolutionInterval[] = isLeftRay
      ? [{ from: null, to: bound.value, fromInclusive: false, toInclusive: inclusive }]
      : [{ from: bound.value, to: null, fromInclusive: inclusive, toInclusive: false }];

    const boundaries: InequalityBoundaryPoint[] = [
      { value: bound.value, inclusive, label: bound.display },
    ];

    const lhsVal = a * testX + b;
    const satisfiesTest = compareOp(lhsVal, c, op);

    const initialLatex = `${formatLinearAxPlusB(a, b)} ${opToLatex(op)} ${c}`;
    const stepLatex = `${a}x ${opToLatex(op)} ${rhsStep} \\Rightarrow x ${opToLatex(effectiveOp)} ${bound.latex}`;
    const intervalBoundStr = inclusive ? `[${bound.latex}, \\infty)` : `(${bound.latex}, \\infty)`;
    const leftIntervalStr = inclusive ? `(-\\infty, ${bound.latex}]` : `(-\\infty, ${bound.latex})`;
    const solutionSetLatex = `\\{x \\mid x ${opToLatex(effectiveOp)} ${bound.latex}\\} = ${
      isLeftRay ? leftIntervalStr : intervalBoundStr
    }`;

    const xLatex = toLatexDecimal(testX, 1);
    const lhsLatex = toLatexDecimal(lhsVal, 2);
    const testEvalLatex = `${a}(${xLatex})${formatSignedConstant(b)} = ${lhsLatex} \\;${
      satisfiesTest ? opToLatex(op) : '\\not' + opToLatex(op)
    }\\; ${c}`;

    return {
      mode,
      op,
      effectiveOp,
      flipped,
      a,
      b,
      c,
      p,
      k,
      testX,
      solutionKind: 'ray',
      intervals,
      boundaries,
      satisfiesTest,
      initialLatex,
      stepLatex,
      solutionSetLatex,
      testEvalLatex,
    };
  }

  // Mode: Nilai Mutlak |x - p| [] k
  const absExpr = formatAbsInner(p);
  const initialLatex = `${absExpr} ${opToLatex(op)} ${k}`;
  const absVal = Math.abs(testX - p);
  const satisfiesTest = compareOp(absVal, k, op);
  const xLatex = toLatexDecimal(testX, 1);
  const diffLatex =
    p === 0 ? `|${xLatex}|` : p > 0 ? `|${xLatex} - ${p}|` : `|${xLatex} + ${Math.abs(p)}|`;
  const testEvalLatex = `${diffLatex} = ${toLatexDecimal(absVal, 2)} \\;${
    satisfiesTest ? opToLatex(op) : '\\not' + opToLatex(op)
  }\\; ${k}`;

  if (k === 0) {
    if (op === 'lt') {
      return {
        mode,
        op,
        effectiveOp: op,
        flipped: false,
        a,
        b,
        c,
        p,
        k,
        testX,
        solutionKind: 'empty',
        intervals: [],
        boundaries: [],
        satisfiesTest,
        initialLatex,
        stepLatex: `${absExpr} \\ge 0 \\text{ selalu benar, sehingga } ${absExpr} \\lt 0 \\text{ tidak punya solusi.}`,
        solutionSetLatex: '\\text{HP} = \\varnothing',
        testEvalLatex,
      };
    }
    if (op === 'lte') {
      return {
        mode,
        op,
        effectiveOp: op,
        flipped: false,
        a,
        b,
        c,
        p,
        k,
        testX,
        solutionKind: 'point',
        intervals: [{ from: p, to: p, fromInclusive: true, toInclusive: true }],
        boundaries: [{ value: p, inclusive: true, label: String(p) }],
        satisfiesTest,
        initialLatex,
        stepLatex: `${absExpr} \\le 0 \\iff x - (${p}) = 0 \\iff x = ${p}`,
        solutionSetLatex: `\\text{HP} = \\{${p}\\}`,
        testEvalLatex,
      };
    }
    if (op === 'gt') {
      return {
        mode,
        op,
        effectiveOp: op,
        flipped: false,
        a,
        b,
        c,
        p,
        k,
        testX,
        solutionKind: 'all-except',
        intervals: [
          { from: null, to: p, fromInclusive: false, toInclusive: false },
          { from: p, to: null, fromInclusive: false, toInclusive: false },
        ],
        boundaries: [{ value: p, inclusive: false, label: String(p) }],
        satisfiesTest,
        initialLatex,
        stepLatex: `${absExpr} \\gt 0 \\iff x \\neq ${p}`,
        solutionSetLatex: `\\text{HP} = \\{x \\in \\mathbb{R} \\mid x \\neq ${p}\\}`,
        testEvalLatex,
      };
    }
    // op === 'gte'
    return {
      mode,
      op,
      effectiveOp: op,
      flipped: false,
      a,
      b,
      c,
      p,
      k,
      testX,
      solutionKind: 'all',
      intervals: [{ from: null, to: null, fromInclusive: false, toInclusive: false }],
      boundaries: [],
      satisfiesTest,
      initialLatex,
      stepLatex: `${absExpr} \\ge 0 \\text{ selalu dipenuhi oleh semua bilangan real } x.`,
      solutionSetLatex: '\\text{HP} = \\mathbb{R} = (-\\infty, \\infty)',
      testEvalLatex,
    };
  }

  // k > 0
  const left = p - k;
  const right = p + k;
  const inclusive = op === 'lte' || op === 'gte';
  const isBetween = op === 'lt' || op === 'lte';

  if (isBetween) {
    const opStr = opToLatex(op);
    const lBr = inclusive ? '[' : '(';
    const rBr = inclusive ? ']' : ')';
    return {
      mode,
      op,
      effectiveOp: op,
      flipped: false,
      a,
      b,
      c,
      p,
      k,
      testX,
      solutionKind: 'between',
      intervals: [{ from: left, to: right, fromInclusive: inclusive, toInclusive: inclusive }],
      boundaries: [
        { value: left, inclusive, label: String(left) },
        { value: right, inclusive, label: String(right) },
      ],
      satisfiesTest,
      initialLatex,
      stepLatex: `-${k} ${opStr} x${p === 0 ? '' : p > 0 ? ` - ${p}` : ` + ${Math.abs(p)}`} ${opStr} ${k} \\Rightarrow ${left} ${opStr} x ${opStr} ${right}`,
      solutionSetLatex: `\\{x \\mid ${left} ${opStr} x ${opStr} ${right}\\} = ${lBr}${left}, ${right}${rBr}`,
      testEvalLatex,
    };
  }

  const leftOp = op === 'gt' ? '\\lt' : '\\le';
  const rightOp = op === 'gt' ? '\\gt' : '\\ge';
  const lClose = inclusive ? ']' : ')';
  const rOpen = inclusive ? '[' : '(';

  return {
    mode,
    op,
    effectiveOp: op,
    flipped: false,
    a,
    b,
    c,
    p,
    k,
    testX,
    solutionKind: 'outside',
    intervals: [
      { from: null, to: left, fromInclusive: false, toInclusive: inclusive },
      { from: right, to: null, fromInclusive: inclusive, toInclusive: false },
    ],
    boundaries: [
      { value: left, inclusive, label: String(left) },
      { value: right, inclusive, label: String(right) },
    ],
    satisfiesTest,
    initialLatex,
    stepLatex: `x${p === 0 ? '' : p > 0 ? ` - ${p}` : ` + ${Math.abs(p)}`} ${leftOp} -${k} \\;\\text{atau}\\; x${p === 0 ? '' : p > 0 ? ` - ${p}` : ` + ${Math.abs(p)}`} ${rightOp} ${k}`,
    solutionSetLatex: `(-\\infty, ${left}${lClose} \\cup ${rOpen}${right}, \\infty)`,
    testEvalLatex,
  };
}

/* -------------------------------------------------------------------------- */
/* Widget 3: SPLDV & PtLDV (linear-system-region-explorer)                    */
/* -------------------------------------------------------------------------- */

export type LinearSystemMode = 'spldv' | 'ptldv';
export type LinearSystemStatus = 'unique' | 'parallel' | 'coincident';

export interface Point2D {
  x: number;
  y: number;
}

/**
 * Klip poligon konveks terhadap setengah bidang a*x + b*y + c >= 0 (Sutherland-Hodgman).
 */
export function clipHalfPlanePolygon(poly: Point2D[], a: number, b: number, c: number): Point2D[] {
  if (poly.length === 0) return [];
  const eps = 1e-9;
  const evalPt = (pt: Point2D) => a * pt.x + b * pt.y + c;
  const out: Point2D[] = [];

  for (let i = 0; i < poly.length; i++) {
    const curr = poly[i]!;
    const prev = poly[(i + poly.length - 1) % poly.length]!;
    const dCurr = evalPt(curr);
    const dPrev = evalPt(prev);
    const inCurr = dCurr >= -eps;
    const inPrev = dPrev >= -eps;

    if (inCurr) {
      if (!inPrev) {
        const denom = dPrev - dCurr;
        if (Math.abs(denom) > eps) {
          const t = dPrev / denom;
          out.push({
            x: prev.x + t * (curr.x - prev.x),
            y: prev.y + t * (curr.y - prev.y),
          });
        }
      }
      out.push(curr);
    } else if (inPrev) {
      const denom = dPrev - dCurr;
      if (Math.abs(denom) > eps) {
        const t = dPrev / denom;
        out.push({
          x: prev.x + t * (curr.x - prev.x),
          y: prev.y + t * (curr.y - prev.y),
        });
      }
    }
  }

  return out;
}

export function clipLineToBox(
  m: number,
  c: number,
  minCoord = -6,
  maxCoord = 6,
): [Point2D, Point2D] | null {
  const candidates: Point2D[] = [];
  const eps = 1e-9;

  // x = minCoord & x = maxCoord
  for (const x of [minCoord, maxCoord]) {
    const y = m * x + c;
    if (y >= minCoord - eps && y <= maxCoord + eps) {
      candidates.push({ x, y: clampNumber(y, minCoord, maxCoord) });
    }
  }

  // y = minCoord & y = maxCoord (jika m != 0)
  if (Math.abs(m) > eps) {
    for (const y of [minCoord, maxCoord]) {
      const x = (y - c) / m;
      if (x >= minCoord - eps && x <= maxCoord + eps) {
        candidates.push({ x: clampNumber(x, minCoord, maxCoord), y });
      }
    }
  }

  // Deduplikasi titik yang berimpit di pojok
  const unique: Point2D[] = [];
  for (const pt of candidates) {
    if (!unique.some((u) => Math.hypot(u.x - pt.x, u.y - pt.y) < 1e-5)) {
      unique.push(pt);
    }
  }

  if (unique.length < 2) return null;
  return [unique[0]!, unique[1]!];
}

function polygonAreaAndCentroid(poly: Point2D[]): { area: number; centroid: Point2D | null } {
  if (poly.length < 3) return { area: 0, centroid: null };
  let twiceArea = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < poly.length; i++) {
    const p1 = poly[i]!;
    const p2 = poly[(i + 1) % poly.length]!;
    const cross = p1.x * p2.y - p2.x * p1.y;
    twiceArea += cross;
    cx += (p1.x + p2.x) * cross;
    cy += (p1.y + p2.y) * cross;
  }
  const area = Math.abs(twiceArea) / 2;
  if (area < 1e-4) return { area: 0, centroid: null };
  return {
    area,
    centroid: { x: cx / (3 * twiceArea), y: cy / (3 * twiceArea) },
  };
}

function formatMxPlusC(m: number, c: number): string {
  const mAbs = Math.abs(m);
  let mxPart = '';
  if (mAbs > 1e-9) {
    if (Math.abs(mAbs - 1) < 1e-9) {
      mxPart = m < 0 ? '-x' : 'x';
    } else {
      mxPart = `${toLatexDecimal(m, 1)}x`;
    }
  }

  if (!mxPart) {
    return toLatexDecimal(c, 0);
  }
  if (c === 0) return mxPart;
  return c > 0 ? `${mxPart} + ${c}` : `${mxPart} - ${Math.abs(c)}`;
}

function clipForOperator(poly: Point2D[], m: number, c: number, op: InequalityOp): Point2D[] {
  // y <= m*x + c  =>  -m*x + y - c <= 0  =>  m*x - y + c >= 0
  // y >= m*x + c  =>  -m*x + y - c >= 0
  if (op === 'lt' || op === 'lte') {
    return clipHalfPlanePolygon(poly, m, -1, c);
  }
  return clipHalfPlanePolygon(poly, -m, 1, -c);
}

export interface LinearSystemRegionInput {
  mode: LinearSystemMode;
  m1: number;
  c1: number;
  op1: InequalityOp;
  m2: number;
  c2: number;
  op2: InequalityOp;
  firstQuadrantOnly: boolean;
  testX: number;
  testY: number;
}

export interface LinearSystemRegionModel {
  mode: LinearSystemMode;
  m1: number;
  c1: number;
  op1: InequalityOp;
  m2: number;
  c2: number;
  op2: InequalityOp;
  firstQuadrantOnly: boolean;
  testX: number;
  testY: number;
  spldvStatus: LinearSystemStatus;
  intersection: Point2D | null;
  xFrac: ReducedFraction | null;
  yFrac: ReducedFraction | null;
  line1Segment: [Point2D, Point2D] | null;
  line2Segment: [Point2D, Point2D] | null;
  region1Poly: Point2D[];
  region2Poly: Point2D[];
  dhpPoly: Point2D[];
  dhpArea: number;
  dhpCentroid: Point2D | null;
  satisfies1: boolean;
  satisfies2: boolean;
  satisfiesQuadrant: boolean;
  inDhp: boolean;
  line1Latex: string;
  line2Latex: string;
  systemLatex: string;
  solutionLatex: string;
  testEval1Latex: string;
  testEval2Latex: string;
}

export function computeLinearSystemRegionModel(
  input: LinearSystemRegionInput,
): LinearSystemRegionModel {
  const mode = input.mode;
  const m1 = snapStepNumber(input.m1, -3, 3, 0.5);
  const c1 = Math.round(clampNumber(input.c1, -5, 5));
  const m2 = snapStepNumber(input.m2, -3, 3, 0.5);
  const c2 = Math.round(clampNumber(input.c2, -5, 5));
  const op1 = input.op1;
  const op2 = input.op2;
  const firstQuadrantOnly = input.firstQuadrantOnly;
  const testX = snapStepNumber(input.testX, -5, 5, 0.5);
  const testY = snapStepNumber(input.testY, -5, 5, 0.5);

  const eps = 1e-9;
  const dm = m1 - m2;
  const dc = c2 - c1;

  let spldvStatus: LinearSystemStatus;
  let intersection: Point2D | null = null;
  let xFrac: ReducedFraction | null = null;
  let yFrac: ReducedFraction | null = null;

  if (Math.abs(dm) < eps) {
    spldvStatus = Math.abs(dc) < eps ? 'coincident' : 'parallel';
  } else {
    spldvStatus = 'unique';
    // m1, m2 kelipatan 0.5 -> kalikan 2 agar bulat untuk reduksi pecahan eksak
    const dm2 = Math.round(dm * 2);
    const dc2 = Math.round(dc * 2);
    xFrac = reduceFraction(dc2, dm2);
    // y = m1 * x + c1 = (m1*2 * xFrac.num + c1 * 2 * xFrac.den) / (2 * xFrac.den)
    const m1x2 = Math.round(m1 * 2);
    yFrac = reduceFraction(m1x2 * xFrac.num + c1 * 2 * xFrac.den, 2 * xFrac.den);
    intersection = { x: xFrac.value, y: yFrac.value };
  }

  const box: Point2D[] = [
    { x: -6, y: -6 },
    { x: 6, y: -6 },
    { x: 6, y: 6 },
    { x: -6, y: 6 },
  ];

  const region1Poly = mode === 'ptldv' ? clipForOperator(box, m1, c1, op1) : [];
  const region2Poly = mode === 'ptldv' ? clipForOperator(box, m2, c2, op2) : [];

  let dhpPoly = mode === 'ptldv' ? clipForOperator(region1Poly, m2, c2, op2) : [];
  if (mode === 'ptldv' && firstQuadrantOnly) {
    dhpPoly = clipHalfPlanePolygon(dhpPoly, 1, 0, 0); // x >= 0
    dhpPoly = clipHalfPlanePolygon(dhpPoly, 0, 1, 0); // y >= 0
  }

  const { area: dhpArea, centroid: dhpCentroid } = polygonAreaAndCentroid(dhpPoly);

  const rhsTest1 = m1 * testX + c1;
  const rhsTest2 = m2 * testX + c2;
  const satisfies1 = compareOp(testY, rhsTest1, op1);
  const satisfies2 = compareOp(testY, rhsTest2, op2);
  const satisfiesQuadrant = !firstQuadrantOnly || (testX >= -eps && testY >= -eps);
  const inDhp = satisfies1 && satisfies2 && satisfiesQuadrant;

  const line1EqOp = mode === 'spldv' ? '=' : opToLatex(op1);
  const line2EqOp = mode === 'spldv' ? '=' : opToLatex(op2);
  const line1Latex = `y ${line1EqOp} ${formatMxPlusC(m1, c1)}`;
  const line2Latex = `y ${line2EqOp} ${formatMxPlusC(m2, c2)}`;

  const systemLatex =
    mode === 'ptldv' && firstQuadrantOnly
      ? `\\begin{cases} ${line1Latex} \\\\ ${line2Latex} \\\\ x \\ge 0,\\; y \\ge 0 \\end{cases}`
      : `\\begin{cases} ${line1Latex} \\\\ ${line2Latex} \\end{cases}`;

  let solutionLatex = '';
  if (mode === 'spldv') {
    if (spldvStatus === 'unique' && xFrac && yFrac) {
      solutionLatex = `(x^*, y^*) = \\left(${xFrac.latex},\\; ${yFrac.latex}\\right)`;
    } else if (spldvStatus === 'parallel') {
      solutionLatex = `m_1 = m_2 = ${toLatexDecimal(m1, 1)},\\; c_1 \\neq c_2 \\Rightarrow \\text{HP} = \\varnothing`;
    } else {
      solutionLatex = `m_1 = m_2,\\; c_1 = c_2 \\Rightarrow \\text{Tak hingga banyak solusi}`;
    }
  } else {
    solutionLatex =
      dhpArea > 0
        ? `\\text{Titik uji } (${toLatexDecimal(testX, 1)}, ${toLatexDecimal(testY, 1)}) ${inDhp ? '\\in \\text{DHP}' : '\\notin \\text{DHP}'}`
        : `\\text{Irisan pertidaksamaan kosong (DHP} = \\varnothing\\text{)}`;
  }

  const testEval1Latex = `${toLatexDecimal(testY, 1)} \\;${
    satisfies1 ? opToLatex(op1) : '\\not' + opToLatex(op1)
  }\\; ${toLatexDecimal(rhsTest1, 2)}`;
  const testEval2Latex = `${toLatexDecimal(testY, 1)} \\;${
    satisfies2 ? opToLatex(op2) : '\\not' + opToLatex(op2)
  }\\; ${toLatexDecimal(rhsTest2, 2)}`;

  return {
    mode,
    m1,
    c1,
    op1,
    m2,
    c2,
    op2,
    firstQuadrantOnly,
    testX,
    testY,
    spldvStatus,
    intersection,
    xFrac,
    yFrac,
    line1Segment: clipLineToBox(m1, c1),
    line2Segment: clipLineToBox(m2, c2),
    region1Poly,
    region2Poly,
    dhpPoly,
    dhpArea,
    dhpCentroid,
    satisfies1,
    satisfies2,
    satisfiesQuadrant,
    inDhp,
    line1Latex,
    line2Latex,
    systemLatex,
    solutionLatex,
    testEval1Latex,
    testEval2Latex,
  };
}

/* -------------------------------------------------------------------------- */
/* Widget 4: Lingkaran Satuan & Sudut Istimewa (trigonometry-unit-circle)     */
/* -------------------------------------------------------------------------- */

export interface UnitCircleModel {
  angleDeg: number;
  radianLatex: string;
  sinVal: number;
  cosVal: number;
  tanVal: number | null;
  sinLatex: string;
  cosLatex: string;
  tanLatex: string | null;
  isTanUndefined: boolean;
  quadrant: 0 | 1 | 2 | 3 | 4;
  quadrantLabel: string;
  signRuleLabel: string;
  referenceAngleDeg: number;
  relatedAngleLatex: string;
}

interface ExactFirstQuadEntry {
  sinLatex: string;
  cosLatex: string;
  tanLatex: string | null;
}

const FIRST_QUAD_EXACT: Record<number, ExactFirstQuadEntry> = {
  0: { sinLatex: '0', cosLatex: '1', tanLatex: '0' },
  15: {
    sinLatex: '\\frac{\\sqrt{6} - \\sqrt{2}}{4}',
    cosLatex: '\\frac{\\sqrt{6} + \\sqrt{2}}{4}',
    tanLatex: '2 - \\sqrt{3}',
  },
  30: {
    sinLatex: '\\frac{1}{2}',
    cosLatex: '\\frac{\\sqrt{3}}{2}',
    tanLatex: '\\frac{\\sqrt{3}}{3}',
  },
  45: { sinLatex: '\\frac{\\sqrt{2}}{2}', cosLatex: '\\frac{\\sqrt{2}}{2}', tanLatex: '1' },
  60: { sinLatex: '\\frac{\\sqrt{3}}{2}', cosLatex: '\\frac{1}{2}', tanLatex: '\\sqrt{3}' },
  75: {
    sinLatex: '\\frac{\\sqrt{6} + \\sqrt{2}}{4}',
    cosLatex: '\\frac{\\sqrt{6} - \\sqrt{2}}{4}',
    tanLatex: '2 + \\sqrt{3}',
  },
  90: { sinLatex: '1', cosLatex: '0', tanLatex: null },
};

function applySignLatex(latex: string | null, sign: 1 | -1): string | null {
  if (latex === null) return null;
  if (latex === '0' || sign === 1) return latex;
  if (latex.includes('-') && !latex.startsWith('\\frac')) {
    // Contoh: 2 - \sqrt{3} => -(2 - \sqrt{3}) = \sqrt{3} - 2
    return `-(${latex})`;
  }
  return `-${latex}`;
}

export function computeUnitCircleModel(rawAngleDeg: number): UnitCircleModel {
  const angleDeg = Math.round(snapStepNumber(rawAngleDeg, 0, 360, 15));
  const rad = (angleDeg * Math.PI) / 180;

  const rawSin = Math.sin(rad);
  const rawCos = Math.cos(rad);
  const sinVal = Math.abs(rawSin) < 1e-9 ? 0 : Number(rawSin.toFixed(4));
  const cosVal = Math.abs(rawCos) < 1e-9 ? 0 : Number(rawCos.toFixed(4));
  const isTanUndefined = angleDeg === 90 || angleDeg === 270;
  const tanVal = isTanUndefined
    ? null
    : Math.abs(sinVal / cosVal) < 1e-9
      ? 0
      : Number((sinVal / cosVal).toFixed(4));

  // Konversi derajat -> radian tereduksi
  const fracPi = reduceFraction(angleDeg, 180);
  let radianLatex: string;
  if (angleDeg === 0) {
    radianLatex = '0\\text{ rad}';
  } else if (fracPi.den === 1) {
    radianLatex = fracPi.num === 1 ? '\\pi\\text{ rad}' : `${fracPi.num}\\pi\\text{ rad}`;
  } else {
    const numPrefix = fracPi.num === 1 ? '' : String(fracPi.num);
    radianLatex = `\\frac{${numPrefix}\\pi}{${fracPi.den}}\\text{ rad}`;
  }

  let referenceAngleDeg: number;
  let quadrant: 0 | 1 | 2 | 3 | 4;
  let quadrantLabel: string;
  let signRuleLabel: string;
  let sinSign: 1 | -1 = 1;
  let cosSign: 1 | -1 = 1;
  let tanSign: 1 | -1 = 1;

  if (angleDeg === 0 || angleDeg === 360) {
    quadrant = 0;
    referenceAngleDeg = 0;
    quadrantLabel = 'Sumbu X positif';
    signRuleLabel = 'Sudut pembatas sumbu';
  } else if (angleDeg === 90) {
    quadrant = 0;
    referenceAngleDeg = 90;
    quadrantLabel = 'Sumbu Y positif';
    signRuleLabel = 'Sudut pembatas sumbu';
  } else if (angleDeg === 180) {
    quadrant = 0;
    referenceAngleDeg = 0;
    quadrantLabel = 'Sumbu X negatif';
    signRuleLabel = 'Sudut pembatas sumbu';
    cosSign = -1;
  } else if (angleDeg === 270) {
    quadrant = 0;
    referenceAngleDeg = 90;
    quadrantLabel = 'Sumbu Y negatif';
    signRuleLabel = 'Sudut pembatas sumbu';
    sinSign = -1;
  } else if (angleDeg < 90) {
    quadrant = 1;
    referenceAngleDeg = angleDeg;
    quadrantLabel = 'Kuadran I';
    signRuleLabel = 'Semua (+)';
  } else if (angleDeg < 180) {
    quadrant = 2;
    referenceAngleDeg = 180 - angleDeg;
    quadrantLabel = 'Kuadran II';
    signRuleLabel = 'Sin (+)';
    cosSign = -1;
    tanSign = -1;
  } else if (angleDeg < 270) {
    quadrant = 3;
    referenceAngleDeg = angleDeg - 180;
    quadrantLabel = 'Kuadran III';
    signRuleLabel = 'Tan (+)';
    sinSign = -1;
    cosSign = -1;
  } else {
    quadrant = 4;
    referenceAngleDeg = 360 - angleDeg;
    quadrantLabel = 'Kuadran IV';
    signRuleLabel = 'Cos (+)';
    sinSign = -1;
    tanSign = -1;
  }

  const baseEntry = FIRST_QUAD_EXACT[referenceAngleDeg]!;
  const sinLatex = applySignLatex(baseEntry.sinLatex, sinSign) ?? '0';
  const cosLatex = applySignLatex(baseEntry.cosLatex, cosSign) ?? '0';
  const tanLatex = isTanUndefined ? null : applySignLatex(baseEntry.tanLatex, tanSign);

  let relatedAngleLatex: string;
  if (quadrant === 0) {
    relatedAngleLatex = `(\\cos ${angleDeg}^\\circ,\\; \\sin ${angleDeg}^\\circ) = (${cosLatex},\\; ${sinLatex})`;
  } else if (quadrant === 1) {
    relatedAngleLatex = `\\sin(${angleDeg}^\\circ) = ${sinLatex},\\; \\cos(${angleDeg}^\\circ) = ${cosLatex}`;
  } else if (quadrant === 2) {
    relatedAngleLatex = `\\sin(${angleDeg}^\\circ) = \\sin(180^\\circ - ${referenceAngleDeg}^\\circ) = \\sin ${referenceAngleDeg}^\\circ = ${sinLatex}`;
  } else if (quadrant === 3) {
    relatedAngleLatex = `\\tan(${angleDeg}^\\circ) = \\tan(180^\\circ + ${referenceAngleDeg}^\\circ) = \\tan ${referenceAngleDeg}^\\circ = ${tanLatex}`;
  } else {
    relatedAngleLatex = `\\cos(${angleDeg}^\\circ) = \\cos(360^\\circ - ${referenceAngleDeg}^\\circ) = \\cos ${referenceAngleDeg}^\\circ = ${cosLatex}`;
  }

  return {
    angleDeg,
    radianLatex,
    sinVal,
    cosVal,
    tanVal,
    sinLatex,
    cosLatex,
    tanLatex,
    isTanUndefined,
    quadrant,
    quadrantLabel,
    signRuleLabel,
    referenceAngleDeg,
    relatedAngleLatex,
  };
}
