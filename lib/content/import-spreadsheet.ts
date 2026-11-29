import { parseTextToContentDocument } from '@/lib/content/nala-md';
import {
  CONTENT_SCHEMA_VERSION,
  safeVideoUrlSchema,
  type ContentDocument,
  type InlineNode,
} from '@/lib/content/schema';
import { containsRawHtmlOrScript } from '@/lib/math/latex';

export type ImportSheetRow = { rowNumber: number; data: Record<string, string> };

export interface ImportBlockReport {
  index: number;
  scope: 'unit' | 'activity' | 'question' | 'document';
  label: string;
  status: 'ready' | 'warning' | 'error';
  messages: string[];
  hints: string[];
}

export interface ImportIssueItem {
  scope: 'unit' | 'activity' | 'question' | 'document';
  rowOrBlock: number;
  severity: 'error' | 'warning';
  message: string;
  hint?: string;
}

export interface NormalizedImportUnit {
  code: string;
  grade: 10 | 11 | 12;
  track: 'REG' | 'LANJUT' | 'TKA' | 'UTBK';
  title: string;
  summary: string;
  learning_objectives: string[];
  est_minutes: number;
  is_public: boolean;
  year_label: number | null;
}

export interface NormalizedImportActivity {
  unit_code: string;
  kind: 'MAT' | 'EX' | 'REF' | 'VID';
  title: string;
  subunit_code: string | null;
  est_minutes: number;
  content_json: ContentDocument | null;
  video_url: string | null;
  widget_key: string | null;
}

export interface NormalizedImportQuestion {
  unit_code: string;
  level: 'FND' | 'APP' | 'ADV' | 'MST';
  type: 'mcq' | 'mcq_complex' | 'short_answer' | 'essay';
  stem_json: ContentDocument;
  max_points: number;
  partial_credit: boolean;
  shuffle_options: boolean;
  tags: string[];
  options: Array<{ content_json: { children: InlineNode[] }; is_correct: boolean }>;
  answer_spec: {
    fields: Array<{
      label: string;
      answer_type: 'number' | 'text' | 'expression';
      accepted: string[];
      numeric_format: 'any' | 'integer';
      tolerance: number;
    }>;
  } | null;
  explanation_json: ContentDocument | null;
  hint_json: ContentDocument | null;
  rubric_json: { levels: Array<{ score: 1 | 2 | 3; criteria: string }> } | null;
}

export interface NormalizedImportPayload {
  units: NormalizedImportUnit[];
  activities: NormalizedImportActivity[];
  questions: NormalizedImportQuestion[];
}

export interface SpreadsheetParseResult {
  ok: boolean;
  payload: NormalizedImportPayload;
  issues: ImportIssueItem[];
  blockReports: ImportBlockReport[];
}

const VALID_LEVELS = new Set(['FND', 'APP', 'ADV', 'MST']);
const VALID_TRACKS = new Set(['REG', 'LANJUT', 'TKA', 'UTBK']);
const VALID_ACT_KINDS = new Set(['MAT', 'EX', 'REF', 'VID']);

const UNIT_HEADER_ALIASES: Record<string, string> = {
  code: 'code',
  kode: 'code',
  kode_bab: 'code',
  kode_unit: 'code',
  unit_code: 'unit_code',
  grade: 'grade',
  kelas: 'grade',
  track: 'track',
  jalur: 'track',
  title: 'title',
  judul: 'title',
  judul_bab: 'title',
  judul_unit: 'title',
  summary: 'summary',
  ringkasan: 'summary',
  learning_objectives: 'learning_objectives',
  tujuan_pembelajaran: 'learning_objectives',
  tujuan: 'learning_objectives',
  est_minutes: 'est_minutes',
  estimasi_menit: 'est_minutes',
  estimasi_waktu: 'est_minutes',
  menit: 'est_minutes',
  is_public: 'is_public',
  terbuka_publik: 'is_public',
  publik: 'is_public',
  akses_publik: 'is_public',
  year_label: 'year_label',
  tahun: 'year_label',
  label_tahun: 'year_label',
};

const ACTIVITY_HEADER_ALIASES: Record<string, string> = {
  unit_code: 'unit_code',
  kode_bab: 'unit_code',
  kode_unit: 'unit_code',
  kode: 'unit_code',
  kind: 'kind',
  jenis: 'kind',
  jenis_aktivitas: 'kind',
  title: 'title',
  judul: 'title',
  judul_aktivitas: 'title',
  subunit_code: 'subunit_code',
  kode_subtopik: 'subunit_code',
  kode_subbab: 'subunit_code',
  subbab: 'subunit_code',
  est_minutes: 'est_minutes',
  estimasi_menit: 'est_minutes',
  estimasi_waktu: 'est_minutes',
  menit: 'est_minutes',
  content_md: 'content_md',
  content: 'content',
  isi_materi: 'content_md',
  isi_konten: 'content_md',
  konten: 'content_md',
  materi: 'content_md',
  video_url: 'video_url',
  url_video: 'video_url',
  tautan_video: 'video_url',
  link_video: 'video_url',
};

