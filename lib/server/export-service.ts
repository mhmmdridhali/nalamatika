import 'server-only';
import { serializeCsv } from '@/lib/content/csv-codec';
import {
  parseContentDocument,
  parseQuestionOptionContent,
  type ContentBlock,
  type ContentDocument,
  type InlineNode,
} from '@/lib/content/schema';
import { answerSpecSchema } from '@/lib/grading/types';
import { addCalendarDays, computeStudyStreak, getLocalDateKey } from '@/lib/mastery/streak';
import { writeAuditLog } from '@/lib/server/audit';
import {
  canActorEditContent,
  canActorReadUnit,
  type ContentActor,
  type ContentAdminClient,
} from '@/lib/server/content-service';
import { writeXlsxWorkbook } from '@/lib/server/xlsx-codec';

export type ExportFormat = 'xlsx' | 'csv';

/**
 * Mencegah Excel/Sheets formula injection pada sel string dari input pengguna.
 */
export function sanitizeSpreadsheetCell(value: string): string {
  if (!value) return '';
  if (/^[=+\-@\t\r]/.test(value)) {
    return `'${value}`;
  }
  return value;
}

function inlineNodesToNalaMd(nodes: InlineNode[]): string {
  return nodes
    .map((node) => {
      if (node.type === 'math') return `$${node.latex}$`;
      let t = node.text;
      if (node.bold && node.italic) t = `***${t}***`;
      else if (node.bold) t = `**${t}**`;
      else if (node.italic) t = `*${t}*`;
      return t;
    })
    .join('');
}

function contentBlockToNalaMd(block: ContentBlock): string {
  switch (block.type) {
    case 'heading':
      return `${block.level === 2 ? '##' : '###'} ${block.text}`;
    case 'paragraph':
      return inlineNodesToNalaMd(block.children);
    case 'list':
      return block.items
        .map((item, idx) =>
          block.style === 'ordered'
            ? `${idx + 1}. ${inlineNodesToNalaMd(item)}`
            : `- ${inlineNodesToNalaMd(item)}`,
        )
        .join('\n');
    case 'math_block':
      return `$$\n${block.latex}\n$$`;
    case 'image':
      return `[Gambar: ${block.alt}]`;
    case 'callout': {
      const tag =
        block.variant === 'important'
          ? 'penting'
          : block.variant === 'warning'
            ? 'peringatan'
            : 'tip';
      const header = block.title ? `:::${tag} ${block.title}` : `:::${tag}`;
      const body = block.content.map((p) => inlineNodesToNalaMd(p)).join('\n');
      return `${header}\n${body}\n:::`;
    }
    case 'example': {
      const lines = [`:::contoh ${block.title}`];
      if (block.problem) lines.push(`masalah: ${inlineNodesToNalaMd(block.problem)}`);
      for (const s of block.steps) {
        lines.push(`langkah: ${inlineNodesToNalaMd(s.content)}`);
        if (s.reason) lines.push(`alasan: ${s.reason}`);
      }
      if (block.common_mistake) {
        lines.push(`kesalahan: ${inlineNodesToNalaMd(block.common_mistake.wrong)}`);
        lines.push(`perbaikan: ${inlineNodesToNalaMd(block.common_mistake.fix)}`);
      }
      lines.push(':::');
      return lines.join('\n');
    }
    case 'table': {
      const header = `| ${block.headers.map((h) => inlineNodesToNalaMd(h)).join(' | ')} |`;
      const sep = `| ${block.headers.map(() => '---').join(' | ')} |`;
      const rows = block.rows.map((r) => `| ${r.map((c) => inlineNodesToNalaMd(c)).join(' | ')} |`);
      return [header, sep, ...rows].join('\n');
    }
    case 'widget':
      return `[Widget: ${block.widget_key}]`;
    case 'divider':
      return '---';
  }
}

export function contentDocumentToNalaMdText(doc: ContentDocument | null): string {
  if (!doc || doc.blocks.length === 0) return '';
  return doc.blocks.map(contentBlockToNalaMd).join('\n\n');
}

