import 'server-only';
import { randomBytes } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { APP_COPY } from '@/lib/config/copy';
import { generateInviteCode } from '@/lib/invite/code';
import { writeAuditLog } from '@/lib/server/audit';
import type { Database } from '@/lib/supabase/database.types';

export type AdminSupabaseClient = SupabaseClient<Database>;

export interface AdminTeacherItem {
  id: string;
  email: string;
  fullName: string;
  isActive: boolean;
  inviteCode: string | null;
  inviteEnabled: boolean;
  codeRotatedAt: string | null;
  canEditContent: boolean;
  activeStudentsCount: number;
  createdAt: string;
}

export interface AdminPendingUserItem {
  id: string;
  email: string;
  fullName: string;
  createdAt: string;
}

export interface AdminStudentItem {
  id: string;
  email: string;
  fullName: string;
  isActive: boolean;
  teacherId: string | null;
  teacherName: string | null;
  joinedAt: string | null;
}

export interface AdminAuditItem {
  id: string;
  action: string;
  entity: string;
  entityId: string | null;
  createdAt: string;
}

export interface AdminTeachersDashboardData {
  teachers: AdminTeacherItem[];
  pendingUsers: AdminPendingUserItem[];
  students: AdminStudentItem[];
  recentAudit: AdminAuditItem[];
}

/**
 * Keputusan D-06: guru pertama mendapat `can_edit_content = true`,
 * akun guru baru berikutnya default `false` kecuali diaktifkan superadmin.
 */
export function determineDefaultCanEditContent(existingTeacherCount: number): boolean {
  return existingTeacherCount === 0;
}

async function insertTeacherSettingsWithRetry(params: {
  adminClient: AdminSupabaseClient;
  teacherId: string;
  canEditContent: boolean;
  codeGenerator: () => string;
}): Promise<{ ok: true; inviteCode: string } | { ok: false }> {
  const { adminClient, teacherId, canEditContent, codeGenerator } = params;

  for (let attempt = 0; attempt < 10; attempt++) {
    const inviteCode = codeGenerator();
    const { error } = await adminClient.from('teacher_settings').insert({
      teacher_id: teacherId,
      invite_code: inviteCode,
      invite_enabled: true,
      can_edit_content: canEditContent,
    });

    if (!error) {
      return { ok: true, inviteCode };
    }

    if (error.code !== '23505') {
      return { ok: false };
    }
  }

  return { ok: false };
}

export async function promotePendingUserToTeacher(params: {
  adminClient: AdminSupabaseClient;
  actorId: string;
  userId: string;
  canEditContentOverride?: boolean;
  codeGenerator?: () => string;
}): Promise<
  { ok: true; inviteCode: string; canEditContent: boolean } | { ok: false; error: string }
> {
  const { adminClient, actorId, userId, canEditContentOverride } = params;
  const codeGenerator = params.codeGenerator ?? (() => generateInviteCode());

  const { data: targetProfile, error: profileError } = await adminClient
    .from('profiles')
    .select('id, role, is_active')
    .eq('id', userId)
    .maybeSingle();

  if (profileError || !targetProfile) {
    return { ok: false, error: 'Akun pengguna tidak ditemukan.' };
  }

  if (targetProfile.role !== 'pending') {
    return { ok: false, error: 'Hanya akun berstatus menunggu kode yang dapat dipromosikan.' };
  }

  const { count: existingTeacherCount, error: countError } = await adminClient
    .from('teacher_settings')
    .select('teacher_id', { count: 'exact', head: true });

  if (countError) {
    return { ok: false, error: APP_COPY.errors.unexpected };
  }

  const canEditContent =
    canEditContentOverride ?? determineDefaultCanEditContent(existingTeacherCount ?? 0);

  const { data: updatedProfile, error: updateError } = await adminClient
    .from('profiles')
    .update({ role: 'teacher', is_active: true })
    .eq('id', userId)
    .eq('role', 'pending')
    .select('id')
    .maybeSingle();

  if (updateError || !updatedProfile) {
    return { ok: false, error: APP_COPY.errors.unexpected };
  }

  const settingsResult = await insertTeacherSettingsWithRetry({
    adminClient,
    teacherId: userId,
    canEditContent,
    codeGenerator,
  });

  if (!settingsResult.ok) {
    await adminClient.from('profiles').update({ role: 'pending' }).eq('id', userId);
    return { ok: false, error: APP_COPY.errors.unexpected };
  }

  await writeAuditLog(adminClient, {
    actorId,
    action: 'admin.teacher_promoted',
    entity: 'profiles',
    entityId: userId,
    meta: { can_edit_content: canEditContent },
  });

  return {
    ok: true,
    inviteCode: settingsResult.inviteCode,
    canEditContent,
  };
}

