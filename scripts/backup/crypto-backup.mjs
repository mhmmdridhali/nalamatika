import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MAGIC = Buffer.from('NALABKP1', 'ascii');
const SALT_LEN = 16;
const IV_LEN = 12;
const TAG_LEN = 16;
const HEADER_LEN = MAGIC.length + SALT_LEN + IV_LEN + TAG_LEN;

function deriveAesKey(passphrase, salt) {
  if (typeof passphrase !== 'string' || passphrase.length < 16) {
    throw new Error('Kunci enkripsi cadangan minimal harus 16 karakter.');
  }
  return crypto.scryptSync(passphrase, salt, 32, { N: 16384, r: 8, p: 1 });
}

export function sha256Hex(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

/**
 * Mengenkripsi buffer menggunakan AES-256-GCM dengan kunci turunan scrypt.
 * Format biner: MAGIC (8B) | SALT (16B) | IV (12B) | AUTHTAG (16B) | CIPHERTEXT.
 */
export function encryptBuffer(plainBuffer, passphrase) {
  const salt = crypto.randomBytes(SALT_LEN);
  const iv = crypto.randomBytes(IV_LEN);
  const key = deriveAesKey(passphrase, salt);

  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plainBuffer), cipher.final()]);
  const tag = cipher.getAuthTag();

  return Buffer.concat([MAGIC, salt, iv, tag, encrypted]);
}

/**
 * Mendekripsi buffer hasil `encryptBuffer` dan memverifikasi tag autentikasi GCM.
 */
export function decryptBuffer(encryptedBuffer, passphrase) {
  if (!Buffer.isBuffer(encryptedBuffer) || encryptedBuffer.length < HEADER_LEN) {
    throw new Error('Berkas cadangan terenkripsi rusak atau terlalu pendek.');
  }

  const magicSlice = encryptedBuffer.subarray(0, MAGIC.length);
  if (!magicSlice.equals(MAGIC)) {
    throw new Error('Header berkas cadangan tidak dikenali (bukan NALABKP1).');
  }

  const saltStart = MAGIC.length;
  const ivStart = saltStart + SALT_LEN;
  const tagStart = ivStart + IV_LEN;
  const dataStart = tagStart + TAG_LEN;

  const salt = encryptedBuffer.subarray(saltStart, ivStart);
  const iv = encryptedBuffer.subarray(ivStart, tagStart);
  const tag = encryptedBuffer.subarray(tagStart, dataStart);
  const ciphertext = encryptedBuffer.subarray(dataStart);

  const key = deriveAesKey(passphrase, salt);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);

  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

function runCli() {
  const [, , mode, inputPath, outputPath] = process.argv;
  const passphrase = (process.env.BACKUP_ENCRYPTION_KEY ?? '').trim();

  if (!mode || !inputPath || !outputPath || (mode !== 'encrypt' && mode !== 'decrypt')) {
    console.error(
      'Pemakaian: node scripts/backup/crypto-backup.mjs <encrypt|decrypt> <inputPath> <outputPath>',
    );
    process.exit(1);
  }

  if (!passphrase) {
    console.error('[FAIL] Variabel lingkungan BACKUP_ENCRYPTION_KEY wajib diisi.');
    process.exit(1);
  }

  const inBytes = fs.readFileSync(path.resolve(inputPath));
  if (mode === 'encrypt') {
    const outBytes = encryptBuffer(inBytes, passphrase);
    fs.writeFileSync(path.resolve(outputPath), outBytes);
    console.log(
      `[OK] Cadangan terenkripsi (${inBytes.length} -> ${outBytes.length} bytes, sha256=${sha256Hex(inBytes)}).`,
    );
  } else {
    const outBytes = decryptBuffer(inBytes, passphrase);
    fs.writeFileSync(path.resolve(outputPath), outBytes);
    console.log(
      `[OK] Cadangan didekripsi (${outBytes.length} bytes, sha256=${sha256Hex(outBytes)}).`,
    );
  }
}

const isEntrypoint =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isEntrypoint) {
  runCli();
}
