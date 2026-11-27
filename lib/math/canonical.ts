/**
 * Konversi ekspresi matematika kanonik (input keypad siswa) menjadi LaTeX baku Nalamatika.
 * Mendukung: a/b, sqrt(x), nthroot(n, x), x^n, x^(expr), pi, log(x), log_b(x), log_(base)(x).
 * Notasi logaritma wajib memakai grup kosong `{}^{b}\log(x)` (Spec.md 8.2).
 */

function readParen(src: string, openIdx: number): [string, number] | null {
  if (src[openIdx] !== '(') return null;
  let depth = 0;
  for (let i = openIdx; i < src.length; i++) {
    if (src[i] === '(') depth++;
    else if (src[i] === ')' && --depth === 0) return [src.slice(openIdx + 1, i), i + 1];
  }
  return null;
}

function splitComma(inner: string): [string, string] | null {
  let depth = 0;
  for (let i = 0; i < inner.length; i++) {
    if (inner[i] === '(') depth++;
    else if (inner[i] === ')') depth--;
    else if (inner[i] === ',' && depth === 0) {
      return [inner.slice(0, i).trim(), inner.slice(i + 1).trim()];
    }
  }
  return null;
}

function readAtomBack(out: string): [string, string] {
  const s = out.trimEnd();
  const last = s[s.length - 1];
  if (last === ')' || last === '}') {
    const open = last === ')' ? '(' : '{';
    let depth = 0;
    for (let i = s.length - 1; i >= 0; i--) {
      if (s[i] === last) depth++;
      else if (s[i] === open && --depth === 0) {
        const inner = s.slice(i + 1, -1);
        return [last === ')' ? inner : `{${inner}}`, s.slice(0, i)];
      }
    }
  }
  const m = s.match(/(\\[a-zA-Z]+|[A-Za-z0-9.,]+)$/);
  return m && m[1] ? [m[1], s.slice(0, s.length - m[1].length)] : ['', s];
}

function readAtomFwd(src: string, idx: number): [string, number] {
  let i = idx;
  while (src[i] === ' ') i++;
  if (i >= src.length) return ['', i];
  if (src[i] === '(') {
    const grp = readParen(src, i);
    if (grp) return [canonicalToLatex(grp[0]), grp[1]];
  }
  const fn = tryFn(src, i);
  if (fn) return fn;
  const m = src.slice(i).match(/^(pi\b|[A-Za-z0-9.,]+)/);
  return m && m[1] ? [m[1] === 'pi' ? '\\pi' : m[1], i + m[1].length] : [src[i] ?? '', i + 1];
}

function tryFn(src: string, i: number): [string, number] | null {
  if (src.startsWith('sqrt(', i)) {
    const g = readParen(src, i + 4);
    if (g) return [`\\sqrt{${canonicalToLatex(g[0])}}`, g[1]];
  }
  if (src.startsWith('nthroot(', i)) {
    const g = readParen(src, i + 7);
    const p = g ? splitComma(g[0]) : null;
    if (g && p && p[0] && p[1]) {
      return [`\\sqrt[${canonicalToLatex(p[0])}]{${canonicalToLatex(p[1])}}`, g[1]];
    }
  }
  if (src.startsWith('log(', i)) {
    const g = readParen(src, i + 3);
    if (g) return [`\\log(${canonicalToLatex(g[0])})`, g[1]];
  }
  if (src.startsWith('log_', i)) {
    let cur = i + 4;
    let base = '';
    if (src[cur] === '(') {
      const bg = readParen(src, cur);
      if (bg) {
        base = canonicalToLatex(bg[0]);
        cur = bg[1];
      }
    } else {
      const bm = src.slice(cur).match(/^([A-Za-z0-9]+)/);
      if (bm && bm[1]) {
        base = bm[1] === 'pi' ? '\\pi' : bm[1];
        cur += bm[1].length;
      }
    }
    const ag = base ? readParen(src, cur) : null;
    if (ag) return [`{}^{${base}}\\log(${canonicalToLatex(ag[0])})`, ag[1]];
  }
  return null;
}

export function canonicalToLatex(input: string): string {
  const src = input.trim().replaceAll('−', '-');
  let out = '';
  for (let i = 0; i < src.length;) {
    const fn = tryFn(src, i);
    if (fn) {
      out += fn[0];
      i = fn[1];
      continue;
    }
    if (
      src.startsWith('pi', i) &&
      !/[A-Za-z0-9_]/.test(src[i - 1] ?? '') &&
      !/[A-Za-z0-9_]/.test(src[i + 2] ?? '')
    ) {
      out += '\\pi';
      i += 2;
      continue;
    }
    const ch = src[i]!;
    if (ch === '(') {
      const g = readParen(src, i);
      if (g) {
        out += `(${canonicalToLatex(g[0])})`;
        i = g[1];
        continue;
      }
    }
    if (ch === '^') {
      const [exp, next] = readAtomFwd(src, i + 1);
      if (exp) {
        out += `^{${exp}}`;
        i = next;
        continue;
      }
    }
    if (ch === '/') {
      const [num, prefix] = readAtomBack(out);
      const [den, next] = readAtomFwd(src, i + 1);
      if (num && den) {
        out = `${prefix}\\frac{${num}}{${den}}`;
        i = next;
        continue;
      }
    }
    out += ch === '*' ? '\\times ' : ch;
    i++;
  }
  return out;
}
