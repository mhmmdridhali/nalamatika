import { describe, expect, it } from 'vitest';
import katex from 'katex';
import fs from 'node:fs';
import path from 'node:path';
import { canonicalToLatex } from '../canonical';

describe('canonicalToLatex (Spike S1)', () => {
  it('converts fractions to stacked \\frac', () => {
    expect(canonicalToLatex('1/2')).toBe('\\frac{1}{2}');
    expect(canonicalToLatex('-3/4')).toBe('-\\frac{3}{4}');
    expect(canonicalToLatex('(a+b)/(c+d)')).toBe('\\frac{a+b}{c+d}');
  });

  it('converts sqrt(x) and nthroot(n, x) to KaTeX radicals', () => {
    expect(canonicalToLatex('sqrt(x+1)')).toBe('\\sqrt{x+1}');
    expect(canonicalToLatex('(1+sqrt(5))/2')).toBe('\\frac{1+\\sqrt{5}}{2}');
    expect(canonicalToLatex('nthroot(3, 27)')).toBe('\\sqrt[3]{27}');
    expect(canonicalToLatex('nthroot(n+1, x/2)')).toBe('\\sqrt[n+1]{\\frac{x}{2}}');
  });

  it('converts exponents x^n, x^(expr), and fractional powers', () => {
    expect(canonicalToLatex('x^2')).toBe('x^{2}');
    expect(canonicalToLatex('2^(x+1)')).toBe('2^{x+1}');
    expect(canonicalToLatex('2^(1/2)')).toBe('2^{\\frac{1}{2}}');
  });

  it('converts pi to \\pi without touching words', () => {
    expect(canonicalToLatex('2*pi*r')).toBe('2\\times \\pi\\times r');
    expect(canonicalToLatex('pi/4')).toBe('\\frac{\\pi}{4}');
  });

  it('converts log(x) and log_b(x) with mandatory empty group prefix {}^{b}\\log(x)', () => {
    expect(canonicalToLatex('log(100)')).toBe('\\log(100)');
    expect(canonicalToLatex('log_2(8)')).toBe('{}^{2}\\log(8)');
    expect(canonicalToLatex('log_(a+1)(x/2)')).toBe('{}^{a+1}\\log(\\frac{x}{2})');
    expect(canonicalToLatex('log_(2^2)(8)')).toBe('{}^{2^{2}}\\log(8)');
    expect(canonicalToLatex('log_3(sqrt(27))')).toBe('{}^{3}\\log(\\sqrt{27})');
  });

  it('renders all canonical outputs cleanly via KaTeX without errors', () => {
    const samples = [
      '1/2',
      'sqrt(a+b)',
      'nthroot(3, 27)',
      'nthroot(n+1, x/2)',
      'x^3 + 2^(n-1)',
      '2^(1/2)',
      'pi/2',
      'log(100)',
      'log_2(8) = 3',
      'log_(2^2)(8)',
      'log_b(x)',
      '(1+sqrt(5))/2',
      'log_2(sqrt(x^2+1))',
    ];

    for (const sample of samples) {
      const latex = canonicalToLatex(sample);
      const html = katex.renderToString(latex, { throwOnError: true });
      expect(html).toContain('katex');
    }
  });

  it('keeps canonical parser module compact (< 5 KB)', () => {
    const filePath = path.resolve(process.cwd(), 'lib/math/canonical.ts');
    const size = fs.statSync(filePath).size;
    expect(size).toBeLessThan(5120);
  });
});