export async function createTeacherAccount(params: {
  adminClient: AdminSupabaseClient;
  actorId: string;
  email: string;
  fullName: string;
  temporaryPassword: string;
  canEditContentOverride?: boolean;
  codeGenerator?: () => string;
}): Promise<
  | {
      ok: true;
      teacherId: string;
      email: string;
      fullName: string;
      inviteCode: string;
      temporaryPassword: string;
      canEditContent: boolean;
    }
  | { ok: false; error: string }
> {
  const { adminClient, actorId, email, fullName, temporaryPassword, canEditContentOverride } =
    params;
  const codeGenerator = params.codeGenerator ?? (() => generateInviteCode());

  const { count: existingTeacherCount, error: countError } = await adminClient
    .from('teacher_settings')
    .select('teacher_id', { count: 'exact', head: true });

  if (countError) {
    return { ok: false, error: APP_COPY.errors.unexpected };
  }

  const canEditContent =
    canEditContentOverride ?? determineDefaultCanEditContent(existingTeacherCount ?? 0);

  const { data: authData, error: createError } = await adminClient.auth.admin.createUser({
    email,
    password: temporaryPassword,
    email_confirm: true,
    user_metadata: {
      full_name: fullName,
    },
  });

  if (createError || !authData.user) {
    const msg = createError?.message.toLowerCase() ?? '';
    if (msg.includes('already') || msg.includes('registered') || msg.includes('exists')) {
      return {
        ok: false,
        error: 'Email ini sudah terdaftar. Gunakan tab Promosikan jika akun berstatus menunggu.',
      };
    }
    return { ok: false, error: APP_COPY.errors.unexpected };
  }

  const teacherId = authData.user.id;
  const { error: upsertError } = await adminClient.from('profiles').upsert({
    id: teacherId,
    email,
    full_name: fullName,
    role: 'teacher',
    is_active: true,
  });

  if (upsertError) {
    await adminClient.auth.admin.deleteUser(teacherId);
    return { ok: false, error: APP_COPY.errors.unexpected };
  }

  const settingsResult = await insertTeacherSettingsWithRetry({
    adminClient,
    teacherId,
    canEditContent,
    codeGenerator,
  });

  if (!settingsResult.ok) {
    await adminClient.auth.admin.deleteUser(teacherId);
    return { ok: false, error: APP_COPY.errors.unexpected };
  }

  await writeAuditLog(adminClient, {
    actorId,
    action: 'admin.teacher_created',
    entity: 'profiles',
    entityId: teacherId,
    meta: { can_edit_content: canEditContent },
  });

  return {
    ok: true,
    teacherId,
    email,
    fullName,
    inviteCode: settingsResult.inviteCode,
    temporaryPassword,
    canEditContent,
  };
}

