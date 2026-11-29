'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { Home, RefreshCw } from 'lucide-react';
import { NalaMascot } from '@/components/brand/nala-mascot';
import { SpeechBubble } from '@/components/brand/speech-bubble';
import { Button } from '@/components/ui/button';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Nalamatika app error:', error);
  }, [error]);

  return (
    <div className="bg-graph-paper flex min-h-dvh items-center justify-center px-4 py-12">
      <main id="konten-utama" className="mx-auto max-w-[680px] text-center">
        <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-end sm:text-left">
          <NalaMascot mood="sad" size={136} label="Nala mengabarkan terjadi gangguan sementara" />
          <SpeechBubble tail="left" title="Ada gangguan sementara" className="max-w-md">
            <p className="text-[var(--ink-muted)]">
              Halaman ini belum bisa dimuat sekarang. Tenang, datamu tetap aman. Coba muat ulang
              halaman ini atau kembali ke beranda.
            </p>
          </SpeechBubble>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Button onClick={reset}>
            <RefreshCw size={18} strokeWidth={2} aria-hidden="true" />
            <span>Coba lagi</span>
          </Button>

          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-4 py-2 text-base font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--forest-soft)]"
          >
            <Home size={18} strokeWidth={1.85} aria-hidden="true" />
            <span>Kembali ke beranda</span>
          </Link>
        </div>
      </main>
    </div>
  );
}
