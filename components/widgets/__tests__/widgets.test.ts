import { describe, expect, it } from 'vitest';
import { validateLatex } from '@/lib/math/latex';
import {
  classifyExponentGrowth,
  computeDivisionTreeLevels,
  computeExpLogBridge,
  computeInverseReflectionPair,
  evaluateExponentCurvePoints,
  formatIndoNumber,
} from '../math-utils';
import { isRegisteredWidgetKey, REGISTERED_WIDGETS } from '../registry';

describe('EkspoLog interactive widgets registry and math helpers (M8)', () => {
  it('registers all 4 EkspoLog interactive widgets and rejects unknown keys', () => {
    expect(Object.keys(REGISTERED_WIDGETS).sort()).toEqual([
      'exponent-division-tree',
      'exponent-growth-explorer',
      'exponent-log-bridge',
      'logarithm-inverse-explorer',
    ]);

    for (const key of Object.keys(REGISTERED_WIDGETS)) {
      expect(isRegisteredWidgetKey(key)).toBe(true);
    }

    expect(isRegisteredWidgetKey('unknown-widget')).toBe(false);
    expect(isRegisteredWidgetKey('<script>alert(1)</script>')).toBe(false);
  });

  it('classifies exponent growth, decay, and constant bases accurately', () => {
    expect(classifyExponentGrowth(2)).toBe('growth');
    expect(classifyExponentGrowth(0.5)).toBe('decay');
    expect(classifyExponentGrowth(1)).toBe('constant');

    const pts = evaluateExponentCurvePoints(2, 1, -2, 2, 1, 8.5);
    expect(pts).toEqual([
      { x: -2, y: 0.25 },
      { x: -1, y: 0.5 },
      { x: 0, y: 1 },
      { x: 1, y: 2 },
      { x: 2, y: 4 },
    ]);
    expect(formatIndoNumber(0.25, 2)).toBe('0,25');
  });

  it('computes exact integer and fractional bridge expressions with valid KaTeX notation', () => {
    const pos = computeExpLogBridge(2, 3);
    expect(pos.isFraction).toBe(false);
    expect(pos.valueDisplay).toBe('8');
    expect(pos.logLatex).toBe('{}^{2}\\log(8) = 3');
    expect(validateLatex(pos.exponentLatex).ok).toBe(true);
    expect(validateLatex(pos.logLatex).ok).toBe(true);

    const neg = computeExpLogBridge(2, -3);
    expect(neg.isFraction).toBe(true);
    expect(neg.numerator).toBe(1);
    expect(neg.denominator).toBe(8);
    expect(neg.valueDisplay).toBe('1/8');
    expect(neg.logLatex).toBe('{}^{2}\\log\\left(\\frac{1}{8}\\right) = -3');
    expect(validateLatex(neg.exponentLatex).ok).toBe(true);
    expect(validateLatex(neg.logLatex).ok).toBe(true);
  });

  it('computes inverse reflection coordinate pairs and division tree levels', () => {
    const pair = computeInverseReflectionPair(3, 2);
    expect(pair.pointP).toEqual({ x: 2, y: 9 });
    expect(pair.pointPPrime).toEqual({ x: 9, y: 2 });
    expect(validateLatex(pair.latex).ok).toBe(true);

    const tree = computeDivisionTreeLevels(3, 3);
    expect(tree.map((lvl) => lvl.count)).toEqual([1, 3, 9, 27]);
    expect(tree[3]!.nodes).toHaveLength(27);
  });
});
