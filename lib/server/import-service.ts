import 'server-only';
import { csvRowsToObjects, parseCsv } from '@/lib/content/csv-codec';
import {
  parseSpreadsheetTables,
  type ImportBlockReport,
  type ImportIssueItem,
  type NormalizedImportPayload,
  type NormalizedImportQuestion,
} from '@/lib/content/import-spreadsheet';
import { parseNalaMd, type NalaMdIssue } from '@/lib/content/nala-md';
import type { ContentActor, ContentAdminClient } from '@/lib/server/content-service';
import { canActorEditContent, isUnitOwnedOrSystem } from '@/lib/server/content-service';
import { readXlsxWorkbook } from '@/lib/server/xlsx-codec';
import type { Database, Json } from '@/lib/supabase/database.types';

export type ImportSourceKind = Database['public']['Enums']['import_source'];

export const MAX_IMPORT_FILE_BYTES = 4 * 1024 * 1024; // 4 MB (di bawah batas 4,5 MB Vercel)
const MAX_IMPORTS_PER_TEN_MINUTES = 30;

export interface ImportSummaryCounts {
  unitsTotal: number;
  unitsNew: number;
  unitsExisting: number;
  activitiesCount: number;
  questionsCount: number;
  errorsCount: number;
  warningsCount: number;
}

export interface ImportValidationResponse {
  ok: boolean;
  source: ImportSourceKind;
  summary: ImportSummaryCounts;
  blockReports: ImportBlockReport[];
  issues: ImportIssueItem[];
}

export interface ImportCommitResponse {
  ok: true;
  jobId: string;
  source: ImportSourceKind;
  unitsCreated: number;
  unitsReused: number;
  activitiesCreated: number;
  questionsCreated: number;
}

export interface RecentImportJobItem {
  id: string;
  source: ImportSourceKind;
  status: Database['public']['Enums']['import_job_status'];
  summary: Record<string, number>;
  createdAt: string;
}

function inferGradeFromCode(code: string): 10 | 11 | 12 {
  const upper = code.toUpperCase();
  if (upper.startsWith('XII') || upper.includes('-XII-')) return 12;
  if (upper.startsWith('XI') || upper.includes('-XI-')) return 11;
  return 10;
}

function ensureReferencedUnitsPresent(payload: NormalizedImportPayload): NormalizedImportPayload {
  const unitMap = new Map(payload.units.map((u) => [u.code.toUpperCase(), u]));
  const referencedCodes = new Set<string>();

  for (const act of payload.activities) {
    referencedCodes.add(act.unit_code.toUpperCase());
  }
  for (const q of payload.questions) {
    referencedCodes.add(q.unit_code.toUpperCase());
  }

  for (const code of referencedCodes) {
    if (!unitMap.has(code) && /^[A-Z0-9-]{2,24}$/.test(code)) {
      unitMap.set(code, {
        code,
        grade: inferGradeFromCode(code),
        track: code.startsWith('LJT-')
          ? 'LANJUT'
          : code.startsWith('TKA-')
            ? 'TKA'
            : code.startsWith('UTBK-')
              ? 'UTBK'
              : 'REG',
        title: `Unit ${code}`,
        summary: '',
        learning_objectives: [],
        est_minutes: 30,
        is_public: false,
        year_label: null,
      });
    }
  }

  return {
    units: Array.from(unitMap.values()),
    activities: payload.activities,
    questions: payload.questions,
  };
}

