import { AppShell } from '@/components/layout/app-shell';
import { LearningMapView } from '@/components/student/learning-map-view';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { requireRole } from '@/lib/server/auth';
import { getStudentTeacherName } from '@/lib/server/invite-service';
import { listPublishedUnitsForStudent } from '@/lib/server/student-learning-service';

export default async function BelajarPage() {
  const profile = await requireRole(['student'], '/belajar');
  const adminClient = createSupabaseAdminClient();
  const [teacherName, learningData] = await Promise.all([
    getStudentTeacherName({
      adminClient,
      studentId: profile.id,
    }),
    listPublishedUnitsForStudent(adminClient, profile.id),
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
        units={learningData.units}
      />
    </AppShell>
  );
}
