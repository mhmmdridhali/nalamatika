import { createClient } from '@supabase/supabase-js';

const ALLOWED_LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

function assertLocalSupabaseUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    console.error('[FAIL] NEXT_PUBLIC_SUPABASE_URL tidak valid.');
    process.exit(1);
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host.endsWith('.supabase.co') ||
    host.endsWith('.supabase.com') ||
    host.includes('kjdzpyntiwvuslwtfwyp') ||
    !ALLOWED_LOCAL_HOSTS.has(host)
  ) {
    console.error(
      `[FAIL] Pengaman K-14: seed E2E dilarang berjalan terhadap host non-lokal ("${host}").`,
    );
    process.exit(1);
  }
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

if (!supabaseUrl || !serviceRoleKey) {
  console.error('[FAIL] NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib tersedia.');
  process.exit(1);
}

assertLocalSupabaseUrl(supabaseUrl);

const teacherEmail = process.env.E2E_TEACHER_EMAIL || 'e2e-teacher@nalamatika.local';
const teacherPassword = process.env.E2E_TEACHER_PASSWORD || 'NalaGuruE2E!2026';
const teacher2Email = process.env.E2E_TEACHER2_EMAIL || 'e2e-teacher2@nalamatika.local';
const teacher2Password = process.env.E2E_TEACHER2_PASSWORD || 'NalaGuru2E2E!2026';
const studentEmail = process.env.E2E_STUDENT_EMAIL || 'e2e-student@nalamatika.local';
const studentPassword = process.env.E2E_STUDENT_PASSWORD || 'NalaSiswaE2E!2026';
const adminEmail = process.env.E2E_ADMIN_EMAIL || 'e2e-admin@nalamatika.local';
const adminPassword = process.env.E2E_ADMIN_PASSWORD || 'NalaAdminE2E!2026';

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function ensureUser(email, password, fullName) {
  const { data: listed } = await supabase.auth.admin.listUsers({ page: 1, perPage: 200 });
  const existing = listed?.users?.find((u) => u.email?.toLowerCase() === email.toLowerCase());
  if (existing) {
    await supabase.auth.admin.updateUserById(existing.id, {
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });
    return existing.id;
  }

  const { data: created, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });

  if (error || !created.user) {
    throw new Error(`Gagal membuat user ${email}: ${error?.message ?? 'unknown'}`);
  }
  return created.user.id;
}