const EXPORT_UNITS_HEADERS = [
  'code',
  'grade',
  'track',
  'title',
  'summary',
  'learning_objectives',
  'est_minutes',
  'is_public',
  'year_label',
];

const EXPORT_ACTIVITIES_HEADERS = [
  'unit_code',
  'kind',
  'title',
  'subunit_code',
  'est_minutes',
  'content_md',
  'video_url',
];

const EXPORT_QUESTIONS_HEADERS = [
  'unit_code',
  'level',
  'type',
  'stem',
  'opt_a',
  'opt_b',
  'opt_c',
  'opt_d',
  'opt_e',
  'opt_f',
  'correct',
  'fields',
  'explanation',
  'tags',
  'partial_credit',
  'shuffle_options',
  'max_points',
  'rubric_1',
  'rubric_2',
  'rubric_3',
  'hint',
];

export type ExportBinaryResult =
  | {
      ok: true;
      bytes: Uint8Array;
      mime: string;
      filename: string;
    }
  | {
      ok: false;
      status: 403 | 404;
      error: string;
    };

/**
 * Ekspor unit, aktivitas, dan soal ke format XLSX (3 sheet) atau CSV (FR-IMP-4)
 * dengan struktur kolom identik dengan format impor.
 */
export async function buildContentExport(input: {
  adminClient: ContentAdminClient;
  actor: ContentActor;
  format: ExportFormat;
  unitId?: string | null;
}): Promise<ExportBinaryResult> {
  if (!(await canActorEditContent(input.adminClient, input.actor))) {
    return {
      ok: false,
      status: 403,
      error: 'Anda tidak memiliki izin mengekspor bank soal dan kunci jawaban.',
    };
  }

  let unitsQuery = input.adminClient
    .from('units')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('code', { ascending: true });

  if (input.unitId) {
    unitsQuery = unitsQuery.eq('id', input.unitId);
  }

  const { data: unitsData } = await unitsQuery;
  const units = (unitsData ?? []).filter((u) => canActorReadUnit(input.actor, u));
  if (input.unitId && units.length === 0) {
    return { ok: false, status: 404, error: 'Unit tidak ditemukan atau tidak dapat diakses.' };
  }

  const unitIds = units.map((u) => u.id);
  const unitCodeById = new Map(units.map((u) => [u.id, u.code]));

  const [activitiesRes, questionsRes] =
    unitIds.length > 0
      ? await Promise.all([
          input.adminClient
            .from('activities')
            .select('*')
            .in('unit_id', unitIds)
            .neq('kind', 'QUIZ')
            .order('sort_order', { ascending: true }),
          input.adminClient
            .from('questions')
            .select('*')
            .in('unit_id', unitIds)
            .order('level', { ascending: true })
            .order('sort_order', { ascending: true }),
        ])
      : [{ data: [] }, { data: [] }];

  const questions = questionsRes.data ?? [];
  const questionIds = questions.map((q) => q.id);

  const [optionsRes, keysRes] =
    questionIds.length > 0
      ? await Promise.all([
          input.adminClient
            .from('question_options')
            .select('*')
            .in('question_id', questionIds)
            .order('sort_order', { ascending: true }),
          input.adminClient.from('question_keys').select('*').in('question_id', questionIds),
        ])
      : [{ data: [] }, { data: [] }];

  const optionsByQuestion = new Map<string, typeof optionsRes.data>();
  for (const opt of optionsRes.data ?? []) {
    const list = optionsByQuestion.get(opt.question_id) ?? [];
    list.push(opt);
    optionsByQuestion.set(opt.question_id, list);
  }
  const keyByQuestion = new Map((keysRes.data ?? []).map((k) => [k.question_id, k]));

  const unitRows = units.map((u) => {
    const objectives = Array.isArray(u.learning_objectives)
      ? u.learning_objectives.filter((x): x is string => typeof x === 'string').join(';')
      : '';
    return [
      u.code,
      u.grade,
      u.track,
      u.title,
      u.summary,
      objectives,
      u.est_minutes,
      u.is_public ? 'true' : 'false',
      u.year_label ?? '',
    ];
  });

  const activityRows = (activitiesRes.data ?? []).map((a) => {
    const doc = parseContentDocument(a.content_json);
    return [
      unitCodeById.get(a.unit_id) ?? '',
      a.kind,
      a.title,
      a.subunit_code ?? '',
      a.est_minutes,
      contentDocumentToNalaMdText(doc),
      a.video_url ?? '',
    ];
  });

  const questionRows = questions.map((q) => {
    const unitCode = unitCodeById.get(q.unit_id) ?? '';
    const stemMd = contentDocumentToNalaMdText(parseContentDocument(q.stem_json));
    const keyRow = keyByQuestion.get(q.id);
    const correctSet = new Set(keyRow?.correct_option_ids ?? []);
    const opts = [...(optionsByQuestion.get(q.id) ?? [])].sort(
      (a, b) => a.sort_order - b.sort_order,
    );

    const optCells = ['', '', '', '', '', ''];
    const correctLetters: string[] = [];
    opts.slice(0, 6).forEach((opt, idx) => {
      optCells[idx] = inlineNodesToNalaMd(parseQuestionOptionContent(opt.content_json));
      if (correctSet.has(opt.id)) {
        correctLetters.push(String.fromCharCode(65 + idx));
      }
    });

    let fieldsCell = '';
    if (q.type === 'short_answer' && keyRow?.answer_spec) {
      const spec = answerSpecSchema.safeParse(keyRow.answer_spec);
      if (spec.success) {
        fieldsCell = spec.data.fields
          .map((f) => {
            const typeSuffix =
              f.numeric_format === 'integer'
                ? ':bulat'
                : f.answer_type !== 'number'
                  ? `:${f.answer_type}`
                  : '';
            return `${f.label}=${f.accepted.join('||')}${typeSuffix}`;
          })
          .join('; ');
      }
    }

    const explanationMd = contentDocumentToNalaMdText(
      keyRow?.explanation_json ? parseContentDocument(keyRow.explanation_json) : null,
    );
    const hintMd = contentDocumentToNalaMdText(
      keyRow?.hint_json ? parseContentDocument(keyRow.hint_json) : null,
    );

    let r1 = '';
    let r2 = '';
    let r3 = '';
    if (
      q.type === 'essay' &&
      keyRow?.rubric_json &&
      typeof keyRow.rubric_json === 'object' &&
      !Array.isArray(keyRow.rubric_json)
    ) {
      const levels = (
        keyRow.rubric_json as { levels?: Array<{ score?: number; criteria?: string }> }
      ).levels;
      if (Array.isArray(levels)) {
        r1 = levels.find((l) => l.score === 1)?.criteria ?? '';
        r2 = levels.find((l) => l.score === 2)?.criteria ?? '';
        r3 = levels.find((l) => l.score === 3)?.criteria ?? '';
      }
    }

    return [
      unitCode,
      q.level,
      q.type,
      stemMd,
      optCells[0],
      optCells[1],
      optCells[2],
      optCells[3],
      optCells[4],
      optCells[5],
      correctLetters.join(','),
      fieldsCell,
      explanationMd,
      (q.tags ?? []).join(', '),
      q.partial_credit ? 'true' : 'false',
      q.shuffle_options ? 'true' : 'false',
      Number(q.max_points),
      r1,
      r2,
      r3,
      hintMd,
    ];
  });

  await writeAuditLog(input.adminClient, {
    actorId: input.actor.id,
    action: 'content_exported',
    entity: 'units',
    entityId: input.unitId ?? 'all',
    meta: { format: input.format, unitsCount: units.length, questionsCount: questions.length },
  });

  const dateKey = getLocalDateKey(new Date(), 'Asia/Makassar');
  const scopeSlug = input.unitId && units[0] ? `_${units[0].code}` : '';

  if (input.format === 'csv') {
    const csvStr = serializeCsv(EXPORT_QUESTIONS_HEADERS, questionRows);
    return {
      ok: true,
      bytes: new TextEncoder().encode(csvStr),
      mime: 'text/csv; charset=utf-8',
      filename: `Konten-Nalamatika${scopeSlug}_${dateKey}.csv`,
    };
  }

  const xlsxBytes = await writeXlsxWorkbook([
    { name: 'units', headers: EXPORT_UNITS_HEADERS, rows: unitRows },
    { name: 'activities', headers: EXPORT_ACTIVITIES_HEADERS, rows: activityRows },
    { name: 'questions', headers: EXPORT_QUESTIONS_HEADERS, rows: questionRows },
  ]);

  return {
    ok: true,
    bytes: xlsxBytes,
    mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    filename: `Konten-Nalamatika${scopeSlug}_${dateKey}.xlsx`,
  };
}

