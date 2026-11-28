import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { buildMigrationPlan } from './build-plan.ts';
import { commitLegacyMigrationToDb } from './commit-db.ts';

function loadLocalEnvFallback() {
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const isCommit = args.has('--commit');

  const legacyDir = path.resolve(process.cwd(), 'legacy');
  const importXPath = path.join(legacyDir, 'ImportX.js');
  const ekspoLogPath = path.join(legacyDir, 'EkspoLog.html');
  const kodeJsPath = path.join(legacyDir, 'Kode.js');

  if (!fs.existsSync(importXPath) || !fs.existsSync(ekspoLogPath)) {
    console.error('[FAIL] Berkas legacy/ImportX.js atau legacy/EkspoLog.html tidak ditemukan.');
    process.exit(1);
  }

  const importXSource = fs.readFileSync(importXPath, 'utf8');
  const ekspoLogHtml = fs.readFileSync(ekspoLogPath, 'utf8');
  const kodeJsSource = fs.existsSync(kodeJsPath) ? fs.readFileSync(kodeJsPath, 'utf8') : undefined;

  const plan = buildMigrationPlan({
    importXSource,
    ekspoLogHtml,
    kodeJsSource,
  });

  // Laporan detail lokal (disimpan di legacy/ yang masuk .gitignore agar aman K-14)
  const localReportPath = path.join(legacyDir, '_migration-report-local.json');
  fs.writeFileSync(
    localReportPath,
    JSON.stringify(
      {
        summary: plan.summary,
        droppedItems: plan.droppedItems,
        reviewFlags: plan.reviewFlags,
        errors: plan.errors,
      },
      null,
      2,
    ),
    'utf8',
  );

  console.log('=== Ringkasan Migrasi Konten Lama (Nalamatika M8) ===');
  console.log(JSON.stringify(plan.summary, null, 2));
  console.log(
    `Laporan detail lokal (ter-gitignore): ${path.relative(process.cwd(), localReportPath)}`,
  );

  if (plan.errors.length > 0) {
    console.error(`\n[FAIL] Ditemukan ${plan.errors.length} error validasi:`);
    for (const err of plan.errors.slice(0, 20)) {
      console.error(` - [${err.entity}] ${err.legacyRef}: ${err.message}`);
    }
    process.exit(1);
  }

  if (!isCommit) {
    console.log(
      '\n[OK] Mode --dry-run selesai dengan 0 error. Tidak ada data yang ditulis ke database.',
    );
    return;
  }

  loadLocalEnvFallback();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';
  if (!supabaseUrl || !serviceRoleKey) {
    console.error(
      '[FAIL] NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib tersedia untuk --commit.',
    );
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: actor, error: actorErr } = await supabase
    .from('profiles')
    .select('id, email, role')
    .in('role', ['superadmin', 'teacher'])
    .order('role', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (actorErr || !actor) {
    console.error(
      `[FAIL] Akun superadmin/teacher untuk mencatat actor_id migrasi tidak ditemukan: ${actorErr?.message ?? 'no row'}`,
    );
    process.exit(1);
  }

  const commitRes = await commitLegacyMigrationToDb(supabase, plan, String(actor.id));
  console.log('\n=== Hasil Commit Idempoten ke Database ===');
  console.log(JSON.stringify(commitRes, null, 2));
}

main().catch((err) => {
  console.error('[FAIL] Migrasi gagal:', err instanceof Error ? err.message : err);
  process.exit(1);
});
