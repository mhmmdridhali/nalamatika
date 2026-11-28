import fs from 'node:fs';
import path from 'node:path';

const dbDir = path.resolve(process.cwd(), 'db', 'migrations');
const supabaseDir = path.resolve(process.cwd(), 'supabase', 'migrations');

if (!fs.existsSync(dbDir) || !fs.existsSync(supabaseDir)) {
  console.error('[FAIL] Direktori db/migrations atau supabase/migrations tidak ditemukan.');
  process.exit(1);
}

const listSql = (dir) =>
  fs
    .readdirSync(dir)
    .filter((name) => name.endsWith('.sql'))
    .sort();

const dbFiles = listSql(dbDir);
const supabaseFiles = listSql(supabaseDir);

if (dbFiles.length === 0) {
  console.error('[FAIL] Tidak ada berkas migrasi .sql di db/migrations/.');
  process.exit(1);
}

let mismatch = false;

if (dbFiles.length !== supabaseFiles.length) {
  console.error(
    `[FAIL] Jumlah berkas migrasi berbeda: db/migrations (${dbFiles.length}) vs supabase/migrations (${supabaseFiles.length}).`,
  );
  mismatch = true;
}

const allNames = new Set([...dbFiles, ...supabaseFiles]);
for (const name of [...allNames].sort()) {
  const dbPath = path.join(dbDir, name);
  const supabasePath = path.join(supabaseDir, name);

  if (!fs.existsSync(dbPath)) {
    console.error(`[FAIL] Berkas hanya ada di supabase/migrations/: ${name}`);
    mismatch = true;
    continue;
  }
  if (!fs.existsSync(supabasePath)) {
    console.error(`[FAIL] Berkas hanya ada di db/migrations/: ${name}`);
    mismatch = true;
    continue;
  }

  const dbContent = fs.readFileSync(dbPath, 'utf8');
  const supabaseContent = fs.readFileSync(supabasePath, 'utf8');
  if (dbContent !== supabaseContent) {
    console.error(
      `[FAIL] Isi berkas migrasi berbeda antara db/migrations dan supabase/migrations: ${name}`,
    );
    mismatch = true;
  }
}

if (mismatch) {
  process.exit(1);
}

console.log(
  `[OK] Sinkronisasi migrasi terverifikasi (${dbFiles.length} berkas identik di db/migrations dan supabase/migrations).`,
);