const QUESTION_HEADER_ALIASES: Record<string, string> = {
  unit_code: 'unit_code',
  kode_bab: 'unit_code',
  kode_unit: 'unit_code',
  kode: 'unit_code',
  level: 'level',
  level_1_4: 'level',
  tingkat: 'level',
  tingkat_level: 'level',
  type: 'type',
  tipe: 'type',
  tipe_soal: 'type',
  jenis_soal: 'type',
  stem: 'stem',
  pertanyaan: 'stem',
  soal: 'stem',
  teks_soal: 'stem',
  opt_a: 'opt_a',
  opsi_a: 'opt_a',
  pilihan_a: 'opt_a',
  opt_b: 'opt_b',
  opsi_b: 'opt_b',
  pilihan_b: 'opt_b',
  opt_c: 'opt_c',
  opsi_c: 'opt_c',
  pilihan_c: 'opt_c',
  opt_d: 'opt_d',
  opsi_d: 'opt_d',
  pilihan_d: 'opt_d',
  opt_e: 'opt_e',
  opsi_e: 'opt_e',
  pilihan_e: 'opt_e',
  opt_f: 'opt_f',
  opsi_f: 'opt_f',
  pilihan_f: 'opt_f',
  correct: 'correct',
  kunci: 'correct',
  kunci_jawaban: 'correct',
  jawaban_benar: 'correct',
  fields: 'fields',
  jawaban_isian: 'fields',
  kotak_isian: 'fields',
  kunci_isian: 'fields',
  explanation: 'explanation',
  pembahasan: 'explanation',
  penjelasan: 'explanation',
  tags: 'tags',
  tag: 'tags',
  tag_topik: 'tags',
  topik: 'tags',
  partial_credit: 'partial_credit',
  nilai_sebagian: 'partial_credit',
  skor_parsial: 'partial_credit',
  shuffle_options: 'shuffle_options',
  acak_opsi: 'shuffle_options',
  max_points: 'max_points',
  poin_maks: 'max_points',
  poin: 'max_points',
  rubric_1: 'rubric_1',
  rubrik_1: 'rubric_1',
  rubric_2: 'rubric_2',
  rubrik_2: 'rubric_2',
  rubric_3: 'rubric_3',
  rubrik_3: 'rubric_3',
  hint: 'hint',
  petunjuk: 'hint',
};

function normalizeHeaderKey(rawKey: string): string {
  return rawKey
    .trim()
    .toLowerCase()
    .replace(/[()/-]+/g, ' ')
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function normalizeRowData(
  raw: Record<string, string>,
  aliases: Record<string, string>,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    const cleanKey = normalizeHeaderKey(k);
    const canonical = aliases[cleanKey] ?? cleanKey;
    if (out[canonical] === undefined || (!out[canonical] && v)) {
      out[canonical] = v;
    }
    if (out[cleanKey] === undefined) {
      out[cleanKey] = v;
    }
  }
  return out;
}

const QUESTION_TYPE_ALIAS: Record<string, 'mcq' | 'mcq_complex' | 'short_answer' | 'essay'> = {
  mcq: 'mcq',
  pg: 'mcq',
  pilihan_ganda: 'mcq',
  mcq_complex: 'mcq_complex',
  pg_kompleks: 'mcq_complex',
  pilihan_ganda_kompleks: 'mcq_complex',
  short_answer: 'short_answer',
  isian: 'short_answer',
  isian_singkat: 'short_answer',
  essay: 'essay',
  uraian: 'essay',
};

