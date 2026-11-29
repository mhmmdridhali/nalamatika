import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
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
    <div className="min-h-dvh bg-[var(--paper)] text-[var(--ink)]">
      <PublicHeader />

      <main
        id="konten-utama"
        className="mx-auto w-full max-w-[720px] space-y-5 px-4 pt-6 sm:px-6 sm:pt-8"
      >
        <div>
          <Link
            href="/unit"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
          >
            <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Kembali ke katalog</span>
          </Link>
        </div>

        <PublicUnitReader unit={unit} />
      </main>
    </div>
  );
}
