import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ALLOWED_LOCAL_HOSTS = new Set([
  'localhost',
  '127.0.0.1',
  '::1',
  '[::1]',
  'postgres',
  'db',
  'host.docker.internal',
]);

function assertLocalHost(label, rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    console.error(
      `[FAIL] ${label} bukan URL valid; hanya URL Postgres/Supabase lokal yang diizinkan.`,
    );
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
      `[FAIL] Pengaman anti-cloud: ${label} mengarah ke host non-lokal ("${host}"). Tes RLS dilarang berjalan terhadap database cloud/produksi!`,
    );
    process.exit(1);
  }
}

for (const envName of ['RLS_TEST_DB_URL', 'DATABASE_URL']) {
  const val = process.env[envName];
  if (val && val.trim() !== '') {
    assertLocalHost(envName, val.trim());
  }
}

const testsDir = path.resolve(process.cwd(), 'db', 'tests');

if (!fs.existsSync(testsDir)) {
  console.error('[FAIL] Direktori db/tests/ tidak ditemukan.');
  process.exit(1);
}

const sqlFiles = fs
  .readdirSync(testsDir)
  .filter((name) => name.endsWith('.sql'))
  .sort();

if (sqlFiles.length === 0) {
  console.error('[FAIL] Tidak ditemukan berkas uji RLS (.sql) di db/tests/.');
  process.exit(1);
}

const dbUrl = (process.env.RLS_TEST_DB_URL ?? process.env.DATABASE_URL ?? '').trim();
if (!dbUrl) {
  console.error(
    '[FAIL] RLS_TEST_DB_URL / DATABASE_URL lokal belum disetel. Jalankan pada Postgres lokal atau CI (ubuntu-latest).',
  );
  process.exit(1);
}
assertLocalHost('RLS_TEST_DB_URL', dbUrl);

for (const apiEnv of ['NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_URL']) {
  const val = process.env[apiEnv];
  if (val && val.trim() !== '') {
    assertLocalHost(apiEnv, val.trim());
  }
}

console.log(`[INFO] Menjalankan ${sqlFiles.length} berkas uji RLS terisolasi di db/tests/...`);

for (const fileName of sqlFiles) {
  const filePath = path.join(testsDir, fileName);
  console.log(`[RUN] psql -v ON_ERROR_STOP=1 -f db/tests/${fileName}`);

  const result = spawnSync('psql', [dbUrl, '-v', 'ON_ERROR_STOP=1', '-f', filePath], {
    stdio: 'inherit',
  });

  if (result.error) {
    console.error(`[FAIL] Gagal menjalankan psql: ${result.error.message}`);
    process.exit(1);
  }

  if (result.status !== 0) {
    console.error(`[FAIL] Tes RLS gagal pada db/tests/${fileName} (exit ${result.status}).`);
    process.exit(result.status ?? 1);
  }
}

console.log(`[OK] Seluruh ${sqlFiles.length} berkas uji RLS lolos tanpa temuan.`);
