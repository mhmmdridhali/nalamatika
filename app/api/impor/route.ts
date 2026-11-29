import 'server-only';

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { APP_COPY } from '@/lib/config/copy';
import { serializeCsv } from '@/lib/content/csv-codec';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { getCurrentUserContext } from '@/lib/server/auth';
import {
  commitContentImport,
  MAX_IMPORT_FILE_BYTES,
  validateContentImport,
  type ImportSourceKind,
} from '@/lib/server/import-service';
import { writeXlsxWorkbook } from '@/lib/server/xlsx-codec';

export const runtime = 'nodejs';

const jsonBodySchema = z.object({
  action: z.enum(['validate', 'commit']),
  source: z.literal('text'),
  text: z.string(),
});

const TEMPLATE_BAB_HEADERS = [
  'Kode Bab',
  'Kelas',
  'Jalur',
  'Judul Bab',
  'Ringkasan',
  'Tujuan Pembelajaran',
  'Estimasi Menit',
  'Terbuka Publik',
  'Tahun',
];

const TEMPLATE_AKTIVITAS_HEADERS = [
  'Kode Bab',
  'Jenis',
  'Judul Aktivitas',
  'Subbab',
  'Estimasi Menit',
  'Isi Materi',
  'URL Video',
];

const TEMPLATE_SOAL_HEADERS = [
  'Kode Bab',
  'Level (1-4)',
  'Tipe Soal',
  'Pertanyaan',
  'Opsi A',
  'Opsi B',
  'Opsi C',
  'Opsi D',
  'Opsi E',
  'Opsi F',
  'Kunci',
  'Jawaban Isian',
  'Pembahasan',
  'Tag Topik',
  'Nilai Sebagian',
  'Acak Opsi',
  'Poin Maks',
  'Rubrik 1',
  'Rubrik 2',
  'Rubrik 3',
  'Petunjuk',
];

