export default function GuruSiswaLoading() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <div className="h-9 w-48 animate-pulse rounded-[12px] bg-[var(--line)]" />
      <div className="h-12 w-full animate-pulse rounded-[14px] bg-[var(--line)]" />
      <div className="grid grid-cols-1 gap-4">
        <div className="h-32 animate-pulse rounded-[20px] bg-[var(--line)]" />
        <div className="h-32 animate-pulse rounded-[20px] bg-[var(--line)]" />
        <div className="h-32 animate-pulse rounded-[20px] bg-[var(--line)]" />
      </div>
    </div>
  );
}
