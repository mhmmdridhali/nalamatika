import { clampNumber, snapStepNumber } from './math-utils';
import { reduceFraction, type ReducedFraction } from './stage2-math-utils';

function toLatexDec(value: number, maxDecimals = 3): string {
  const safe = Math.abs(value) < 1e-9 ? 0 : value;
  return String(Number(safe.toFixed(maxDecimals)));
}

/* -------------------------------------------------------------------------- */
/* Widget X-06: Relasi, Fungsi, dan Grafik (function-mapping-explorer)        */
/* -------------------------------------------------------------------------- */

export type MappingPresetKey =
  'bijective' | 'injective-only' | 'surjective-only' | 'not-fn-branching' | 'not-fn-unmapped';

export interface MappingPresetConfig {
  key: MappingPresetKey;
  label: string;
  domain: readonly string[];
  codomain: readonly string[];
  pairs: ReadonlyArray<readonly [string, string]>;
}

export const MAPPING_PRESETS: readonly MappingPresetConfig[] = [
  {
    key: 'bijective',
    label: 'Bijektif (1-1 & pada)',
    domain: ['1', '2', '3'],
    codomain: ['a', 'b', 'c'],
    pairs: [
      ['1', 'a'],
      ['2', 'b'],
      ['3', 'c'],
    ],
  },
  {
    key: 'injective-only',
    label: 'Injektif (sisa kodomain)',
    domain: ['1', '2', '3'],
    codomain: ['a', 'b', 'c', 'd'],
    pairs: [
      ['1', 'a'],
      ['2', 'c'],
      ['3', 'b'],
    ],
  },
  {
    key: 'surjective-only',
    label: 'Surjektif (kodomain penuh)',
    domain: ['1', '2', '3', '4'],
    codomain: ['a', 'b', 'c'],
    pairs: [
      ['1', 'a'],
      ['2', 'b'],
      ['3', 'c'],
      ['4', 'c'],
    ],
  },
  {
    key: 'not-fn-branching',
    label: 'Bukan fungsi (bercabang)',
    domain: ['1', '2', '3'],
    codomain: ['a', 'b', 'c'],
    pairs: [
      ['1', 'a'],
      ['1', 'b'],
      ['2', 'c'],
      ['3', 'c'],
    ],
  },
  {
    key: 'not-fn-unmapped',
    label: 'Bukan fungsi (tak berpasangan)',
    domain: ['1', '2', '3'],
    codomain: ['a', 'b', 'c'],
    pairs: [
      ['1', 'a'],
      ['2', 'b'],
    ],
  },
];

export interface MappingAnalysis {
  isFunction: boolean;
  unmappedDomain: string[];
  multiMappedDomain: string[];
  isInjective: boolean;
  isSurjective: boolean;
  isBijective: boolean;
  range: string[];
  classificationKind: 'bijective' | 'injective' | 'surjective' | 'function-only' | 'not-function';
  classificationLabel: string;
  reasonText: string;
  domainLatex: string;
  codomainLatex: string;
  rangeLatex: string;
  relationLatex: string;
}

