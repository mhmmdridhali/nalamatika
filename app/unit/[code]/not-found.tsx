import { EmptyAxisState } from '@/components/public/empty-axis-state';
import { PublicHeader } from '@/components/public/public-header';
import { APP_COPY } from '@/lib/config/copy';

export default function PublicUnitNotFound() {
  return (
    <div className="min-h-dvh bg-[var(--paper)] text-[var(--ink)]">
      <PublicHeader />
      <main className="mx-auto w-full max-w-[720px] px-4 py-10 sm:px-6">
        <EmptyAxisState
          title={APP_COPY.publicCatalog.unitNotFoundTitle}
          description={APP_COPY.publicCatalog.unitNotFoundDescription}
          actionHref="/unit"
          actionLabel="Lihat katalog unit"
        />
      </main>
    </div>
  );
}
