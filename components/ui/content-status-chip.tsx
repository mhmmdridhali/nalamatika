import { CheckCircle2, FileText, Globe } from 'lucide-react';
import { APP_COPY } from '@/lib/config/copy';
import type { ContentStatus } from '@/lib/content/status';

const STATUS_STYLE: Record<
  ContentStatus,
  { label: string; className: string; Icon: typeof FileText }
> = {
  draft: {
    label: APP_COPY.contentCms.statusLabels.draft,
    className: 'border-[var(--line-strong)] bg-[var(--paper)] text-[var(--ink-muted)]',
    Icon: FileText,
  },
  verified: {
    label: APP_COPY.contentCms.statusLabels.verified,
    className: 'border-[var(--forest)] bg-[var(--forest-soft)] text-[var(--forest)]',
    Icon: CheckCircle2,
  },
  published: {
    label: APP_COPY.contentCms.statusLabels.published,
    className: 'border-[var(--ok)] bg-[var(--ok-soft)] text-[var(--ok)]',
    Icon: Globe,
  },
};

/**
 * Chip status konten guru (Design.md bagian 5 & 10):
 * selalu menampilkan ikon dan teks (Konsep, Sudah diperiksa, Terbit).
 */
export function ContentStatusChip({ status }: { status: ContentStatus }) {
  const cfg = STATUS_STYLE[status];
  const Icon = cfg.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${cfg.className}`}
    >
      <Icon size={14} strokeWidth={1.75} aria-hidden="true" className="shrink-0" />
      <span>{cfg.label}</span>
    </span>
  );
}
