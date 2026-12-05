import { AppShell } from '@/components/layout/app-shell';
import { RemediationSessionRunner } from '@/components/student/remediation-session-runner';
import { RemediationWorkspace } from '@/components/student/remediation-workspace';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { requireRole } from '@/lib/server/auth';
import {
  getStudentRemediationOverview,
  startOrResumeRemediationSession,
} from '@/lib/server/remediation-service';

export default async function RemedialPage({
  searchParams,
}: {
  searchParams: Promise<{ bab?: string; mulai?: string; baru?: string }>;
}) {
  const [profile, resolvedSearchParams] = await Promise.all([
    requireRole(['student'], '/belajar/remedial'),
    searchParams,
  ]);

  const babParam = resolvedSearchParams.bab?.trim() || null;
  const shouldStart = resolvedSearchParams.mulai === '1';
  const forceNew = resolvedSearchParams.baru === '1';

  const adminClient = createSupabaseAdminClient();
  const displayName = profile.fullName.trim() || 'Siswa';

  let startError: string | null = null;
  if (shouldStart) {
    const sessionRes = await startOrResumeRemediationSession(adminClient, profile.id, {
      unitCode: babParam,
      forceNew,
    });
    if (sessionRes.ok) {
      return <RemediationSessionRunner initialSession={sessionRes.data} />;
    }
    startError = sessionRes.error;
  }

  const overview = await getStudentRemediationOverview(adminClient, profile.id);

  return (
    <AppShell role={profile.role} fullName={displayName} currentPath="/belajar" background="graph">
      <RemediationWorkspace
        initialOverview={overview}
        initialUnitCode={babParam}
        initialError={startError}
      />
    </AppShell>
  );
}
