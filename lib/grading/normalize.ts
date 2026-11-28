import 'server-only';

export interface Rational {
  num: bigint;
  den: bigint;
}

function absBigInt(value: bigint): bigint {
  return value < 0n ? -value : value;
}

function gcd(a: bigint, b: bigint): bigint {
  let x = absBigInt(a);
  let y = absBigInt(b);
  while (y !== 0n) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x === 0n ? 1n : x;
}

export function makeRational(num: bigint, den: bigint): Rational | null {
  if (den === 0n) return null;
  const sign = den < 0n ? -1n : 1n;
  const signedNum = num * sign;
  const positiveDen = den * sign;
  if (signedNum === 0n) {
    return { num: 0n, den: 1n };
  }
  const divisor = gcd(signedNum, positiveDen);
  return {
    num: signedNum / divisor,
    den: positiveDen / divisor,
  };
}

export function rationalsEqual(a: Rational, b: Rational): boolean {
  return a.num * b.den === b.num * a.den;
}

function parsePlainDecimalToRational(raw: string): Rational | null {
  const s = raw.trim();
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)) {
    return null;
  }

  const sign = s.startsWith('-') ? -1n : 1n;
  const unsigned = s.replace(/^[+-]/, '');
  const [intPart = '0', fracPart = ''] = unsigned.split('.');
  const digits = `${intPart}${fracPart}`;
  if (!digits) return null;

  const num = sign * BigInt(digits);
  const den = 10n ** BigInt(fracPart.length);
  return makeRational(num, den);
}

function toleranceToRational(tolerance: number): Rational {
  if (!Number.isFinite(tolerance) || tolerance <= 0) {
    return { num: 0n, den: 1n };
  }
  const fixed = tolerance.toFixed(12);
  return parsePlainDecimalToRational(fixed) ?? { num: 0n, den: 1n };
}

export function isWithinTolerance(a: Rational, b: Rational, tolerance: number): boolean {
  if (!Number.isFinite(tolerance) || tolerance <= 0) {
    return rationalsEqual(a, b);
  }
  const tol = toleranceToRational(tolerance);
  const diffNum = absBigInt(a.num * b.den - b.num * a.den);
  const diffDen = a.den * b.den;
  return diffNum * tol.den <= tol.num * diffDen;
}

/**
 * Normalisasi dasar Unicode (NFKC), tanda minus Unicode -> ASCII '-', dan trim.
 */
export function normalizeBaseText(raw: string): string {
  return raw
    .normalize('NFKC')
    .replace(/[\u2212\u2013\u2014]/g, '-')
    .trim();
}

/**
 * Normalisasi teks biasa: NFKC, pangkas spasi berlebih, huruf kecil (FR-GRD-5).
 */
export function normalizeTextAnswer(raw: string): string {
  return normalizeBaseText(raw).replace(/\s+/g, ' ').toLowerCase();
}

