import { expect, test, type Page } from '@playwright/test';

const TEACHER_EMAIL = process.env.E2E_TEACHER_EMAIL;
const TEACHER_PASSWORD = process.env.E2E_TEACHER_PASSWORD;
const TEACHER2_EMAIL = process.env.E2E_TEACHER2_EMAIL;
const TEACHER2_PASSWORD = process.env.E2E_TEACHER2_PASSWORD;

const VIEWPORTS = [
  { name: 'mobile-360', width: 360, height: 800 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'desktop-1024', width: 1024, height: 768 },
] as const;

async function signIn(page: Page, email: string, password: string) {
  await page.goto('/masuk');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Kata sandi', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await expect(page).toHaveURL(/\/guru/, { timeout: 15_000 });
}

async function assertNoOverflowAndTouchTargets(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);

  const smallTargets = await page.evaluate(() => {
    // Area guru menggunakan kontrol compact Operate Mode (min-h 30–40px, masih di atas WCAG 2.2 AA 24px).
    const els = Array.from(document.querySelectorAll('a, button, input, textarea, select'));
    return els
      .filter((el) => {
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && rect.height < 28;
      })
      .map((el) => ({
        tag: el.tagName,
        text: el.textContent?.trim(),
        h: el.getBoundingClientRect().height,
      }));
  });
  expect(smallTargets).toEqual([]);
}

test('unauthenticated guests are redirected from teacher student routes and blocked from /api/laporan', async ({
  page,
  request,
}) => {
  await page.goto('/guru/siswa');
  await expect(page).toHaveURL(/\/masuk\?next=%2Fguru%2Fsiswa/);

  const res = await request.get('/api/laporan/00000000-0000-4000-8000-000000000001');
  expect(res.status()).toBe(401);
});