export async function updateTeacherAccount(params: {
  adminClient: AdminSupabaseClient;
  actorId: string;
  teacherId: string;
  canEditContent?: boolean;
  isActive?: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  const { adminClient, actorId, teacherId, canEditContent, isActive } = params;

  if (isActive === false && teacherId === actorId) {
    return { ok: false, error: 'Anda tidak dapat menonaktifkan akun sendiri.' };
  }

  const { data: target, error: targetError } = await adminClient
    .from('profiles')
    .select('id, role')
    .eq('id', teacherId)
    .maybeSingle();

  if (targetError || !target || target.role !== 'teacher') {
    return { ok: false, error: 'Akun guru tidak ditemukan.' };
  }

  if (typeof isActive === 'boolean') {
    const { error: activeError } = await adminClient
      .from('profiles')
      .update({ is_active: isActive })
      .eq('id', teacherId);

    if (activeError) {
      return { ok: false, error: APP_COPY.errors.unexpected };
    }
  }

  if (typeof canEditContent === 'boolean') {
    const { error: editError } = await adminClient
      .from('teacher_settings')
      .update({ can_edit_content: canEditContent })
      .eq('teacher_id', teacherId);

    if (editError) {
      return { ok: false, error: APP_COPY.errors.unexpected };
    }
  }

  await writeAuditLog(adminClient, {
    actorId,
    action: 'admin.teacher_updated',
    entity: 'profiles',
    entityId: teacherId,
    meta: {
      ...(typeof canEditContent === 'boolean' ? { can_edit_content: canEditContent } : {}),
      ...(typeof isActive === 'boolean' ? { is_active: isActive } : {}),
    },
  });

  return { ok: true };
}

export async function transferActiveStudent(params: {
  adminClient: AdminSupabaseClient;
  actorId: string;
  studentId: string;
  targetTeacherId: string;
}): Promise<{ ok: boolean; error?: string }> {
  const { adminClient, actorId, studentId, targetTeacherId } = params;

  if (studentId === targetTeacherId) {
    return { ok: false, error: 'Siswa dan guru tujuan tidak boleh sama.' };
  }

  const [{ data: studentProfile }, { data: targetTeacherProfile }, { data: currentMembership }] =
    await Promise.all([
      adminClient.from('profiles').select('id, role, is_active').eq('id', studentId).maybeSingle(),
      adminClient
        .from('profiles')
        .select('id, role, is_active')
        .eq('id', targetTeacherId)
        .maybeSingle(),
      adminClient
        .from('teacher_students')
        .select('id, teacher_id')
        .eq('student_id', studentId)
        .eq('status', 'active')
        .maybeSingle(),
    ]);

  if (!studentProfile || studentProfile.role !== 'student' || !studentProfile.is_active) {
    return { ok: false, error: 'Siswa aktif tidak ditemukan.' };
  }

  if (
    !targetTeacherProfile ||
    targetTeacherProfile.role !== 'teacher' ||
    !targetTeacherProfile.is_active
  ) {
    return { ok: false, error: 'Guru tujuan tidak aktif atau tidak ditemukan.' };
  }

  if (currentMembership?.teacher_id === targetTeacherId) {
    return { ok: false, error: 'Siswa sudah terhubung ke guru tujuan tersebut.' };
  }

  if (currentMembership) {
    const { error: removeError } = await adminClient
      .from('teacher_students')
      .update({ status: 'removed', removed_at: new Date().toISOString() })
      .eq('id', currentMembership.id)
      .eq('status', 'active');

    if (removeError) {
      return { ok: false, error: APP_COPY.errors.unexpected };
    }
  }

  const { data: newMembership, error: insertError } = await adminClient
    .from('teacher_students')
    .insert({
      student_id: studentId,
      teacher_id: targetTeacherId,
      status: 'active',
    })
    .select('id')
    .single();

  if (insertError || !newMembership) {
    if (currentMembership) {
      await adminClient
        .from('teacher_students')
        .update({ status: 'active', removed_at: null })
        .eq('id', currentMembership.id);
    }
    return { ok: false, error: APP_COPY.errors.unexpected };
  }

  await writeAuditLog(adminClient, {
    actorId,
    action: 'student.transferred',
    entity: 'teacher_students',
    entityId: newMembership.id,
    meta: {
      student_id: studentId,
      from_teacher_id: currentMembership?.teacher_id ?? null,
      to_teacher_id: targetTeacherId,
    },
  });

  return { ok: true };
}

export async function deleteOrAnonymizeStudent(params: {
  adminClient: AdminSupabaseClient;
  actorId: string;
  studentId: string;
  mode: 'anonymize' | 'delete';
  reason: string;
}): Promise<{ ok: boolean; error?: string }> {
  const { adminClient, actorId, studentId, mode, reason } = params;

  const { data: targetProfile, error: profileError } = await adminClient
    .from('profiles')
    .select('id, role')
    .eq('id', studentId)
    .maybeSingle();

  if (profileError || !targetProfile) {
    return { ok: false, error: 'Akun siswa tidak ditemukan.' };
  }

  if (targetProfile.role !== 'student' && targetProfile.role !== 'pending') {
    return {
      ok: false,
      error: 'Fitur ini hanya untuk akun siswa atau akun menunggu kode.',
    };
  }

  const { data: activeMembership } = await adminClient
    .from('teacher_students')
    .select('id, teacher_id')
    .eq('student_id', studentId)
    .eq('status', 'active')
    .maybeSingle();

  const previousTeacherId = activeMembership?.teacher_id ?? null;
  const sanitizedReason = reason.trim().slice(0, 200);

  if (mode === 'anonymize') {
    if (activeMembership) {
      await adminClient
        .from('teacher_students')
        .update({ status: 'removed', removed_at: new Date().toISOString() })
        .eq('id', activeMembership.id);
    }

    await Promise.all([
      adminClient.from('teacher_notes').delete().eq('student_id', studentId),
      adminClient.from('report_comments').delete().eq('student_id', studentId),
    ]);

    const anonEmail = `anon-${studentId.slice(0, 8)}-${Date.now()}@anonim.nalamatika.local`;
    const randomPassword = randomBytes(24).toString('hex');

    const { error: authUpdateError } = await adminClient.auth.admin.updateUserById(studentId, {
      email: anonEmail,
      password: randomPassword,
      ban_duration: '876000h',
      user_metadata: {
        full_name: 'Siswa Teranonimisasi',
      },
    });

    if (authUpdateError) {
      return { ok: false, error: APP_COPY.errors.unexpected };
    }

    const { error: profileUpdateError } = await adminClient
      .from('profiles')
      .update({
        full_name: 'Siswa Teranonimisasi',
        email: anonEmail,
        is_active: false,
        role: 'pending',
      })
      .eq('id', studentId);

    if (profileUpdateError) {
      return { ok: false, error: APP_COPY.errors.unexpected };
    }

    await writeAuditLog(adminClient, {
      actorId,
      action: 'student.anonymized',
      entity: 'profiles',
      entityId: studentId,
      meta: {
        mode: 'anonymize',
        reason: sanitizedReason,
        previous_teacher_id: previousTeacherId,
      },
    });

    return { ok: true };
  }

  const { error: deleteError } = await adminClient.auth.admin.deleteUser(studentId);
  if (deleteError) {
    return { ok: false, error: APP_COPY.errors.unexpected };
  }

  await writeAuditLog(adminClient, {
    actorId,
    action: 'student.deleted',
    entity: 'profiles',
    entityId: studentId,
    meta: {
      mode: 'delete',
      reason: sanitizedReason,
      previous_teacher_id: previousTeacherId,
    },
  });

  return { ok: true };
}

export async function getAdminTeachersDashboardData(params: {
  adminClient: AdminSupabaseClient;
}): Promise<AdminTeachersDashboardData> {
  const { adminClient } = params;

  const [
    { data: teacherProfiles },
    { data: teacherSettings },
    { data: activeMemberships },
    { data: pendingProfiles },
    { data: studentProfiles },
    { data: auditRows },
  ] = await Promise.all([
    adminClient
      .from('profiles')
      .select('id, email, full_name, is_active, created_at')
      .eq('role', 'teacher')
      .order('created_at', { ascending: true }),
    adminClient
      .from('teacher_settings')
      .select('teacher_id, invite_code, invite_enabled, code_rotated_at, can_edit_content'),
    adminClient
      .from('teacher_students')
      .select('student_id, teacher_id, joined_at')
      .eq('status', 'active'),
    adminClient
      .from('profiles')
      .select('id, email, full_name, created_at')
      .eq('role', 'pending')
      .eq('is_active', true)
      .order('created_at', { ascending: false }),
    adminClient
      .from('profiles')
      .select('id, email, full_name, is_active, created_at')
      .eq('role', 'student')
      .order('full_name', { ascending: true }),
    adminClient
      .from('audit_log')
      .select('id, action, entity, entity_id, created_at')
      .order('created_at', { ascending: false })
      .limit(10),
  ]);

  const settingsMap = new Map((teacherSettings ?? []).map((row) => [row.teacher_id, row]));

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
  const teachers: AdminTeacherItem[] = (teacherProfiles ?? []).map((t) => {
    const setting = settingsMap.get(t.id);
    const displayName = t.full_name.trim() || t.email;
    teacherNameMap.set(t.id, displayName);
    return {
      id: t.id,
      email: t.email,
      fullName: displayName,
      isActive: t.is_active,
      inviteCode: setting?.invite_code ?? null,
      inviteEnabled: setting?.invite_enabled ?? false,
      codeRotatedAt: setting?.code_rotated_at ?? null,
      canEditContent: setting?.can_edit_content ?? false,
      activeStudentsCount: countByTeacher.get(t.id) ?? 0,
      createdAt: t.created_at,
    };
  });

  const pendingUsers: AdminPendingUserItem[] = (pendingProfiles ?? []).map((p) => ({
    id: p.id,
    email: p.email,
    fullName: p.full_name.trim() || p.email,
    createdAt: p.created_at,
  }));

  const students: AdminStudentItem[] = (studentProfiles ?? []).map((s) => {
    const membership = activeMembershipByStudent.get(s.id);
    return {
      id: s.id,
      email: s.email,
      fullName: s.full_name.trim() || s.email,
      isActive: s.is_active,
      teacherId: membership?.teacherId ?? null,
      teacherName: membership ? (teacherNameMap.get(membership.teacherId) ?? null) : null,
      joinedAt: membership?.joinedAt ?? null,
    };
  });

  const recentAudit: AdminAuditItem[] = (auditRows ?? []).map((a) => ({
    id: a.id,
    action: a.action,
    entity: a.entity,
    entityId: a.entity_id,
    createdAt: a.created_at,
  }));

  return {
    teachers,
    pendingUsers,
    students,
    recentAudit,
  };
}
