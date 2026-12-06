import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { parseContentDocument, type ContentDocument } from '@/lib/content/schema';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import type { Database, Json } from '@/lib/supabase/database.types';
import { getSupabasePublicConfig } from '@/lib/supabase/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export type PublicContentClient = SupabaseClient<Database>;

export interface PublicUnitSummary {
  id: string;
  code: string;
  grade: 10 | 11 | 12;
  track: Database['public']['Enums']['learning_track'];
  title: string;
  summary: string;
  estMinutes: number;
  sortOrder: number;
  isPublic: boolean;
  createdByName: string | null;
}

export interface PublicPrerequisiteItem {
  id: string;
  code: string;
  title: string;
  isReadablePublicly: boolean;
}

export type PublicActivityItem =
  | {
      id: string;
      kind: 'MAT' | 'EX' | 'REF' | 'VID';
      subunitCode: string | null;
      title: string;
      sortOrder: number;
      estMinutes: number;
      contentJson: ContentDocument | null;
      videoUrl: string | null;
    }
  | {
      id: string;
      kind: 'QUIZ';
      level: Database['public']['Enums']['mastery_level'] | null;
      title: string;
      sortOrder: number;
      estMinutes: number;
    };

export interface PublicUnitDetail extends PublicUnitSummary {
  learningObjectives: string[];
  prerequisites: PublicPrerequisiteItem[];
  activities: PublicActivityItem[];
}

function parseObjectives(raw: Json): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
}

/**
 * Mengambil nama tampilan pembuat unit publik tanpa mengekspos email/ID atau membuka tabel profiles ke anon.
 */
async function resolvePublicCreatorNames(
  client: PublicContentClient,
  creatorIds: string[],
  hasClientOverride: boolean,
): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  const uniqueIds = [...new Set(creatorIds.filter((id) => Boolean(id)))];
  if (uniqueIds.length === 0) return result;

  try {
    const reader = hasClientOverride ? client : createSupabaseAdminClient();
    const { data } = await reader.from('profiles').select('id, full_name').in('id', uniqueIds);
    for (const row of data ?? []) {
      const cleanName = typeof row.full_name === 'string' ? row.full_name.trim() : '';
      if (cleanName) {
        result.set(row.id, cleanName);
      }
    }
  } catch {
    return result;
  }

  return result;
}

/**
 * Mengambil daftar unit terbit dan terbuka untuk publik menggunakan klien SSR (RLS aktif).
 * Tidak pernah menyentuh tabel questions, question_options, atau question_keys.
 */
export async function listPublicPublishedUnits(
  gradeFilter?: 10 | 11 | 12,
  clientOverride?: PublicContentClient,
): Promise<PublicUnitSummary[]> {
  if (!clientOverride && !getSupabasePublicConfig()) {
    return [];
  }

  const supabase = clientOverride ?? (await createSupabaseServerClient());
  let query = supabase
    .from('units')
    .select(
      'id, code, grade, track, title, summary, est_minutes, sort_order, is_public, created_by',
    )
    .eq('status', 'published')
    .eq('visibility', 'public')
    .eq('is_public', true)
    .order('sort_order', { ascending: true })
    .order('code', { ascending: true });

  if (gradeFilter) {
    query = query.eq('grade', gradeFilter);
  }

  const { data, error } = await query;
  if (error || !data) {
    return [];
  }

  const creatorNames = await resolvePublicCreatorNames(
    supabase,
    data.map((u) => u.created_by).filter((id): id is string => Boolean(id)),
    Boolean(clientOverride),
  );

  return data.map((u) => ({
    id: u.id,
    code: u.code,
    grade: u.grade as 10 | 11 | 12,
    track: u.track,
    title: u.title,
    summary: u.summary,
    estMinutes: u.est_minutes,
    sortOrder: u.sort_order,
    isPublic: u.is_public,
    createdByName: u.created_by ? (creatorNames.get(u.created_by) ?? null) : null,
  }));
}

/**
 * Mengambil detail unit publik beserta aktivitas terbitnya.
 * Aktivitas QUIZ hanya mengembalikan metadata judul & level (nol data soal/opsi/kunci).
 */
export async function getPublicPublishedUnitByCode(
  rawCode: string,
  clientOverride?: PublicContentClient,
): Promise<PublicUnitDetail | null> {
  if (!clientOverride && !getSupabasePublicConfig()) {
    return null;
  }

  const normalizedCode = rawCode.trim().toUpperCase();
  if (!normalizedCode) return null;

  const supabase = clientOverride ?? (await createSupabaseServerClient());

  const { data: unit, error } = await supabase
    .from('units')
    .select(
      'id, code, grade, track, title, summary, learning_objectives, est_minutes, sort_order, is_public, created_by',
    )
    .eq('code', normalizedCode)
    .eq('status', 'published')
    .eq('visibility', 'public')
    .eq('is_public', true)
    .maybeSingle();

  if (error || !unit) {
    return null;
  }

  const [{ data: prereqRows }, { data: activityRows }, creatorNames] = await Promise.all([
    supabase.from('unit_prerequisites').select('requires_unit_id').eq('unit_id', unit.id),
    supabase
      .from('activities')
      .select(
        'id, subunit_code, kind, level, title, sort_order, est_minutes, content_json, video_url',
      )
      .eq('unit_id', unit.id)
      .eq('status', 'published')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
    unit.created_by
      ? resolvePublicCreatorNames(supabase, [unit.created_by], Boolean(clientOverride))
      : Promise.resolve(new Map<string, string>()),
  ]);

  const prereqIds = (prereqRows ?? []).map((row) => row.requires_unit_id);
  let prerequisites: PublicPrerequisiteItem[] = [];

  if (prereqIds.length > 0) {
    const { data: reqUnits } = await supabase
      .from('units')
      .select('id, code, title, status, visibility, is_public')
      .in('id', prereqIds);

    prerequisites = (reqUnits ?? []).map((ru) => ({
      id: ru.id,
      code: ru.code,
      title: ru.title,
      isReadablePublicly: ru.status === 'published' && ru.visibility !== 'private' && ru.is_public,
    }));
  }

  const activities: PublicActivityItem[] = (activityRows ?? []).map((act) => {
    if (act.kind === 'QUIZ') {
      return {
        id: act.id,
        kind: 'QUIZ',
        level: act.level,
        title: act.title,
        sortOrder: act.sort_order,
        estMinutes: act.est_minutes,
      };
    }

    return {
      id: act.id,
      kind: act.kind,
      subunitCode: act.subunit_code,
      title: act.title,
      sortOrder: act.sort_order,
      estMinutes: act.est_minutes,
      contentJson: parseContentDocument(act.content_json),
      videoUrl: act.video_url,
    };
  });

  return {
    id: unit.id,
    code: unit.code,
    grade: unit.grade as 10 | 11 | 12,
    track: unit.track,
    title: unit.title,
    summary: unit.summary,
    learningObjectives: parseObjectives(unit.learning_objectives),
    estMinutes: unit.est_minutes,
    sortOrder: unit.sort_order,
    isPublic: unit.is_public,
    createdByName: unit.created_by ? (creatorNames.get(unit.created_by) ?? null) : null,
    prerequisites,
    activities,
  };
}