function buildFromNalaMd(sourceText: string): {
  ok: boolean;
  payload: NormalizedImportPayload;
  issues: ImportIssueItem[];
  blockReports: ImportBlockReport[];
} {
  const parsed = parseNalaMd(sourceText);
  const issues: ImportIssueItem[] = parsed.issues.map((iss: NalaMdIssue) => ({
    scope: iss.blockIndex === 0 ? 'unit' : 'document',
    rowOrBlock: iss.line,
    severity: iss.severity,
    message: `Baris ${iss.line}${iss.blockIndex > 0 ? ` (Blok ${iss.blockIndex})` : ''}: ${iss.message}`,
    hint: iss.hint,
  }));

  const issuesByBlock = new Map<number, NalaMdIssue[]>();
  for (const iss of parsed.issues) {
    const list = issuesByBlock.get(iss.blockIndex) ?? [];
    list.push(iss);
    issuesByBlock.set(iss.blockIndex, list);
  }

  const blockReports: ImportBlockReport[] = [];

  if ((issuesByBlock.get(0) ?? []).length > 0) {
    const headerIssues = issuesByBlock.get(0)!;
    blockReports.push({
      index: 0,
      scope: 'unit',
      label: 'Kepala dokumen / unit',
      status: headerIssues.some((i) => i.severity === 'error') ? 'error' : 'warning',
      messages: headerIssues.map((i) => `Baris ${i.line}: ${i.message}`),
      hints: headerIssues.map((i) => i.hint).filter((h): h is string => Boolean(h)),
    });
  }

  for (const act of parsed.activities) {
    const blockIssues = issuesByBlock.get(act.blockIndex) ?? [];
    const hasErr = blockIssues.some((i) => i.severity === 'error');
    const hasWarn = blockIssues.some((i) => i.severity === 'warning');
    blockReports.push({
      index: act.blockIndex,
      scope: 'activity',
      label: `Blok ${act.blockIndex} · ${act.kind} · ${act.title}`,
      status: hasErr ? 'error' : hasWarn ? 'warning' : 'ready',
      messages:
        blockIssues.length > 0
          ? blockIssues.map((i) => `Baris ${i.line}: ${i.message}`)
          : ['Siap disimpan sebagai aktivitas berstatus Konsep.'],
      hints: blockIssues.map((i) => i.hint).filter((h): h is string => Boolean(h)),
    });
  }

  for (const q of parsed.questions) {
    const blockIssues = issuesByBlock.get(q.blockIndex) ?? [];
    const hasErr = blockIssues.some((i) => i.severity === 'error');
    const hasWarn = blockIssues.some((i) => i.severity === 'warning');
    blockReports.push({
      index: q.blockIndex,
      scope: 'question',
      label: `Blok ${q.blockIndex} · Soal ${q.level} (${q.type})`,
      status: hasErr ? 'error' : hasWarn ? 'warning' : 'ready',
      messages:
        blockIssues.length > 0
          ? blockIssues.map((i) => `Baris ${i.line}: ${i.message}`)
          : ['Siap disimpan sebagai soal berstatus Konsep.'],
      hints: blockIssues.map((i) => i.hint).filter((h): h is string => Boolean(h)),
    });
  }

  // Also include unrecognized blocks (errors not attached to parsed activities/questions)
  const coveredBlocks = new Set([
    0,
    ...parsed.activities.map((a) => a.blockIndex),
    ...parsed.questions.map((q) => q.blockIndex),
  ]);
  for (const [blockIdx, blockIssues] of issuesByBlock.entries()) {
    if (coveredBlocks.has(blockIdx)) continue;
    blockReports.push({
      index: blockIdx,
      scope: 'document',
      label: `Blok ${blockIdx}`,
      status: blockIssues.some((i) => i.severity === 'error') ? 'error' : 'warning',
      messages: blockIssues.map((i) => `Baris ${i.line}: ${i.message}`),
      hints: blockIssues.map((i) => i.hint).filter((h): h is string => Boolean(h)),
    });
  }

  blockReports.sort((a, b) => a.index - b.index);

  const units = parsed.units.map((u) => ({
    code: u.code,
    grade: u.grade ?? inferGradeFromCode(u.code),
    track: (u.code.startsWith('LJT-')
      ? 'LANJUT'
      : u.code.startsWith('TKA-')
        ? 'TKA'
        : u.code.startsWith('UTBK-')
          ? 'UTBK'
          : 'REG') as 'REG' | 'LANJUT' | 'TKA' | 'UTBK',
    title: u.title?.trim() || `Unit ${u.code}`,
    summary: u.summary?.trim() || '',
    learning_objectives: u.learningObjectives,
    est_minutes: u.estMinutes ?? 30,
    is_public: true,
    year_label: null,
  }));

  const activities = parsed.activities.map((act) => ({
    unit_code: act.unitCode,
    kind: act.kind as 'MAT' | 'EX' | 'REF',
    title: act.title,
    subunit_code: act.subunitCode ?? null,
    est_minutes: act.estMinutes,
    content_json: act.content,
    video_url: null,
    widget_key: null,
  }));

  const questions: NormalizedImportQuestion[] = parsed.questions.map((q) => ({
    unit_code: q.unitCode,
    level: q.level,
    type: q.type,
    stem_json: q.stem,
    max_points: q.maxPoints,
    partial_credit: q.partialCredit,
    shuffle_options: q.shuffleOptions,
    tags: q.tags,
    options: q.options.map((opt) => ({
      content_json: { children: opt.content },
      is_correct: opt.isCorrect,
    })),
    answer_spec:
      q.type === 'short_answer'
        ? {
            fields: q.fields.map((f) => ({
              label: f.label,
              answer_type: f.answerType,
              accepted: f.accepted,
              numeric_format: 'any' as const,
              tolerance: 0,
            })),
          }
        : null,
    explanation_json: q.explanation,
    hint_json: q.hint,
    rubric_json: q.type === 'essay' ? { levels: q.rubric } : null,
  }));

  return {
    ok: parsed.ok,
    payload: ensureReferencedUnitsPresent({ units, activities, questions }),
    issues,
    blockReports,
  };
}

