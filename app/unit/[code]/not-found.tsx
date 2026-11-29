import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { NalaMascot } from '@/components/brand/nala-mascot';
import { SpeechBubble } from '@/components/brand/speech-bubble';
import { PublicFooter } from '@/components/public/public-footer';
import { PublicHeader } from '@/components/public/public-header';
import { APP_COPY } from '@/lib/config/copy';

export default function PublicUnitNotFound() {
  return (
    <div className="flex min-h-dvh flex-col bg-[var(--paper)] text-[var(--ink)]">
      <PublicHeader />

      <main
        id="konten-utama"
        className="mx-auto flex w-full max-w-[720px] flex-1 flex-col items-center justify-center px-4 py-12 text-center sm:px-6"
      >
        <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-end sm:text-left">
          <NalaMascot mood="confused" size={120} />
          <SpeechBubble
            tail="left"
            title={APP_COPY.publicCatalog.unitNotFoundTitle}
            titleAs="h1"
            className="max-w-md"
          >
            <p className="text-[var(--ink-muted)]">
              {APP_COPY.publicCatalog.unitNotFoundDescription}
            </p>
          </SpeechBubble>
        </div>

        <div className="mt-7">
          <Link
            href="/#katalog"
            className="inline-flex min-h-[48px] items-center gap-2 rounded-[12px] border border-transparent border-b-2 border-b-[var(--forest-press)] bg-[var(--forest)] px-5 py-2.5 text-base font-semibold text-[var(--on-forest)] hover:brightness-95"
          >
            <ArrowLeft size={18} strokeWidth={1.85} aria-hidden="true" />
            <span>Kembali ke katalog bab</span>
          </Link>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