function parseLevelValue(raw: string): 'FND' | 'APP' | 'ADV' | 'MST' | null {
  const norm = raw.trim().toUpperCase().replace(/\s+/g, ' ');
  if (VALID_LEVELS.has(norm)) {
    return norm as 'FND' | 'APP' | 'ADV' | 'MST';
  }
  if (
    norm === '1' ||
    norm === 'LV 1' ||
    norm === 'LV. 1' ||
    norm === 'LEVEL 1' ||
    norm === 'DASAR' ||
    norm.startsWith('LEVEL 1')
  ) {
    return 'FND';
  }
  if (
    norm === '2' ||
    norm === 'LV 2' ||
    norm === 'LV. 2' ||
    norm === 'LEVEL 2' ||
    norm === 'PENERAPAN' ||
    norm.startsWith('LEVEL 2')
  ) {
    return 'APP';
  }
  if (
    norm === '3' ||
    norm === 'LV 3' ||
    norm === 'LV. 3' ||
    norm === 'LEVEL 3' ||
    norm === 'LANJUTAN' ||
    norm.startsWith('LEVEL 3')
  ) {
    return 'ADV';
  }
  if (
    norm === '4' ||
    norm === 'LV 4' ||
    norm === 'LV. 4' ||
    norm === 'LEVEL 4' ||
    norm === 'MAHIR' ||
    norm.startsWith('LEVEL 4')
  ) {
    return 'MST';
  }
  return null;
}

function parseActivityKindValue(raw: string): string {
  const norm = raw.trim().toUpperCase();
  if (VALID_ACT_KINDS.has(norm)) return norm;
  if (norm === 'MATERI') return 'MAT';
  if (norm === 'CONTOH' || norm === 'CONTOH TERBIMBING') return 'EX';
  if (norm === 'REFLEKSI') return 'REF';
  if (norm === 'VIDEO' || norm === 'TAUTAN VIDEO') return 'VID';
  return norm;
}

const FIELD_TYPE_ALIAS: Record<string, 'number' | 'text' | 'expression'> = {
  number: 'number',
  angka: 'number',
  text: 'text',
  teks: 'text',
  expression: 'expression',
  ekspresi: 'expression',
};

function parseGradeValue(raw: string): 10 | 11 | 12 | null {
  const norm = raw.trim().toUpperCase();
  if (norm === '10' || norm === 'X') return 10;
  if (norm === '11' || norm === 'XI') return 11;
  if (norm === '12' || norm === 'XII') return 12;
  return null;
}

function parseBoolValue(raw: string, fallback: boolean): boolean {
  const norm = raw.trim().toLowerCase();
  if (!norm) return fallback;
  if (['true', '1', 'ya', 'yes', 'aktif'].includes(norm)) return true;
  if (['false', '0', 'tidak', 'no', 'nonaktif'].includes(norm)) return false;
  return fallback;
}

function extractInlineChildren(doc: ContentDocument): InlineNode[] {
  const first = doc.blocks[0];
  if (first && first.type === 'paragraph') {
    return first.children;
  }
  return [{ type: 'text', text: '' }];
}

function parseFieldsSpecCell(
  raw: string,
  rowNumber: number,
  issues: ImportIssueItem[],
  msgs: string[],
  hints: string[],
) {
  const parts = raw
    .split(';')
    .map((p) => p.trim())
    .filter(Boolean);
  const fields: NonNullable<NormalizedImportQuestion['answer_spec']>['fields'] = [];

  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) {
      const msg = `Format kolom "fields" pada baris ${rowNumber} belum sesuai ("${part}").`;
      const hint = 'Gunakan format: x=2; y=1/2||0,5 (atau tambahkan :ekspresi / :teks / :bulat).';
      issues.push({
        scope: 'question',
        rowOrBlock: rowNumber,
        severity: 'error',
        message: msg,
        hint,
      });
      msgs.push(msg);
      hints.push(hint);
      continue;
    }

    const label = part.slice(0, eqIdx).trim();
    let rhs = part.slice(eqIdx + 1).trim();
    let answerType: 'number' | 'text' | 'expression' = 'number';
    let numericFormat: 'any' | 'integer' = 'any';

    const typeMatch = rhs.match(/:(number|angka|text|teks|expression|ekspresi|integer|bulat)$/i);
    if (typeMatch) {
      const word = typeMatch[1]!.toLowerCase();
      if (word === 'integer' || word === 'bulat') {
        answerType = 'number';
        numericFormat = 'integer';
      } else {
        answerType = FIELD_TYPE_ALIAS[word] ?? 'number';
      }
      rhs = rhs.slice(0, typeMatch.index).trim();
    }

    const accepted = rhs
      .split('||')
      .map((a) => a.trim())
      .filter(Boolean);

    if (!label || accepted.length === 0) {
      const msg = `Kotak isian "${part}" pada baris ${rowNumber} belum memiliki label atau jawaban.`;
      issues.push({ scope: 'question', rowOrBlock: rowNumber, severity: 'error', message: msg });
      msgs.push(msg);
      continue;
    }

    if (containsRawHtmlOrScript(label) || accepted.some(containsRawHtmlOrScript)) {
      const msg = `Kotak isian pada baris ${rowNumber} tidak boleh mengandung tag HTML atau skrip.`;
      issues.push({ scope: 'question', rowOrBlock: rowNumber, severity: 'error', message: msg });
      msgs.push(msg);
      continue;
    }

    fields.push({
      label,
      answer_type: answerType,
      accepted,
      numeric_format: numericFormat,
      tolerance: 0,
    });
  }

  return fields;
}