const TEMPLATE_CSV_HEADERS = [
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

/**
 * Mengunduh templat kosong/contoh impor XLSX (berbahasa Indonesia) atau CSV agar guru mudah menyusun tabel.
 */
export async function GET(request: Request) {
  const profile = await getCurrentUserContext();
  if (!profile) {
    return NextResponse.json({ error: APP_COPY.errors.unauthenticated }, { status: 401 });
  }
  if (!profile.isActive || (profile.role !== 'teacher' && profile.role !== 'superadmin')) {
    return NextResponse.json({ error: APP_COPY.errors.forbidden }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const templateFormat = searchParams.get('template') === 'csv' ? 'csv' : 'xlsx';
  const rawUnitCode = searchParams.get('unitCode')?.trim().toUpperCase() || '';
  const unitCode = /^[A-Z0-9-]{2,24}$/.test(rawUnitCode) ? rawUnitCode : 'X-02';
  const unitTitle = searchParams.get('unitTitle')?.trim().slice(0, 120) || 'Logaritma';
  const rawGrade = Number(searchParams.get('grade'));
  const unitGrade = rawGrade === 10 || rawGrade === 11 || rawGrade === 12 ? rawGrade : 10;

  if (templateFormat === 'csv') {
    const csvSampleRows = [
      [
        unitCode,
        'FND',
        'mcq',
        'Nilai dari ${}^{2}\\log(8)$ adalah ...',
        '2',
        '3',
        '4',
        '6',
        '',
        '',
        'B',
        '',
        'Karena $2^3 = 8$, maka ${}^{2}\\log(8) = 3$.',
        'definisi-logaritma',
        'false',
        'true',
        1,
        '',
        '',
        '',
        '',
      ],
    ];
    const csv = serializeCsv(TEMPLATE_CSV_HEADERS, csvSampleRows);
    return new Response(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="Templat-Impor-Soal-Nalamatika.csv"',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  const xlsxSampleQuestions = [
    [
      unitCode,
      '1',
      'pilihan_ganda',
      'Nilai dari ${}^{2}\\log(8)$ adalah ...',
      '2',
      '3',
      '4',
      '6',
      '',
      '',
      'B',
      '',
      'Karena $2^3 = 8$, maka ${}^{2}\\log(8) = 3$.',
      'definisi-logaritma',
      'tidak',
      'ya',
      1,
      '',
      '',
      '',
      '',
    ],
    [
      unitCode,
      '2',
      'isian_singkat',
      'Jika ${}^{2}\\log(x) = 4$ dan ${}^{3}\\log(y) = -1$, tentukan nilai $x$ dan $y$.',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      'x=16; y=1/3||0,333',
      'Dari definisi logaritma, $x = 2^4 = 16$ dan $y = 3^{-1} = \\frac{1}{3}$.',
      'persamaan-logaritma',
      'tidak',
      'tidak',
      1,
      '',
      '',
      '',
      '',
    ],
  ];

  const xlsxBytes = await writeXlsxWorkbook([
    {
      name: 'Bab',
      headers: TEMPLATE_BAB_HEADERS,
      rows: [
        [
          unitCode,
          unitGrade,
          'REG',
          unitTitle,
          `Pengertian, sifat dasar, dan penerapan ${unitTitle.toLowerCase()}.`,
          `Menjelaskan konsep inti ${unitTitle.toLowerCase()};Menyelesaikan masalah kontekstual`,
          45,
          'ya',
          null,
        ],
      ],
    },
    {
      name: 'Aktivitas',
      headers: TEMPLATE_AKTIVITAS_HEADERS,
      rows: [
        [
          unitCode,
          'Materi',
          `Memahami ${unitTitle}`,
          `${unitCode}.01`,
          10,
          'Jika $a^c = b$ dengan $a > 0, a \\neq 1$, maka ${}^{a}\\log(b) = c$.',
          '',
        ],
      ],
    },
    {
      name: 'Soal',
      headers: TEMPLATE_SOAL_HEADERS,
      rows: xlsxSampleQuestions,
    },
  ]);

  const safeSlug = unitCode.replace(/[^A-Z0-9-]/g, '');
  return new Response(new Uint8Array(xlsxBytes), {
    status: 200,
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="Templat-Impor-${safeSlug}-Nalamatika.xlsx"`,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export async function POST(request: Request) {
  const profile = await getCurrentUserContext();
  if (!profile) {
    return NextResponse.json({ error: APP_COPY.errors.unauthenticated }, { status: 401 });
  }
  if (!profile.isActive) {
    return NextResponse.json({ error: APP_COPY.errors.inactiveAccount }, { status: 403 });
  }
  if (profile.role !== 'teacher' && profile.role !== 'superadmin') {
    return NextResponse.json({ error: APP_COPY.errors.forbidden }, { status: 403 });
  }

  const contentType = request.headers.get('content-type') ?? '';
  const adminClient = createSupabaseAdminClient();

  let action: 'validate' | 'commit' = 'validate';
  let source: ImportSourceKind = 'text';
  let textContent: string | undefined;
  let fileBytes: Uint8Array | undefined;

  if (contentType.includes('multipart/form-data')) {
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return NextResponse.json({ error: 'Format unggahan berkas tidak valid.' }, { status: 400 });
    }

    const actionField = String(formData.get('action') ?? 'validate');
    if (actionField !== 'validate' && actionField !== 'commit') {
      return NextResponse.json({ error: 'Aksi impor tidak valid.' }, { status: 400 });
    }
    action = actionField;

    const fileEntry = formData.get('file');
    if (!(fileEntry instanceof File)) {
      return NextResponse.json(
        { error: 'Pilih berkas CSV atau XLSX terlebih dahulu.' },
        { status: 400 },
      );
    }

    if (fileEntry.size > MAX_IMPORT_FILE_BYTES) {
      return NextResponse.json({ error: 'Ukuran berkas impor maksimal 4 MB.' }, { status: 400 });
    }

    const nameLower = fileEntry.name.toLowerCase();
    if (nameLower.endsWith('.xlsx')) {
      source = 'xlsx';
    } else if (nameLower.endsWith('.csv')) {
      source = 'csv';
    } else {
      return NextResponse.json({ error: 'Format berkas harus .csv atau .xlsx.' }, { status: 400 });
    }

    fileBytes = new Uint8Array(await fileEntry.arrayBuffer());
  } else {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Format permintaan impor tidak valid.' }, { status: 400 });
    }

    const parsed = jsonBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Data impor teks Nala-MD tidak valid.' }, { status: 400 });
    }

    action = parsed.data.action;
    source = parsed.data.source;
    textContent = parsed.data.text;
  }

  if (action === 'validate') {
    const res = await validateContentImport({
      adminClient,
      actor: profile,
      source,
      textContent,
      fileBytes,
    });
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: res.status });
    }
    return NextResponse.json(res.data, { status: 200 });
  }

  const commitRes = await commitContentImport({
    adminClient,
    actor: profile,
    source,
    textContent,
    fileBytes,
  });

  if (!commitRes.ok) {
    return NextResponse.json(
      { error: commitRes.error, validation: commitRes.validation },
      { status: commitRes.status },
    );
  }

  return NextResponse.json(commitRes.data, { status: 200 });
}
