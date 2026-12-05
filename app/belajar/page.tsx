import { AppShell } from '@/components/layout/app-shell';
import { LearningMapView } from '@/components/student/learning-map-view';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { requireRole } from '@/lib/server/auth';
import { getStudentTeacherName } from '@/lib/server/invite-service';
import { getStudentRemediationBadge } from '@/lib/server/remediation-service';
import {
  getStudentUnitDetailByCode,
  listPublishedUnitsForStudent,
} from '@/lib/server/student-learning-service';

export default async function BelajarPage({
  searchParams,
}: {
  searchParams: Promise<{ bab?: string }>;
}) {
  const [profile, resolvedSearchParams] = await Promise.all([
    requireRole(['student'], '/belajar'),
    searchParams,
  ]);
  const initialBabCode = resolvedSearchParams.bab?.trim() || null;
  const adminClient = createSupabaseAdminClient();

  const [teacherName, learningData, remediationBadge, initialUnitDetail] = await Promise.all([
    getStudentTeacherName({
      adminClient,
      studentId: profile.id,
    }),
    listPublishedUnitsForStudent(adminClient, profile.id),
    getStudentRemediationBadge(adminClient, profile.id),
    initialBabCode
      ? getStudentUnitDetailByCode(adminClient, profile.id, initialBabCode)
      : Promise.resolve(null),
  ]);

  const displayName = profile.fullName.trim() || 'Siswa';

  return (
    <AppShell role={profile.role} fullName={displayName} currentPath="/belajar" background="graph">
      <LearningMapView
        displayName={displayName}
        teacherName={teacherName}
        totalXp={learningData.totalXp}
        streak={learningData.streak}
        recommendations={learningData.recommendations}
        activeAttempt={learningData.activeAttempt}
        remediationBadge={remediationBadge}
        units={learningData.units}
        initialBabCode={initialBabCode}
        initialUnitDetail={initialUnitDetail}
      />
    </AppShell>
  );
}
