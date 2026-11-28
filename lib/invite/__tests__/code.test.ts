import { describe, expect, it } from 'vitest';
import {
  formatInviteCode,
  formatInviteCodeInput,
  generateInviteCode,
  INVITE_CODE_ALPHABET,
  INVITE_CODE_LENGTH,
  isValidInviteCode,
  normalizeInviteCode,
} from '../code';

describe('invite code utilities', () => {
  it('excludes ambiguous characters 0, O, 1, I, L from alphabet', () => {
    for (const ch of ['0', 'O', '1', 'I', 'L']) {
      expect(INVITE_CODE_ALPHABET).not.toContain(ch);
    }
    expect(INVITE_CODE_ALPHABET).toHaveLength(31);
  });

  it('generates 8-character valid codes without modulo bias', () => {
    const generated = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const code = generateInviteCode();
      expect(code).toHaveLength(INVITE_CODE_LENGTH);
      expect(isValidInviteCode(code)).toBe(true);
      generated.add(code);
    }
    expect(generated.size).toBeGreaterThan(195);
  });

  it('skips bytes >= 248 during rejection sampling', () => {
    // 248..255 must be skipped; 0 -> 'A', 1 -> 'B', ..., 7 -> 'H'
    let calls = 0;
    const mockRandom = () => {
      calls++;
      return Uint8Array.from([255, 250, 248, 0, 1, 2, 3, 4, 5, 6, 7]);
    };

    const code = generateInviteCode(mockRandom);
    expect(calls).toBe(1);
    expect(code).toBe('ABCDEFGH');
  });

  it('normalizes case, spaces, and hyphens', () => {
    expect(normalizeInviteCode('abcd-2345')).toBe('ABCD2345');
    expect(normalizeInviteCode('  ab cd 23 45  ')).toBe('ABCD2345');
    expect(isValidInviteCode(normalizeInviteCode('abcd-2345'))).toBe(true);
    expect(isValidInviteCode('ABCD0234')).toBe(false);
    expect(isValidInviteCode('ABCDO234')).toBe(false);
    expect(isValidInviteCode('ABCD1234')).toBe(false);
    expect(isValidInviteCode('ABCDI234')).toBe(false);
    expect(isValidInviteCode('ABCDL234')).toBe(false);
  });

  it('formats codes into 4-4 groups for display and input', () => {
    expect(formatInviteCode('abcd2345')).toBe('ABCD - 2345');
    expect(formatInviteCodeInput('abcd2345xyz')).toBe('ABCD-2345');
    expect(formatInviteCodeInput('ab-c')).toBe('ABC');
  });
});