async function main() {
  const teacherId = await ensureUser(teacherEmail, teacherPassword, 'Guru Uji E2E');
  const teacher2Id = await ensureUser(teacher2Email, teacher2Password, 'Guru Lain E2E');
  const studentId = await ensureUser(studentEmail, studentPassword, 'Rina Siswa E2E');
  const adminId = await ensureUser(adminEmail, adminPassword, 'Admin Uji E2E');

  await supabase
    .from('profiles')
    .update({ role: 'superadmin', is_active: true, full_name: 'Admin Uji E2E' })
    .eq('id', adminId);

  await supabase
    .from('profiles')
    .update({ role: 'teacher', is_active: true, full_name: 'Guru Uji E2E' })
    .eq('id', teacherId);

  await supabase
    .from('profiles')
    .update({ role: 'teacher', is_active: true, full_name: 'Guru Lain E2E' })
    .eq('id', teacher2Id);

  await supabase.from('teacher_settings').upsert(
    {
      teacher_id: teacherId,
      invite_code: 'E2EGURU2',
      invite_enabled: true,
      can_edit_content: true,
    },
    { onConflict: 'teacher_id' },
  );

  await supabase.from('teacher_settings').upsert(
    {
      teacher_id: teacher2Id,
      invite_code: 'E2EGURU9',
      invite_enabled: true,
      can_edit_content: false,
    },
    { onConflict: 'teacher_id' },
  );

  await supabase
    .from('profiles')
    .update({ role: 'student', is_active: true, full_name: 'Rina Siswa E2E' })
    .eq('id', studentId);

  const { data: existingRel } = await supabase
    .from('teacher_students')
    .select('id')
    .eq('student_id', studentId)
    .eq('status', 'active')
    .maybeSingle();

  if (!existingRel) {
    await supabase.from('teacher_students').insert({
      student_id: studentId,
      teacher_id: teacherId,
      status: 'active',
    });
  }

  // Reset progres siswa E2E agar setiap eksekusi test deterministik
  const { data: oldAttempts } = await supabase
    .from('attempts')
    .select('id')
    .eq('student_id', studentId);
  const oldAttemptIds = (oldAttempts ?? []).map((a) => a.id);
  if (oldAttemptIds.length > 0) {
    await supabase.from('attempt_answers').delete().in('attempt_id', oldAttemptIds);
    await supabase.from('attempt_questions').delete().in('attempt_id', oldAttemptIds);
  }
  await supabase.from('attempts').delete().eq('student_id', studentId);
  await supabase.from('activity_progress').delete().eq('student_id', studentId);
  await supabase.from('unit_level_progress').delete().eq('student_id', studentId);
  await supabase.from('level_unlocks').delete().eq('student_id', studentId);
  await supabase.from('xp_events').delete().eq('student_id', studentId);
  await supabase.from('study_days').delete().eq('student_id', studentId);
  await supabase.from('recommendations').delete().eq('student_id', studentId);

  // Pastikan unit X-01 & X-02 terbit untuk E2E (data dummy sintetis)
  const { data: unit, error: unitX01Err } = await supabase
    .from('units')
    .update({
      status: 'published',
      visibility: 'public',
      is_public: true,
      learning_objectives: [
        'Menghitung bilangan berpangkat bulat positif.',
        'Menghubungkan bentuk eksponen dan logaritma sederhana.',
      ],
      published_at: new Date().toISOString(),
    })
    .eq('code', 'X-01')
    .select('id, code')
    .single();

  if (unitX01Err) {
    throw new Error(`Gagal memperbarui unit X-01 untuk E2E: ${unitX01Err.message}`);
  }
  if (!unit) {
    throw new Error('Unit X-01 tidak ditemukan di seed database.');
  }

  const { data: unitX02, error: unitX02Err } = await supabase
    .from('units')
    .update({
      status: 'published',
      visibility: 'public',
      is_public: true,
      learning_objectives: ['Memahami hubungan eksponen dan logaritma.'],
      published_at: new Date().toISOString(),
    })
    .eq('code', 'X-02')
    .select('id, code')
    .single();

  if (unitX02Err) {
    throw new Error(`Gagal memperbarui unit X-02 untuk E2E: ${unitX02Err.message}`);
  }

  if (unitX02) {
    const x02ContentJson = {
      version: 1,
      blocks: [
        {
          type: 'paragraph',
          children: [
            { type: 'text', text: 'Logaritma adalah kebalikan eksponen, contoh ' },
            { type: 'math', latex: '{}^{2}\\log(8) = 3' },
            { type: 'text', text: '.' },
          ],
        },
        {
          type: 'widget',
          widget_key: 'exponent-log-bridge',
          params: { initialBase: 2, initialExponent: 3 },
        },
        {
          type: 'widget',
          widget_key: 'logarithm-inverse-explorer',
          params: { initialBase: 2, initialT: 1 },
        },
      ],
    };

    const { data: existingX02Mat } = await supabase
      .from('activities')
      .select('id')
      .eq('unit_id', unitX02.id)
      .eq('legacy_ref', 'e2e-x02-mat-1')
      .maybeSingle();

    if (!existingX02Mat) {
      await supabase.from('activities').insert({
        unit_id: unitX02.id,
        subunit_code: 'X-02.01',
        kind: 'MAT',
        title: 'Pengantar Logaritma Dummy',
        sort_order: 1,
        est_minutes: 5,
        status: 'published',
        legacy_ref: 'e2e-x02-mat-1',
        content_json: x02ContentJson,
      });
    } else {
      await supabase
        .from('activities')
        .update({ content_json: x02ContentJson, status: 'published' })
        .eq('id', existingX02Mat.id);
    }
  }

  // Pastikan unit X-03, X-04, X-05, X-08 memiliki aktivitas MAT dummy sintetis terbit untuk E2E widget (K-14)
  const stage2aSeedUnits = [
    {
      code: 'X-03',
      subunitCode: 'X-03.01',
      title: 'Pengantar Barisan dan Deret Dummy',
      legacyRef: 'e2e-x03-mat-1',
      objective: 'Membedakan barisan aritmetika dan geometri.',
      intro: 'Barisan bilangan memiliki pola selisih tetap atau rasio tetap.',
      widgetKey: 'sequence-series-explorer',
      params: { initialMode: 'arithmetic', initialA: 2, initialDiff: 3, initialN: 5 },
    },
    {
      code: 'X-04',
      subunitCode: 'X-04.01',
      title: 'Pengantar Pertidaksamaan Dummy',
      legacyRef: 'e2e-x04-mat-1',
      objective: 'Menentukan himpunan penyelesaian PtLSV dan nilai mutlak pada garis bilangan.',
      intro: 'Himpunan penyelesaian pertidaksamaan dapat digambarkan pada garis bilangan.',
      widgetKey: 'inequality-numberline-explorer',
      params: {
        initialMode: 'ptlsv',
        initialOp: 'lte',
        initialA: -2,
        initialB: 4,
        initialC: 2,
        initialTestX: 2,
      },
    },
    {
      code: 'X-05',
      subunitCode: 'X-05.01',
      title: 'Pengantar SPLDV dan PtLDV Dummy',
      legacyRef: 'e2e-x05-mat-1',
      objective: 'Menafsirkan perpotongan garis SPLDV dan daerah penyelesaian PtLDV.',
      intro: 'Dua persamaan linear dapat berpotongan, sejajar, atau berimpit di bidang Kartesius.',
      widgetKey: 'linear-system-region-explorer',
      params: { initialMode: 'spldv' },
    },
    {
      code: 'X-08',
      subunitCode: 'X-08.01',
      title: 'Pengantar Lingkaran Satuan Dummy',
      legacyRef: 'e2e-x08-mat-1',
      objective: 'Membaca nilai sinus, kosinus, dan tangen sudut istimewa pada lingkaran satuan.',
      intro:
        'Koordinat titik pada lingkaran berjari-jari satu menyatakan pasangan kosinus dan sinus.',
      widgetKey: 'trigonometry-unit-circle',
      params: { initialAngle: 30 },
    },
    {
      code: 'X-06',
      subunitCode: 'X-06.01',
      title: 'Pengantar Relasi dan Fungsi Dummy',
      legacyRef: 'e2e-x06-mat-1',
      objective: 'Membedakan fungsi, bijektif, dan uji garis vertikal.',
      intro: 'Fungsi memasangkan setiap anggota domain tepat satu ke anggota kodomain.',
      widgetKey: 'function-mapping-explorer',
      params: { initialMode: 'mapping', initialPreset: 'bijective' },
    },
    {
      code: 'X-07',
      subunitCode: 'X-07.01',
      title: 'Pengantar Fungsi Kuadrat Dummy',
      legacyRef: 'e2e-x07-mat-1',
      objective: 'Menafsirkan titik puncak dan diskriminan parabola kuadrat.',
      intro: 'Grafik fungsi kuadrat berbentuk parabola simetris terhadap garis sumbu simetri.',
      widgetKey: 'quadratic-parabola-explorer',
      params: { initialA: 1, initialB: -2, initialC: -3 },
    },
    {
      code: 'X-09',
      subunitCode: 'X-09.01',
      title: 'Pengantar Statistika Dummy',
      legacyRef: 'e2e-x09-mat-1',
      objective: 'Membandingkan mean, median, kuartil, dan efek pencilan.',
      intro: 'Ukuran pemusatan dan penyebaran membantu membaca pola kumpulan data.',
      widgetKey: 'statistics-distribution-explorer',
      params: {},
    },
    {
      code: 'X-10',
      subunitCode: 'X-10.01',
      title: 'Pengantar Simulasi Peluang Dummy',
      legacyRef: 'e2e-x10-mat-1',
      objective: 'Membandingkan frekuensi relatif percobaan terhadap peluang teoretis.',
      intro: 'Percobaan berulang menunjukkan frekuensi relatif mendekati peluang teoretis.',
      widgetKey: 'probability-simulator-explorer',
      params: { initialMode: 'die1' },
    },
  ];

  for (const cfg of stage2aSeedUnits) {
    const { data: stageUnit, error: stageUnitErr } = await supabase
      .from('units')
      .update({
        status: 'published',
        visibility: 'public',
        is_public: true,
        learning_objectives: [cfg.objective],
        published_at: new Date().toISOString(),
      })
      .eq('code', cfg.code)
      .select('id')
      .single();

    if (stageUnitErr) {
      throw new Error(`Gagal memperbarui unit ${cfg.code} untuk E2E: ${stageUnitErr.message}`);
    }
    if (!stageUnit) continue;

    const stageContentJson = {
      version: 1,
      blocks: [
        {
          type: 'paragraph',
          children: [{ type: 'text', text: cfg.intro }],
        },
        {
          type: 'widget',
          widget_key: cfg.widgetKey,
          params: cfg.params,
        },
      ],
    };

    const { data: existingStageMat } = await supabase
      .from('activities')
      .select('id')
      .eq('unit_id', stageUnit.id)
      .eq('legacy_ref', cfg.legacyRef)
      .maybeSingle();

    if (!existingStageMat) {
      await supabase.from('activities').insert({
        unit_id: stageUnit.id,
        subunit_code: cfg.subunitCode,
        kind: 'MAT',
        title: cfg.title,
        sort_order: 1,
        est_minutes: 5,
        status: 'published',
        legacy_ref: cfg.legacyRef,
        content_json: stageContentJson,
      });
    } else {
      await supabase
        .from('activities')
        .update({ content_json: stageContentJson, status: 'published' })
        .eq('id', existingStageMat.id);
    }
  }

  // Tambahkan rekomendasi guru aktif pada X-01 (level FND) untuk diuji di S1, S2, dan auto-complete M5
  await supabase.from('recommendations').insert({
    student_id: studentId,
    teacher_id: teacherId,
    unit_id: unit.id,
    level: 'FND',
    note: 'Mulai dari latihan dasar eksponen.',
  });

  // Pastikan unit X-01 & X-02 memiliki aktivitas MAT dummy terbit sebelum QUIZ FND
  const x01ContentJson = {
    version: 1,
    blocks: [
      {
        type: 'paragraph',
        children: [
          { type: 'text', text: 'Perpangkatan adalah perkalian berulang, misalnya ' },
          { type: 'math', latex: '2^3 = 2 \\times 2 \\times 2 = 8' },
          { type: 'text', text: '.' },
        ],
      },
      {
        type: 'widget',
        widget_key: 'exponent-division-tree',
        params: { initialBase: 2, initialStage: 2 },
      },
      {
        type: 'widget',
        widget_key: 'exponent-growth-explorer',
        params: { initialBase: 2, initialX: 1, initialScale: 1 },
      },
    ],
  };

  const { data: existingMat } = await supabase
    .from('activities')
    .select('id')
    .eq('unit_id', unit.id)
    .eq('legacy_ref', 'e2e-mat-1')
    .maybeSingle();

  if (!existingMat) {
    await supabase.from('activities').insert({
      unit_id: unit.id,
      subunit_code: 'X-01.01',
      kind: 'MAT',
      title: 'Pengantar Eksponen Dummy',
      sort_order: 1,
      est_minutes: 5,
      status: 'published',
      legacy_ref: 'e2e-mat-1',
      content_json: x01ContentJson,
    });
  } else {
    await supabase
      .from('activities')
      .update({ content_json: x01ContentJson, status: 'published' })
      .eq('id', existingMat.id);
  }

  const { data: quizFnd } = await supabase
    .from('activities')
    .update({ status: 'published', sort_order: 2 })
    .eq('unit_id', unit.id)
    .eq('kind', 'QUIZ')
    .eq('level', 'FND')
    .select('id')
    .single();

  if (!quizFnd) {
    throw new Error('Aktivitas QUIZ FND untuk X-01 tidak ditemukan.');
  }

  const { data: quizApp } = await supabase
    .from('activities')
    .update({ status: 'published', sort_order: 3 })
    .eq('unit_id', unit.id)
    .eq('kind', 'QUIZ')
    .eq('level', 'APP')
    .select('id')
    .single();

  if (quizApp) {
    await supabase
      .from('questions')
      .delete()
      .eq('activity_id', quizApp.id)
      .like('legacy_ref', 'e2e-app-%');

    const { data: qApp } = await supabase
      .from('questions')
      .insert({
        unit_id: unit.id,
        activity_id: quizApp.id,
        level: 'APP',
        type: 'mcq',
        stem_json: {
          version: 1,
          blocks: [
            {
              type: 'paragraph',
              children: [
                { type: 'text', text: 'Hitung nilai dari ' },
                { type: 'math', latex: '2^2 \\times 2^3' },
                { type: 'text', text: '.' },
              ],
            },
          ],
        },
        max_points: 1,
        partial_credit: false,
        shuffle_options: false,
        tags: ['sifat-eksponen'],
        status: 'published',
        sort_order: 1,
        legacy_ref: 'e2e-app-q1',
      })
      .select('id')
      .single();

    const { data: qAppOpts } = await supabase
      .from('question_options')
      .insert([
        {
          question_id: qApp.id,
          sort_order: 1,
          content_json: { children: [{ type: 'text', text: '32' }] },
        },
        {
          question_id: qApp.id,
          sort_order: 2,
          content_json: { children: [{ type: 'text', text: '64' }] },
        },
      ])
      .select('id, sort_order');

    await supabase.from('question_keys').insert({
      question_id: qApp.id,
      correct_option_ids: [qAppOpts.find((o) => o.sort_order === 1).id],
      explanation_json: {
        version: 1,
        blocks: [
          {
            type: 'paragraph',
            children: [{ type: 'text', text: 'PENJELASAN_RAHASIA_APP: 2^(2+3) = 2^5 = 32.' }],
          },
        ],
      },
    });
  }

  // Bersihkan soal dummy lama jika ada lalu tulis ulang 4 soal sintetis (mcq, mcq_complex, short_answer, essay)
  await supabase
    .from('questions')
    .delete()
    .eq('activity_id', quizFnd.id)
    .like('legacy_ref', 'e2e-q%');

  // Q1: MCQ
  const { data: q1 } = await supabase
    .from('questions')
    .insert({
      unit_id: unit.id,
      activity_id: quizFnd.id,
      level: 'FND',
      type: 'mcq',
      stem_json: {
        version: 1,
        blocks: [
          {
            type: 'paragraph',
            children: [
              { type: 'text', text: 'Hitung nilai dari ' },
              { type: 'math', latex: '2^3' },
              { type: 'text', text: '.' },
            ],
          },
        ],
      },
      max_points: 1,
      partial_credit: false,
      shuffle_options: false,
      tags: ['eksponen-dasar'],
      status: 'published',
      sort_order: 1,
      legacy_ref: 'e2e-q1',
    })
    .select('id')
    .single();

  const { data: q1Opts } = await supabase
    .from('question_options')
    .insert([
      {
        question_id: q1.id,
        sort_order: 1,
        content_json: { children: [{ type: 'text', text: '8' }] },
      },
      {
        question_id: q1.id,
        sort_order: 2,
        content_json: { children: [{ type: 'text', text: '6' }] },
      },
      {
        question_id: q1.id,
        sort_order: 3,
        content_json: { children: [{ type: 'text', text: '9' }] },
      },
    ])
    .select('id, sort_order');

  const q1OptOk = q1Opts.find((o) => o.sort_order === 1).id;
  const q1OptWrong = q1Opts.find((o) => o.sort_order === 2).id;

  await supabase.from('question_keys').insert({
    question_id: q1.id,
    correct_option_ids: [q1OptOk],
    option_meta: {
      [q1OptWrong]: {
        error_type: 'concept',
        feedback: 'Pangkat berarti perkalian berulang, bukan 2 dikali 3.',
      },
    },
    explanation_json: {
      version: 1,
      blocks: [
        {
          type: 'paragraph',
          children: [
            { type: 'text', text: 'PENJELASAN_RAHASIA_Q1: 2 dikalikan 3 kali menghasilkan 8.' },
          ],
        },
      ],
    },
  });

  // Q2: MCQ Complex (partial_credit = true)
  const { data: q2 } = await supabase
    .from('questions')
    .insert({
      unit_id: unit.id,
      activity_id: quizFnd.id,
      level: 'FND',
      type: 'mcq_complex',
      stem_json: {
        version: 1,
        blocks: [
          {
            type: 'paragraph',
            children: [
              {
                type: 'text',
                text: 'Manakah di antara bilangan berikut yang merupakan bilangan prima?',
              },
            ],
          },
        ],
      },
      max_points: 1,
      partial_credit: true,
      shuffle_options: false,
      tags: ['bilangan-prima'],
      status: 'published',
      sort_order: 2,
      legacy_ref: 'e2e-q2',
    })
    .select('id')
    .single();

  const { data: q2Opts } = await supabase
    .from('question_options')
    .insert([
      {
        question_id: q2.id,
        sort_order: 1,
        content_json: { children: [{ type: 'text', text: '2' }] },
      },
      {
        question_id: q2.id,
        sort_order: 2,
        content_json: { children: [{ type: 'text', text: '3' }] },
      },
      {
        question_id: q2.id,
        sort_order: 3,
        content_json: { children: [{ type: 'text', text: '4' }] },
      },
      {
        question_id: q2.id,
        sort_order: 4,
        content_json: { children: [{ type: 'text', text: '9' }] },
      },
    ])
    .select('id, sort_order');

  await supabase.from('question_keys').insert({
    question_id: q2.id,
    correct_option_ids: q2Opts.filter((o) => o.sort_order <= 2).map((o) => o.id),
    explanation_json: {
      version: 1,
      blocks: [
        {
          type: 'paragraph',
          children: [
            {
              type: 'text',
              text: 'PENJELASAN_RAHASIA_Q2: 2 dan 3 hanya memiliki tepat dua faktor positif.',
            },
          ],
        },
      ],
    },
  });

  // Q3: Short answer (2 kotak berurutan: pecahan & log_2(8))
  const { data: q3 } = await supabase
    .from('questions')
    .insert({
      unit_id: unit.id,
      activity_id: quizFnd.id,
      level: 'FND',
      type: 'short_answer',
      stem_json: {
        version: 1,
        blocks: [
          {
            type: 'paragraph',
            children: [
              { type: 'text', text: 'Isi nilai pecahan setengah dan bentuk logaritma untuk ' },
              { type: 'math', latex: '2^3 = 8' },
              { type: 'text', text: '.' },
            ],
          },
        ],
      },
      max_points: 1,
      partial_credit: false,
      shuffle_options: false,
      tags: ['pecahan-logaritma'],
      status: 'published',
      sort_order: 3,
      legacy_ref: 'e2e-q3',
    })
    .select('id')
    .single();

  await supabase.from('question_keys').insert({
    question_id: q3.id,
    answer_spec: {
      fields: [
        {
          label: 'Nilai pecahan',
          answer_type: 'number',
          accepted: ['1/2', '0.5'],
          numeric_format: 'any',
          tolerance: 0,
        },
        {
          label: 'Bentuk logaritma',
          answer_type: 'expression',
          accepted: ['log_2(8)', 'log_(2)(8)'],
          numeric_format: 'any',
          tolerance: 0,
        },
      ],
    },
    explanation_json: {
      version: 1,
      blocks: [
        {
          type: 'paragraph',
          children: [
            { type: 'text', text: 'PENJELASAN_RAHASIA_Q3: Setengah adalah 1/2 dan ' },
            { type: 'math', latex: '{}^{2}\\log(8) = 3' },
            { type: 'text', text: '.' },
          ],
        },
      ],
    },
  });

  // Q4: Essay
  const { data: q4 } = await supabase
    .from('questions')
    .insert({
      unit_id: unit.id,
      activity_id: quizFnd.id,
      level: 'FND',
      type: 'essay',
      stem_json: {
        version: 1,
        blocks: [
          {
            type: 'paragraph',
            children: [
              { type: 'text', text: 'Jelaskan mengapa ' },
              { type: 'math', latex: '2^0 = 1' },
              { type: 'text', text: ' menggunakan sifat pembagian pangkat.' },
            ],
          },
        ],
      },
      max_points: 3,
      partial_credit: false,
      shuffle_options: false,
      tags: ['konsep-pangkat-nol'],
      status: 'published',
      sort_order: 4,
      legacy_ref: 'e2e-q4',
    })
    .select('id')
    .single();

  await supabase.from('question_keys').insert({
    question_id: q4.id,
    rubric_json: {
      levels: [
        { score: 1, criteria: 'Belum tepat menjelaskan pembagian pangkat.' },
        { score: 2, criteria: 'Menyebut contoh 2^n / 2^n = 1.' },
        { score: 3, criteria: 'Menjelaskan aturan a^(m-n) dan kesetaraan dengan a^n / a^n = 1.' },
      ],
    },
  });

  console.log(
    JSON.stringify({
      ok: true,
      teacherId,
      teacher2Id,
      studentId,
      studentEmail,
      unitCode: unit.code,
      quizActivityId: quizFnd.id,
      appQuizActivityId: quizApp?.id ?? null,
      questionsSeeded: 4,
    }),
  );
}

main().catch((err) => {
  console.error('[FAIL] seed-e2e-session:', err);
  process.exit(1);
});
