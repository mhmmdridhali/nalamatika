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
  console.log(
    '[OK] Milestone M0: pengaman anti-cloud aktif; direktori db/tests belum ada (skema dan tes RLS dimulai pada M1 di Postgres lokal/CI).',
  );
  process.exit(0);
}

const testFiles = fs
  .readdirSync(testsDir)
  .filter((name) => name.endsWith('.sql') || name.endsWith('.test.ts') || name.endsWith('.mjs'));

if (testFiles.length === 0) {
  console.log(
    '[OK] Milestone M0: pengaman anti-cloud aktif; belum ada berkas tes RLS di db/tests/ (skema dan tes RLS dimulai pada M1 di Postgres lokal/CI).',
  );
  process.exit(0);
}

const dbUrl = (process.env.RLS_TEST_DB_URL ?? process.env.DATABASE_URL ?? '').trim();
if (!dbUrl) {
  console.error(
    '[FAIL] Ditemukan berkas uji RLS di db/tests/, tetapi RLS_TEST_DB_URL / DATABASE_URL lokal belum disetel.',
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

console.log(`[INFO] Ditemukan ${testFiles.length} berkas uji RLS terisolasi di db/tests/.`);
process.exit(0);
