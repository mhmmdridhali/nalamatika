'use client';

import dynamic from 'next/dynamic';
import type { TipTapContentEditorProps } from '@/components/editor/tiptap-content-editor';
import type { MathLiveSheetProps } from '@/components/editor/mathlive-sheet';

function EditorLoadingSkeleton() {
  return (
    <div className="space-y-3 rounded-[16px] border border-[var(--line)] bg-[var(--paper)] p-4">
      <div className="h-5 w-40 animate-pulse rounded bg-[var(--line)]" />
      <div className="h-32 w-full animate-pulse rounded-[12px] bg-[var(--surface)]" />
      <div className="flex gap-2">
        <div className="h-11 w-20 animate-pulse rounded-[10px] bg-[var(--surface)]" />
        <div className="h-11 w-24 animate-pulse rounded-[10px] bg-[var(--surface)]" />
        <div className="h-11 w-20 animate-pulse rounded-[10px] bg-[var(--surface)]" />
      </div>
    </div>
  );
}

/**
 * Pembungkus dinamis TipTap + MathLive (`ssr: false`) khusus untuk rute `/guru/konten/*` (ADR-S1).
 * Menjamin 0 KB bundel editor masuk ke halaman publik atau sesi siswa.
 */
export const LazyContentEditor = dynamic<TipTapContentEditorProps>(
  () => import('@/components/editor/tiptap-content-editor').then((m) => m.TipTapContentEditor),
  {
    ssr: false,
    loading: () => <EditorLoadingSkeleton />,
  },
);

export const LazyMathLiveSheet = dynamic<MathLiveSheetProps>(
  () => import('@/components/editor/mathlive-sheet').then((m) => m.MathLiveSheet),
  {
    ssr: false,
  },
);