function parseSingleNumberAtom(normalized: string, numericFormat: 'any' | 'integer'): Rational[] {
  if (!normalized) return [];

  // Pola ribuan ambigu titik: mis. "1.500" atau "1.250.000"
  if (/^[+-]?\d{1,3}(?:\.\d{3})+$/.test(normalized)) {
    const dotCount = (normalized.match(/\./g) ?? []).length;
    const withoutDots = normalized.replaceAll('.', '');
    const intVal = parsePlainDecimalToRational(withoutDots);

    if (dotCount === 1) {
      if (numericFormat === 'integer') {
        return intVal ? [intVal] : [];
      }
      const decimalVal = parsePlainDecimalToRational(normalized);
      const out: Rational[] = [];
      if (intVal) out.push(intVal);
      if (decimalVal) out.push(decimalVal);
      return out;
    }

    return intVal ? [intVal] : [];
  }

  // Format campuran Indonesia: titik ribuan + koma desimal (mis. "1.500,25")
  if (/^[+-]?\d{1,3}(?:\.\d{3})+,\d+$/.test(normalized)) {
    const unified = normalized.replaceAll('.', '').replace(',', '.');
    const rat = parsePlainDecimalToRational(unified);
    if (!rat) return [];
    if (numericFormat === 'integer' && rat.den !== 1n) return [];
    return [rat];
  }

  // Format campuran US: koma ribuan + titik desimal (mis. "1,500.25")
  if (/^[+-]?\d{1,3}(?:,\d{3})+\.\d+$/.test(normalized)) {
    const unified = normalized.replaceAll(',', '');
    const rat = parsePlainDecimalToRational(unified);
    if (!rat) return [];
    if (numericFormat === 'integer' && rat.den !== 1n) return [];
    return [rat];
  }

  // Desimal dengan koma atau titik (atau integer polos)
  const commaCount = (normalized.match(/,/g) ?? []).length;
  const dotCount = (normalized.match(/\./g) ?? []).length;
  if (commaCount + dotCount > 1) {
    return [];
  }

  const unified = normalized.replace(',', '.');
  const rat = parsePlainDecimalToRational(unified);
  if (!rat) return [];
  if (numericFormat === 'integer' && rat.den !== 1n) return [];
  return [rat];
}

function unwrapOuterParens(raw: string): string {
  let s = raw.trim();
  while (s.startsWith('(') && s.endsWith(')')) {
    let depth = 0;
    let wrapsWhole = true;
    for (let i = 0; i < s.length; i++) {
      if (s[i] === '(') depth++;
      else if (s[i] === ')') depth--;
      if (depth === 0 && i < s.length - 1) {
        wrapsWhole = false;
        break;
      }
    }
    if (!wrapsWhole || depth !== 0) break;
    s = s.slice(1, -1).trim();
  }
  return s;
}

/**
 * Mengurai string angka/desimal/pecahan menjadi satu atau lebih kandidat bilangan rasional eksak.
 * Mendukung pecahan `a/b` (termasuk keluaran keypad `1/(2)` / `(1)/(2)`), koma/titik desimal,
 * dan ambiguitas `1.500` sesuai FR-GRD-5.
 */
export function parseNumberCandidates(
  raw: string,
  numericFormat: 'any' | 'integer' = 'any',
): Rational[] {
  const cleaned = normalizeBaseText(raw).replace(/\s+/g, '');
  if (!cleaned) return [];

  let signFactor = 1n;
  let core = unwrapOuterParens(cleaned);
  if (core.startsWith('-(') && core.includes(')/')) {
    signFactor = -1n;
    core = core.slice(1);
  }
  core = unwrapOuterParens(core);

  if (core.includes('/')) {
    const parts = core.split('/');
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      return [];
    }
    const numAtom = unwrapOuterParens(parts[0]);
    const denAtom = unwrapOuterParens(parts[1]);
    const numCandidates = parseSingleNumberAtom(numAtom, 'any');
    const denCandidates = parseSingleNumberAtom(denAtom, 'any');
    const out: Rational[] = [];
    for (const n of numCandidates) {
      for (const d of denCandidates) {
        if (d.num === 0n) continue;
        const ratio = makeRational(signFactor * n.num * d.den, n.den * d.num);
        if (!ratio) continue;
        if (numericFormat === 'integer' && ratio.den !== 1n) continue;
        out.push(ratio);
      }
    }
    return out;
  }

  return parseSingleNumberAtom(core, numericFormat)
    .map((r) => makeRational(signFactor * r.num, r.den))
    .filter((r): r is Rational => r !== null);
}

