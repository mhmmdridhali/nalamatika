import Link from 'next/link';
import { ArrowLeft, Compass } from 'lucide-react';
import { NalaMascot } from '@/components/brand/nala-mascot';
import { SpeechBubble } from '@/components/brand/speech-bubble';
import { PublicHeader } from '@/components/public/public-header';

export default function NotFound() {
  return (
    <div className="bg-graph-paper min-h-dvh">
      <PublicHeader />

      <main
        id="konten-utama"
        className="mx-auto flex min-h-[calc(100dvh-68px)] max-w-[720px] flex-col items-center justify-center px-4 py-12 text-center"
      >
        <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-end sm:text-left">
          <NalaMascot mood="confused" size={140} label="Nala tampak bingung mencari halaman" />
          <SpeechBubble tail="left" title="Halaman tidak ditemukan (404)" className="max-w-md">
            <p className="text-[var(--ink-muted)]">
              Tautan yang kamu buka tidak tersedia atau sudah dipindahkan. Yuk kembali ke halaman
              utama atau lihat daftar bab belajar.
            </p>
          </SpeechBubble>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-[48px] items-center gap-2 rounded-[12px] border border-transparent border-b-2 border-b-[var(--forest-press)] bg-[var(--forest)] px-5 py-2.5 text-base font-semibold text-[var(--on-forest)] transition-all hover:brightness-95"
          >
            <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
            <span>Kembali ke beranda</span>
          </Link>

          <Link
            href="/#katalog"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-4 py-2 text-base font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--forest-soft)]"
          >
            <Compass size={18} strokeWidth={1.85} aria-hidden="true" />
            <span>Katalog Bab</span>
          </Link>
        </div>
      </main>
    </div>
  );
}