/**
 * Memvalidasi dan menormalkan baris spreadsheet (`units`, `activities`, `questions`)
 * menjadi struktur impor terpadu tanpa menulis ke database.
 */
export function parseSpreadsheetTables(input: {
  unitsRows?: ImportSheetRow[];
  activitiesRows?: ImportSheetRow[];
  questionsRows?: ImportSheetRow[];
}): SpreadsheetParseResult {
  const unitsRows = input.unitsRows ?? [];
  const activitiesRows = input.activitiesRows ?? [];
  const questionsRows = input.questionsRows ?? [];

  const issues: ImportIssueItem[] = [];
  const blockReports: ImportBlockReport[] = [];
  const units: NormalizedImportUnit[] = [];
  const activities: NormalizedImportActivity[] = [];
  const questions: NormalizedImportQuestion[] = [];

  if (unitsRows.length === 0 && activitiesRows.length === 0 && questionsRows.length === 0) {
    const msg = 'Berkas tidak memuat baris data pada sheet units, activities, maupun questions.';
    const hint = 'Gunakan templat XLSX/CSV Nalamatika dengan minimal 1 baris data.';
    issues.push({ scope: 'document', rowOrBlock: 1, severity: 'error', message: msg, hint });
    blockReports.push({
      index: 1,
      scope: 'document',
      label: 'Berkas kosong',
      status: 'error',
      messages: [msg],
      hints: [hint],
    });
    return { ok: false, payload: { units, activities, questions }, issues, blockReports };
  }

  let reportSeq = 1;

  // 1. Parse units / Bab sheet
  for (const rawRow of unitsRows) {
    const row = {
      rowNumber: rawRow.rowNumber,
      data: normalizeRowData(rawRow.data, UNIT_HEADER_ALIASES),
    };
    const msgs: string[] = [];
    const hints: string[] = [];
    let hasErr = false;

    const code = (row.data.code ?? row.data.unit_code ?? '').trim().toUpperCase();
    if (!/^[A-Z0-9-]{2,24}$/.test(code)) {
      hasErr = true;
      const msg = `Sheet Bab baris ${row.rowNumber}: kode bab "${code}" tidak valid.`;
      const hint = 'Gunakan 2–24 huruf kapital, angka, atau tanda hubung (mis. X-02).';
      issues.push({
        scope: 'unit',
        rowOrBlock: row.rowNumber,
        severity: 'error',
        message: msg,
        hint,
      });
      msgs.push(msg);
      hints.push(hint);
    }

    const grade = parseGradeValue(row.data.grade ?? '10');
    if (!grade) {
      hasErr = true;
      const msg = `Sheet Bab baris ${row.rowNumber}: nilai kelas/grade "${row.data.grade ?? ''}" tidak valid (gunakan 10/11/12 atau X/XI/XII).`;
      issues.push({ scope: 'unit', rowOrBlock: row.rowNumber, severity: 'error', message: msg });
      msgs.push(msg);
    }

    const trackRaw = (row.data.track ?? 'REG').trim().toUpperCase();
    const track = (VALID_TRACKS.has(trackRaw) ? trackRaw : 'REG') as NormalizedImportUnit['track'];

    const title = (row.data.title ?? '').trim();
    if (!title || title.length > 140 || containsRawHtmlOrScript(title)) {
      hasErr = true;
      const msg = `Sheet Bab baris ${row.rowNumber}: judul bab wajib diisi (maks 140 karakter, bebas HTML).`;
      issues.push({ scope: 'unit', rowOrBlock: row.rowNumber, severity: 'error', message: msg });
      msgs.push(msg);
    }

    const summary = (row.data.summary ?? '').trim();
    if (summary.length > 400 || containsRawHtmlOrScript(summary)) {
      hasErr = true;
      const msg = `Sheet Bab baris ${row.rowNumber}: ringkasan terlalu panjang atau mengandung HTML.`;
      issues.push({ scope: 'unit', rowOrBlock: row.rowNumber, severity: 'error', message: msg });
      msgs.push(msg);
    }

    const objectives = (row.data.learning_objectives ?? '')
      .split(/;|\n/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !containsRawHtmlOrScript(s));

    const estMinutesRaw = Number(row.data.est_minutes || '30');
    const estMinutes =
      Number.isFinite(estMinutesRaw) && estMinutesRaw >= 5 && estMinutesRaw <= 600
        ? Math.round(estMinutesRaw)
        : 30;
    const isPublic = parseBoolValue(row.data.is_public ?? 'true', true);
    const yearRaw = row.data.year_label ? Number(row.data.year_label) : NaN;
    const yearLabel =
      Number.isInteger(yearRaw) && yearRaw >= 2020 && yearRaw <= 2100 ? yearRaw : null;

    if (!hasErr && grade) {
      units.push({
        code,
        grade,
        track,
        title,
        summary,
        learning_objectives: objectives,
        est_minutes: estMinutes,
        is_public: isPublic,
        year_label: yearLabel,
      });
    }

    blockReports.push({
      index: reportSeq++,
      scope: 'unit',
      label: `Bab baris ${row.rowNumber} · ${code || 'tanpa kode'}`,
      status: hasErr ? 'error' : 'ready',
      messages: msgs.length > 0 ? msgs : ['Siap disimpan sebagai bab berstatus Konsep.'],
      hints,
    });
  }

  // 2. Parse activities / Aktivitas sheet
  for (const rawRow of activitiesRows) {
    const row = {
      rowNumber: rawRow.rowNumber,
      data: normalizeRowData(rawRow.data, ACTIVITY_HEADER_ALIASES),
    };
    const msgs: string[] = [];
    const hints: string[] = [];
    let hasErr = false;

    const unitCode = (row.data.unit_code ?? '').trim().toUpperCase();
    if (!/^[A-Z0-9-]{2,24}$/.test(unitCode)) {
      hasErr = true;
      const msg = `Sheet Aktivitas baris ${row.rowNumber}: kode bab "${unitCode}" tidak valid.`;
      issues.push({
        scope: 'activity',
        rowOrBlock: row.rowNumber,
        severity: 'error',
        message: msg,
      });
      msgs.push(msg);
    }

    const kindRaw = parseActivityKindValue(row.data.kind ?? 'MAT');
    if (!VALID_ACT_KINDS.has(kindRaw)) {
      hasErr = true;
      const msg = `Sheet Aktivitas baris ${row.rowNumber}: jenis "${kindRaw}" harus MAT (Materi), EX (Contoh), REF (Refleksi), atau VID (Video).`;
      issues.push({
        scope: 'activity',
        rowOrBlock: row.rowNumber,
        severity: 'error',
        message: msg,
      });
      msgs.push(msg);
    }

    const title = (row.data.title ?? '').trim();
    if (!title || title.length > 160 || containsRawHtmlOrScript(title)) {
      hasErr = true;
      const msg = `Sheet Aktivitas baris ${row.rowNumber}: judul aktivitas wajib diisi (maks 160 karakter, bebas HTML).`;
      issues.push({
        scope: 'activity',
        rowOrBlock: row.rowNumber,
        severity: 'error',
        message: msg,
      });
      msgs.push(msg);
    }

    let contentDoc: ContentDocument | null = null;
    let videoUrl: string | null = null;

    if (kindRaw === 'VID') {
      const rawUrl = (row.data.video_url ?? '').trim();
      const urlCheck = safeVideoUrlSchema.safeParse(rawUrl);
      if (!urlCheck.success) {
        hasErr = true;
        const msg = `Sheet Aktivitas baris ${row.rowNumber}: URL video harus HTTPS yang valid.`;
        issues.push({
          scope: 'activity',
          rowOrBlock: row.rowNumber,
          severity: 'error',
          message: msg,
        });
        msgs.push(msg);
      } else {
        videoUrl = urlCheck.data;
      }
    } else {
      const bodyRaw = (row.data.content_md ?? row.data.content ?? '').trim();
      if (!bodyRaw) {
        hasErr = true;
        const msg = `Sheet Aktivitas baris ${row.rowNumber}: kolom Isi Materi masih kosong.`;
        issues.push({
          scope: 'activity',
          rowOrBlock: row.rowNumber,
          severity: 'error',
          message: msg,
        });
        msgs.push(msg);
      } else {
        const parsedBody = parseTextToContentDocument(bodyRaw, row.rowNumber, row.rowNumber);
        for (const iss of parsedBody.issues) {
          if (iss.severity === 'error') hasErr = true;
          issues.push({
            scope: 'activity',
            rowOrBlock: row.rowNumber,
            severity: iss.severity,
            message: `Sheet Aktivitas baris ${row.rowNumber}: ${iss.message}`,
            hint: iss.hint,
          });
          msgs.push(iss.message);
          if (iss.hint) hints.push(iss.hint);
        }
        contentDoc = parsedBody.document;
      }
    }

    const estMinutesRaw = Number(row.data.est_minutes || '10');
    const estMinutes =
      Number.isFinite(estMinutesRaw) && estMinutesRaw >= 1 && estMinutesRaw <= 240
        ? Math.round(estMinutesRaw)
        : 10;

    if (!hasErr) {
      activities.push({
        unit_code: unitCode,
        kind: kindRaw as NormalizedImportActivity['kind'],
        title,
        subunit_code: row.data.subunit_code?.trim() || null,
        est_minutes: estMinutes,
        content_json: contentDoc,
        video_url: videoUrl,
        widget_key: null,
      });
    }

    blockReports.push({
      index: reportSeq++,
      scope: 'activity',
      label: `Aktivitas baris ${row.rowNumber} · ${unitCode || '?'} (${kindRaw})`,
      status: hasErr ? 'error' : 'ready',
      messages: msgs.length > 0 ? msgs : ['Siap disimpan sebagai aktivitas berstatus Konsep.'],
      hints,
    });
  }

  // 3. Parse questions / Soal sheet
  for (const rawRow of questionsRows) {
    const row = {
      rowNumber: rawRow.rowNumber,
      data: normalizeRowData(rawRow.data, QUESTION_HEADER_ALIASES),
    };
    const msgs: string[] = [];
    const hints: string[] = [];
    let hasErr = false;
    let hasWarn = false;

    const unitCode = (row.data.unit_code ?? '').trim().toUpperCase();
    if (!/^[A-Z0-9-]{2,24}$/.test(unitCode)) {
      hasErr = true;
      const msg = `Baris ${row.rowNumber}: kode bab "${unitCode}" tidak valid.`;
      const hint = 'Isi Kode Bab dengan 2–24 huruf kapital/angka/tanda hubung, mis. X-02.';
      issues.push({
        scope: 'question',
        rowOrBlock: row.rowNumber,
        severity: 'error',
        message: msg,
        hint,
      });
      msgs.push(msg);
      hints.push(hint);
    }

    const parsedLevel = parseLevelValue(row.data.level ?? '');
    const levelRaw = parsedLevel ?? '';
    if (!parsedLevel) {
      hasErr = true;
      const msg = `Baris ${row.rowNumber}: level "${row.data.level ?? ''}" tidak valid.`;
      const hint = 'Gunakan angka 1–4 atau nama Level (Dasar, Penerapan, Lanjutan, Mahir).';
      issues.push({
        scope: 'question',
        rowOrBlock: row.rowNumber,
        severity: 'error',
        message: msg,
        hint,
      });
      msgs.push(msg);
      hints.push(hint);
    }

    const typeWord = (row.data.type ?? '')
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, '_');
    const qType = QUESTION_TYPE_ALIAS[typeWord];
    if (!qType) {
      hasErr = true;
      const msg = `Baris ${row.rowNumber}: tipe soal "${row.data.type ?? ''}" tidak dikenali.`;
      const hint = 'Gunakan pilihan_ganda, pg_kompleks, isian_singkat, atau uraian.';
      issues.push({
        scope: 'question',
        rowOrBlock: row.rowNumber,
        severity: 'error',
        message: msg,
        hint,
      });
      msgs.push(msg);
      hints.push(hint);
    }

    const rawStem = (row.data.stem ?? '').trim();
    let stemDoc: ContentDocument = { version: CONTENT_SCHEMA_VERSION, blocks: [] };
    if (!rawStem) {
      hasErr = true;
      const msg = `Baris ${row.rowNumber}: teks pertanyaan (stem) masih kosong.`;
      issues.push({
        scope: 'question',
        rowOrBlock: row.rowNumber,
        severity: 'error',
        message: msg,
      });
      msgs.push(msg);
    } else if (rawStem.length > 8000) {
      hasErr = true;
      const msg = `Baris ${row.rowNumber}: pertanyaan terlalu panjang (maks 8.000 karakter).`;
      issues.push({
        scope: 'question',
        rowOrBlock: row.rowNumber,
        severity: 'error',
        message: msg,
      });
      msgs.push(msg);
    } else {
      const parsedStem = parseTextToContentDocument(rawStem, row.rowNumber, row.rowNumber);
      for (const iss of parsedStem.issues) {
        if (iss.severity === 'error') hasErr = true;
        else hasWarn = true;
        issues.push({
          scope: 'question',
          rowOrBlock: row.rowNumber,
          severity: iss.severity,
          message: `Baris ${row.rowNumber} (pertanyaan): ${iss.message}`,
          hint: iss.hint,
        });
        msgs.push(iss.message);
        if (iss.hint) hints.push(iss.hint);
      }
      stemDoc = parsedStem.document;
    }

    // Options for mcq / mcq_complex
    const options: NormalizedImportQuestion['options'] = [];
    if (qType === 'mcq' || qType === 'mcq_complex') {
      const letters = ['a', 'b', 'c', 'd', 'e', 'f'] as const;
      const populatedByLetter = new Map<string, number>();

      for (const letter of letters) {
        const rawOpt = (row.data[`opt_${letter}`] ?? '').trim();
        if (!rawOpt) continue;
        const parsedOpt = parseTextToContentDocument(rawOpt, row.rowNumber, row.rowNumber);
        for (const iss of parsedOpt.issues) {
          if (iss.severity === 'error') hasErr = true;
          issues.push({
            scope: 'question',
            rowOrBlock: row.rowNumber,
            severity: iss.severity,
            message: `Baris ${row.rowNumber} (opsi ${letter.toUpperCase()}): ${iss.message}`,
            hint: iss.hint,
          });
          msgs.push(`Opsi ${letter.toUpperCase()}: ${iss.message}`);
        }
        populatedByLetter.set(letter.toUpperCase(), options.length);
        options.push({
          content_json: { children: extractInlineChildren(parsedOpt.document) },
          is_correct: false,
        });
      }

      if (options.length < 2) {
        hasErr = true;
        const msg = `Baris ${row.rowNumber}: soal pilihan ganda wajib mengisi minimal 2 kolom opsi (opt_a, opt_b, ...).`;
        issues.push({
          scope: 'question',
          rowOrBlock: row.rowNumber,
          severity: 'error',
          message: msg,
        });
        msgs.push(msg);
      }

      const rawCorrect = (row.data.correct ?? '').trim().toUpperCase();
      const correctLetters = rawCorrect
        .split(/[,;\s]+/)
        .map((c) => c.trim())
        .filter(Boolean);

      for (const letter of correctLetters) {
        const targetIdx = populatedByLetter.get(letter);
        if (targetIdx === undefined) {
          hasErr = true;
          const msg = `Baris ${row.rowNumber}: kunci "${letter}" tidak cocok karena opsi ${letter} kosong atau tidak dikenal.`;
          const hint = 'Pastikan huruf di kolom correct merujuk ke opt_a..opt_f yang terisi.';
          issues.push({
            scope: 'question',
            rowOrBlock: row.rowNumber,
            severity: 'error',
            message: msg,
            hint,
          });
          msgs.push(msg);
          hints.push(hint);
        } else {
          options[targetIdx]!.is_correct = true;
        }
      }

      const markedCount = options.filter((o) => o.is_correct).length;
      if (qType === 'mcq' && markedCount !== 1) {
        hasErr = true;
        const msg = `Baris ${row.rowNumber}: pilihan ganda harus memiliki tepat 1 kunci benar, ditemukan ${markedCount}.`;
        issues.push({
          scope: 'question',
          rowOrBlock: row.rowNumber,
          severity: 'error',
          message: msg,
        });
        msgs.push(msg);
      }
      if (qType === 'mcq_complex' && markedCount < 1) {
        hasErr = true;
        const msg = `Baris ${row.rowNumber}: pilihan ganda kompleks minimal memiliki 1 kunci benar (mis. "A,C").`;
        issues.push({
          scope: 'question',
          rowOrBlock: row.rowNumber,
          severity: 'error',
          message: msg,
        });
        msgs.push(msg);
      }
    }

    // Fields for short_answer
    let answerSpec: NormalizedImportQuestion['answer_spec'] = null;
    if (qType === 'short_answer') {
      const rawFields = (row.data.fields ?? '').trim();
      if (!rawFields) {
        hasErr = true;
        const msg = `Baris ${row.rowNumber}: soal isian wajib mengisi kolom "fields" (mis. x=2; y=1/2||0,5).`;
        issues.push({
          scope: 'question',
          rowOrBlock: row.rowNumber,
          severity: 'error',
          message: msg,
        });
        msgs.push(msg);
      } else {
        const parsedFields = parseFieldsSpecCell(rawFields, row.rowNumber, issues, msgs, hints);
        if (parsedFields.length === 0) {
          hasErr = true;
        } else {
          answerSpec = { fields: parsedFields };
        }
      }
    }

    // Rubric for essay
    let rubricJson: NormalizedImportQuestion['rubric_json'] = null;
    if (qType === 'essay') {
      const r1 = (row.data.rubric_1 ?? '').trim();
      const r2 = (row.data.rubric_2 ?? '').trim();
      const r3 = (row.data.rubric_3 ?? '').trim();
      if (!r1 || !r2 || !r3) {
        hasErr = true;
        const msg = `Baris ${row.rowNumber}: soal uraian wajib mengisi kolom rubric_1, rubric_2, dan rubric_3.`;
        issues.push({
          scope: 'question',
          rowOrBlock: row.rowNumber,
          severity: 'error',
          message: msg,
        });
        msgs.push(msg);
      } else if (
        containsRawHtmlOrScript(r1) ||
        containsRawHtmlOrScript(r2) ||
        containsRawHtmlOrScript(r3)
      ) {
        hasErr = true;
        const msg = `Baris ${row.rowNumber}: teks rubrik tidak boleh mengandung HTML atau skrip.`;
        issues.push({
          scope: 'question',
          rowOrBlock: row.rowNumber,
          severity: 'error',
          message: msg,
        });
        msgs.push(msg);
      } else {
        rubricJson = {
          levels: [
            { score: 1, criteria: r1 },
            { score: 2, criteria: r2 },
            { score: 3, criteria: r3 },
          ],
        };
      }
    }

    // Explanation (mandatory for non-essay)
    const rawExplanation = (row.data.explanation ?? '').trim();
    let explanationDoc: ContentDocument | null = null;
    if (rawExplanation) {
      const parsedExp = parseTextToContentDocument(rawExplanation, row.rowNumber, row.rowNumber);
      for (const iss of parsedExp.issues) {
        if (iss.severity === 'error') hasErr = true;
        issues.push({
          scope: 'question',
          rowOrBlock: row.rowNumber,
          severity: iss.severity,
          message: `Baris ${row.rowNumber} (pembahasan): ${iss.message}`,
          hint: iss.hint,
        });
        msgs.push(iss.message);
      }
      explanationDoc = parsedExp.document;
    } else if (qType && qType !== 'essay') {
      hasErr = true;
      const msg = `Baris ${row.rowNumber}: soal non-uraian wajib mengisi kolom "Pembahasan" (explanation).`;
      issues.push({
        scope: 'question',
        rowOrBlock: row.rowNumber,
        severity: 'error',
        message: msg,
      });
      msgs.push(msg);
    }

    const rawHint = (row.data.hint ?? '').trim();
    let hintDoc: ContentDocument | null = null;
    if (rawHint) {
      const parsedHint = parseTextToContentDocument(rawHint, row.rowNumber, row.rowNumber);
      if (!parsedHint.issues.some((i) => i.severity === 'error')) {
        hintDoc = parsedHint.document;
      }
    }

    const tags = (row.data.tags ?? '')
      .split(',')
      .map((t) =>
        t
          .trim()
          .toLowerCase()
          .replace(/\s+/g, '-')
          .replace(/[^a-z0-9-]/g, ''),
      )
      .filter(Boolean)
      .slice(0, 10);

    if (tags.length === 0) {
      hasWarn = true;
      const warn = 'Soal belum memiliki tag topik (disarankan 1–3 tag).';
      issues.push({
        scope: 'question',
        rowOrBlock: row.rowNumber,
        severity: 'warning',
        message: `Baris ${row.rowNumber}: ${warn}`,
      });
      msgs.push(warn);
    }

    const maxPointsRaw = Number(row.data.max_points || (qType === 'essay' ? '3' : '1'));
    const maxPoints = Number.isFinite(maxPointsRaw) && maxPointsRaw >= 0 ? maxPointsRaw : 1;
    const partialCredit = parseBoolValue(row.data.partial_credit ?? 'false', false);
    const shuffleOptions = parseBoolValue(row.data.shuffle_options ?? 'true', true);

    if (!hasErr && VALID_LEVELS.has(levelRaw) && qType) {
      questions.push({
        unit_code: unitCode,
        level: levelRaw as NormalizedImportQuestion['level'],
        type: qType,
        stem_json: stemDoc,
        max_points: maxPoints,
        partial_credit: partialCredit,
        shuffle_options: shuffleOptions,
        tags,
        options,
        answer_spec: answerSpec,
        explanation_json: explanationDoc,
        hint_json: hintDoc,
        rubric_json: rubricJson,
      });
    }

    blockReports.push({
      index: reportSeq++,
      scope: 'question',
      label: `Soal baris ${row.rowNumber} · ${unitCode || '?'} (${levelRaw || '?'})`,
      status: hasErr ? 'error' : hasWarn ? 'warning' : 'ready',
      messages: msgs.length > 0 ? msgs : ['Siap disimpan sebagai soal berstatus Konsep.'],
      hints,
    });
  }

  return {
    ok: !issues.some((i) => i.severity === 'error'),
    payload: { units, activities, questions },
    issues,
    blockReports,
  };
}
