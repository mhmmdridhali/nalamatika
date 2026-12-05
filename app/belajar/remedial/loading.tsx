export default function RemedialLoading() {
  return (
    <div className="bg-graph-paper min-h-dvh px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-[920px] space-y-5">
        <div className="h-11 w-44 animate-pulse rounded-[12px] bg-[var(--surface)]" />
        <div className="h-32 animate-pulse rounded-[20px] border border-[var(--line)] bg-[var(--surface)]" />
        <div className="h-24 animate-pulse rounded-[16px] border border-[var(--line)] bg-[var(--surface)]" />
      </div>
    </div>
  );
}