export function analyzeMappingRelation(
  domain: readonly string[],
  codomain: readonly string[],
  pairs: ReadonlyArray<readonly [string, string]>,
): MappingAnalysis {
  const outMap = new Map<string, string[]>();
  for (const d of domain) {
    outMap.set(d, []);
  }
  const uniquePairs: Array<readonly [string, string]> = [];
  for (const [d, c] of pairs) {
    if (!domain.includes(d) || !codomain.includes(c)) continue;
    if (uniquePairs.some(([pd, pc]) => pd === d && pc === c)) continue;
    uniquePairs.push([d, c]);
    outMap.get(d)!.push(c);
  }

  const unmappedDomain: string[] = [];
  const multiMappedDomain: string[] = [];
  for (const d of domain) {
    const targets = outMap.get(d) ?? [];
    if (targets.length === 0) unmappedDomain.push(d);
    if (targets.length > 1) multiMappedDomain.push(d);
  }

  const isFunction = unmappedDomain.length === 0 && multiMappedDomain.length === 0;
  const range = codomain.filter((c) => uniquePairs.some(([, pc]) => pc === c));

  const targetCounts = new Map<string, number>();
  for (const [, pc] of uniquePairs) {
    targetCounts.set(pc, (targetCounts.get(pc) ?? 0) + 1);
  }

  const isInjective = isFunction && Array.from(targetCounts.values()).every((count) => count <= 1);
  const isSurjective = isFunction && range.length === codomain.length;
  const isBijective = isInjective && isSurjective;

  let classificationKind: MappingAnalysis['classificationKind'];
  let classificationLabel: string;
  let reasonText: string;

  if (!isFunction) {
    classificationKind = 'not-function';
    classificationLabel = 'Relasi (Bukan Fungsi)';
    const parts: string[] = [];
    if (unmappedDomain.length > 0) {
      parts.push(`anggota domain {${unmappedDomain.join(', ')}} belum punya pasangan`);
    }
    if (multiMappedDomain.length > 0) {
      parts.push(`anggota domain {${multiMappedDomain.join(', ')}} bercabang lebih dari 1`);
    }
    reasonText = `Syarat fungsi gagal karena ${parts.join(' dan ')}.`;
  } else if (isBijective) {
    classificationKind = 'bijective';
    classificationLabel = 'Fungsi Bijektif (Korespondensi 1-1)';
    reasonText =
      'Setiap anggota domain tepat 1 pasangan, semua target berbeda (injektif), dan kodomain habis terpetakan (surjektif).';
  } else if (isInjective) {
    classificationKind = 'injective';
    classificationLabel = 'Fungsi Injektif (Satu-Satu)';
    reasonText =
      'Setiap pasangan di kodomain hanya menerima paling banyak 1 panah, tetapi masih ada kodomain yang belum terpetakan.';
  } else if (isSurjective) {
    classificationKind = 'surjective';
    classificationLabel = 'Fungsi Surjektif (Onto / Pada)';
    reasonText =
      'Seluruh anggota kodomain menjadi daerah hasil (R = B), meski ada anggota kodomain yang menerima > 1 panah.';
  } else {
    classificationKind = 'function-only';
    classificationLabel = 'Fungsi Biasa';
    reasonText =
      'Setiap anggota domain tepat punya 1 pasangan, namun ada kodomain yang menerima > 1 panah dan ada yang kosong.';
  }

  const domainLatex = `A = \\{${domain.join(', ')}\\}`;
  const codomainLatex = `B = \\{${codomain.join(', ')}\\}`;
  const rangeLatex =
    range.length > 0
      ? `\\text{Range } R = \\{${range.join(', ')}\\}`
      : '\\text{Range } R = \\varnothing';
  const relationLatex =
    uniquePairs.length > 0
      ? `f = \\{${uniquePairs.map(([d, c]) => `(${d}, ${c})`).join(', ')}\\}`
      : 'f = \\varnothing';

  return {
    isFunction,
    unmappedDomain,
    multiMappedDomain,
    isInjective,
    isSurjective,
    isBijective,
    range,
    classificationKind,
    classificationLabel,
    reasonText,
    domainLatex,
    codomainLatex,
    rangeLatex,
    relationLatex,
  };
}

export type VerticalCurveKind = 'linear' | 'parabola' | 'circle';

export interface VerticalLineTestModel {
  curve: VerticalCurveKind;
  xTest: number;
  intersections: Array<{ x: number; y: number }>;
  isCurveFunction: boolean;
  curveLabel: string;
  curveLatex: string;
  lineLatex: string;
  resultLatex: string;
  curvePointsTop: Array<{ x: number; y: number }>;
  curvePointsBottom: Array<{ x: number; y: number }>;
}