async function parseImportInput(input: {
  source: ImportSourceKind;
  textContent?: string;
  fileBytes?: Uint8Array;
}): Promise<{
  ok: boolean;
  payload: NormalizedImportPayload;
  issues: ImportIssueItem[];
  blockReports: ImportBlockReport[];
}> {
  if (input.source === 'text') {
    const raw = (input.textContent ?? '').trim();
    if (!raw) {
      const msg = 'Tempel teks format Nala-MD terlebih dahulu.';
      return {
        ok: false,
        payload: { units: [], activities: [], questions: [] },
        issues: [{ scope: 'document', rowOrBlock: 1, severity: 'error', message: msg }],
        blockReports: [
          {
            index: 1,
            scope: 'document',
            label: 'Teks kosong',
            status: 'error',
            messages: [msg],
            hints: [],
          },
        ],
      };
    }
    return buildFromNalaMd(raw);
  }

  if (input.source === 'csv') {
    const rawCsv = input.fileBytes
      ? new TextDecoder('utf-8').decode(input.fileBytes)
      : (input.textContent ?? '');
    const rows = parseCsv(rawCsv);
    if (rows.length < 2) {
      const msg = 'Berkas CSV kosong atau hanya berisi baris judul kolom.';
      return {
        ok: false,
        payload: { units: [], activities: [], questions: [] },
        issues: [{ scope: 'document', rowOrBlock: 1, severity: 'error', message: msg }],
        blockReports: [
          {
            index: 1,
            scope: 'document',
            label: 'CSV kosong',
            status: 'error',
            messages: [msg],
            hints: [],
          },
        ],
      };
    }

    const headerSet = new Set(rows[0]!.map((h) => h.trim().toLowerCase()));
    const objects = csvRowsToObjects(rows);

    if (
      headerSet.has('stem') ||
      headerSet.has('opt_a') ||
      headerSet.has('fields') ||
      headerSet.has('level')
    ) {
      const res = parseSpreadsheetTables({ questionsRows: objects });
      return { ...res, payload: ensureReferencedUnitsPresent(res.payload) };
    }
    if (headerSet.has('kind') || headerSet.has('content_md') || headerSet.has('video_url')) {
      const res = parseSpreadsheetTables({ activitiesRows: objects });
      return { ...res, payload: ensureReferencedUnitsPresent(res.payload) };
    }
    if (headerSet.has('code') || headerSet.has('grade')) {
      const res = parseSpreadsheetTables({ unitsRows: objects });
      return { ...res, payload: ensureReferencedUnitsPresent(res.payload) };
    }

    const msg =
      'Header CSV tidak dikenali. Gunakan kolom templat Nalamatika (unit_code, level, type, stem, ...).';
    return {
      ok: false,
      payload: { units: [], activities: [], questions: [] },
      issues: [{ scope: 'document', rowOrBlock: 1, severity: 'error', message: msg }],
      blockReports: [
        {
          index: 1,
          scope: 'document',
          label: 'Header CSV tidak dikenali',
          status: 'error',
          messages: [msg],
          hints: [],
        },
      ],
    };
  }

  // XLSX
  if (!input.fileBytes || input.fileBytes.length === 0) {
    const msg = 'Berkas XLSX kosong atau belum dipilih.';
    return {
      ok: false,
      payload: { units: [], activities: [], questions: [] },
      issues: [{ scope: 'document', rowOrBlock: 1, severity: 'error', message: msg }],
      blockReports: [
        {
          index: 1,
          scope: 'document',
          label: 'XLSX kosong',
          status: 'error',
          messages: [msg],
          hints: [],
        },
      ],
    };
  }

  try {
    const wb = await readXlsxWorkbook(input.fileBytes);
    const res = parseSpreadsheetTables({
      unitsRows: wb.unitsRows,
      activitiesRows: wb.activitiesRows,
      questionsRows: wb.questionsRows,
    });
    return { ...res, payload: ensureReferencedUnitsPresent(res.payload) };
  } catch {
    const msg = 'Berkas XLSX tidak dapat dibaca. Pastikan berkas berformat .xlsx yang valid.';
    return {
      ok: false,
      payload: { units: [], activities: [], questions: [] },
      issues: [{ scope: 'document', rowOrBlock: 1, severity: 'error', message: msg }],
      blockReports: [
        {
          index: 1,
          scope: 'document',
          label: 'XLSX tidak valid',
          status: 'error',
          messages: [msg],
          hints: [],
        },
      ],
    };
  }
}

