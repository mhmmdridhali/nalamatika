import fs from 'node:fs/promises';
import path from 'node:path';
import { AppShell } from '@/components/layout/app-shell';
import { ContentImportView, type AiPromptPreset } from '@/components/teacher/content-import-view';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { requireRole } from '@/lib/server/auth';
import { canActorEditContent } from '@/lib/server/content-service';
import { listRecentImportJobs } from '@/lib/server/import-service';

function extractFirstCodeBlock(markdown: string): string {
  const match = markdown.match(/```text\s*\n([\s\S]*?)```/);
  return match ? match[1]!.trim() : markdown.trim();
}

async function loadAiPrompts(): Promise<AiPromptPreset[]> {
  const files: Array<{ id: string; label: string; file: string }> = [
    { id: 'materi', label: 'A · Materi, Contoh & Refleksi', file: 'prompt-materi.md' },
    { id: 'soal', label: 'B · Soal Latihan (FND/APP/ADV)', file: 'prompt-soal-level.md' },
    { id: 'mastery', label: 'C · Tantangan Mastery (MST)', file: 'prompt-mastery.md' },
    { id: 'pemeriksa', label: 'D · Pemeriksa Kedua', file: 'prompt-pemeriksa.md' },
  ];

  const baseDir = path.resolve(process.cwd(), 'docs', 'ai-kit');
  const loaded = await Promise.all(
    files.map(async (item) => {
      try {
        const raw = await fs.readFile(path.join(baseDir, item.file), 'utf8');
        return {
          id: item.id,
          label: item.label,
          prompt: extractFirstCodeBlock(raw),
        };
      } catch {
        return {
          id: item.id,
          label: item.label,
          prompt: `Lihat panduan ${item.file} di docs/ai-kit/.`,
        };
      }
    }),
  );

  return loaded;
}

export default async function GuruImporPage() {
  const profile = await requireRole(['teacher', 'superadmin'], '/guru/impor');
  const adminClient = createSupabaseAdminClient();

  const [canEdit, aiPrompts, recentJobs] = await Promise.all([
    canActorEditContent(adminClient, profile),
    loadAiPrompts(),
    listRecentImportJobs(adminClient, profile.id),
  ]);

  return (
    <AppShell
      role={profile.role}
      fullName={profile.fullName}
      currentPath="/guru/konten"
      surfaceMode="teacher"
    >
      <div className="space-y-6">
        <header className="space-y-1">
          <h1 className="font-display text-[28px] leading-[1.15] font-bold text-[var(--ink)] sm:text-[34px]">
            Impor konten pembelajaran
          </h1>
          <p className="text-base text-[var(--ink-muted)]">
            Masukkan teks Nala-MD atau berkas CSV/XLSX. Semua konten hasil impor masuk sebagai
            Konsep untuk diperiksa sebelum diterbitkan.
          </p>
        </header>

        <ContentImportView canEdit={canEdit} aiPrompts={aiPrompts} recentJobs={recentJobs} />
      </div>
    </AppShell>
  );
}
