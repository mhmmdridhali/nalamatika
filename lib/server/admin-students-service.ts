import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';

export type AdminStudentsClient = SupabaseClient<Database>;

export interface AdminManagedStudentItem {
  id: string;
  email: string;
  fullName: string;
  role: 'student' | 'pending';
  isActive: boolean;
  teacherId: string | null;
  teacherName: string | null;
  joinedAt: string | null;
  createdAt: string;
}

export interface AdminTeacherSummary {
  id: string;
  email: string;
  fullName: string;
  isActive: boolean;
  activeStudentsCount: number;
}

export interface AdminStudentsPageData {
  students: AdminManagedStudentItem[];
  teachers: AdminTeacherSummary[];
}

/**
 * Mengambil daftar siswa & akun menunggu kode lintas guru untuk /admin/siswa.
 * Tidak pernah membaca `teacher_notes` (aturan isolasi catatan pribadi guru).
 */
export async function getAdminStudentsPageData(params: {
  adminClient: AdminStudentsClient;
}): Promise<AdminStudentsPageData> {
  const { adminClient } = params;

  const [{ data: teacherProfiles }, { data: activeMemberships }, { data: managedProfiles }] =
    await Promise.all([
      adminClient
        .from('profiles')
        .select('id, email, full_name, is_active, created_at')
        .eq('role', 'teacher')
        .order('full_name', { ascending: true }),
      adminClient
        .from('teacher_students')
        .select('student_id, teacher_id, joined_at')
        .eq('status', 'active'),
      adminClient
        .from('profiles')
        .select('id, email, full_name, role, is_active, created_at')
        .in('role', ['student', 'pending'])
        .order('full_name', { ascending: true }),
    ]);

  const countByTeacher = new Map<string, number>();
  const activeMembershipByStudent = new Map<string, { teacherId: string; joinedAt: string }>();

  for (const membership of activeMemberships ?? []) {
    countByTeacher.set(membership.teacher_id, (countByTeacher.get(membership.teacher_id) ?? 0) + 1);
    activeMembershipByStudent.set(membership.student_id, {
      teacherId: membership.teacher_id,
      joinedAt: membership.joined_at,
    });
  }

  const teacherNameMap = new Map<string, string>();
  const teachers: AdminTeacherSummary[] = (teacherProfiles ?? []).map((t) => {
    const displayName = t.full_name.trim() || t.email;
    teacherNameMap.set(t.id, displayName);
    return {
      id: t.id,
      email: t.email,
      fullName: displayName,
      isActive: t.is_active,
      activeStudentsCount: countByTeacher.get(t.id) ?? 0,
    };
  });

  const students: AdminManagedStudentItem[] = (managedProfiles ?? [])
    .filter((s) => s.role === 'student' || s.role === 'pending')
    .map((s) => {
      const membership = activeMembershipByStudent.get(s.id);
      const role: AdminManagedStudentItem['role'] = s.role === 'pending' ? 'pending' : 'student';
      return {
        id: s.id,
        email: s.email,
        fullName: s.full_name.trim() || s.email,
        role,
        isActive: s.is_active,
        teacherId: membership?.teacherId ?? null,
        teacherName: membership ? (teacherNameMap.get(membership.teacherId) ?? null) : null,
        joinedAt: membership?.joinedAt ?? null,
        createdAt: s.created_at,
      };
    })
    .sort((a, b) => a.fullName.localeCompare(b.fullName, 'id', { sensitivity: 'base' }));

  return {
    students,
    teachers,
  };
}
