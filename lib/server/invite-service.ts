import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { APP_COPY } from '@/lib/config/copy';
import { generateInviteCode, isValidInviteCode, normalizeInviteCode } from '@/lib/invite/code';
import {
  evaluateCodeAttemptLimits,
  hashClientIp,
  parseCodeAttemptLimits,
} from '@/lib/invite/rate-limit';
import { writeAuditLog } from '@/lib/server/audit';
import type { Database } from '@/lib/supabase/database.types';

export type AdminSupabaseClient = SupabaseClient<Database>;

export type RedeemInviteResult =
  | { ok: true; teacherName: string }
  | {
      ok: false;
      code: 'invalid' | 'rate_limited' | 'already_connected' | 'forbidden' | 'unexpected';
      message: string;
    };

export interface TeacherActiveStudentItem {
  id: string;
  fullName: string;
  email: string;
  joinedAt: string;
}

export interface TeacherRemovedStudentItem {
  id: string;
  fullName: string;
  joinedAt: string;
  removedAt: string;
}

export interface TeacherSettingsOverview {
  settings: {
    inviteCode: string;
    inviteEnabled: boolean;
    codeRotatedAt: string | null;
    canEditContent: boolean;
  } | null;
  activeStudents: TeacherActiveStudentItem[];
  removedStudents: TeacherRemovedStudentItem[];
}

export async function redeemInviteCode(params: {
  adminClient: AdminSupabaseClient;
  userId: string;
  rawCode: string;
  clientIp: string;
  ipHashSecret: string;
  now?: Date;
}): Promise<RedeemInviteResult> {
  const { adminClient, userId, rawCode, clientIp, ipHashSecret } = params;
  const now = params.now ?? new Date();

  const { data: userProfile, error: profileError } = await adminClient
    .from('profiles')
    .select('id, role, is_active')
    .eq('id', userId)
    .maybeSingle();

  if (profileError || !userProfile || !userProfile.is_active) {
    return {
      ok: false,
      code: 'forbidden',
      message: APP_COPY.errors.inactiveAccount,
    };
  }

  if (userProfile.role !== 'pending') {
    return {
      ok: false,
      code: 'already_connected',
      message: APP_COPY.join.errors.alreadyConnected,
    };
  }

  const { data: limitSetting } = await adminClient
    .from('app_settings')
    .select('value')
    .eq('key', 'code_attempt_limits')
    .maybeSingle();

  const limits = parseCodeAttemptLimits(limitSetting?.value);
  const ipHash = hashClientIp(clientIp, ipHashSecret);

  const accountSince = new Date(now.getTime() - limits.accountWindowMinutes * 60_000).toISOString();
  const ipSince = new Date(now.getTime() - limits.ipWindowMinutes * 60_000).toISOString();

  const [accountResult, ipResult] = await Promise.all([
    adminClient
      .from('code_attempts')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('success', false)
      .gte('created_at', accountSince),
    adminClient
      .from('code_attempts')
      .select('id', { count: 'exact', head: true })
      .eq('ip_hash', ipHash)
      .eq('success', false)
      .gte('created_at', ipSince),
  ]);

  if (accountResult.error || ipResult.error) {
    return {
      ok: false,
      code: 'unexpected',
      message: APP_COPY.errors.unexpected,
    };
  }

  const limitCheck = evaluateCodeAttemptLimits(
    {
      accountFailures: accountResult.count ?? 0,
      ipFailures: ipResult.count ?? 0,
    },
    limits,
  );

  if (!limitCheck.allowed) {
    return {
      ok: false,
      code: 'rate_limited',
      message: APP_COPY.join.errors.rateLimited,
    };
  }

  const normalizedCode = normalizeInviteCode(rawCode);
  if (!isValidInviteCode(normalizedCode)) {
    await adminClient.from('code_attempts').insert({
      user_id: userId,
      ip_hash: ipHash,
      success: false,
    });

    return {
      ok: false,
      code: 'invalid',
      message: APP_COPY.join.errors.invalidOrClosed,
    };
  }

  const { data: teacherSetting, error: settingError } = await adminClient
    .from('teacher_settings')
    .select('teacher_id, invite_enabled')
    .eq('invite_code', normalizedCode)
    .maybeSingle();

  if (settingError) {
    return {
      ok: false,
      code: 'unexpected',
      message: APP_COPY.errors.unexpected,
    };
  }

  if (!teacherSetting || !teacherSetting.invite_enabled || teacherSetting.teacher_id === userId) {
    await adminClient.from('code_attempts').insert({
      user_id: userId,
      ip_hash: ipHash,
      success: false,
    });

    return {
      ok: false,
      code: 'invalid',
      message: APP_COPY.join.errors.invalidOrClosed,
    };
  }

  const { data: teacherProfile, error: teacherError } = await adminClient
    .from('profiles')
    .select('id, full_name, role, is_active')
    .eq('id', teacherSetting.teacher_id)
    .maybeSingle();

  if (teacherError) {
    return {
      ok: false,
      code: 'unexpected',
      message: APP_COPY.errors.unexpected,
    };
  }

  if (!teacherProfile || teacherProfile.role !== 'teacher' || !teacherProfile.is_active) {
    await adminClient.from('code_attempts').insert({
      user_id: userId,
      ip_hash: ipHash,
      success: false,
    });

    return {
      ok: false,
      code: 'invalid',
      message: APP_COPY.join.errors.invalidOrClosed,
    };
  }

  const { data: membership, error: insertError } = await adminClient
    .from('teacher_students')
    .insert({
      student_id: userId,
      teacher_id: teacherProfile.id,
      status: 'active',
    })
    .select('id')
    .single();

  if (insertError || !membership) {
    if (insertError?.code === '23505') {
      return {
        ok: false,
        code: 'already_connected',
        message: APP_COPY.join.errors.alreadyConnected,
      };
    }

    return {
      ok: false,
      code: 'unexpected',
      message: APP_COPY.errors.unexpected,
    };
  }

  const { data: updatedProfile, error: updateProfileError } = await adminClient
    .from('profiles')
    .update({ role: 'student' })
    .eq('id', userId)
    .eq('role', 'pending')
    .select('id')
    .maybeSingle();

  if (updateProfileError || !updatedProfile) {
    await adminClient.from('teacher_students').delete().eq('id', membership.id);
    return {
      ok: false,
      code: 'unexpected',
      message: APP_COPY.errors.unexpected,
    };
  }

  await Promise.all([
    adminClient.from('code_attempts').insert({
      user_id: userId,
      ip_hash: ipHash,
      success: true,
    }),
    writeAuditLog(adminClient, {
      actorId: userId,
      action: 'student.joined_teacher',
      entity: 'teacher_students',
      entityId: membership.id,
      meta: { teacher_id: teacherProfile.id },
    }),
  ]);

  return {
    ok: true,
    teacherName: teacherProfile.full_name.trim() || 'Guru Nalamatika',
  };
}