export function matchesNumericAnswer(
  submitted: string,
  acceptedList: string[],
  options?: { numericFormat?: 'any' | 'integer'; tolerance?: number },
): boolean {
  const numericFormat = options?.numericFormat ?? 'any';
  const tolerance = options?.tolerance ?? 0;

  const studentCandidates = parseNumberCandidates(submitted, numericFormat);
  if (studentCandidates.length === 0) {
    return false;
  }

  for (const acceptedRaw of acceptedList) {
    const acceptedCandidates = parseNumberCandidates(acceptedRaw, numericFormat);
    for (const sc of studentCandidates) {
      for (const ac of acceptedCandidates) {
        if (isWithinTolerance(sc, ac, tolerance)) {
          return true;
        }
      }
    }
  }

  return false;
}

export function matchesTextAnswer(submitted: string, acceptedList: string[]): boolean {
  const normSubmitted = normalizeTextAnswer(submitted);
  if (!normSubmitted) return false;
  return acceptedList.some((acc) => normalizeTextAnswer(acc) === normSubmitted);
}

/**
 * Menormalkan ekspresi matematika kanonik (FR-GRD-5):
 * buang spasi, ubah simbol Unicode (`√`->`sqrt`, `π`->`pi`, `×`/`·`->`*`, `÷`->`/`, `−`->`-`),
 * normalisasi `^` & `log_(b)(x)` -> `log_b(x)` untuk basis atom tunggal.
 * Tidak melakukan penyederhanaan aljabar otomatis.
 */
export function normalizeExpressionCanonical(raw: string): string {
  let expr = normalizeBaseText(raw)
    .replace(/\s+/g, '')
    .replace(/[×·⋅]/g, '*')
    .replace(/÷/g, '/')
    .replace(/π/g, 'pi')
    .replace(/√/g, 'sqrt')
    .replace(/\*\*/g, '^');

  if (!expr) return '';

  // Case-insensitive function names
  expr = expr
    .replace(/\bNTHROOT\(/gi, 'nthroot(')
    .replace(/\bSQRT\(/gi, 'sqrt(')
    .replace(/\bLOG\(/gi, 'log(')
    .replace(/\bLOG_/gi, 'log_')
    .replace(/(?<![A-Za-z0-9_])PI(?![A-Za-z0-9_])/gi, 'pi');

  // sqrt2 or sqrtx -> sqrt(2) / sqrt(x)
  expr = expr.replace(/sqrt(\d+|[A-Za-z])/g, 'sqrt($1)');

  // Normalize power wrappers: x^{2} -> x^2, x^(2) -> x^2, x^{x+1} -> x^(x+1)
  expr = expr.replace(/\^\{([A-Za-z0-9]+)\}/g, '^$1');
  expr = expr.replace(/\^\(([A-Za-z0-9]+)\)/g, '^$1');
  expr = expr.replace(/\^\{([^{}]+)\}/g, '^($1)');

  // Normalize log_(2)(8) -> log_2(8) for simple alphanumeric base from keypad
  expr = expr.replace(/log_\(([A-Za-z0-9]+)\)\(/g, 'log_$1(');

  // Normalize decimal commas inside expressions while preserving comma in nthroot(n,x)
  const nthCommas: number[] = [];
  for (let i = 0; i < expr.length; i++) {
    if (expr.startsWith('nthroot(', i)) {
      let depth = 0;
      for (let j = i + 7; j < expr.length; j++) {
        if (expr[j] === '(') depth++;
        else if (expr[j] === ')') {
          depth--;
          if (depth === 0) break;
        } else if (expr[j] === ',' && depth === 1) {
          nthCommas.push(j);
        }
      }
    }
  }

  let out = '';
  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i]!;
    if (
      ch === ',' &&
      !nthCommas.includes(i) &&
      /\d/.test(expr[i - 1] ?? '') &&
      /\d/.test(expr[i + 1] ?? '')
    ) {
      out += '.';
    } else {
      out += ch;
    }
  }

  return out;
}

export function matchesExpressionAnswer(submitted: string, acceptedList: string[]): boolean {
  const normSubmitted = normalizeExpressionCanonical(submitted);
  if (!normSubmitted) return false;
  return acceptedList.some((acc) => normalizeExpressionCanonical(acc) === normSubmitted);
}
