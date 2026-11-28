export type KeypadAnswerMode = 'number' | 'expression';

export type KeypadAction =
  | { kind: 'text'; text: string }
  | { kind: 'frac' }
  | { kind: 'sqrt' }
  | { kind: 'pow' }
  | { kind: 'log' }
  | { kind: 'parens' }
  | { kind: 'left' }
  | { kind: 'right' }
  | { kind: 'backspace' };

export interface KeypadEditResult {
  value: string;
  cursor: number;
}

/**
 * Memanipulasi string kanonik dan posisi kursor untuk keypad rumus siswa (S1 / Design.md 4.1).
 * Menghasilkan format kanonik: `a/b`, `sqrt(x)`, `x^n`, `pi`, `log_(b)(x)`.
 */
export function applyKeypadAction(
  value: string,
  rawCursor: number,
  action: KeypadAction,
): KeypadEditResult {
  const pos = Math.max(0, Math.min(rawCursor, value.length));
  const before = value.slice(0, pos);
  const after = value.slice(pos);

  const insertPair = (open: string, close: string): KeypadEditResult => ({
    value: `${before}${open}${close}${after}`,
    cursor: pos + open.length,
  });

  switch (action.kind) {
    case 'text':
      return {
        value: `${before}${action.text}${after}`,
        cursor: pos + action.text.length,
      };
    case 'parens':
      return insertPair('(', ')');
    case 'sqrt':
      return insertPair('sqrt(', ')');
    case 'pow':
      return insertPair('^(', ')');
    case 'log':
      return insertPair('log_(', ')()');
    case 'frac': {
      const atomMatch = before.match(/([A-Za-z0-9.,]+|\([^()]*\))$/);
      if (atomMatch) {
        return insertPair('/(', ')');
      }
      return insertPair('(', ')/()');
    }
    case 'left': {
      if (pos <= 0) return { value, cursor: 0 };
      if (value.slice(pos - 3, pos) === ')/(') {
        return { value, cursor: pos - 3 };
      }
      const twoBefore = value.slice(pos - 2, pos);
      if (twoBefore === ')(' || twoBefore === '/(') {
        return { value, cursor: pos - 2 };
      }
      return { value, cursor: pos - 1 };
    }
    case 'right': {
      if (pos >= value.length) return { value, cursor: value.length };
      if (value.slice(pos, pos + 3) === ')/(') {
        return { value, cursor: pos + 3 };
      }
      const twoAhead = value.slice(pos, pos + 2);
      if (twoAhead === ')(' || twoAhead === '/(') {
        return { value, cursor: pos + 2 };
      }
      return { value, cursor: pos + 1 };
    }
    case 'backspace': {
      if (pos <= 0) return { value, cursor: 0 };
      const tokens = ['log_(', 'sqrt(', 'pi'];
      for (const tok of tokens) {
        if (before.endsWith(tok)) {
          return {
            value: `${before.slice(0, -tok.length)}${after}`,
            cursor: pos - tok.length,
          };
        }
      }
      if (before.endsWith('(') && after.startsWith(')')) {
        return {
          value: `${before.slice(0, -1)}${after.slice(1)}`,
          cursor: pos - 1,
        };
      }
      return {
        value: `${before.slice(0, -1)}${after}`,
        cursor: pos - 1,
      };
    }
  }
}

export function shouldShowMathPreview(
  value: string,
  answerType: 'number' | 'text' | 'expression',
): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (answerType === 'expression') return true;
  if (answerType === 'number') {
    return /[\/\^]|sqrt|log|pi|nthroot/.test(trimmed);
  }
  return false;
}
