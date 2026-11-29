import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { z } from 'zod';
import { AppShell } from '@/components/layout/app-shell';
import { StudentDetailView, type DetailTabKey } from '@/components/teacher/student-detail-view';
import { StatusBanner } from '@/components/ui/status-banner';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { requireRole } from '@/lib/server/auth';
import { getTeacherStudentDetail } from '@/lib/server/teacher-service';

const uuidSchema = z.string().uuid();

function resolveInitialTab(rawTab?: string): DetailTabKey {
  if (rawTab === 'unit' || rawTab === 'uraian' || rawTab === 'catatan') {
    return rawTab;
  }
  return 'ringkasan';
}

export default async function GuruSiswaDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string; full?: string }>;
}) {
  const profile = await requireRole(['teacher', 'superadmin'], '/guru/siswa');
  const { id } = await params;
  const resolvedSearch = await searchParams;

  if (!uuidSchema.safeParse(id).success) {
    notFound();
  }

  // Alur utama detail siswa berada di SideDrawer `/guru/siswa?detail=[id]`.
  // Tautan "?full=1" tetap diizinkan bila guru ingin membuka tampilan halaman penuh.
  if (resolvedSearch.full !== '1') {
    const tabParam = resolvedSearch.tab ? `&tab=${encodeURIComponent(resolvedSearch.tab)}` : '';
    redirect(`/guru/siswa?detail=${encodeURIComponent(id)}${tabParam}`);
  }

  const adminClient = createSupabaseAdminClient();
  const result = await getTeacherStudentDetail({
    adminClient,
    actor: profile,
    studentId: id,
  });

  if (!result.ok) {
    if (result.status === 404) {
      notFound();
    }

    return (
      <AppShell
        role={profile.role}
        fullName={profile.fullName}
        currentPath="/guru/siswa"
        surfaceMode="teacher"
      >
        <div className="space-y-4">
          <StatusBanner tone="bad" title="Akses ditolak">
            {result.error}
          </StatusBanner>
          <Link
            href="/guru/siswa"
            className="inline-flex min-h-[44px] items-center rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--surface-soft)]"
          >
            Kembali ke daftar siswa
          </Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      role={profile.role}
      fullName={profile.fullName}
      currentPath="/guru/siswa"
      surfaceMode="teacher"
    >
      <StudentDetailView detail={result.data} initialTab={resolveInitialTab(resolvedSearch.tab)} />
    </AppShell>
  );
}
