import fs from 'node:fs';
import path from 'node:path';

const testsDir = path.resolve(process.cwd(), 'db', 'tests');

if (!fs.existsSync(testsDir)) {
  console.log('[INFO] Direktori db/tests belum ada; belum ada kebijakan RLS untuk diuji (M0).');
  process.exit(0);
}

const testFiles = fs
  .readdirSync(testsDir)
  .filter((name) => name.endsWith('.sql') || name.endsWith('.test.ts') || name.endsWith('.mjs'));

if (testFiles.length === 0) {
  console.log(
    '[OK] Milestone M0: belum ada berkas migrasi/tes RLS di db/tests/ (skema dan tes RLS dimulai pada M1).',
  );
  process.exit(0);
}

console.log(`[INFO] Ditemukan ${testFiles.length} berkas uji RLS di db/tests/.`);
process.exit(0);