test.describe
  .serial('teacher area G1-G4, essay rubric, private notes, PDF export, and cross-teacher isolation (M6)', () => {
  test.skip(
    !TEACHER_EMAIL || !TEACHER_PASSWORD || !TEACHER2_EMAIL || !TEACHER2_PASSWORD,
    'Requires seeded local E2E teacher credentials',
  );

  let studentId = '';

  test('teacher navigates G1 -> G2 -> G3, reviews essay, sends recommendation, unlocks ADV, writes private note, and exports PDF', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await signIn(page, TEACHER_EMAIL!, TEACHER_PASSWORD!);
    await expect(page.getByRole('heading', { name: 'Beranda guru' })).toBeVisible();
    await assertNoOverflowAndTouchTargets(page);

    // G2: Daftar siswa & pencarian -> SideDrawer Detail Siswa
    await page.getByRole('link', { name: /Daftar & Ekspor Siswa/i }).click();
    await expect(page).toHaveURL(/\/guru\/siswa$/);
    await expect(page.getByRole('heading', { name: 'Daftar siswa' })).toBeVisible();

    await page.getByPlaceholder('Ketik nama siswa...').fill('Rina');
    const detailBtn = page.getByRole('button', { name: /Lihat detail Rina Siswa E2E/i });
    await expect(detailBtn).toBeVisible();
    await detailBtn.click();
    await expect(page).toHaveURL(/\/guru\/siswa\?detail=[0-9a-f-]+/);

    const match = page.url().match(/detail=([0-9a-f-]+)/i);
    expect(match?.[1]).toBeTruthy();
    studentId = match![1]!;

    // Ringkasan: kirim rekomendasi belajar & tandai selesai lalu hapus agar bersih
    await page.getByLabel('Catatan arahan untuk siswa').fill('Ulangi sifat eksponen dasar.');
    await page.getByRole('button', { name: 'Kirim rekomendasi' }).click();
    await expect(page.getByText('Rekomendasi belajar berhasil dikirim ke siswa.')).toBeVisible();
    await expect(page.getByText('Ulangi sifat eksponen dasar.')).toBeVisible();

    // Bab & Level: buka Lv. 3 lebih awal dan cabut kembali
    await page.getByRole('tab', { name: 'Bab & Level' }).click();
    const unlockAdvBtn = page.getByRole('button', { name: 'Buka Lv. 3' }).first();
    await expect(unlockAdvBtn).toBeVisible();
    await unlockAdvBtn.click();
    await expect(page.getByText('Level berhasil dibuka lebih awal untuk siswa ini.')).toBeVisible();

    const revokeAdvBtn = page.getByRole('button', { name: 'Cabut Lv. 3' }).first();
    await expect(revokeAdvBtn).toBeVisible();
    await revokeAdvBtn.click();
    const revokeDialog = page.getByRole('dialog', { name: 'Cabut akses level manual?' });
    await expect(revokeDialog).toBeVisible();
    await revokeDialog.getByRole('button', { name: 'Cabut akses', exact: true }).click();
    await expect(page.getByText('Pembukaan level manual dicabut.')).toBeVisible();

    // Riwayat & Uraian: nilai rubrik jika ada uraian menunggu (dikirim oleh quiz-session.spec.ts)
    await page.getByRole('tab', { name: /Riwayat & Uraian/ }).click();
    const saveReviewBtn = page.getByRole('button', { name: 'Simpan penilaian' }).first();
    if (await saveReviewBtn.isVisible().catch(() => false)) {
      await page
        .getByRole('button', { name: /3 · Baik/ })
        .first()
        .click();
      await page
        .getByLabel('Komentar pembinaan untuk siswa')
        .first()
        .fill('Penjelasan sifat eksponen nol sudah tepat.');
      await saveReviewBtn.click();
      await expect(
        page.getByText('Penilaian uraian dan komentar berhasil disimpan.'),
      ).toBeVisible();
    }

    // Catatan Pribadi: tambah catatan lalu verifikasi tampil
    await page.getByRole('tab', { name: 'Catatan Pribadi' }).click();
    const privateNoteText = 'Observasi rahasia guru: perlu pendampingan soal cerita.';
    await page.getByLabel('Tambah catatan pribadi guru').fill(privateNoteText);
    await page.getByRole('button', { name: 'Simpan catatan pribadi' }).click();
    await expect(page.getByText('Catatan pribadi guru tersimpan.')).toBeVisible();
    await expect(page.getByText(privateNoteText)).toBeVisible();

    // G4: Buka dialog Laporan Belajar PDF 2-langkah (Pratinjau -> Unduh)
    await page.getByRole('button', { name: 'Buat Laporan PDF' }).click();
    await expect(page.getByRole('heading', { name: /Buat Laporan Belajar PDF/ })).toBeVisible();

    await page
      .getByLabel('Catatan untuk orang tua / wali (opsional)')
      .fill('Ananda menunjukkan peningkatan konsistensi belajar minggu ini.');

    await page.getByRole('button', { name: 'Lihat pratinjau PDF' }).click();
    await expect(page.getByRole('heading', { name: /Pratinjau PDF/ })).toBeVisible();

    const pdfResponsePromise = page.waitForResponse(
      (res) => res.url().includes(`/api/laporan/${studentId}`) && res.request().method() === 'POST',
    );
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Unduh PDF' }).click();

    const pdfResponse = await pdfResponsePromise;
    expect(pdfResponse.status()).toBe(200);
    expect(pdfResponse.headers()['content-type']).toContain('application/pdf');
    expect(pdfResponse.headers()['content-disposition']).toMatch(
      /attachment;\s*filename="Laporan-Belajar_rina-siswa-e2e_\d{4}-\d{2}-\d{2}\.pdf"/,
    );

    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(
      /^Laporan-Belajar_rina-siswa-e2e_\d{4}-\d{2}-\d{2}\.pdf$/,
    );
    const pdfBuffer = await pdfResponse.body();
    expect(pdfBuffer.subarray(0, 5).toString('utf8')).toBe('%PDF-');
    expect(pdfBuffer.byteLength).toBeLessThan(500 * 1024);
    expect(pdfBuffer.toString('latin1')).not.toContain('Observasi rahasia guru');

    // Uji responsif di 4 ukuran viewport (halaman detail penuh)
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto(`/guru/siswa/${studentId}?full=1`);
      await assertNoOverflowAndTouchTargets(page);
    }
  });

  test('another teacher gets 403 on /api/laporan/[studentId] and access denied UI on /guru/siswa/[studentId]', async ({
    page,
  }) => {
    expect(studentId).toBeTruthy();
    await signIn(page, TEACHER2_EMAIL!, TEACHER2_PASSWORD!);

    await page.goto(`/guru/siswa/${studentId}?full=1`);
    await expect(page.getByRole('main').getByText('Akses ditolak')).toBeVisible();
    await expect(
      page.getByRole('main').getByText('Anda tidak memiliki akses ke siswa ini.'),
    ).toBeVisible();
    await expect(page.getByText('Observasi rahasia guru')).toHaveCount(0);

    const apiRes = await page.request.post(`/api/laporan/${studentId}`, {
      data: { preset: '30d' },
    });
    expect(apiRes.status()).toBe(403);
  });
});