async function checkImportRateLimit(
  adminClient: ContentAdminClient,
  actorId: string,
): Promise<boolean> {
  const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const { count } = await adminClient
    .from('import_jobs')
    .select('id', { count: 'exact', head: true })
    .eq('created_by', actorId)
    .gte('created_at', tenMinutesAgo);
  return (count ?? 0) < MAX_IMPORTS_PER_TEN_MINUTES;
}

/**
 * Langkah 1/2 impor: memvalidasi input tanpa menulis apa pun ke tabel konten database (FR-IMP-2).
 */
export async function validateContentImport(input: {
  adminClient: ContentAdminClient;
  actor: ContentActor;
  source: ImportSourceKind;
  textContent?: string;
  fileBytes?: Uint8Array;
}): Promise<
  | { ok: true; data: ImportValidationResponse; payload: NormalizedImportPayload }
  | { ok: false; status: 400 | 403 | 429; error: string }
> {
  if (!(await canActorEditContent(input.adminClient, input.actor))) {
    return {
      ok: false,
      status: 403,
      error: 'Akun guru Anda belum memiliki izin mengimpor konten.',
    };
  }

  if (input.fileBytes && input.fileBytes.length > MAX_IMPORT_FILE_BYTES) {
    return {
      ok: false,
      status: 400,
      error: 'Ukuran berkas impor maksimal 4 MB.',
    };
  }

  const withinLimit = await checkImportRateLimit(input.adminClient, input.actor.id);
  if (!withinLimit) {
    return {
      ok: false,
      status: 429,
      error: 'Terlalu banyak permintaan impor dalam waktu singkat. Coba beberapa menit lagi.',
    };
  }

  const parsed = await parseImportInput(input);

  // Hitung unit baru vs unit yang sudah ada di DB (read-only) & pastikan guru tidak menimpa bab milik guru lain
  const codes = parsed.payload.units.map((u) => u.code.toUpperCase());
  let existingCount = 0;
  if (codes.length > 0) {
    const { data: existingUnits } = await input.adminClient
      .from('units')
      .select('code, created_by')
      .in('code', codes);
    const existingList = existingUnits ?? [];
    const existingSet = new Set(existingList.map((u) => u.code.toUpperCase()));
    existingCount = codes.filter((c) => existingSet.has(c)).length;

    const foreignUnit = existingList.find((u) => !isUnitOwnedOrSystem(input.actor, u.created_by));
    if (foreignUnit) {
      return {
        ok: false,
        status: 403,
        error: `Anda tidak memiliki izin mengimpor konten ke bab "${foreignUnit.code}" milik guru lain.`,
      };
    }
  }

  const errorsCount = parsed.issues.filter((i) => i.severity === 'error').length;
  const warningsCount = parsed.issues.filter((i) => i.severity === 'warning').length;

  return {
    ok: true,
    payload: parsed.payload,
    data: {
      ok: parsed.ok,
      source: input.source,
      summary: {
        unitsTotal: codes.length,
        unitsNew: Math.max(0, codes.length - existingCount),
        unitsExisting: existingCount,
        activitiesCount: parsed.payload.activities.length,
        questionsCount: parsed.payload.questions.length,
        errorsCount,
        warningsCount,
      },
      blockReports: parsed.blockReports,
      issues: parsed.issues,
    },
  };
}

