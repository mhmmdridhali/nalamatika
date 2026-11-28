import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import katex from 'katex';
import { describe, expect, it } from 'vitest';
import { canonicalToLatex } from '../canonical';
import { applyKeypadAction, shouldShowMathPreview, type KeypadAction } from '../keypad-logic';

function runSequence(actions: KeypadAction[], initial = '') {
  let state = { value: initial, cursor: initial.length };
  for (const act of actions) {
    state = applyKeypadAction(state.value, state.cursor, act);
  }
  return state;
}

describe('MathKeypad canonical logic & bundle size (< 5 KB)', () => {
  it('inserts log_(base)(x) template, navigates slots, and renders {}^{b}\\log(x) in KaTeX', () => {
    const res = runSequence([
      { kind: 'log' },
      { kind: 'text', text: '2' },
      { kind: 'right' },
      { kind: 'text', text: '8' },
    ]);
    expect(res.value).toBe('log_(2)(8)');
    const latex = canonicalToLatex(res.value);
    expect(latex).toBe('{}^{2}\\log(8)');
    expect(katex.renderToString(latex, { throwOnError: true })).toContain('katex');
  });

  it('wraps preceding number into stacked fraction a/b and inserts empty fraction template', () => {
    const wrapped = runSequence([
      { kind: 'text', text: '3' },
      { kind: 'frac' },
      { kind: 'text', text: '4' },
    ]);
    expect(wrapped.value).toBe('3/(4)');
    expect(canonicalToLatex(wrapped.value)).toBe('\\frac{3}{4}');

    const empty = runSequence([
      { kind: 'frac' },
      { kind: 'text', text: '1' },
      { kind: 'right' },
      { kind: 'text', text: '2' },
    ]);
    expect(empty.value).toBe('(1)/(2)');
    expect(canonicalToLatex(empty.value)).toBe('\\frac{1}{2}');
  });

  it('inserts sqrt and pow templates and navigates back across slot boundaries', () => {
    const res = runSequence([
      { kind: 'sqrt' },
      { kind: 'text', text: 'x' },
      { kind: 'pow' },
      { kind: 'text', text: '2' },
    ]);
    expect(res.value).toBe('sqrt(x^(2))');
    expect(canonicalToLatex(res.value)).toBe('\\sqrt{x^{2}}');

    const back = applyKeypadAction('log_(2)(8)', 'log_(2)('.length, { kind: 'left' });
    expect(back.cursor).toBe('log_(2'.length);
  });

  it('removes multi-character canonical tokens cleanly on backspace', () => {
    const res1 = applyKeypadAction('sqrt()', 'sqrt('.length, { kind: 'backspace' });
    expect(res1.value).toBe(')');

    const res2 = applyKeypadAction('2*pi', '2*pi'.length, { kind: 'backspace' });
    expect(res2.value).toBe('2*');
  });

  it('decides preview visibility correctly for number vs expression fields', () => {
    expect(shouldShowMathPreview('12', 'number')).toBe(false);
    expect(shouldShowMathPreview('1/2', 'number')).toBe(true);
    expect(shouldShowMathPreview('x', 'expression')).toBe(true);
    expect(shouldShowMathPreview('   ', 'expression')).toBe(false);
  });

  it('keeps combined keypad logic + UI component under 5 KB gzipped (S1 / Design.md 4.1)', () => {
    const logicBuf = fs.readFileSync(path.resolve(process.cwd(), 'lib/math/keypad-logic.ts'));
    const uiBuf = fs.readFileSync(path.resolve(process.cwd(), 'components/math/math-keypad.tsx'));
    const gzipped = zlib.gzipSync(Buffer.concat([logicBuf, uiBuf]));
    expect(gzipped.byteLength).toBeLessThan(5120);
  });
});
