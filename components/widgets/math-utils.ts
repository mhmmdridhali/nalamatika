export type ExponentTrend = 'growth' | 'decay' | 'constant';

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function snapStepNumber(value: number, min: number, max: number, step: number): number {
  const clamped = clampNumber(value, min, max);
  if (step <= 0) return clamped;
  const steps = Math.round((clamped - min) / step);
  const snapped = min + steps * step;
  return Number(clampNumber(snapped, min, max).toFixed(4));
}

export function parseNumericParam(
  params: Record<string, string | number | boolean> | undefined,
  key: string,
  fallback: number,
): number {
  if (!params) return fallback;
  const raw = params[key];
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string') {
    const parsed = Number(raw.replace(',', '.'));
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

export function formatIndoNumber(value: number, maxDecimals = 2): string {
  const safe = Math.abs(value) < 1e-9 ? 0 : value;
  const fixed = Number(safe.toFixed(maxDecimals));
  return String(fixed).replace('.', ',');
}

export function classifyExponentGrowth(base: number): ExponentTrend {
  if (Math.abs(base - 1) < 1e-9) return 'constant';
  return base > 1 ? 'growth' : 'decay';
}

export function evaluateExponentCurvePoints(
  base: number,
  scale = 1,
  xMin = -3,
  xMax = 3,
  step = 0.1,
  yCap = 8.5,
): Array<{ x: number; y: number }> {
  const points: Array<{ x: number; y: number }> = [];
  const totalSteps = Math.round((xMax - xMin) / step);
  for (let i = 0; i <= totalSteps; i++) {
    const x = Number((xMin + i * step).toFixed(3));
    const y = scale * Math.pow(base, x);
    if (Number.isFinite(y) && y >= 0 && y <= yCap) {
      points.push({ x, y });
    }
  }
  return points;
}

export interface ExpLogBridgeModel {
  base: number;
  exponent: number;
  isFraction: boolean;
  numerator: number;
  denominator: number;
  decimalValue: number;
  valueDisplay: string;
  exponentLatex: string;
  logLatex: string;
}

export function computeExpLogBridge(base: number, exponent: number): ExpLogBridgeModel {
  const a = Math.round(clampNumber(base, 2, 5));
  const c = Math.round(clampNumber(exponent, -3, 4));
  const isFraction = c < 0;
  const absPow = Math.pow(a, Math.abs(c));
  const numerator = 1;
  const denominator = isFraction ? absPow : 1;
  const decimalValue = isFraction ? 1 / absPow : absPow;

  const valueLatex = isFraction ? `\\frac{1}{${absPow}}` : `${absPow}`;
  const valueDisplay = isFraction ? `1/${absPow}` : `${absPow}`;
  const exponentLatex = `${a}^{${c}} = ${valueLatex}`;
  const logLatex = isFraction
    ? `{}^{${a}}\\log\\left(${valueLatex}\\right) = ${c}`
    : `{}^{${a}}\\log(${valueLatex}) = ${c}`;

  return {
    base: a,
    exponent: c,
    isFraction,
    numerator,
    denominator,
    decimalValue,
    valueDisplay,
    exponentLatex,
    logLatex,
  };
}

export interface InverseReflectionModel {
  base: number;
  t: number;
  y: number;
  pointP: { x: number; y: number };
  pointPPrime: { x: number; y: number };
  latex: string;
}

export function computeInverseReflectionPair(base: number, t: number): InverseReflectionModel {
  const b = Math.round(clampNumber(base, 2, 5));
  const clampedT = snapStepNumber(t, -1, 2, 0.5);
  const y = Number(Math.pow(b, clampedT).toFixed(3));
  const tDisp = formatIndoNumber(clampedT, 1).replace(',', '.');
  const yDisp = Number.isInteger(y) ? String(y) : y.toFixed(2).replace(/0$/, '');

  return {
    base: b,
    t: clampedT,
    y,
    pointP: { x: clampedT, y },
    pointPPrime: { x: y, y: clampedT },
    latex: `${b}^{${tDisp}} = ${yDisp} \\iff {}^{${b}}\\log(${yDisp}) = ${tDisp}`,
  };
}

export interface DivisionTreeLevel {
  stage: number;
  count: number;
  nodes: Array<{ id: string; x: number; y: number; parentX?: number; parentY?: number }>;
}

export function computeDivisionTreeLevels(
  base: 2 | 3,
  maxStage: 0 | 1 | 2 | 3,
  width = 360,
  height = 196,
): DivisionTreeLevel[] {
  const padX = 20;
  const usableWidth = width - padX * 2;
  const topY = 26;
  const rowGap = maxStage === 0 ? 0 : (height - 56) / maxStage;
  const levels: DivisionTreeLevel[] = [];

  for (let stage = 0; stage <= maxStage; stage++) {
    const count = Math.pow(base, stage);
    const y = maxStage === 0 ? height / 2 : topY + stage * rowGap;
    const prevLevel = stage > 0 ? levels[stage - 1] : undefined;
    const nodes: DivisionTreeLevel['nodes'] = [];

    for (let i = 0; i < count; i++) {
      const x = padX + ((i + 0.5) / count) * usableWidth;
      const parentIdx = Math.floor(i / base);
      const parent = prevLevel?.nodes[parentIdx];
      nodes.push({
        id: `s${stage}-n${i}`,
        x: Number(x.toFixed(1)),
        y: Number(y.toFixed(1)),
        parentX: parent?.x,
        parentY: parent?.y,
      });
    }

    levels.push({ stage, count, nodes });
  }

  return levels;
}