export function analyzeVerticalLineTest(
  curve: VerticalCurveKind,
  rawX: number,
): VerticalLineTestModel {
  const xTest = snapStepNumber(rawX, -3.5, 3.5, 0.5);
  const intersections: Array<{ x: number; y: number }> = [];
  const curvePointsTop: Array<{ x: number; y: number }> = [];
  const curvePointsBottom: Array<{ x: number; y: number }> = [];

  let curveLabel = '';
  let curveLatex = '';
  let isCurveFunction = true;

  if (curve === 'linear') {
    curveLabel = 'Garis linear f(x) = x + 1';
    curveLatex = 'y = x + 1';
    intersections.push({ x: xTest, y: Number((xTest + 1).toFixed(3)) });
    for (let x = -4; x <= 4; x += 0.25) {
      const y = x + 1;
      if (y >= -4 && y <= 4) {
        curvePointsTop.push({ x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) });
      }
    }
  } else if (curve === 'parabola') {
    curveLabel = 'Parabola f(x) = 0,5x² - 1';
    curveLatex = 'y = 0.5x^2 - 1';
    intersections.push({ x: xTest, y: Number((0.5 * xTest * xTest - 1).toFixed(3)) });
    for (let x = -3.4; x <= 3.4; x += 0.15) {
      const y = 0.5 * x * x - 1;
      if (y >= -4 && y <= 4) {
        curvePointsTop.push({ x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) });
      }
    }
  } else {
    curveLabel = 'Lingkaran x² + y² = 9';
    curveLatex = 'x^2 + y^2 = 9';
    isCurveFunction = false;
    const rad = 9 - xTest * xTest;
    if (Math.abs(rad) < 1e-9) {
      intersections.push({ x: xTest, y: 0 });
    } else if (rad > 0) {
      const yRoot = Number(Math.sqrt(rad).toFixed(3));
      intersections.push({ x: xTest, y: yRoot }, { x: xTest, y: -yRoot });
    }

    for (let i = -30; i <= 30; i++) {
      const clampedX = i / 10;
      const y = Math.sqrt(Math.max(0, 9 - clampedX * clampedX));
      curvePointsTop.push({ x: Number(clampedX.toFixed(2)), y: Number(y.toFixed(2)) });
      curvePointsBottom.push({ x: Number(clampedX.toFixed(2)), y: Number((-y).toFixed(2)) });
    }
  }

  const lineLatex = `x = ${toLatexDec(xTest, 1)}`;
  const count = intersections.length;
  const resultLatex =
    count === 0
      ? `${lineLatex} \\text{ memotong kurva di } 0 \\text{ titik (di luar domain kurva)}`
      : count === 1
        ? `${lineLatex} \\text{ memotong di } 1 \\text{ titik: } (${toLatexDec(intersections[0]!.x, 1)},\\; ${toLatexDec(intersections[0]!.y, 2)})`
        : `${lineLatex} \\text{ memotong di } 2 \\text{ titik } \\Rightarrow \\text{Bukan fungsi}`;

  return {
    curve,
    xTest,
    intersections,
    isCurveFunction,
    curveLabel,
    curveLatex,
    lineLatex,
    resultLatex,
    curvePointsTop,
    curvePointsBottom,
  };
}

/* -------------------------------------------------------------------------- */
/* Widget X-07: Grafik Fungsi Kuadrat (quadratic-parabola-explorer)           */
/* -------------------------------------------------------------------------- */

export type QuadraticDiscriminantKind = 'two-roots' | 'one-root' | 'no-real-roots';

export interface QuadraticModel {
  a: number;
  b: number;
  c: number;
  opensUp: boolean;
  discriminant: number;
  discriminantKind: QuadraticDiscriminantKind;
  vertexX: number;
  vertexY: number;
  yIntercept: number;
  roots: number[];
  curvePoints: Array<{ x: number; y: number }>;
  standardLatex: string;
  vertexFormLatex: string;
  discriminantLatex: string;
  vertexLatex: string;
  rootsLatex: string;
  statusLabel: string;
}

export function normalizeNonZeroQuadA(value: number, prev?: number): number {
  const snapped = snapStepNumber(value, -3, 3, 0.5);
  if (Math.abs(snapped) >= 1e-9) return snapped;
  if (prev !== undefined && prev > 0) return -0.5;
  return 0.5;
}

