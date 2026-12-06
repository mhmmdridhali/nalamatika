'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState, useTransition } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Play, RotateCcw, X } from 'lucide-react';
import { NalaMascot } from '@/components/brand/nala-mascot';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { SelectField } from '@/components/ui/select-field';
import { StatusBanner } from '@/components/ui/status-banner';
import {
  abandonRemediationSessionAction,
  startOrResumeRemediationAction,
} from '@/lib/actions/remediation';
import { APP_COPY } from '@/lib/config/copy';
import type { RemediationOverviewData } from '@/lib/server/remediation-service';

export interface RemediationWorkspaceProps {
  initialOverview: RemediationOverviewData;
  initialUnitCode?: string | null;
  initialError?: string | null;
}

export function RemediationWorkspace({
  initialOverview,
  initialUnitCode = null,
  initialError = null,
}: RemediationWorkspaceProps) {
  const router = useRouter();
  const [overview, setOverview] = useState<RemediationOverviewData>(initialOverview);
  const [selectedUnitCode, setSelectedUnitCode] = useState<string>(() => {
    if (!initialUnitCode) return 'all';
    const hasUnresolved = initialOverview.unitBuckets.some(
      (b) => b.unitCode.toUpperCase() === initialUnitCode.toUpperCase() && b.unresolvedCount > 0,
    );
    return hasUnresolved ? initialUnitCode : 'all';
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(initialError);
  const [startingTarget, setStartingTarget] = useState<string | null>(null);
  const [confirmAbandonOpen, setConfirmAbandonOpen] = useState(false);
  const [isStarting, startTransition] = useTransition();
  const [isAbandoning, startAbandonTransition] = useTransition();

  const unresolvedBuckets = useMemo(
    () => overview.unitBuckets.filter((b) => b.unresolvedCount > 0),
    [overview.unitBuckets],
  );

  const selectedUnresolvedCount = useMemo(() => {
    if (selectedUnitCode === 'all') return overview.totalUnresolved;
    const match = overview.unitBuckets.find(
      (b) => b.unitCode.toUpperCase() === selectedUnitCode.toUpperCase(),
    );
    return match?.unresolvedCount ?? 0;
  }, [overview.totalUnresolved, overview.unitBuckets, selectedUnitCode]);

  function handleStart(unitCodeOverride?: string | null, forceNew = false) {
    setErrorMsg(null);
    const chosenCode =
      unitCodeOverride !== undefined
        ? unitCodeOverride
        : selectedUnitCode === 'all'
          ? null
          : selectedUnitCode;
    setStartingTarget(unitCodeOverride ? unitCodeOverride : 'main');

    startTransition(async () => {
      const res = await startOrResumeRemediationAction({
        unitCode: chosenCode,
        forceNew,
      });
      if (!res.ok) {
        setStartingTarget(null);
        setErrorMsg(res.error);
        return;
      }
      const nextUrl = chosenCode
        ? `/belajar/remedial?bab=${encodeURIComponent(chosenCode)}&mulai=1`
        : '/belajar/remedial?mulai=1';
      router.push(nextUrl);
      router.refresh();
    });
  }

  function handleAbandonActiveSession() {
    if (!overview.activeSession) return;
    const sid = overview.activeSession.sessionId;
    setErrorMsg(null);
    startAbandonTransition(async () => {
      const res = await abandonRemediationSessionAction(sid);
      setConfirmAbandonOpen(false);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setOverview((prev) => ({ ...prev, activeSession: null }));
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/belajar"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--paper)]"
        >
          <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>{APP_COPY.student.backToLearnMap}</span>
        </Link>
      </div>

      {/* Header + 2 ringkasan angka */}
      <header className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)] sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <NalaMascot
              mood={overview.totalUnresolved > 0 ? 'idea' : 'approve'}
              size={64}
              animated
              className="hidden shrink-0 sm:block"
            />
            <div className="space-y-1.5">
              <h1 className="font-display text-[26px] leading-[1.15] font-bold text-[var(--ink)] sm:text-[32px]">
                {APP_COPY.remediation.title}
              </h1>
              <p className="max-w-[540px] text-sm leading-relaxed text-[var(--ink-muted)] sm:text-base">
                {APP_COPY.remediation.subtitle}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:min-w-[280px]">
            <div className="rounded-[14px] border border-[var(--gold-press)]/50 bg-[var(--gold-soft)] px-4 py-3">
              <p className="text-xs font-semibold text-[var(--ink-muted)]">
                {APP_COPY.remediation.unresolvedLabel}
              </p>
              <p className="tabular-nums mt-0.5 font-display text-2xl font-extrabold text-[var(--ink)]">
                {overview.totalUnresolved}
              </p>
            </div>
            <div className="rounded-[14px] border border-[var(--ok)]/50 bg-[var(--ok-soft)] px-4 py-3">
              <p className="text-xs font-semibold text-[var(--ink-muted)]">
                {APP_COPY.remediation.resolvedLabel}
              </p>
              <p className="tabular-nums mt-0.5 font-display text-2xl font-extrabold text-[var(--ok)]">
                {overview.totalResolved}
              </p>
            </div>
          </div>
        </div>
      </header>

      {errorMsg && <StatusBanner tone="bad">{errorMsg}</StatusBanner>}

      {/* Spanduk sesi latihan remedial yang sedang berjalan */}
      {overview.activeSession && (
        <section
          aria-label="Sesi latihan remedial sedang berlangsung"
          className="flex flex-col justify-between gap-3 rounded-[16px] border border-[var(--forest)] bg-[var(--forest-soft)] p-4 sm:flex-row sm:items-center sm:p-5"
        >
          <div className="space-y-0.5">
            <p className="text-xs font-bold tracking-wide text-[var(--forest)] uppercase">
              Sesi latihan remedial masih berjalan
            </p>
            <p className="font-display text-base font-bold text-[var(--ink)]">
              {overview.activeSession.unitCode
                ? `${overview.activeSession.unitCode} · ${overview.activeSession.unitTitle ?? ''}`
                : 'Semua bab'}
              {' · '}
              <span className="tabular-nums">
                {overview.activeSession.answeredCount} dari {overview.activeSession.totalQuestions}{' '}
                dijawab
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/belajar/remedial?mulai=1"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[12px] border-b-2 border-[var(--forest-press)] bg-[var(--forest)] px-4 text-sm font-semibold text-[var(--on-forest)] hover:brightness-95"
            >
              <Play size={15} strokeWidth={2} aria-hidden="true" />
              <span>{APP_COPY.remediation.resumeAction}</span>
            </Link>

            <button
              type="button"
              disabled={isAbandoning}
              onClick={() => setConfirmAbandonOpen(true)}
              className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink-muted)] hover:bg-[var(--paper)] hover:text-[var(--ink)] disabled:opacity-50"
            >
              <X size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>Tutup sesi ini</span>
            </button>
          </div>
        </section>
      )}

      {/* Kondisi kosong bila semua soal sudah tuntas atau belum ada soal keliru */}
      {overview.totalUnresolved === 0 ? (
        <section className="space-y-4 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] px-6 py-10 text-center shadow-[var(--shadow-sm)]">
          <div className="flex justify-center">
            <NalaMascot mood="approve" size={76} animated={false} />
          </div>
          <div className="mx-auto max-w-[460px] space-y-1.5">
            <h2 className="font-display text-xl font-bold text-[var(--ink)]">
              {APP_COPY.remediation.emptyTitle}
            </h2>
            <p className="text-sm leading-relaxed text-[var(--ink-muted)]">
              {APP_COPY.remediation.emptyDescription}
            </p>
          </div>
          <div className="pt-1">
            <Link
              href="/belajar"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[12px] border-b-2 border-[var(--forest-press)] bg-[var(--forest)] px-5 text-sm font-semibold text-[var(--on-forest)] hover:brightness-95"
            >
              <span>{APP_COPY.remediation.emptyBackAction}</span>
              <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>
        </section>
      ) : (
        <>
          {/* Panel Mulai Latihan Remedial + Filter Bab */}
          <section
            aria-label="Mulai latihan remedial"
            className="flex flex-col gap-3 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-4 sm:flex-row sm:items-end sm:justify-between sm:p-5"
          >
            <div className="w-full sm:max-w-[320px]">
              <SelectField
                id="rem-unit-filter"
                label="Pilih cakupan bab"
                value={selectedUnitCode}
                onChange={(e) => setSelectedUnitCode(e.target.value)}
              >
                <option value="all">
                  {APP_COPY.remediation.filterAllUnits} ({overview.totalUnresolved} soal)
                </option>
                {unresolvedBuckets.map((bucket) => (
                  <option key={bucket.unitId} value={bucket.unitCode}>
                    {bucket.unitCode} · {bucket.unitTitle} ({bucket.unresolvedCount} soal)
                  </option>
                ))}
              </SelectField>
            </div>

            <Button
              type="button"
              variant="primary"
              disabled={selectedUnresolvedCount === 0 || isStarting}
              loading={isStarting && startingTarget === 'main'}
              loadingText="Menyiapkan soal..."
              onClick={() => handleStart()}
            >
              <RotateCcw size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>
                {APP_COPY.remediation.startAction} ({selectedUnresolvedCount})
              </span>
            </Button>
          </section>

          {/* Daftar antrean per Bab */}
          <section aria-labelledby="rem-units-heading" className="space-y-3">
            <h2 id="rem-units-heading" className="font-display text-lg font-bold text-[var(--ink)]">
              Rincian soal per bab
            </h2>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {overview.unitBuckets.map((bucket) => {
                const isAllDone = bucket.unresolvedCount === 0;
                return (
                  <article
                    key={bucket.unitId}
                    className="flex flex-col justify-between gap-3 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full border border-[var(--forest)] bg-[var(--forest-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--forest)]">
                          {bucket.unitCode}
                        </span>
                        <span className="tabular-nums text-xs font-semibold text-[var(--ink-muted)]">
                          {bucket.unresolvedCount > 0
                            ? `${bucket.unresolvedCount} perlu diulang`
                            : 'Tuntas'}
                          {bucket.resolvedCount > 0 ? ` · ${bucket.resolvedCount} tuntas` : ''}
                        </span>
                      </div>

                      <h3 className="font-display text-base font-bold text-[var(--ink)]">
                        {bucket.unitTitle}
                      </h3>
                    </div>

                    {isAllDone ? (
                      <div className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[var(--ok)]/40 bg-[var(--ok-soft)] px-3 text-xs font-semibold text-[var(--ok)]">
                        <CheckCircle2 size={15} strokeWidth={2} aria-hidden="true" />
                        <span>Semua soal bab ini sudah tuntas</span>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        variant="secondary"
                        fullWidth
                        disabled={isStarting}
                        loading={isStarting && startingTarget === bucket.unitCode}
                        loadingText="Menyiapkan..."
                        onClick={() => handleStart(bucket.unitCode, false)}
                        className="border-[var(--forest)] bg-[var(--forest-soft)] text-[var(--forest)] hover:bg-[var(--forest)] hover:text-[var(--on-forest)]"
                      >
                        <RotateCcw size={15} strokeWidth={1.9} aria-hidden="true" />
                        <span>{APP_COPY.remediation.unitPracticeAction}</span>
                      </Button>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        </>
      )}

      <ConfirmDialog
        open={confirmAbandonOpen}
        title="Tutup sesi latihan remedial?"
        description="Sesi yang sedang berjalan akan ditutup. Soal yang belum tuntas tetap tersimpan di antrean remedialmu."
        confirmLabel="Tutup sesi"
        cancelLabel="Batal"
        destructive={true}
        loading={isAbandoning}
        onConfirm={handleAbandonActiveSession}
        onCancel={() => setConfirmAbandonOpen(false)}
      />
    </div>
  );
}
