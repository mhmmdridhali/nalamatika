import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { PublicFooter } from '@/components/public/public-footer';
import { PublicHeader } from '@/components/public/public-header';
import { PublicUnitReader } from '@/components/public/public-unit-reader';
import { getPublicPublishedUnitByCode } from '@/lib/server/public-content-service';

export default async function PublicUnitDetailPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const unit = await getPublicPublishedUnitByCode(code);

  if (!unit) {
    notFound();
  }

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--paper)] text-[var(--ink)]">
      <PublicHeader />

      <main
        id="konten-utama"
        className="mx-auto w-full max-w-[1200px] flex-1 space-y-6 px-4 pt-6 pb-16 sm:px-6 sm:pt-8"
      >
        <div>
          <Link
            href="/#katalog"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--forest-soft)]"
          >
            <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Kembali ke katalog bab</span>
          </Link>
        </div>

        <PublicUnitReader unit={unit} />
      </main>

      <PublicFooter />
    </div>
  );
}