export function computeQuadraticModel(rawA: number, rawB: number, rawC: number): QuadraticModel {
  const a = normalizeNonZeroQuadA(rawA);
  const b = Math.round(clampNumber(rawB, -6, 6));
  const c = Math.round(clampNumber(rawC, -6, 6));

  const opensUp = a > 0;
  const discriminant = Number((b * b - 4 * a * c).toFixed(4));
  const vertexX = Number((-b / (2 * a)).toFixed(4));
  const vertexY = Number((a * vertexX * vertexX + b * vertexX + c).toFixed(4));
  const yIntercept = c;

  let discriminantKind: QuadraticDiscriminantKind;
  let roots: number[] = [];

  if (Math.abs(discriminant) < 1e-9) {
    discriminantKind = 'one-root';
    roots = [vertexX];
  } else if (discriminant > 0) {
    discriminantKind = 'two-roots';
    const sqrtD = Math.sqrt(discriminant);
    const r1 = Number(((-b - sqrtD) / (2 * a)).toFixed(4));
    const r2 = Number(((-b + sqrtD) / (2 * a)).toFixed(4));
    roots = r1 <= r2 ? [r1, r2] : [r2, r1];
  } else {
    discriminantKind = 'no-real-roots';
    roots = [];
  }

  const curvePoints: Array<{ x: number; y: number }> = [];
  for (let x = -6; x <= 6; x += 0.15) {
    const xr = Number(x.toFixed(2));
    const y = a * xr * xr + b * xr + c;
    if (y >= -8.5 && y <= 8.5) {
      curvePoints.push({ x: xr, y: Number(y.toFixed(3)) });
    }
  }

  const aTerm =
    Math.abs(a - 1) < 1e-9 ? 'x^2' : Math.abs(a + 1) < 1e-9 ? '-x^2' : `${toLatexDec(a, 1)}x^2`;
  const bTerm =
    b === 0 ? '' : b === 1 ? ' + x' : b === -1 ? ' - x' : b > 0 ? ` + ${b}x` : ` - ${Math.abs(b)}x`;
  const cTerm = c === 0 ? '' : c > 0 ? ` + ${c}` : ` - ${Math.abs(c)}`;
  const standardLatex = `f(x) = ${aTerm}${bTerm}${cTerm}`;

  const hLatex =
    Math.abs(vertexX) < 1e-9
      ? 'x^2'
      : vertexX > 0
        ? `(x - ${toLatexDec(vertexX, 2)})^2`
        : `(x + ${toLatexDec(Math.abs(vertexX), 2)})^2`;
  const aPrefix =
    Math.abs(a - 1) < 1e-9 ? '' : Math.abs(a + 1) < 1e-9 ? '-' : `${toLatexDec(a, 1)}`;
  const kTerm =
    Math.abs(vertexY) < 1e-9
      ? ''
      : vertexY > 0
        ? ` + ${toLatexDec(vertexY, 2)}`
        : ` - ${toLatexDec(Math.abs(vertexY), 2)}`;
  const vertexFormLatex = `f(x) = ${aPrefix}${hLatex}${kTerm}`;

  const dSuffix =
    discriminantKind === 'two-roots' ? ' \\gt 0' : discriminantKind === 'one-root' ? '' : ' \\lt 0';
  const discriminantLatex = `D = (${b})^2 - 4(${toLatexDec(a, 1)})(${c}) = ${toLatexDec(discriminant, 2)}${dSuffix}`;
  const vertexLatex = `P_{\\text{puncak}} = \\left(${toLatexDec(vertexX, 2)},\\; ${toLatexDec(vertexY, 2)}\\right)`;

  const rootsLatex =
    roots.length === 2
      ? `x_1 = ${toLatexDec(roots[0]!, 2)},\\; x_2 = ${toLatexDec(roots[1]!, 2)}`
      : roots.length === 1
        ? `x_1 = x_2 = ${toLatexDec(roots[0]!, 2)}`
        : '\\text{Tidak memotong sumbu-}x\\text{ (akar imajiner)}';

  const dirText = opensUp ? 'Terbuka ke atas' : 'Terbuka ke bawah';
  const rootText =
    discriminantKind === 'two-roots'
      ? '2 titik potong sumbu-x'
      : discriminantKind === 'one-root'
        ? 'menyinggung sumbu-x'
        : opensUp
          ? 'definit positif'
          : 'definit negatif';
  const statusLabel = `${dirText} · ${rootText}`;

  return {
    a,
    b,
    c,
    opensUp,
    discriminant,
    discriminantKind,
    vertexX,
    vertexY,
    yIntercept,
    roots,
    curvePoints,
    standardLatex,
    vertexFormLatex,
    discriminantLatex,
    vertexLatex,
    rootsLatex,
    statusLabel,
  };
}

