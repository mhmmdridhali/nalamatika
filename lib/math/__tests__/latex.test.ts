import { describe, expect, it } from 'vitest';
import { containsRawHtmlOrScript, normalizeLatexNotation, validateLatex } from '../latex';

describe('latex utilities (Spec 8.2)', () => {
  it('normalizes leading-superscript logarithm to empty group {}^{b}\\log', () => {
    expect(normalizeLatexNotation('^2\\log 8')).toBe('{}^{2}\\log 8');
    expect(normalizeLatexNotation('^{b}\\log(x)')).toBe('{}^{b}\\log(x)');
    expect(normalizeLatexNotation('x + ^3\\log(9)')).toBe('x + {}^{3}\\log(9)');
    expect(normalizeLatexNotation('(^a \\log x)')).toBe('({}^{a}\\log x)');
  });

  it('does not double-prefix already valid {}^{b}\\log or genuine powers', () => {
    expect(normalizeLatexNotation('{}^{2}\\log(8)')).toBe('{}^{2}\\log(8)');
    expect(normalizeLatexNotation('2^3\\log(x)')).toBe('2^3\\log(x)');
  });

  it('validates valid KaTeX expressions and rejects broken braces', () => {
    const okRes = validateLatex('\\frac{1 + \\sqrt{5}}{2} = {}^{2}\\log(8)');
    expect(okRes.ok).toBe(true);
    if (okRes.ok) {
      expect(okRes.normalized).toContain('{}^{2}\\log(8)');
    }

    const badRes = validateLatex('\\frac{1}{2');
    expect(badRes.ok).toBe(false);
    if (!badRes.ok) {
      expect(badRes.error).toContain('Periksa tanda kurung');
    }
  });

  it('rejects HTML/script injection while allowing mathematical inequalities', () => {
    expect(containsRawHtmlOrScript('x < 5 dan y > 2')).toBe(false);
    expect(containsRawHtmlOrScript('<script>alert(1)</script>')).toBe(true);
    expect(containsRawHtmlOrScript('<div onclick="hack()">x</div>')).toBe(true);
    expect(containsRawHtmlOrScript('javascript:alert(1)')).toBe(true);

    const htmlLatex = validateLatex('<script>x</script>');
    expect(htmlLatex.ok).toBe(false);
  });
});