/**
 * Langkah 2/2 impor: memvalidasi ulang dan menyimpan secara atomik via RPC Postgres `commit_content_import`.
 */
export async function commitContentImport(input: {
  adminClient: ContentAdminClient;
  actor: ContentActor;
  source: ImportSourceKind;
  textContent?: string;
  fileBytes?: Uint8Array;
}): Promise<
  | { ok: true; data: ImportCommitResponse }
  | {
      ok: false;
      status: 400 | 403 | 429 | 500;
      error: string;
      validation?: ImportValidationResponse;
    }
> {
  const checked = await validateContentImport(input);
  if (!checked.ok) {
    return checked;
  }

  if (!checked.data.ok) {
    return {
      ok: false,
      status: 400,
      error: 'Masih ada kesalahan pada data impor. Perbaiki baris bertanda Gagal terlebih dahulu.',
      validation: checked.data,
    };
  }

  if (
    checked.payload.units.length === 0 &&
    checked.payload.activities.length === 0 &&
    checked.payload.questions.length === 0
  ) {
    return {
      ok: false,
      status: 400,
      error: 'Tidak ada konten valid yang dapat disimpan.',
    };
  }

  const { data: rpcResult, error: rpcError } = await input.adminClient.rpc(
    'commit_content_import',
    {
      p_actor_id: input.actor.id,
      p_source: input.source,
      p_payload: checked.payload as unknown as Json,
    },
  );

  if (rpcError || !rpcResult || typeof rpcResult !== 'object' || Array.isArray(rpcResult)) {
    await input.adminClient.from('import_jobs').insert({
      created_by: input.actor.id,
      source: input.source,
      status: 'failed',
      summary: checked.data.summary as unknown as Json,
      errors: [
        { message: rpcError?.message ?? 'Transaksi impor gagal dijalankan.' },
      ] as unknown as Json,
    });

    return {
      ok: false,
      status: 500,
      error: 'Penyimpanan impor dibatalkan secara otomatis karena terjadi kendala database.',
    };
  }

  const rec = rpcResult as Record<string, unknown>;
  return {
    ok: true,
    data: {
      ok: true,
      jobId: String(rec.jobId ?? ''),
      source: input.source,
      unitsCreated: Number(rec.unitsCreated ?? 0),
      unitsReused: Number(rec.unitsReused ?? 0),
      activitiesCreated: Number(rec.activitiesCreated ?? 0),
      questionsCreated: Number(rec.questionsCreated ?? 0),
    },
  };
}

export async function listRecentImportJobs(
  adminClient: ContentAdminClient,
  actorId: string,
): Promise<RecentImportJobItem[]> {
  const { data } = await adminClient
    .from('import_jobs')
    .select('id, source, status, summary, created_at')
    .eq('created_by', actorId)
    .order('created_at', { ascending: false })
    .limit(10);

  return (data ?? []).map((row) => ({
    id: row.id,
    source: row.source,
    status: row.status,
    summary:
      row.summary && typeof row.summary === 'object' && !Array.isArray(row.summary)
        ? (row.summary as Record<string, number>)
        : {},
    createdAt: row.created_at,
  }));
}