/* -------------------------------------------------------------------------- */
/* Widget X-09: Statistika & Sebaran Data (statistics-distribution-explorer)  */
/* -------------------------------------------------------------------------- */

export type StatisticsSkewKind = 'symmetric' | 'right-skewed' | 'left-skewed';

export interface StatisticsModel {
  values: number[];
  sorted: number[];
  n: number;
  mean: number;
  median: number;
  modes: number[];
  modeFreq: number;
  q1: number;
  q3: number;
  min: number;
  max: number;
  range: number;
  iqr: number;
  stdDev: number;
  skewKind: StatisticsSkewKind;
  skewLabel: string;
  frequencies: Array<{ value: number; count: number }>;
  meanLatex: string;
  medianLatex: string;
  quartilesLatex: string;
  spreadLatex: string;
}

function computeArrayMedian(sortedSlice: readonly number[]): number {
  const m = sortedSlice.length;
  if (m === 0) return 0;
  const mid = Math.floor(m / 2);
  if (m % 2 === 1) return sortedSlice[mid]!;
  return (sortedSlice[mid - 1]! + sortedSlice[mid]!) / 2;
}

export function computeStatisticsModel(rawValues: readonly number[]): StatisticsModel {
  const values = rawValues.slice(0, 12).map((v) => Math.round(clampNumber(v, 0, 20)));
  while (values.length < 5) {
    values.push(10);
  }
  const sorted = [...values].sort((x, y) => x - y);
  const n = sorted.length;
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const mean = Number((sum / n).toFixed(2));
  const median = Number(computeArrayMedian(sorted).toFixed(2));

  const mid = Math.floor(n / 2);
  const lowerHalf = sorted.slice(0, mid);
  const upperHalf = n % 2 === 0 ? sorted.slice(mid) : sorted.slice(mid + 1);
  const q1 = Number(computeArrayMedian(lowerHalf).toFixed(2));
  const q3 = Number(computeArrayMedian(upperHalf).toFixed(2));

  const min = sorted[0]!;
  const max = sorted[n - 1]!;
  const range = max - min;
  const iqr = Number((q3 - q1).toFixed(2));

  const variance = sorted.reduce((acc, v) => acc + (v - mean) * (v - mean), 0) / n;
  const stdDev = Number(Math.sqrt(variance).toFixed(2));

  const freqMap = new Map<number, number>();
  for (const v of sorted) {
    freqMap.set(v, (freqMap.get(v) ?? 0) + 1);
  }
  const maxFreq = Math.max(...Array.from(freqMap.values()));
  const modes =
    maxFreq <= 1
      ? []
      : Array.from(freqMap.entries())
          .filter(([, count]) => count === maxFreq)
          .map(([val]) => val)
          .sort((x, y) => x - y);

  const frequencies = Array.from(freqMap.entries())
    .sort(([a], [b]) => a - b)
    .map(([value, count]) => ({ value, count }));

  const diffMeanMedian = mean - median;
  let skewKind: StatisticsSkewKind;
  let skewLabel: string;
  if (Math.abs(diffMeanMedian) <= 0.35) {
    skewKind = 'symmetric';
    skewLabel = 'Sebaran relatif simetris';
  } else if (diffMeanMedian > 0) {
    skewKind = 'right-skewed';
    skewLabel = 'Condong ke kanan (mean tertarik nilai besar)';
  } else {
    skewKind = 'left-skewed';
    skewLabel = 'Condong ke kiri (mean tertarik nilai kecil)';
  }

  const meanLatex = `\\bar{x} = \\frac{${sum}}{${n}} = ${toLatexDec(mean, 2)}`;
  const medianLatex =
    modes.length === 0
      ? `\\text{Me} = ${toLatexDec(median, 2)},\\; \\text{Mo} = \\text{tidak ada}`
      : `\\text{Me} = ${toLatexDec(median, 2)},\\; \\text{Mo} = ${modes.join(', ')}`;
  const quartilesLatex = `Q_1 = ${toLatexDec(q1, 2)},\\; Q_2 = ${toLatexDec(median, 2)},\\; Q_3 = ${toLatexDec(q3, 2)}`;
  const spreadLatex = `J = ${range},\\; \\text{IQR} = ${toLatexDec(iqr, 2)},\\; \\sigma \\approx ${toLatexDec(stdDev, 2)}`;

  return {
    values,
    sorted,
    n,
    mean,
    median,
    modes,
    modeFreq: maxFreq,
    q1,
    q3,
    min,
    max,
    range,
    iqr,
    stdDev,
    skewKind,
    skewLabel,
    frequencies,
    meanLatex,
    medianLatex,
    quartilesLatex,
    spreadLatex,
  };
}

