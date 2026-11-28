import { randomBytes } from 'node:crypto';

/**
 * Alfabet kode guru 8 karakter tanpa karakter ambigu (0, O, 1, I, L) sesuai FR-INV-1.
 * Total 31 karakter (23 huruf + 8 angka), sekaligus merupakan subset sah dari CHECK constraint Postgres.
 */
export const INVITE_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const INVITE_CODE_LENGTH = 8;
const INVITE_CODE_REGEX = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/;

// Batas rejection sampling agar distribusi seragam (floor(256 / 31) * 31 = 248).
const REJECTION_LIMIT = Math.floor(256 / INVITE_CODE_ALPHABET.length) * INVITE_CODE_ALPHABET.length;

/**
 * Menghasilkan kode guru 8 karakter acak yang aman dengan rejection sampling (tanpa bias modulo).
 */
export function generateInviteCode(
  getRandomBytes: (size: number) => Uint8Array = (size) => randomBytes(size),
): string {
  let code = '';

  while (code.length < INVITE_CODE_LENGTH) {
    const batch = getRandomBytes(16);
    for (let i = 0; i < batch.length && code.length < INVITE_CODE_LENGTH; i++) {
      const byte = batch[i];
      if (byte !== undefined && byte < REJECTION_LIMIT) {
        const char = INVITE_CODE_ALPHABET[byte % INVITE_CODE_ALPHABET.length];
        if (char) {
          code += char;
        }
      }
    }
  }

  return code;
}

/**
 * Menormalkan input kode guru: hapus spasi dan tanda hubung, ubah ke huruf kapital.
 */
export function normalizeInviteCode(raw: string): string {
  return raw.replace(/[\s-]+/g, '').toUpperCase();
}

export function isValidInviteCode(code: string): boolean {
  return INVITE_CODE_REGEX.test(code);
}

/**
 * Menampilkan kode 8 karakter terkelompok 4-4 (Design.md bagian 5 & A2).
 */
export function formatInviteCode(code: string): string {
  const clean = normalizeInviteCode(code);
  if (clean.length <= 4) return clean;
  return `${clean.slice(0, 4)} - ${clean.slice(4, 8)}`;
}

/**
 * Memformat input kode guru saat diketik atau ditempel agar tetap kapital dan terkelompok 4-4.
 */
export function formatInviteCodeInput(raw: string): string {
  const clean = raw
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, INVITE_CODE_LENGTH);
  if (clean.length <= 4) return clean;
  return `${clean.slice(0, 4)}-${clean.slice(4)}`;
}
