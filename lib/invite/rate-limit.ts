import { createHmac } from 'node:crypto';

export interface CodeAttemptLimits {
  maxAccountFailures: number;
  accountWindowMinutes: number;
  maxIpFailures: number;
  ipWindowMinutes: number;
}

export const DEFAULT_CODE_ATTEMPT_LIMITS: CodeAttemptLimits = {
  maxAccountFailures: 5,
  accountWindowMinutes: 15,
  maxIpFailures: 40,
  ipWindowMinutes: 60,
};

function readPositiveInt(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : fallback;
}

/**
 * Mem-parse konfigurasi `app_settings.code_attempt_limits` dengan fallback aman.
 */
export function parseCodeAttemptLimits(raw: unknown): CodeAttemptLimits {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return DEFAULT_CODE_ATTEMPT_LIMITS;
  }

  const record = raw as Record<string, unknown>;
  return {
    maxAccountFailures: readPositiveInt(
      record.max_account_failures,
      DEFAULT_CODE_ATTEMPT_LIMITS.maxAccountFailures,
    ),
    accountWindowMinutes: readPositiveInt(
      record.account_window_minutes,
      DEFAULT_CODE_ATTEMPT_LIMITS.accountWindowMinutes,
    ),
    maxIpFailures: readPositiveInt(
      record.max_ip_failures,
      DEFAULT_CODE_ATTEMPT_LIMITS.maxIpFailures,
    ),
    ipWindowMinutes: readPositiveInt(
      record.ip_window_minutes,
      DEFAULT_CODE_ATTEMPT_LIMITS.ipWindowMinutes,
    ),
  };
}

/**
 * Mengevaluasi apakah pengguna atau alamat IP melampaui batas percobaan gagal (FR-INV-3).
 */
export function evaluateCodeAttemptLimits(
  counts: { accountFailures: number; ipFailures: number },
  limits: CodeAttemptLimits = DEFAULT_CODE_ATTEMPT_LIMITS,
): { allowed: boolean; reason: 'account' | 'ip' | null } {
  if (counts.accountFailures >= limits.maxAccountFailures) {
    return { allowed: false, reason: 'account' };
  }
  if (counts.ipFailures >= limits.maxIpFailures) {
    return { allowed: false, reason: 'ip' };
  }
  return { allowed: true, reason: null };
}

/**
 * Membuat hash HMAC-SHA256 deterministik untuk alamat IP sebelum disimpan ke `code_attempts`.
 */
export function hashClientIp(ip: string, secret: string): string {
  return createHmac('sha256', secret).update(ip.trim().toLowerCase()).digest('hex');
}

/**
 * Mengekstrak alamat IP klien dari header proxy standar.
 */
export function extractClientIp(getHeader: (name: string) => string | null): string {
  const forwarded = getHeader('x-forwarded-for');
  if (forwarded) {
    const firstIp = forwarded.split(',')[0]?.trim();
    if (firstIp) return firstIp;
  }

  const realIp = getHeader('x-real-ip')?.trim();
  if (realIp) return realIp;

  return 'unknown';
}
