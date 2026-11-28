/**
 * Skeleton ringan untuk transisi rute dinamis (Design.md bagian 5: hindari spinner layar penuh).
 */
export function PageSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Memuat halaman"
      className="min-h-dvh bg-[var(--paper)] px-4 py-6 sm:px-6"
    >
      <div className="mx-auto w-full max-w-[1080px] space-y-6">
        <div className="flex items-center justify-between border-b border-[var(--line)] pb-4">
          <div className="h-7 w-36 animate-pulse rounded-[10px] bg-[var(--line)] motion-reduce:animate-none" />
          <div className="h-10 w-24 animate-pulse rounded-[12px] bg-[var(--line)] motion-reduce:animate-none" />
        </div>

        <div className="space-y-2">
          <div className="h-8 w-56 animate-pulse rounded-[10px] bg-[var(--line)] motion-reduce:animate-none" />
          <div className="h-4 w-80 max-w-full animate-pulse rounded-[8px] bg-[var(--line)] motion-reduce:animate-none" />
        </div>

        <div className="grid grid-cols-1 gap-4">
          <div className="h-40 animate-pulse rounded-[16px] border border-[var(--line)] bg-[var(--surface)] motion-reduce:animate-none" />
          <div className="h-52 animate-pulse rounded-[16px] border border-[var(--line)] bg-[var(--surface)] motion-reduce:animate-none" />
        </div>
      </div>
    </div>
  );
}
