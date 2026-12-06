import { expect, test, type Page } from '@playwright/test';

const TEACHER_EMAIL = process.env.E2E_TEACHER_EMAIL;
const TEACHER_PASSWORD = process.env.E2E_TEACHER_PASSWORD;
const TEACHER2_EMAIL = process.env.E2E_TEACHER2_EMAIL;
const TEACHER2_PASSWORD = process.env.E2E_TEACHER2_PASSWORD;

async function signInTeacher(page: Page, email: string, password: string) {
  await page.goto('/masuk');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Kata sandi', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await expect(page).toHaveURL(/\/guru/);
}

test('public & student bundles do not download TipTap or MathLive scripts (ADR-S1)', async ({
  page,
}) => {
  const loadedScriptUrls: string[] = [];
  page.on('response', (res) => {
    if (res.request().resourceType() === 'script') {
      loadedScriptUrls.push(res.url().toLowerCase());
    }
  });

  await page.goto('/');
  await page.goto('/unit');
  await page.goto('/unit/X-01');

  const hasEditorBundle = loadedScriptUrls.some(
    (u) => u.includes('tiptap') || u.includes('prosemirror') || u.includes('mathlive'),
  );
  expect(hasEditorBundle).toBe(false);
});

test.describe
  .serial('M7 CMS TipTap+MathLive, question CRUD, two-step import, export & permissions', () => {
  test.skip(
    !TEACHER_EMAIL || !TEACHER_PASSWORD || !TEACHER2_EMAIL || !TEACHER2_PASSWORD,
    'Requires seeded local E2E teacher credentials',
  );

  test('teacher creates unit + edits content with TipTap & MathLive + manages questions on mobile viewport (390x844)', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await signInTeacher(page, TEACHER_EMAIL!, TEACHER_PASSWORD!);

    await page.goto('/guru/konten');
    await expect(page.getByRole('heading', { name: 'Konten pembelajaran' })).toBeVisible();

    const uniqueCode = `M7-${Date.now().toString().slice(-4)}`;
    await page.getByRole('button', { name: 'Tambah bab baru' }).click();
    await page.getByLabel('Kode bab', { exact: true }).fill(uniqueCode);
    await page.getByLabel('Judul bab', { exact: true }).fill('Bab Uji M7 Visual');
    await page.getByRole('button', { name: 'Simpan bab baru' }).click();
    await expect(page).toHaveURL(/\/guru\/konten\/unit\/[0-9a-f-]+/);

    // Tambah aktivitas MAT baru
    await page.getByRole('button', { name: 'Tambah aktivitas baru' }).click();
    await page.getByLabel('Judul aktivitas', { exact: true }).fill('Materi Visual M7');
    await page.getByRole('button', { name: 'Simpan aktivitas' }).click();
    await expect(page.getByText('Aktivitas baru ditambahkan sebagai Konsep')).toBeVisible();

    // Pilih aktivitas MAT yang baru dibuat -> SideDrawer TipTap + MathLive terbuka
    await page.getByRole('button', { name: 'Sunting Materi Visual M7' }).click();
    const proseMirror = page.locator('.nala-prosemirror').first();
    await expect(proseMirror).toBeVisible({ timeout: 15_000 });
    await proseMirror.click();
    await page.keyboard.type('Persamaan dasar ');

    // Buka MathLive modal & sisipkan rumus secara visual + papan ketik
    await page.getByRole('button', { name: 'Rumus sebaris', exact: true }).first().click();
    await expect(page.getByRole('dialog').last()).toBeVisible();
    const mathSink = page.getByRole('textbox', { name: 'math input field' });
    await expect(mathSink).toBeAttached({ timeout: 15_000 });
    await mathSink.focus();
    await page.keyboard.type('x+1');
    await page.getByRole('button', { name: 'Sama dengan', exact: true }).click();
    await page.getByRole('button', { name: 'Pi', exact: true }).click();
    const saveMathButton = page.getByRole('button', { name: 'Simpan rumus' });
    await expect(saveMathButton).toBeEnabled({ timeout: 10_000 });
    await saveMathButton.click();

    await page.getByRole('button', { name: 'Simpan isi aktivitas' }).click();
    await expect(page.getByText('Isi aktivitas disimpan')).toBeVisible();

    // Cek pratinjau tampilan siswa
    await page.getByRole('button', { name: 'Pratinjau tampilan siswa' }).click();
    const previewDialog = page.getByRole('dialog', { name: 'Bab Uji M7 Visual' });
    await expect(previewDialog.getByRole('heading', { name: 'Bab Uji M7 Visual' })).toBeVisible();
    await expect(previewDialog.getByText(/Pratinjau tampilan siswa/)).toBeVisible();
    await previewDialog.getByRole('button', { name: 'Tutup pratinjau' }).first().click();
    await page.getByRole('button', { name: 'Tutup', exact: true }).click();

    // Buka SideDrawer QUIZ Level 1 -> tambah soal MCQ
    await page.getByRole('button', { name: 'Kelola soal' }).first().click();
    await page.getByRole('button', { name: 'Tambah soal baru' }).click();
    await page.getByRole('button', { name: 'Tambahkan soal' }).click();
    await expect(page.getByText('Soal baru ditambahkan.')).toBeVisible();
    await page.getByRole('button', { name: 'Tutup panel' }).last().click();

    // Periksa & terbitkan aktivitas QUIZ Level 1 + Bab
    await page
      .getByRole('button', { name: /^Tandai .+ sudah diperiksa$/ })
      .first()
      .click();
    await expect(page.getByText('Status aktivitas diubah menjadi Sudah diperiksa')).toBeVisible();
    await page
      .getByRole('button', { name: /^Terbitkan / })
      .first()
      .click();
    await expect(page.getByText('Status aktivitas diubah menjadi Terbit')).toBeVisible();

    const unitStatusSection = page.getByRole('region', { name: 'Status penerbitan bab' });
    await unitStatusSection.getByRole('button', { name: 'Tandai sudah diperiksa' }).click();
    await expect(page.getByText('Status bab diubah menjadi Sudah diperiksa')).toBeVisible();
    await unitStatusSection.getByRole('button', { name: 'Terbitkan' }).click();
    const publishDialog = page.getByRole('dialog');
    const confirmCheckbox = publishDialog.getByRole('checkbox', {
      name: /Saya sudah memeriksa kebenaran materi/i,
    });
    if (await confirmCheckbox.isVisible().catch(() => false)) {
      await confirmCheckbox.check();
    }
    await publishDialog.getByRole('button', { name: /Terbitkan/i }).click();
    await expect(page.getByText('Status bab diubah menjadi Terbit')).toBeVisible();

    // Pastikan tidak ada horizontal overflow di mobile 390px
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
  });

  test('teacher opens Excel & AI Kit drawer via /guru/impor redirect and uses import/export APIs', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await signInTeacher(page, TEACHER_EMAIL!, TEACHER_PASSWORD!);

    await page.goto('/guru/impor');
    await expect(page).toHaveURL(/\/guru\/konten\?impor=1/);
    const drawer = page.getByRole('dialog');
    await expect(drawer).toBeVisible();
    await expect(
      drawer.getByRole('heading', { name: /Impor Excel & AI Kit Wawancara/i }),
    ).toBeVisible();

    const impCode = `IMP-${Date.now().toString().slice(-4)}`;
    // 1. Uji validasi gagal via /api/impor (tidak menulis DB)
    const invalidRes = await page.request.post('/api/impor', {
      data: {
        action: 'validate',
        source: 'text',
        text: `# unit: ${impCode}\n\n## soal | level: FND | tipe: pilihan_ganda\nSoal tanpa pembahasan\n- [x] A\n`,
      },
    });
    expect(invalidRes.status()).toBe(200);
    const invalidBody = (await invalidRes.json()) as { ok: boolean };
    expect(invalidBody.ok).toBe(false);

    // 2. Uji unggah templat Excel & API Nala-MD valid -> simpan sebagai konsep
    const templateRes = await page.request.get('/api/impor?template=xlsx');
    expect(templateRes.status()).toBe(200);
    const templateBuffer = await templateRes.body();
    expect(templateBuffer.byteLength).toBeGreaterThan(1000);

    const validNala = [
      `# unit: ${impCode}`,
      'judul: Bab Impor E2E',
      'kelas: 10',
      '',
      '## materi: Pengantar Impor',
      'Jika $2^3 = 8$, maka ${}^{2}\\log(8) = 3$.',
      '',
      '## soal | level: FND | tipe: pilihan_ganda | tag: impor-uji',
      'Berapakah nilai $2^3$?',
      '- [ ] 6',
      '- [x] 8',
      '> pembahasan: Karena $2 \\times 2 \\times 2 = 8$.',
    ].join('\n');

    const commitRes = await page.request.post('/api/impor', {
      data: { action: 'commit', source: 'text', text: validNala },
    });
    expect(commitRes.status()).toBe(200);

    // 3. Uji unggah CSV dua langkah lewat /api/impor multipart (kompatibilitas parser)
    const csvBody =
      'unit_code,level,type,stem,opt_a,opt_b,correct,explanation,tags\n' +
      `${impCode},APP,mcq,"Nilai $3^2$ adalah ...",6,9,B,"Karena $3^2 = 9$.",kuadrat\n`;
    const csvCommit = await page.request.post('/api/impor', {
      multipart: {
        action: 'commit',
        file: {
          name: 'soal-e2e.csv',
          mimeType: 'text/csv',
          buffer: Buffer.from(csvBody, 'utf8'),
        },
      },
    });
    expect(csvCommit.status()).toBe(200);

    // 4. Uji unduh ekspor konten & rekap nilai siswa
    const contentExport = await page.request.get('/api/ekspor/konten?format=csv');
    expect(contentExport.status()).toBe(200);
    const contentCsvText = await contentExport.text();
    expect(contentCsvText).toContain(impCode);

    await page.goto('/guru/pengaturan');
    const studentExport = await page.request.get('/api/ekspor/siswa?format=csv');
    expect(studentExport.status()).toBe(200);
    const studentCsvText = await studentExport.text();
    expect(studentCsvText).toContain('Rina Siswa E2E');
    expect(studentCsvText).not.toContain('PENJELASAN_RAHASIA');
  });

  test('read-only teacher cannot import/export content (403) and student export excludes other teachers students', async ({
    page,
  }) => {
    await signInTeacher(page, TEACHER2_EMAIL!, TEACHER2_PASSWORD!);

    await page.goto('/guru/konten');
    await expect(page.getByRole('main').getByText('Mode baca saja', { exact: true })).toBeVisible();

    const imporRes = await page.request.post('/api/impor', {
      data: { action: 'validate', source: 'text', text: '# unit: X-01' },
    });
    expect(imporRes.status()).toBe(403);

    const exportContentRes = await page.request.get('/api/ekspor/konten?format=xlsx');
    expect(exportContentRes.status()).toBe(403);

    const exportStudentsRes = await page.request.get('/api/ekspor/siswa?format=csv');
    expect(exportStudentsRes.status()).toBe(200);
    const csv = await exportStudentsRes.text();
    expect(csv).not.toContain('Rina Siswa E2E');
  });
});
