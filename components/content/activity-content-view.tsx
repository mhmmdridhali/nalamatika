import { BookOpen, Clock, ExternalLink, FileCheck2, PlayCircle, Sparkles } from 'lucide-react';
import { ContentRenderer } from '@/components/content/content-renderer';
import { parseContentDocument } from '@/lib/content/schema';

export type ActivityKind = 'MAT' | 'EX' | 'VID' | 'QUIZ' | 'REF';

const KIND_LABELS: Record<
  Exclude<ActivityKind, 'QUIZ'>,
  { label: string; Icon: typeof BookOpen }
> = {
  MAT: { label: 'Materi inti', Icon: BookOpen },
  EX: { label: 'Contoh terbimbing', Icon: FileCheck2 },
  VID: { label: 'Video penjelasan', Icon: PlayCircle },
  REF: { label: 'Refleksi', Icon: Sparkles },
};

export interface ActivityContentViewProps {
  kind: Exclude<ActivityKind, 'QUIZ'>;
  title: string;
  estMinutes: number;
  contentJson: unknown;
  videoUrl?: string | null;
}

/**
 * Tampilan konten aktivitas (MAT/EX/REF/VID) yang dipakai identik
 * pada halaman baca publik (L3), pratinjau guru (G5), dan sesi siswa (M4).
 */
export function ActivityContentView({
  kind,
  title,
  estMinutes,
  contentJson,
  videoUrl,
}: ActivityContentViewProps) {
  const kindInfo = KIND_LABELS[kind];
  const KindIcon = kindInfo.Icon;
  const parsedDoc = parseContentDocument(contentJson);

  return (
    <article className="space-y-5">
      <header className="space-y-2 border-b border-[var(--line)] pb-4">
        <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--ink-muted)]">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--forest-soft)] px-3 py-1 font-medium text-[var(--forest)]">
            <KindIcon size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>{kindInfo.label}</span>
          </span>
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Clock size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>{estMinutes} menit</span>
          </span>
        </div>

        <h2 className="font-display text-[22px] leading-[1.2] font-bold text-[var(--ink)] sm:text-[26px]">
          {title}
        </h2>
      </header>

      {kind === 'VID' && (
        <div className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5">
          {videoUrl && videoUrl.startsWith('https://') ? (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <p className="font-semibold text-[var(--ink)]">Tautan video pembelajaran</p>
                <p className="text-sm text-[var(--ink-muted)]">
                  Video dibuka pada tab baru untuk menjaga kenyamanan baca dan keamanan.
                </p>
              </div>
              <a
                href={videoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
              >
                <ExternalLink size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Buka video</span>
              </a>
            </div>
          ) : (
            <p className="text-sm text-[var(--ink-muted)]">
              Tautan video untuk aktivitas ini belum tersedia.
            </p>
          )}
        </div>
      )}

      {parsedDoc ? (
        <ContentRenderer document={parsedDoc} />
      ) : (
        kind !== 'VID' && (
          <div className="rounded-[12px] border border-[var(--line)] bg-[var(--surface)] px-4 py-4 text-sm text-[var(--ink-muted)]">
            Materi untuk aktivitas ini sedang disusun.
          </div>
        )
      )}
    </article>
  );
}
