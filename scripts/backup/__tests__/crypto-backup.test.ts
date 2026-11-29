import { describe, expect, it } from 'vitest';
import { decryptBuffer, encryptBuffer, sha256Hex } from '../crypto-backup.mjs';

describe('encrypted backup module (Gerbang Rilis #8)', () => {
  it('encrypts and decrypts payload with AES-256-GCM and verifies SHA-256 integrity', () => {
    const sample = Buffer.from(
      'CREATE TABLE public.heartbeat (id integer PRIMARY KEY);\nINSERT INTO public.heartbeat VALUES (1);\n',
      'utf8',
    );
    const key = 'nalamatika-backup-secret-key-2026';

    const encrypted = encryptBuffer(sample, key);
    expect(encrypted.subarray(0, 8).toString('ascii')).toBe('NALABKP1');
    expect(encrypted.equals(sample)).toBe(false);

    const decrypted = decryptBuffer(encrypted, key);
    expect(sha256Hex(decrypted)).toBe(sha256Hex(sample));
    expect(decrypted.toString('utf8')).toBe(sample.toString('utf8'));
  });

  it('rejects wrong passphrase, short passphrase, and tampered ciphertext', () => {
    const sample = Buffer.from('SELECT 1;', 'utf8');
    expect(() => encryptBuffer(sample, 'short')).toThrow();

    const encrypted = encryptBuffer(sample, 'correct-passphrase-123456');
    expect(() => decryptBuffer(encrypted, 'wrong-passphrase-123456')).toThrow();

    const tampered = Buffer.from(encrypted);
    tampered[tampered.length - 1] = tampered[tampered.length - 1]! ^ 0xff;
    expect(() => decryptBuffer(tampered, 'correct-passphrase-123456')).toThrow();
  });
});