export async function toggleTeacherInviteEnabled(params: {
  adminClient: AdminSupabaseClient;
  actorId: string;
  teacherId: string;
  enabled: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  const { adminClient, actorId, teacherId, enabled } = params;

  const { data, error } = await adminClient
    .from('teacher_settings')
    .update({ invite_enabled: enabled })
    .eq('teacher_id', teacherId)
    .select('teacher_id')
    .maybeSingle();

  if (error || !data) {
    return { ok: false, error: APP_COPY.errors.unexpected };
  }

  await writeAuditLog(adminClient, {
    actorId,
    action: enabled ? 'teacher.invite_opened' : 'teacher.invite_closed',
    entity: 'teacher_settings',
    entityId: teacherId,
    meta: { teacher_id: teacherId, invite_enabled: enabled },
  });

  return { ok: true };
}

export async function rotateTeacherInviteCode(params: {
  adminClient: AdminSupabaseClient;
  actorId: string;
  teacherId: string;
  codeGenerator?: () => string;
}): Promise<{ ok: true; inviteCode: string } | { ok: false; error: string }> {
  const { adminClient, actorId, teacherId } = params;
  const codeGenerator = params.codeGenerator ?? (() => generateInviteCode());

  const { data: current, error: fetchError } = await adminClient
    .from('teacher_settings')
    .select('invite_code')
    .eq('teacher_id', teacherId)
    .maybeSingle();

  if (fetchError || !current) {
    return { ok: false, error: APP_COPY.errors.unexpected };
  }

  for (let attempt = 0; attempt < 10; attempt++) {
    const candidate = codeGenerator();
    if (candidate === current.invite_code) continue;

    const { data: updated, error: updateError } = await adminClient
      .from('teacher_settings')
      .update({
        invite_code: candidate,
        code_rotated_at: new Date().toISOString(),
      })
      .eq('teacher_id', teacherId)
      .select('invite_code')
      .maybeSingle();

    if (updateError) {
      if (updateError.code === '23505') {
        continue;
      }
      return { ok: false, error: APP_COPY.errors.unexpected };
    }

    if (updated) {
      await writeAuditLog(adminClient, {
        actorId,
        action: 'teacher.invite_rotated',
        entity: 'teacher_settings',
        entityId: teacherId,
        meta: { teacher_id: teacherId },
      });

      return { ok: true, inviteCode: updated.invite_code };
    }
  }

  return { ok: false, error: APP_COPY.errors.unexpected };
}

export async function removeTeacherStudent(params: {
  adminClient: AdminSupabaseClient;
  actorId: string;
  teacherId: string;
  studentId: string;
}): Promise<{ ok: boolean; error?: string }> {
  const { adminClient, actorId, teacherId, studentId } = params;

  const { data: activeMembership, error: findError } = await adminClient
    .from('teacher_students')
    .select('id')
    .eq('teacher_id', teacherId)
    .eq('student_id', studentId)
    .eq('status', 'active')
    .maybeSingle();

  if (findError || !activeMembership) {
    return { ok: false, error: APP_COPY.errors.forbidden };
  }

  const removedAt = new Date().toISOString();
  const { data: updatedMembership, error: updateMembershipError } = await adminClient
    .from('teacher_students')
    .update({ status: 'removed', removed_at: removedAt })
    .eq('id', activeMembership.id)
    .eq('status', 'active')
    .select('id')
    .maybeSingle();

  if (updateMembershipError || !updatedMembership) {
    return { ok: false, error: APP_COPY.errors.unexpected };
  }

  const { error: updateProfileError } = await adminClient
    .from('profiles')
    .update({ role: 'pending' })
    .eq('id', studentId)
    .eq('role', 'student');

  if (updateProfileError) {
    await adminClient
      .from('teacher_students')
      .update({ status: 'active', removed_at: null })
      .eq('id', activeMembership.id);
    return { ok: false, error: APP_COPY.errors.unexpected };
  }

  await writeAuditLog(adminClient, {
    actorId,
    action: 'teacher.student_removed',
    entity: 'teacher_students',
    entityId: activeMembership.id,
    meta: { teacher_id: teacherId, student_id: studentId },
  });

  return { ok: true };
}

export async function getTeacherSettingsOverview(params: {
  adminClient: AdminSupabaseClient;
  teacherId: string;
}): Promise<TeacherSettingsOverview> {
  const { adminClient, teacherId } = params;

  const [{ data: setting }, { data: memberships }] = await Promise.all([
    adminClient
      .from('teacher_settings')
      .select('invite_code, invite_enabled, code_rotated_at, can_edit_content')
      .eq('teacher_id', teacherId)
      .maybeSingle(),
    adminClient
      .from('teacher_students')
      .select('student_id, status, joined_at, removed_at')
      .eq('teacher_id', teacherId)
      .order('joined_at', { ascending: false }),
  ]);

  const rows = memberships ?? [];
  const studentIds = Array.from(new Set(rows.map((row) => row.student_id)));

  const profileMap = new Map<string, { fullName: string; email: string }>();
  if (studentIds.length > 0) {
    const { data: profiles } = await adminClient
      .from('profiles')
      .select('id, full_name, email')
      .in('id', studentIds);

    for (const p of profiles ?? []) {
      profileMap.set(p.id, {
        fullName: p.full_name.trim() || p.email || 'Siswa',
        email: p.email,
      });
    }
  }

  const activeStudents: TeacherActiveStudentItem[] = [];
  const removedStudents: TeacherRemovedStudentItem[] = [];

  for (const row of rows) {
    const info = profileMap.get(row.student_id);
    if (row.status === 'active') {
      activeStudents.push({
        id: row.student_id,
        fullName: info?.fullName ?? 'Siswa',
        email: info?.email ?? '',
        joinedAt: row.joined_at,
      });
    } else if (row.status === 'removed' && row.removed_at) {
      // Untuk daftar siswa dikeluarkan (G9), hanya kirim nama dan tanggal keluar (FR-INV-4).
      removedStudents.push({
        id: `${row.student_id}:${row.removed_at}`,
        fullName: info?.fullName ?? 'Siswa',
        joinedAt: row.joined_at,
        removedAt: row.removed_at,
      });
    }
  }

  return {
    settings: setting
      ? {
          inviteCode: setting.invite_code,
          inviteEnabled: setting.invite_enabled,
          codeRotatedAt: setting.code_rotated_at,
          canEditContent: setting.can_edit_content,
        }
      : null,
    activeStudents,
    removedStudents,
  };
}

export async function getStudentTeacherName(params: {
  adminClient: AdminSupabaseClient;
  studentId: string;
}): Promise<string | null> {
  const { adminClient, studentId } = params;

  const { data: membership } = await adminClient
    .from('teacher_students')
    .select('teacher_id')
    .eq('student_id', studentId)
    .eq('status', 'active')
    .maybeSingle();

  if (!membership) return null;

  const { data: teacherProfile } = await adminClient
    .from('profiles')
    .select('full_name')
    .eq('id', membership.teacher_id)
    .maybeSingle();

  return teacherProfile?.full_name.trim() || null;
}