/* -------------------------------------------------------------------------- */
/* Widget X-10: Simulasi Peluang Dasar (probability-simulator-explorer)       */
/* -------------------------------------------------------------------------- */

export type ProbabilityMode = 'coin1' | 'coin2' | 'die1' | 'die2';

export interface ProbabilityEventMeta {
  id: string;
  label: string;
  formulaDesc: string;
  favorableCount: number;
  sampleSpaceSize: number;
  matchesOutcome: (outcome: SimulatedOutcome) => boolean;
}

export interface SimulatedOutcome {
  mode: ProbabilityMode;
  coins?: Array<'A' | 'G'>;
  dice?: number[];
  binKey: string;
  displayLabel: string;
}

export interface ProbabilityBin {
  key: string;
  label: string;
  theoreticalProb: number;
}

export const PROBABILITY_SAMPLE_SPACE_SIZE: Record<ProbabilityMode, number> = {
  coin1: 2,
  coin2: 4,
  die1: 6,
  die2: 36,
};

export const PROBABILITY_EVENTS: Record<ProbabilityMode, readonly ProbabilityEventMeta[]> = {
  coin1: [
    {
      id: 'angka',
      label: 'Muncul Angka (A)',
      formulaDesc: 'A = \\{A\\}',
      favorableCount: 1,
      sampleSpaceSize: 2,
      matchesOutcome: (o) => o.coins?.[0] === 'A',
    },
    {
      id: 'gambar',
      label: 'Muncul Gambar (G)',
      formulaDesc: 'A = \\{G\\}',
      favorableCount: 1,
      sampleSpaceSize: 2,
      matchesOutcome: (o) => o.coins?.[0] === 'G',
    },
  ],
  coin2: [
    {
      id: 'exact-1-a',
      label: 'Tepat 1 Angka',
      formulaDesc: 'A = \\{AG, GA\\}',
      favorableCount: 2,
      sampleSpaceSize: 4,
      matchesOutcome: (o) => (o.coins?.filter((c) => c === 'A').length ?? 0) === 1,
    },
    {
      id: 'same',
      label: 'Keduanya sama',
      formulaDesc: 'A = \\{AA, GG\\}',
      favorableCount: 2,
      sampleSpaceSize: 4,
      matchesOutcome: (o) => Boolean(o.coins && o.coins[0] === o.coins[1]),
    },
    {
      id: 'min-1-g',
      label: 'Minimal 1 Gambar',
      formulaDesc: 'A = \\{AG, GA, GG\\}',
      favorableCount: 3,
      sampleSpaceSize: 4,
      matchesOutcome: (o) => Boolean(o.coins?.includes('G')),
    },
  ],
  die1: [
    {
      id: 'even',
      label: 'Mata genap',
      formulaDesc: 'A = \\{2, 4, 6\\}',
      favorableCount: 3,
      sampleSpaceSize: 6,
      matchesOutcome: (o) => (o.dice?.[0] ?? 1) % 2 === 0,
    },
    {
      id: 'prime',
      label: 'Bilangan prima',
      formulaDesc: 'A = \\{2, 3, 5\\}',
      favorableCount: 3,
      sampleSpaceSize: 6,
      matchesOutcome: (o) => {
        const d = o.dice?.[0] ?? 1;
        return d === 2 || d === 3 || d === 5;
      },
    },
    {
      id: 'ge-5',
      label: 'Mata ≥ 5',
      formulaDesc: 'A = \\{5, 6\\}',
      favorableCount: 2,
      sampleSpaceSize: 6,
      matchesOutcome: (o) => (o.dice?.[0] ?? 1) >= 5,
    },
  ],
  die2: [
    {
      id: 'sum-7',
      label: 'Jumlah = 7',
      formulaDesc: 'n(A) = 6',
      favorableCount: 6,
      sampleSpaceSize: 36,
      matchesOutcome: (o) => (o.dice?.[0] ?? 0) + (o.dice?.[1] ?? 0) === 7,
    },
    {
      id: 'sum-ge-9',
      label: 'Jumlah ≥ 9',
      formulaDesc: 'n(A) = 10',
      favorableCount: 10,
      sampleSpaceSize: 36,
      matchesOutcome: (o) => (o.dice?.[0] ?? 0) + (o.dice?.[1] ?? 0) >= 9,
    },
    {
      id: 'doubles',
      label: 'Mata kembar',
      formulaDesc: 'A = \\{(1,1),\\dots,(6,6)\\}',
      favorableCount: 6,
      sampleSpaceSize: 36,
      matchesOutcome: (o) => Boolean(o.dice && o.dice[0] === o.dice[1]),
    },
  ],
};

