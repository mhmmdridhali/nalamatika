import { execFileSync, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { decryptBuffer, encryptBuffer, sha256Hex } from './crypto-backup.mjs';

const ALLOWED_LOCAL_HOSTS = new Set([
  'localhost',
  '127.0.0.1',
  '::1',
  '[::1]',
  'postgres',
  'db',
  'host.docker.internal',
]);

function assertLocalDbUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    console.error('[FAIL] DRILL_DB_URL bukan URL Postgres yang valid.');
    process.exit(1);
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host.endsWith('.supabase.co') ||
    host.endsWith('.supabase.com') ||
    host.includes('kjdzpyntiwvuslwtfwyp') ||
    !ALLOWED_LOCAL_HOSTS.has(host)
  ) {
    console.error(
      `[FAIL] Pengaman K-14: latihan pemulihan dilarang dijalankan pada host non-lokal ("${host}").`,
    );
    process.exit(1);
  }
}

function findSupabaseDbContainer() {
  try {
    const out = execFileSync(
      'docker',
      ['ps', '--filter', 'name=supabase_db', '--format', '{{.Names}}'],
      { encoding: 'utf8' },
    )
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    return out[0] ?? null;
  } catch {
    return null;
  }
}

function runPgDump({ containerName, dbUrl }) {
  const dumpArgs = ['--schema=public', '--schema=private', '--no-owner', '--no-privileges'];

  if (containerName) {
    return execFileSync(
      'docker',
      ['exec', containerName, 'pg_dump', '-U', 'postgres', '-d', 'postgres', ...dumpArgs],
      { maxBuffer: 50 * 1024 * 1024 },
    );
  }

  return execFileSync('pg_dump', [dbUrl, ...dumpArgs], { maxBuffer: 50 * 1024 * 1024 });
}

function runPsql({ containerName, dbUrl, dbName, sqlInput, args = [] }) {
  const cmdArgs = containerName
    ? [
        'exec',
        '-i',
        containerName,
        'psql',
        '-U',
        'postgres',
        '-d',
        dbName,
        '-v',
        'ON_ERROR_STOP=1',
        ...args,
      ]
    : [replaceDbInUrl(dbUrl, dbName), '-v', 'ON_ERROR_STOP=1', ...args];

  const bin = containerName ? 'docker' : 'psql';
  const res = spawnSync(bin, cmdArgs, {
    input: sqlInput,
    encoding: 'utf8',
    maxBuffer: 50 * 1024 * 1024,
  });

  if (res.error) {
    throw res.error;
  }
  if (res.status !== 0) {
    throw new Error(`psql exit ${res.status}: ${res.stderr || res.stdout}`);
  }
  return res.stdout;
}

function replaceDbInUrl(rawUrl, dbName) {
  const u = new URL(rawUrl);
  u.pathname = `/${dbName}`;
  return u.toString();
}

function main() {
  const dbUrl = (
    process.env.DRILL_DB_URL ??
    process.env.RLS_TEST_DB_URL ??
    'postgresql://postgres:postgres@127.0.0.1:54322/postgres'
  ).trim();
  assertLocalDbUrl(dbUrl);

  const containerName = process.env.DRILL_DOCKER_CONTAINER?.trim() || findSupabaseDbContainer();
  const passphrase =
    process.env.DRILL_ENCRYPTION_KEY?.trim() ||
    `nalamatika-drill-${crypto.randomBytes(16).toString('hex')}`;
  const targetDb = 'nalamatika_restore_drill';
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nalamatika-drill-'));

  try {
    console.log(
      `[1/5] Membuat dump lokal (--schema=public,private) ${containerName ? `via container ${containerName}` : 'via pg_dump'}...`,
    );
    const plainDump = runPgDump({ containerName, dbUrl });
    if (plainDump.length < 1024) {
      throw new Error(`Ukuran dump terlalu kecil (${plainDump.length} bytes).`);
    }
    const originalSha = sha256Hex(plainDump);

    console.log('[2/5] Mengenkripsi dump dengan AES-256-GCM...');
    const encryptedDump = encryptBuffer(plainDump, passphrase);
    const encPath = path.join(tempDir, 'drill.sql.enc');
    fs.writeFileSync(encPath, encryptedDump);

    console.log('[3/5] Mendekripsi kembali dan memverifikasi checksum SHA-256...');
    const restoredBuf = decryptBuffer(fs.readFileSync(encPath), passphrase);
    const restoredSha = sha256Hex(restoredBuf);
    if (restoredSha !== originalSha) {
      throw new Error(`Checksum SHA-256 tidak cocok (${originalSha} !== ${restoredSha}).`);
    }

    console.log(`[4/5] Memulihkan dump ke database bersih sementara "${targetDb}"...`);
    runPsql({
      containerName,
      dbUrl,
      dbName: 'postgres',
      sqlInput: `DROP DATABASE IF EXISTS ${targetDb};\nCREATE DATABASE ${targetDb};\n`,
    });

    // Kosongkan skema public bawaan template1 dan siapkan skema auth minimal untuk FK public.profiles -> auth.users
    const authBootstrapSql = `
      DROP SCHEMA IF EXISTS public CASCADE;
      CREATE SCHEMA IF NOT EXISTS auth;
      CREATE TABLE IF NOT EXISTS auth.users (
        id uuid PRIMARY KEY,
        email text,
        raw_user_meta_data jsonb,
        raw_app_meta_data jsonb
      );
      CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid
      LANGUAGE sql STABLE AS $$ SELECT NULL::uuid $$;
    `;
    runPsql({
      containerName,
      dbUrl,
      dbName: targetDb,
      sqlInput: authBootstrapSql,
    });

    // Pulihkan dump hasil dekripsi ke database bersih
    runPsql({
      containerName,
      dbUrl,
      dbName: targetDb,
      sqlInput: restoredBuf.toString('utf8'),
    });

    console.log('[5/5] Memverifikasi integritas tabel & seed setelah pemulihan...');
    const verifyOut = runPsql({
      containerName,
      dbUrl,
      dbName: targetDb,
      args: ['-t', '-A'],
      sqlInput: `
        SELECT
          (SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'),
          (SELECT count(*) FROM public.units),
          (SELECT count(*) FROM public.app_settings),
          (SELECT count(*) FROM public.heartbeat);
      `,
    }).trim();

    const [tablesCount, unitsCount, settingsCount, heartbeatCount] = verifyOut
      .split('|')
      .map((v) => Number(v.trim()));

    if (tablesCount !== 29 || unitsCount !== 28 || settingsCount !== 5 || heartbeatCount !== 1) {
      throw new Error(
        `Verifikasi data pasca-pemulihan tidak sesuai: tables=${tablesCount}, units=${unitsCount}, app_settings=${settingsCount}, heartbeat=${heartbeatCount}`,
      );
    }

    console.log(
      `[OK] Latihan pemulihan cadangan terenkripsi sukses! (tables=${tablesCount}, units=${unitsCount}, app_settings=${settingsCount}, heartbeat=${heartbeatCount}, sha256=${restoredSha.slice(0, 12)}...)`,
    );
  } finally {
    try {
      runPsql({
        containerName,
        dbUrl,
        dbName: 'postgres',
        sqlInput: `DROP DATABASE IF EXISTS ${targetDb};\n`,
      });
    } catch {
      // Abaikan kegagalan cleanup bila DB belum sempat dibuat
    }
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

main();