export type StudentExportSection = 'summary' | 'progress' | 'essays';
export type StudentExportScope = 'all' | 'active7d' | 'inactive7d' | 'pendingEssays';

export interface StudentGradesExportFilters {
  studentIds?: string[];
  sections?: StudentExportSection[];
  scope?: StudentExportScope;
}

/**
 * Ekspor rekap nilai siswa milik guru bersangkutan ke XLSX/CSV (FR-IMP-4).
 * Terjamin hanya memuat siswa `active` milik guru itu, dan TIDAK pernah memuat
 * siswa guru lain, `teacher_notes`, maupun kunci jawaban.
 */
export async function buildStudentGradesExport(input: {
  adminClient: ContentAdminClient;
  actor: ContentActor;
  format: ExportFormat;
  filters?: StudentGradesExportFilters;
}): Promise<ExportBinaryResult> {
  if (
    !input.actor.isActive ||
    (input.actor.role !== 'teacher' && input.actor.role !== 'superadmin')
  ) {
    return {
      ok: false,
      status: 403,
      error: 'Anda tidak memiliki izin mengunduh rekap nilai siswa.',
    };
  }

  // Ambil hanya relasi active; untuk guru, wajib filter teacher_id = actor.id
  let relQuery = input.adminClient
    .from('teacher_students')
    .select('student_id, teacher_id, joined_at')
    .eq('status', 'active');

  if (input.actor.role === 'teacher') {
    relQuery = relQuery.eq('teacher_id', input.actor.id);
  }

  const [{ data: relations }, { data: tzRow }, { data: unitsData }] = await Promise.all([
    relQuery,
    input.adminClient.from('app_settings').select('value').eq('key', 'timezone').maybeSingle(),
    input.adminClient
      .from('units')
      .select('id, code, grade, title, status')
      .order('sort_order', { ascending: true }),
  ]);

  const timezone = typeof tzRow?.value === 'string' && tzRow.value ? tzRow.value : 'Asia/Makassar';
  const allOwnedStudentIds = [...new Set((relations ?? []).map((r) => r.student_id))];
  // Keamanan ketat: bila filters.studentIds dikirim, tetap wajib beririsan dengan siswa active milik aktor.
  const requestedSet =
    input.filters?.studentIds && input.filters.studentIds.length > 0
      ? new Set(input.filters.studentIds)
      : null;
  const studentIds = requestedSet
    ? allOwnedStudentIds.filter((id) => requestedSet.has(id))
    : allOwnedStudentIds;
  const units = unitsData ?? [];
  const unitById = new Map(units.map((u) => [u.id, u]));

  const [profilesRes, xpRes, studyDaysRes, progressRes, attemptsRes] =
    studentIds.length > 0
      ? await Promise.all([
          input.adminClient.from('profiles').select('id, full_name, email').in('id', studentIds),
          input.adminClient
            .from('xp_events')
            .select('student_id, amount')
            .in('student_id', studentIds),
          input.adminClient
            .from('study_days')
            .select('student_id, day')
            .in('student_id', studentIds),
          input.adminClient.from('unit_level_progress').select('*').in('student_id', studentIds),
          input.adminClient
            .from('attempts')
            .select('id, student_id, unit_id, level, status, finished_at')
            .in('student_id', studentIds)
            .eq('status', 'finished'),
        ])
      : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }, { data: [] }];

  const attemptIds = (attemptsRes.data ?? []).map((a) => a.id);
  const essaysRes =
    attemptIds.length > 0
      ? await input.adminClient
          .from('attempt_answers')
          .select('attempt_id, review_status, review_score, review_comment, updated_at')
          .in('attempt_id', attemptIds)
          .in('review_status', ['pending', 'reviewed'])
      : { data: [] };

  const attemptById = new Map((attemptsRes.data ?? []).map((a) => [a.id, a]));
  const profileById = new Map((profilesRes.data ?? []).map((p) => [p.id, p]));

  const xpByStudent = new Map<string, number>();
  for (const row of xpRes.data ?? []) {
    xpByStudent.set(row.student_id, (xpByStudent.get(row.student_id) ?? 0) + row.amount);
  }

  const daysByStudent = new Map<string, string[]>();
  const todayKey = getLocalDateKey(new Date(), timezone);
  const sevenDaysAgoKey = addCalendarDays(todayKey, -6);
  const activeWeekStudents = new Set<string>();
  for (const row of studyDaysRes.data ?? []) {
    const list = daysByStudent.get(row.student_id) ?? [];
    list.push(row.day);
    daysByStudent.set(row.student_id, list);
    if (row.day >= sevenDaysAgoKey) {
      activeWeekStudents.add(row.student_id);
    }
  }

  const progressByStudent = new Map<string, typeof progressRes.data>();
  for (const row of progressRes.data ?? []) {
    const list = progressByStudent.get(row.student_id) ?? [];
    list.push(row);
    progressByStudent.set(row.student_id, list);
  }

  const sessionsByStudent = new Map<string, { count: number; lastAt: string | null }>();
  for (const att of attemptsRes.data ?? []) {
    const cur = sessionsByStudent.get(att.student_id) ?? { count: 0, lastAt: null };
    cur.count += 1;
    if (att.finished_at && (!cur.lastAt || att.finished_at > cur.lastAt)) {
      cur.lastAt = att.finished_at;
    }
    if (att.finished_at) {
      const attDateKey = getLocalDateKey(new Date(att.finished_at), timezone);
      if (attDateKey >= sevenDaysAgoKey) {
        activeWeekStudents.add(att.student_id);
      }
    }
    sessionsByStudent.set(att.student_id, cur);
  }

  const pendingEssaysByStudent = new Map<string, number>();
  for (const ans of essaysRes.data ?? []) {
    const att = attemptById.get(ans.attempt_id);
    if (!att) continue;
    if (ans.review_status === 'pending') {
      pendingEssaysByStudent.set(
        att.student_id,
        (pendingEssaysByStudent.get(att.student_id) ?? 0) + 1,
      );
    }
  }

  const scope = input.filters?.scope ?? 'all';
  const scopedStudentIds = studentIds.filter((sid) => {
    if (scope === 'active7d') return activeWeekStudents.has(sid);
    if (scope === 'inactive7d') return !activeWeekStudents.has(sid);
    if (scope === 'pendingEssays') return (pendingEssaysByStudent.get(sid) ?? 0) > 0;
    return true;
  });
  const scopedStudentSet = new Set(scopedStudentIds);

  const reviewedEssaysRows: Array<Array<string | number | null>> = [];
  for (const ans of essaysRes.data ?? []) {
    const att = attemptById.get(ans.attempt_id);
    if (!att || !scopedStudentSet.has(att.student_id)) continue;
    const studentProf = profileById.get(att.student_id);
    const unit = unitById.get(att.unit_id);

    if (ans.review_status === 'reviewed') {
      reviewedEssaysRows.push([
        sanitizeSpreadsheetCell(studentProf?.full_name || 'Siswa'),
        unit?.code ?? '',
        att.level,
        ans.review_score ?? null,
        sanitizeSpreadsheetCell(ans.review_comment ?? ''),
        ans.updated_at.slice(0, 10),
      ]);
    }
  }

  const summaryHeaders = [
    'nama_siswa',
    'email',
    'total_xp',
    'total_hari_belajar',
    'rangkaian_saat_ini',
    'rangkaian_terbaik',
    'sesi_selesai',
    'indikator_tercapai',
    'uraian_menunggu',
    'aktivitas_terakhir',
  ];

  const summaryRows = scopedStudentIds
    .map((sid) => {
      const prof = profileById.get(sid);
      const streak = computeStudyStreak(daysByStudent.get(sid) ?? [], todayKey);
      const sess = sessionsByStudent.get(sid) ?? { count: 0, lastAt: null };
      const progList = progressByStudent.get(sid) ?? [];
      const achievedCount = progList.filter((p) => p.status === 'achieved').length;
      return [
        sanitizeSpreadsheetCell(prof?.full_name || 'Siswa'),
        sanitizeSpreadsheetCell(prof?.email || ''),
        xpByStudent.get(sid) ?? 0,
        streak.totalStudyDays,
        streak.currentStreak,
        streak.bestStreak,
        sess.count,
        achievedCount,
        pendingEssaysByStudent.get(sid) ?? 0,
        sess.lastAt ? sess.lastAt.slice(0, 10) : '',
      ];
    })
    .sort((a, b) => String(a[0]).localeCompare(String(b[0]), 'id'));

  const unitProgressHeaders = [
    'nama_siswa',
    'kode_bab',
    'judul_bab',
    'kelas',
    'level',
    'status',
    'skor_terbaik_pct',
    'skor_terakhir_pct',
    'jumlah_percobaan',
  ];

  const unitProgressRows: Array<Array<string | number>> = [];
  for (const sid of scopedStudentIds) {
    const prof = profileById.get(sid);
    const progList = progressByStudent.get(sid) ?? [];
    for (const p of progList) {
      const unit = unitById.get(p.unit_id);
      unitProgressRows.push([
        sanitizeSpreadsheetCell(prof?.full_name || 'Siswa'),
        unit?.code ?? '',
        sanitizeSpreadsheetCell(unit?.title ?? ''),
        unit?.grade ?? '',
        p.level,
        p.status === 'achieved'
          ? 'Tercapai'
          : p.status === 'in_progress'
            ? 'Sedang dikerjakan'
            : 'Belum dimulai',
        Number(p.best_score_pct),
        Number(p.last_score_pct),
        p.attempts_count,
      ]);
    }
  }

  await writeAuditLog(input.adminClient, {
    actorId: input.actor.id,
    action: 'student_grades_exported',
    entity: 'teacher_students',
    entityId: input.actor.id,
    meta: {
      format: input.format,
      studentCount: scopedStudentIds.length,
      scope,
    },
  });

  if (input.format === 'csv') {
    const csvStr = serializeCsv(summaryHeaders, summaryRows);
    return {
      ok: true,
      bytes: new TextEncoder().encode(csvStr),
      mime: 'text/csv; charset=utf-8',
      filename: `Rekap-Nilai-Siswa_${todayKey}.csv`,
    };
  }

  const chosenSections = new Set<StudentExportSection>(
    input.filters?.sections && input.filters.sections.length > 0
      ? input.filters.sections
      : ['summary', 'progress', 'essays'],
  );

  const sheets: Array<{
    name: string;
    headers: string[];
    rows: Array<Array<string | number | null>>;
  }> = [];
  if (chosenSections.has('summary')) {
    sheets.push({ name: 'ringkasan_siswa', headers: summaryHeaders, rows: summaryRows });
  }
  if (chosenSections.has('progress')) {
    sheets.push({ name: 'progres_bab', headers: unitProgressHeaders, rows: unitProgressRows });
  }
  if (chosenSections.has('essays')) {
    sheets.push({
      name: 'uraian_dinilai',
      headers: ['nama_siswa', 'kode_bab', 'level', 'skor_rubrik', 'komentar_guru', 'tanggal'],
      rows: reviewedEssaysRows,
    });
  }
  if (sheets.length === 0) {
    sheets.push({ name: 'ringkasan_siswa', headers: summaryHeaders, rows: summaryRows });
  }

  const xlsxBytes = await writeXlsxWorkbook(sheets);

  return {
    ok: true,
    bytes: xlsxBytes,
    mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    filename: `Rekap-Nilai-Siswa_${todayKey}.xlsx`,
  };
}
