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
import {
  analyzeMappingRelation,
  analyzeVerticalLineTest,
  computeProbabilitySummary,
  computeQuadraticModel,
  computeStatisticsModel,
  getProbabilityBins,
  simulateProbabilityTrials,
} from '../kelas-x-part2-math-utils';
import { getWidgetUnitOptions, isRegisteredWidgetKey, REGISTERED_WIDGETS } from '../registry';
import {
  FEATURED_PUBLIC_WIDGET_KEYS,
  filterRegisteredWidgets,
  getFeaturedPublicWidgets,
} from '../public-widget-catalog';
import {
  computeInequalityNumberlineModel,
  computeLinearSystemRegionModel,
  computeSequenceSeriesModel,
  computeUnitCircleModel,
  normalizeNonZeroA,
  reduceFraction,
} from '../stage2-math-utils';

describe('EkspoLog & Kelas X interactive widgets registry and math helpers', () => {
  it('registers all 12 interactive widgets and rejects unknown keys', () => {
    expect(Object.keys(REGISTERED_WIDGETS).sort()).toEqual([
      'exponent-division-tree',
      'exponent-growth-explorer',
      'exponent-log-bridge',
      'function-mapping-explorer',
      'inequality-numberline-explorer',
      'linear-system-region-explorer',
      'logarithm-inverse-explorer',
      'probability-simulator-explorer',
      'quadratic-parabola-explorer',
      'sequence-series-explorer',
      'statistics-distribution-explorer',
      'trigonometry-unit-circle',
    ]);

    for (const key of Object.keys(REGISTERED_WIDGETS)) {
      expect(isRegisteredWidgetKey(key)).toBe(true);
      const meta = REGISTERED_WIDGETS[key]!;
      expect(meta.unitCode.trim().length).toBeGreaterThan(0);
      expect(meta.topic.trim().length).toBeGreaterThan(0);
      expect(meta.usageHint.trim().length).toBeGreaterThan(0);
      expect(meta.features.length).toBeGreaterThanOrEqual(2);
    }

    expect(getWidgetUnitOptions()).toEqual([
      { unitCode: 'X-01', count: 2 },
      { unitCode: 'X-02', count: 2 },
      { unitCode: 'X-03', count: 1 },
      { unitCode: 'X-04', count: 1 },
      { unitCode: 'X-05', count: 1 },
      { unitCode: 'X-06', count: 1 },
      { unitCode: 'X-07', count: 1 },
      { unitCode: 'X-08', count: 1 },
      { unitCode: 'X-09', count: 1 },
      { unitCode: 'X-10', count: 1 },
    ]);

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

describe('Stage 2A Kelas X widgets math helpers & KaTeX validation', () => {
  it('reduces fractions cleanly including negative signs', () => {
    expect(reduceFraction(6, -4)).toEqual({
      num: -3,
      den: 2,
      value: -1.5,
      latex: '-\\frac{3}{2}',
      display: '-3/2',
    });
    expect(reduceFraction(-8, -2)).toEqual({
      num: 4,
      den: 1,
      value: 4,
      latex: '4',
      display: '4',
    });
    expect(reduceFraction(0, 5)).toEqual({
      num: 0,
      den: 1,
      value: 0,
      latex: '0',
      display: '0',
    });
  });

  it('computes arithmetic and geometric sequence/series models with convergence and r = 1 edge case', () => {
    const arithUp = computeSequenceSeriesModel('arithmetic', 2, 3, 0.5, 5);
    expect(arithUp.un).toBe(14);
    expect(arithUp.sn).toBe(40);
    expect(arithUp.statusKind).toBe('arith-inc');
    expect(validateLatex(arithUp.unLatex).ok).toBe(true);
    expect(validateLatex(arithUp.snLatex).ok).toBe(true);

    const arithDown = computeSequenceSeriesModel('arithmetic', 8, -2, 0.5, 5);
    expect(arithDown.un).toBe(0);
    expect(arithDown.sn).toBe(20);
    expect(arithDown.statusKind).toBe('arith-dec');

    const arithConst = computeSequenceSeriesModel('arithmetic', 3, 0, 0.5, 4);
    expect(arithConst.sn).toBe(12);
    expect(arithConst.statusKind).toBe('arith-const');

    const geomConv = computeSequenceSeriesModel('geometric', 4, 3, 0.5, 4);
    expect(geomConv.un).toBe(0.5);
    expect(geomConv.sn).toBe(7.5);
    expect(geomConv.isConvergent).toBe(true);
    expect(geomConv.sInfinity).toBe(8);
    expect(validateLatex(geomConv.unLatex).ok).toBe(true);
    expect(validateLatex(geomConv.snLatex).ok).toBe(true);
    expect(validateLatex(geomConv.sInfLatex!).ok).toBe(true);

    const geomAlternating = computeSequenceSeriesModel('geometric', 6, 3, -0.5, 3);
    expect(geomAlternating.isConvergent).toBe(true);
    expect(geomAlternating.sInfinity).toBe(4);
    expect(validateLatex(geomAlternating.sInfLatex!).ok).toBe(true);

    const geomR1 = computeSequenceSeriesModel('geometric', 5, 3, 1, 4);
    expect(geomR1.un).toBe(5);
    expect(geomR1.sn).toBe(20);
    expect(geomR1.isConvergent).toBe(false);
    expect(geomR1.sInfinity).toBeNull();
    expect(validateLatex(geomR1.snLatex).ok).toBe(true);
    expect(validateLatex(geomR1.sInfLatex!).ok).toBe(true);

    const geomDiv = computeSequenceSeriesModel('geometric', 1, 3, 2, 5);
    expect(geomDiv.un).toBe(16);
    expect(geomDiv.sn).toBe(31);
    expect(geomDiv.isConvergent).toBe(false);
    expect(validateLatex(geomDiv.sInfLatex!).ok).toBe(true);
  });

  it('computes PtLSV with negative coefficient flip and rational boundaries', () => {
    expect(normalizeNonZeroA(0, 1)).toBe(-1);
    expect(normalizeNonZeroA(0, -1)).toBe(1);

    // -2x + 4 <= 2  =>  x >= 1
    const negPt = computeInequalityNumberlineModel({
      mode: 'ptlsv',
      op: 'lte',
      a: -2,
      b: 4,
      c: 2,
      p: 0,
      k: 1,
      testX: 2,
    });
    expect(negPt.flipped).toBe(true);
    expect(negPt.effectiveOp).toBe('gte');
    expect(negPt.boundaries).toEqual([{ value: 1, inclusive: true, label: '1' }]);
    expect(negPt.satisfiesTest).toBe(true);
    expect(validateLatex(negPt.initialLatex).ok).toBe(true);
    expect(validateLatex(negPt.stepLatex).ok).toBe(true);
    expect(validateLatex(negPt.solutionSetLatex).ok).toBe(true);
    expect(validateLatex(negPt.testEvalLatex).ok).toBe(true);

    // 3x + 1 < 2  =>  x < 1/3; uji x = 2 (tidak memenuhi)
    const fracPt = computeInequalityNumberlineModel({
      mode: 'ptlsv',
      op: 'lt',
      a: 3,
      b: 1,
      c: 2,
      p: 0,
      k: 1,
      testX: 2,
    });
    expect(fracPt.flipped).toBe(false);
    expect(fracPt.boundaries[0]!.inclusive).toBe(false);
    expect(fracPt.boundaries[0]!.label).toBe('1/3');
    expect(fracPt.satisfiesTest).toBe(false);
    expect(validateLatex(fracPt.stepLatex).ok).toBe(true);
    expect(validateLatex(fracPt.solutionSetLatex).ok).toBe(true);
    expect(validateLatex(fracPt.testEvalLatex).ok).toBe(true);
  });

  it('computes absolute value inequalities including all k = 0 edge cases', () => {
    const between = computeInequalityNumberlineModel({
      mode: 'abs',
      op: 'lt',
      a: 1,
      b: 0,
      c: 0,
      p: 2,
      k: 3,
      testX: 1,
    });
    expect(between.solutionKind).toBe('between');
    expect(between.boundaries.map((b) => b.value)).toEqual([-1, 5]);
    expect(between.satisfiesTest).toBe(true);
    expect(validateLatex(between.solutionSetLatex).ok).toBe(true);

    const outside = computeInequalityNumberlineModel({
      mode: 'abs',
      op: 'gte',
      a: 1,
      b: 0,
      c: 0,
      p: -1,
      k: 2,
      testX: 0,
    });
    expect(outside.solutionKind).toBe('outside');
    expect(outside.boundaries.map((b) => b.value)).toEqual([-3, 1]);
    expect(outside.satisfiesTest).toBe(false);
    expect(validateLatex(outside.solutionSetLatex).ok).toBe(true);
    expect(validateLatex(outside.testEvalLatex).ok).toBe(true);

    for (const [op, expectedKind, expectedTest] of [
      ['lt', 'empty', false],
      ['lte', 'point', true],
      ['gt', 'all-except', false],
      ['gte', 'all', true],
    ] as const) {
      const zeroCase = computeInequalityNumberlineModel({
        mode: 'abs',
        op,
        a: 1,
        b: 0,
        c: 0,
        p: 3,
        k: 0,
        testX: 3,
      });
      expect(zeroCase.solutionKind).toBe(expectedKind);
      expect(zeroCase.satisfiesTest).toBe(expectedTest);
      expect(validateLatex(zeroCase.initialLatex).ok).toBe(true);
      expect(validateLatex(zeroCase.stepLatex).ok).toBe(true);
      expect(validateLatex(zeroCase.solutionSetLatex).ok).toBe(true);
      expect(validateLatex(zeroCase.testEvalLatex).ok).toBe(true);
    }
  });

  it('computes SPLDV unique/parallel/coincident and PtLDV half-plane regions', () => {
    const unique = computeLinearSystemRegionModel({
      mode: 'spldv',
      m1: 1,
      c1: 1,
      op1: 'lte',
      m2: -0.5,
      c2: 4,
      op2: 'gte',
      firstQuadrantOnly: false,
      testX: 0,
      testY: 0,
    });
    expect(unique.spldvStatus).toBe('unique');
    expect(unique.intersection).toEqual({ x: 2, y: 3 });
    expect(validateLatex(unique.systemLatex).ok).toBe(true);
    expect(validateLatex(unique.solutionLatex).ok).toBe(true);

    const parallel = computeLinearSystemRegionModel({
      mode: 'spldv',
      m1: 1,
      c1: 2,
      op1: 'lte',
      m2: 1,
      c2: -2,
      op2: 'gte',
      firstQuadrantOnly: false,
      testX: 0,
      testY: 0,
    });
    expect(parallel.spldvStatus).toBe('parallel');
    expect(parallel.intersection).toBeNull();
    expect(validateLatex(parallel.solutionLatex).ok).toBe(true);

    const coincident = computeLinearSystemRegionModel({
      mode: 'spldv',
      m1: 0.5,
      c1: 1,
      op1: 'lte',
      m2: 0.5,
      c2: 1,
      op2: 'gte',
      firstQuadrantOnly: false,
      testX: 0,
      testY: 0,
    });
    expect(coincident.spldvStatus).toBe('coincident');
    expect(validateLatex(coincident.solutionLatex).ok).toBe(true);

    const dhpInside = computeLinearSystemRegionModel({
      mode: 'ptldv',
      m1: -1,
      c1: 4,
      op1: 'lte',
      m2: 0.5,
      c2: 0,
      op2: 'gte',
      firstQuadrantOnly: true,
      testX: 1,
      testY: 2,
    });
    expect(dhpInside.dhpArea).toBeGreaterThan(0);
    expect(dhpInside.dhpCentroid).not.toBeNull();
    expect(dhpInside.inDhp).toBe(true);
    expect(validateLatex(dhpInside.systemLatex).ok).toBe(true);
    expect(validateLatex(dhpInside.solutionLatex).ok).toBe(true);
    expect(validateLatex(dhpInside.testEval1Latex).ok).toBe(true);
    expect(validateLatex(dhpInside.testEval2Latex).ok).toBe(true);

    const dhpEmpty = computeLinearSystemRegionModel({
      mode: 'ptldv',
      m1: 0,
      c1: 2,
      op1: 'gte',
      m2: 0,
      c2: -1,
      op2: 'lte',
      firstQuadrantOnly: false,
      testX: 0,
      testY: 0,
    });
    expect(dhpEmpty.dhpArea).toBe(0);
    expect(dhpEmpty.inDhp).toBe(false);
    expect(validateLatex(dhpEmpty.solutionLatex).ok).toBe(true);
    expect(validateLatex(dhpEmpty.testEval1Latex).ok).toBe(true);
    expect(validateLatex(dhpEmpty.testEval2Latex).ok).toBe(true);
  });

  it('computes unit circle exact values, radians, quadrants, and undefined tan at 90/270 deg', () => {
    for (let deg = 0; deg <= 360; deg += 15) {
      const m = computeUnitCircleModel(deg);
      expect(m.angleDeg).toBe(deg);
      expect(validateLatex(m.radianLatex).ok).toBe(true);
      expect(validateLatex(m.sinLatex).ok).toBe(true);
      expect(validateLatex(m.cosLatex).ok).toBe(true);
      expect(validateLatex(m.relatedAngleLatex).ok).toBe(true);

      if (deg === 90 || deg === 270) {
        expect(m.isTanUndefined).toBe(true);
        expect(m.tanVal).toBeNull();
        expect(m.tanLatex).toBeNull();
      } else {
        expect(m.isTanUndefined).toBe(false);
        expect(m.tanLatex).not.toBeNull();
        expect(validateLatex(m.tanLatex!).ok).toBe(true);
      }
    }

    const deg135 = computeUnitCircleModel(135);
    expect(deg135.quadrant).toBe(2);
    expect(deg135.radianLatex).toBe('\\frac{3\\pi}{4}\\text{ rad}');
    expect(deg135.sinLatex).toBe('\\frac{\\sqrt{2}}{2}');
    expect(deg135.cosLatex).toBe('-\\frac{\\sqrt{2}}{2}');
    expect(deg135.tanLatex).toBe('-1');
  });
});

describe('Kelas X Part 2 widgets math & probability simulation helpers', () => {
  it('classifies mapping relations (bijective, injective, surjective, not-function) and vertical line test', () => {
    const bij = analyzeMappingRelation(
      ['1', '2', '3'],
      ['a', 'b', 'c'],
      [
        ['1', 'a'],
        ['2', 'b'],
        ['3', 'c'],
      ],
    );
    expect(bij.isFunction).toBe(true);
    expect(bij.isBijective).toBe(true);
    expect(validateLatex(bij.relationLatex).ok).toBe(true);
    expect(validateLatex(bij.rangeLatex).ok).toBe(true);

    const inj = analyzeMappingRelation(
      ['1', '2'],
      ['a', 'b', 'c'],
      [
        ['1', 'a'],
        ['2', 'c'],
      ],
    );
    expect(inj.isInjective).toBe(true);
    expect(inj.isSurjective).toBe(false);

    const surj = analyzeMappingRelation(
      ['1', '2', '3'],
      ['a', 'b'],
      [
        ['1', 'a'],
        ['2', 'b'],
        ['3', 'b'],
      ],
    );
    expect(surj.isSurjective).toBe(true);
    expect(surj.isInjective).toBe(false);

    const bad = analyzeMappingRelation(
      ['1', '2', '3'],
      ['a', 'b'],
      [
        ['1', 'a'],
        ['1', 'b'],
      ],
    );
    expect(bad.isFunction).toBe(false);
    expect(bad.multiMappedDomain).toEqual(['1']);
    expect(bad.unmappedDomain).toEqual(['2', '3']);

    const vParabola = analyzeVerticalLineTest('parabola', 2);
    expect(vParabola.isCurveFunction).toBe(true);
    expect(vParabola.intersections).toHaveLength(1);
    expect(validateLatex(vParabola.resultLatex).ok).toBe(true);

    const vCircle = analyzeVerticalLineTest('circle', 0);
    expect(vCircle.isCurveFunction).toBe(false);
    expect(vCircle.intersections).toHaveLength(2);
    expect(validateLatex(vCircle.resultLatex).ok).toBe(true);
  });

  it('computes quadratic parabola vertex, discriminant cases, and roots with valid KaTeX', () => {
    const twoRoots = computeQuadraticModel(1, -2, -3);
    expect(twoRoots.discriminantKind).toBe('two-roots');
    expect(twoRoots.roots).toEqual([-1, 3]);
    expect(twoRoots.vertexX).toBe(1);
    expect(twoRoots.vertexY).toBe(-4);
    expect(validateLatex(twoRoots.standardLatex).ok).toBe(true);
    expect(validateLatex(twoRoots.vertexFormLatex).ok).toBe(true);
    expect(validateLatex(twoRoots.discriminantLatex).ok).toBe(true);
    expect(validateLatex(twoRoots.rootsLatex).ok).toBe(true);

    const oneRoot = computeQuadraticModel(1, -4, 4);
    expect(oneRoot.discriminantKind).toBe('one-root');
    expect(oneRoot.roots).toEqual([2]);
    expect(oneRoot.discriminantLatex).toBe('D = (-4)^2 - 4(1)(4) = 0');
    expect(validateLatex(oneRoot.discriminantLatex).ok).toBe(true);

    const negDef = computeQuadraticModel(-1, 0, -2);
    expect(negDef.opensUp).toBe(false);
    expect(negDef.discriminantKind).toBe('no-real-roots');
    expect(negDef.roots).toEqual([]);
    expect(validateLatex(negDef.rootsLatex).ok).toBe(true);
  });

  it('computes statistics mean, median, mode, quartiles, IQR, and outlier skew', () => {
    const sym = computeStatisticsModel([6, 8, 9, 10, 10, 11, 12, 14]);
    expect(sym.mean).toBe(10);
    expect(sym.median).toBe(10);
    expect(sym.modes).toEqual([10]);
    expect(sym.q1).toBe(8.5);
    expect(sym.q3).toBe(11.5);
    expect(sym.iqr).toBe(3);
    expect(sym.skewKind).toBe('symmetric');
    expect(validateLatex(sym.meanLatex).ok).toBe(true);
    expect(validateLatex(sym.medianLatex).ok).toBe(true);
    expect(validateLatex(sym.quartilesLatex).ok).toBe(true);
    expect(validateLatex(sym.spreadLatex).ok).toBe(true);

    const withOutlier = computeStatisticsModel([5, 6, 7, 7, 8, 9, 10, 20]);
    expect(withOutlier.mean).toBeGreaterThan(withOutlier.median);
    expect(withOutlier.skewKind).toBe('right-skewed');
  });

  it('simulates probability trials deterministically and validates theoretical/empirical KaTeX', () => {
    const seq = [0.1, 0.9, 0.2, 0.8];
    let idx = 0;
    const fakeRng = () => seq[idx++ % seq.length]!;

    const coinBatch = simulateProbabilityTrials('coin1', 4, fakeRng);
    expect(coinBatch.outcomes).toHaveLength(4);
    expect(coinBatch.binIncrements).toEqual({ A: 2, G: 2 });
    expect(coinBatch.eventHitIncrements.angka).toBe(2);

    const summaryCoin = computeProbabilitySummary('coin1', 'angka', 4, 2);
    expect(summaryCoin.theoreticalProb).toBe(0.5);
    expect(summaryCoin.empiricalProb).toBe(0.5);
    expect(summaryCoin.expectedFrequency).toBe(2);
    expect(validateLatex(summaryCoin.theoreticalLatex).ok).toBe(true);
    expect(validateLatex(summaryCoin.complementLatex).ok).toBe(true);
    expect(validateLatex(summaryCoin.empiricalLatex).ok).toBe(true);
    expect(validateLatex(summaryCoin.expectedFreqLatex).ok).toBe(true);

    const die2Bins = getProbabilityBins('die2');
    expect(die2Bins).toHaveLength(11);
    const totalProb = die2Bins.reduce((acc, b) => acc + b.theoreticalProb, 0);
    expect(totalProb).toBeCloseTo(1, 6);

    const summaryDie2 = computeProbabilitySummary('die2', 'sum-7', 36, 5);
    expect(summaryDie2.theoreticalFrac.display).toBe('1/6');
    expect(summaryDie2.complementFrac.display).toBe('5/6');
    expect(summaryDie2.expectedFrequency).toBe(6);
    expect(validateLatex(summaryDie2.theoreticalLatex).ok).toBe(true);
    expect(validateLatex(summaryDie2.expectedFreqLatex).ok).toBe(true);
  });

  it('provides public widget catalog helpers for featured teaser and filtering', () => {
    const featured = getFeaturedPublicWidgets();
    expect(featured).toHaveLength(3);
    expect(featured.map((w) => w.key)).toEqual([...FEATURED_PUBLIC_WIDGET_KEYS]);
    for (const item of featured) {
      expect(isRegisteredWidgetKey(item.key)).toBe(true);
    }

    const allWidgets = Object.values(REGISTERED_WIDGETS);
    expect(
      filterRegisteredWidgets(allWidgets, { unitFilter: 'all', searchQuery: '' }),
    ).toHaveLength(12);
    expect(
      filterRegisteredWidgets(allWidgets, { unitFilter: 'X-10', searchQuery: '' }).map(
        (w) => w.key,
      ),
    ).toEqual(['probability-simulator-explorer']);
    expect(
      filterRegisteredWidgets(allWidgets, { unitFilter: 'all', searchQuery: 'logaritma' }).length,
    ).toBeGreaterThanOrEqual(2);
  });
});