export function getProbabilityBins(mode: ProbabilityMode): ProbabilityBin[] {
  switch (mode) {
    case 'coin1':
      return [
        { key: 'A', label: 'A', theoreticalProb: 0.5 },
        { key: 'G', label: 'G', theoreticalProb: 0.5 },
      ];
    case 'coin2':
      return [
        { key: 'AA', label: 'AA', theoreticalProb: 0.25 },
        { key: 'AG', label: 'AG', theoreticalProb: 0.25 },
        { key: 'GA', label: 'GA', theoreticalProb: 0.25 },
        { key: 'GG', label: 'GG', theoreticalProb: 0.25 },
      ];
    case 'die1':
      return [1, 2, 3, 4, 5, 6].map((d) => ({
        key: String(d),
        label: String(d),
        theoreticalProb: 1 / 6,
      }));
    case 'die2': {
      const ways = [1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1];
      return ways.map((w, idx) => {
        const sum = idx + 2;
        return {
          key: String(sum),
          label: String(sum),
          theoreticalProb: w / 36,
        };
      });
    }
  }
}

export interface SimulationBatchResult {
  outcomes: SimulatedOutcome[];
  binIncrements: Record<string, number>;
  eventHitIncrements: Record<string, number>;
}

function rollDie(rng: () => number): number {
  const val = Math.floor(clampNumber(rng(), 0, 0.9999999) * 6) + 1;
  return Math.min(6, Math.max(1, val));
}

function flipCoin(rng: () => number): 'A' | 'G' {
  return rng() < 0.5 ? 'A' : 'G';
}

