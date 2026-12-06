'use client';

import Link from 'next/link';
import { useEffect, useState, useTransition } from 'react';
import { ArrowLeft, RotateCcw } from 'lucide-react';
import { StudentUnitDetailContent } from '@/components/student/student-unit-detail';
import { Button } from '@/components/ui/button';
import { SideDrawer } from '@/components/ui/side-drawer';
import { StatusBanner } from '@/components/ui/status-banner';
import { getStudentUnitDetailAction } from '@/lib/actions/session';
import type { StudentUnitDetail } from '@/lib/server/student-learning-service';

export interface UnitOutlineDrawerProps {
  open: boolean;
  unitCode: string;
  unitTitle?: string;
  activeActivityId?: string;
  refreshKey?: number;
  onClose: () => void;
}

/**
 * Laci/Bottom-Sheet Peta Bab di dalam aktivitas materi, kuis, maupun hasil sesi siswa:
 * menampilkan seluruh alur langkah bab + indikator level secara langsung tanpa reload halaman.
 */
export function UnitOutlineDrawer({
  open,
  unitCode,
  unitTitle,
  activeActivityId,
  refreshKey = 0,
  onClose,
}: UnitOutlineDrawerProps) {
  const targetCacheKey = `${unitCode.trim().toUpperCase()}:${refreshKey}`;
  const [cached, setCached] = useState<{ key: string; detail: StudentUnitDetail } | null>(null);
  const [errorState, setErrorState] = useState<{ key: string; message: string } | null>(null);
  const [isRetrying, startRetry] = useTransition();

  const detail = cached && cached.key === targetCacheKey ? cached.detail : null;
  const errorMsg = errorState && errorState.key === targetCacheKey ? errorState.message : null;
  const isLoading = (open && !detail && !errorMsg) || isRetrying;

  useEffect(() => {
    if (!open || detail || errorMsg) return;
    let cancelled = false;

    void getStudentUnitDetailAction(unitCode).then((res) => {
      if (cancelled) return;
      if (!res.ok) {
        setErrorState({ key: targetCacheKey, message: res.error });
        return;
      }
      setCached({ key: targetCacheKey, detail: res.data });
    });

    return () => {
      cancelled = true;
    };
  }, [open, detail, errorMsg, unitCode, targetCacheKey]);

  function handleRetry() {
    setErrorState(null);
    startRetry(async () => {
      const res = await getStudentUnitDetailAction(unitCode);
      if (!res.ok) {
        setErrorState({ key: targetCacheKey, message: res.error });
        return;
      }
      setCached({ key: targetCacheKey, detail: res.data });
    });
  }

  const title = detail
    ? `${detail.code} · ${detail.title}`
    : unitTitle
      ? `${unitCode} · ${unitTitle}`
      : `Peta Bab ${unitCode}`;

  const subtitle = detail
    ? `Kelas ${detail.grade === 10 ? 'X' : detail.grade === 11 ? 'XI' : 'XII'} · ${detail.estMinutes} menit`
    : undefined;

  return (
    <SideDrawer
      open={open}
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      width="xl"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <Link
            href="/belajar"
            onClick={onClose}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
          >
            <ArrowLeft size={16} strokeWidth={1.85} aria-hidden="true" />
            <span>Semua bab</span>
          </Link>

          <Button type="button" variant="secondary" onClick={onClose}>
            Tutup
          </Button>
        </div>
      }
    >
      {errorMsg ? (
        <div className="space-y-3">
          <StatusBanner tone="bad">{errorMsg}</StatusBanner>
          <Button type="button" variant="secondary" onClick={handleRetry} loading={isRetrying}>
            <RotateCcw size={15} strokeWidth={1.8} aria-hidden="true" />
            <span>Coba muat ulang</span>
          </Button>
        </div>
      ) : isLoading && !detail ? (
        <div aria-busy="true" aria-label="Memuat peta bab" className="space-y-3 py-2">
          <div className="h-20 animate-pulse rounded-[14px] bg-[var(--paper)] motion-reduce:animate-none" />
          <div className="h-44 animate-pulse rounded-[16px] bg-[var(--paper)] motion-reduce:animate-none" />
          <div className="h-24 animate-pulse rounded-[14px] bg-[var(--paper)] motion-reduce:animate-none" />
        </div>
      ) : detail ? (
        <StudentUnitDetailContent
          unit={detail}
          inDrawer
          activeActivityId={activeActivityId}
          onSelectActivity={onClose}
        />
      ) : null}
    </SideDrawer>
  );
}
