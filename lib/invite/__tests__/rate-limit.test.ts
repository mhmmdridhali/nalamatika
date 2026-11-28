import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CODE_ATTEMPT_LIMITS,
  evaluateCodeAttemptLimits,
  extractClientIp,
  hashClientIp,
  parseCodeAttemptLimits,
} from '../rate-limit';

describe('code attempt rate-limit helpers', () => {
  it('parses app_settings limits with safe fallbacks', () => {
    expect(parseCodeAttemptLimits(null)).toEqual(DEFAULT_CODE_ATTEMPT_LIMITS);
    expect(
      parseCodeAttemptLimits({
        max_account_failures: 3,
        account_window_minutes: 10,
        max_ip_failures: 25,
        ip_window_minutes: 30,
      }),
    ).toEqual({
      maxAccountFailures: 3,
      accountWindowMinutes: 10,
      maxIpFailures: 25,
      ipWindowMinutes: 30,
    });
    expect(parseCodeAttemptLimits({ max_account_failures: -1 })).toEqual(
      DEFAULT_CODE_ATTEMPT_LIMITS,
    );
  });

  it('blocks on 5 account failures or 40 IP failures', () => {
    expect(evaluateCodeAttemptLimits({ accountFailures: 4, ipFailures: 39 })).toEqual({
      allowed: true,
      reason: null,
    });
    expect(evaluateCodeAttemptLimits({ accountFailures: 5, ipFailures: 5 })).toEqual({
      allowed: false,
      reason: 'account',
    });
    expect(evaluateCodeAttemptLimits({ accountFailures: 0, ipFailures: 40 })).toEqual({
      allowed: false,
      reason: 'ip',
    });
  });

  it('computes deterministic HMAC-SHA256 ip_hash without leaking raw IP', () => {
    const secret = 'test-secret-32-bytes';
    const hash1 = hashClientIp('203.0.113.10', secret);
    const hash2 = hashClientIp(' 203.0.113.10 ', secret);
    const hashOther = hashClientIp('203.0.113.11', secret);

    expect(hash1).toBe(hash2);
    expect(hash1).not.toBe(hashOther);
    expect(hash1).toMatch(/^[0-9a-f]{64}$/);
    expect(hash1).not.toContain('203.0.113.10');
  });

  it('extracts first IP from x-forwarded-for or x-real-ip', () => {
    expect(
      extractClientIp((name) => (name === 'x-forwarded-for' ? '198.51.100.2, 10.0.0.1' : null)),
    ).toBe('198.51.100.2');
    expect(extractClientIp((name) => (name === 'x-real-ip' ? '198.51.100.9' : null))).toBe(
      '198.51.100.9',
    );
    expect(extractClientIp(() => null)).toBe('unknown');
  });
});
