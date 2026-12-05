import { AppShell } from '@/components/layout/app-shell';
import { StudentProgressView } from '@/components/student/student-progress-view';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { requireRole } from '@/lib/server/auth';
import { getStudentProgressOverview } from '@/lib/server/progress-service';
import { getStudentRemediationBadge } from '@/lib/server/remediation-service';

export default async function KemajuanPage() {
  const profile = await requireRole(['student'], '/kemajuan');
  const adminClient = createSupabaseAdminClient();
  const [overview, remediationBadge] = await Promise.all([
    getStudentProgressOverview(adminClient, profile.id),
    getStudentRemediationBadge(adminClient, profile.id),
  ]);
  const displayName = profile.fullName.trim() || 'Siswa';

  return (
    <AppShell role={profile.role} fullName={displayName} currentPath="/kemajuan" background="plain">
      <StudentProgressView overview={overview} remediationBadge={remediationBadge} />
    </AppShell>
  );
}