export function simulateProbabilityTrials(
  mode: ProbabilityMode,
  rawCount: number,
  rng: () => number = Math.random,
): SimulationBatchResult {
  const count = Math.round(clampNumber(rawCount, 1, 200));
  const outcomes: SimulatedOutcome[] = [];
  const binIncrements: Record<string, number> = {};
  const eventHitIncrements: Record<string, number> = {};

  const modeEvents = PROBABILITY_EVENTS[mode];
  for (const ev of modeEvents) {
    eventHitIncrements[ev.id] = 0;
  }

  for (let i = 0; i < count; i++) {
    let outcome: SimulatedOutcome;
    if (mode === 'coin1') {
      const c = flipCoin(rng);
      outcome = { mode, coins: [c], binKey: c, displayLabel: c };
    } else if (mode === 'coin2') {
      const c1 = flipCoin(rng);
      const c2 = flipCoin(rng);
      const code = `${c1}${c2}`;
      outcome = { mode, coins: [c1, c2], binKey: code, displayLabel: code };
    } else if (mode === 'die1') {
      const d = rollDie(rng);
      outcome = { mode, dice: [d], binKey: String(d), displayLabel: String(d) };
    } else {
      const d1 = rollDie(rng);
      const d2 = rollDie(rng);
      const sum = d1 + d2;
      outcome = {
        mode,
        dice: [d1, d2],
        binKey: String(sum),
        displayLabel: `${d1}+${d2}=${sum}`,
      };
    }

    outcomes.push(outcome);
    binIncrements[outcome.binKey] = (binIncrements[outcome.binKey] ?? 0) + 1;

    for (const ev of modeEvents) {
      if (ev.matchesOutcome(outcome)) {
        eventHitIncrements[ev.id] = (eventHitIncrements[ev.id] ?? 0) + 1;
      }
    }
  }

  return { outcomes, binIncrements, eventHitIncrements };
}

export interface ProbabilitySummaryModel {
  eventMeta: ProbabilityEventMeta;
  theoreticalFrac: ReducedFraction;
  complementFrac: ReducedFraction;
  theoreticalProb: number;
  totalTrials: number;
  favorableHits: number;
  empiricalProb: number | null;
  absError: number | null;
  expectedFrequency: number;
  theoreticalLatex: string;
  complementLatex: string;
  empiricalLatex: string;
  expectedFreqLatex: string;
}

export function computeProbabilitySummary(
  mode: ProbabilityMode,
  eventId: string,
  totalTrials: number,
  favorableHits: number,
): ProbabilitySummaryModel {
  const modeEvents = PROBABILITY_EVENTS[mode];
  const eventMeta = modeEvents.find((e) => e.id === eventId) ?? modeEvents[0]!;
  const theoreticalFrac = reduceFraction(eventMeta.favorableCount, eventMeta.sampleSpaceSize);
  const complementFrac = reduceFraction(
    eventMeta.sampleSpaceSize - eventMeta.favorableCount,
    eventMeta.sampleSpaceSize,
  );
  const theoreticalProb = Number(theoreticalFrac.value.toFixed(4));

  const safeTrials = Math.max(0, Math.round(totalTrials));
  const safeHits = clampNumber(Math.round(favorableHits), 0, safeTrials);

  const empiricalProb = safeTrials > 0 ? Number((safeHits / safeTrials).toFixed(4)) : null;
  const absError =
    empiricalProb !== null ? Number(Math.abs(empiricalProb - theoreticalProb).toFixed(4)) : null;
  const expectedFrequency = Number((safeTrials * theoreticalFrac.value).toFixed(2));

  const theoreticalLatex = `P(A) = \\frac{${eventMeta.favorableCount}}{${eventMeta.sampleSpaceSize}}${
    theoreticalFrac.den !== eventMeta.sampleSpaceSize ? ` = ${theoreticalFrac.latex}` : ''
  } \\approx ${toLatexDec(theoreticalProb, 3)}`;

  const complementLatex = `P(A^c) = 1 - ${theoreticalFrac.latex} = ${complementFrac.latex}`;

  const empiricalLatex =
    safeTrials > 0 && empiricalProb !== null
      ? `f_r(A) = \\frac{${safeHits}}{${safeTrials}} \\approx ${toLatexDec(empiricalProb, 3)}`
      : `f_r(A) = \\text{belum ada lemparan}`;

  const expectedFreqLatex =
    safeTrials > 0
      ? `F_h(A) = ${safeTrials} \\cdot ${theoreticalFrac.latex} = ${toLatexDec(expectedFrequency, 1)} \\text{ kali (nyata: ${safeHits})}`
      : `F_h(A) = N \\cdot P(A)`;

  return {
    eventMeta,
    theoreticalFrac,
    complementFrac,
    theoreticalProb,
    totalTrials: safeTrials,
    favorableHits: safeHits,
    empiricalProb,
    absError,
    expectedFrequency,
    theoreticalLatex,
    complementLatex,
    empiricalLatex,
    expectedFreqLatex,
  };
}
