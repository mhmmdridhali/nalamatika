import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const FORBIDDEN_GIT_PREFIXES = [
  'legacy/',
  '_planning/',
  '.agents/',
  '.claude/',
  '.cursor/',
  '.gemini/',
];
const FORBIDDEN_GIT_FILES = new Set([
  'AGENTS.md',
  'CLAUDE.md',
  '.mcp.json',
  'Spec.md',
  'PRD.md',
  'Design.md',
]);
const FORBIDDEN_SECRET_PATTERNS = [
  /SUPABASE_SERVICE_ROLE_KEY/,
  /sb_secret_[A-Za-z0-9_-]{8,}/,
  /IP_HASH_SECRET/,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
];

function walkFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(fullPath));
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }
  return files;
}

let failures = 0;

// 1. Pastikan legacy/ dan berkas .env* (selain .env.example) tidak ter-track di Git
try {
  const tracked = execSync('git ls-files', { encoding: 'utf8' })
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  for (const file of tracked) {
    if (
      FORBIDDEN_GIT_PREFIXES.some((prefix) => file.startsWith(prefix)) ||
      FORBIDDEN_GIT_FILES.has(file)
    ) {
      console.error(`[FAIL] File terlarang ter-track di Git: ${file}`);
      failures++;
    }
    if ((file === '.env' || file.startsWith('.env.')) && file !== '.env.example') {
      console.error(`[FAIL] Berkas .env ter-track di Git: ${file}`);
      failures++;
    }
    if (/\.(dump|bak|enc)$/i.test(file) || file.endsWith('.sql.gz')) {
      console.error(`[FAIL] Berkas dump/backup ter-track di Git: ${file}`);
      failures++;
    }
  }
} catch (err) {
  console.warn(
    '[WARN] git ls-files tidak dapat dijalankan:',
    err instanceof Error ? err.message : err,
  );
}

// 2. Pindai bundle klien (.next/static) untuk kebocoran rahasia
const staticDir = path.resolve(process.cwd(), '.next', 'static');
if (!fs.existsSync(staticDir)) {
  console.error(
    '[FAIL] Direktori .next/static tidak ditemukan. Jalankan pnpm build terlebih dahulu.',
  );
  process.exit(1);
}

const staticFiles = walkFiles(staticDir);
for (const filePath of staticFiles) {
  const content = fs.readFileSync(filePath, 'utf8');
  for (const pattern of FORBIDDEN_SECRET_PATTERNS) {
    if (pattern.test(content)) {
      console.error(
        `[FAIL] Pola rahasia (${pattern}) ditemukan pada bundle klien: ${path.relative(process.cwd(), filePath)}`,
      );
      failures++;
    }
  }
}

if (failures > 0) {
  console.error(`\nPemindaian rahasia gagal dengan ${failures} temuan.`);
  process.exit(1);
}

console.log(
  `[OK] Pemindaian rahasia lolos (${staticFiles.length} berkas .next/static diperiksa, 0 temuan).`,
);
