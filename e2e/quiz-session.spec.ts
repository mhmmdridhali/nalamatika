import { expect, test, type Page } from '@playwright/test';

const STUDENT_EMAIL = process.env.E2E_STUDENT_EMAIL;
const STUDENT_PASSWORD = process.env.E2E_STUDENT_PASSWORD;

const VIEWPORTS = [
  { name: 'mobile-360', width: 360, height: 800 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'desktop-1024', width: 1024, height: 768 },
] as const;

test('unauthenticated guests are redirected from student routes with zero key leakage', async ({
  page,
}) => {
  for (const path of [
    '/belajar/X-01',
    '/belajar/X-01/00000000-0000-4000-8000-000000000001',
    '/belajar/remedial',
    '/kemajuan',
  ]) {
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp(`/masuk\\?next=${encodeURIComponent(path)}`));
    const html = await page.content();
    expect(html).not.toContain('question_keys');
    expect(html).not.toContain('correct_option_ids');
    expect(html).not.toContain('answer_spec');
  }
});

async function signInAsStudent(page: Page) {
  await page.goto('/masuk');
  await page.getByLabel('Email', { exact: true }).fill(STUDENT_EMAIL!);
  await page.getByLabel('Kata sandi', { exact: true }).fill(STUDENT_PASSWORD!);
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await expect(page).toHaveURL(/\/belajar$/, { timeout: 15_000 });
}

async function assertNoOverflowAndTouchTargets(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);

  const smallTargets = await page.evaluate(() => {
    const els = Array.from(document.querySelectorAll('a, button, input, textarea'));
    return els
      .filter((el) => {
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && rect.height < 43.5;
      })
      .map((el) => ({
        tag: el.tagName,
        text: el.textContent?.trim(),
        h: el.getBoundingClientRect().height,
      }));
  });
  expect(smallTargets).toEqual([]);
}

test.describe.serial('full student quiz session & mastery progression E2E (M4 + M5)', () => {
  test.skip(!STUDENT_EMAIL || !STUDENT_PASSWORD, 'Requires seeded local E2E student credentials');

  test('runs a complete session across all 4 question types with keypad, zero key leak, summary, resume, and restart', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await signInAsStudent(page);

    // S1 -> Drawer Detail Bab (Alur Belajar & Info & Level)
    await page
      .getByRole('button', { name: /Bab X-01/i })
      .first()
      .click();
    await expect(page).toHaveURL(/\/belajar\?bab=X-01/);
    const unitDrawer = page.getByRole('dialog');
    await expect(unitDrawer).toBeVisible();
    await unitDrawer.getByRole('tab', { name: 'Info & Level' }).click();
    await expect(unitDrawer.getByText('Level 1', { exact: true })).toBeVisible();
    await expect(unitDrawer.getByText('Level 4', { exact: true })).toBeVisible();
    await unitDrawer.getByRole('tab', { name: 'Alur Belajar' }).click();
    await assertNoOverflowAndTouchTargets(page);

    // Drawer -> MAT activity -> Lanjut (FR-LRN-3) -> QUIZ
    await unitDrawer
      .getByRole('link', { name: /Lanjutkan|Mulai|Ulangi/i })
      .first()
      .click();
    await expect(page).toHaveURL(/\/belajar\/X-01\/[0-9a-f-]+$/);
    await expect(
      page.getByRole('heading', { name: 'Pengantar Eksponen Dummy', exact: true }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Lanjut', exact: true }).click();

    // Now on S3 QUIZ session
    await expect(page.getByRole('progressbar', { name: 'Kemajuan sesi soal' })).toBeVisible({
      timeout: 15_000,
    });
    if (
      await page
        .getByRole('main')
        .getByText('Melanjutkan sesi sebelumnya.', { exact: true })
        .isVisible()
    ) {
      await page.getByRole('button', { name: 'Mulai sesi baru', exact: true }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await dialog.getByRole('button', { name: 'Mulai sesi baru', exact: true }).click();
      await expect(dialog).toBeHidden();
    }
    await expect(page.getByRole('banner').getByText('1 dari 4', { exact: true })).toBeVisible();

    // Verify ZERO key leakage before answering any question
    const initialHtml = await page.content();
    expect(initialHtml).not.toContain('PENJELASAN_RAHASIA_Q1');
    expect(initialHtml).not.toContain('PENJELASAN_RAHASIA_Q2');
    expect(initialHtml).not.toContain('PENJELASAN_RAHASIA_Q3');
    expect(initialHtml).not.toContain('correctOptionIds');
    expect(initialHtml).not.toContain('answer_spec');

    // Answer all 4 questions (50% automatic score -> FND stays in_progress, APP stays locked)
    for (let step = 0; step < 4; step++) {
      await expect(
        page.getByRole('banner').getByText(`${step + 1} dari 4`, { exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole('region', { name: `Soal ${step + 1}`, exact: true }),
      ).toBeVisible();
      await expect(page.getByRole('button', { name: /^(Cek|Kirim)$/ })).toBeVisible();
      const isLast = step === 3;

      if (await page.getByRole('radiogroup', { name: 'Pilihan jawaban' }).isVisible()) {
        await page.getByRole('radio', { name: /6/ }).click();
        await page.getByRole('button', { name: 'Cek', exact: true }).click();
        await expect(page.getByRole('heading', { name: 'Belum tepat', exact: true })).toBeVisible();
        await expect(
          page.getByText('Pangkat berarti perkalian berulang, bukan 2 dikali 3.', { exact: true }),
        ).toBeVisible();
        await page.getByRole('button', { name: 'Lihat langkah', exact: true }).click();
        await expect(page.getByText(/2 dikalikan 3 kali menghasilkan 8/)).toBeVisible();
      } else if (await page.getByText('Pilih semua yang benar', { exact: true }).isVisible()) {
        await page.getByRole('checkbox', { name: /^2$/ }).click();
        await page.getByRole('button', { name: 'Cek', exact: true }).click();
        await expect(
          page.getByRole('heading', { name: 'Sebagian benar', exact: true }),
        ).toBeVisible();
      } else if (await page.getByLabel('Nilai pecahan', { exact: true }).isVisible()) {
        const box1 = page.getByLabel('Nilai pecahan', { exact: true });
        await box1.click();
        const keypad1 = page.getByRole('region', { name: 'Keypad rumus untuk Nilai pecahan' });
        await expect(keypad1).toBeVisible();
        await keypad1.getByRole('button', { name: '1', exact: true }).click();
        await keypad1.getByRole('button', { name: 'Pecahan', exact: true }).click();
        await keypad1.getByRole('button', { name: '2', exact: true }).click();
        await expect(
          page.getByText('Pratinjau rumus:').first().locator('..').locator('.katex').first(),
        ).toBeVisible();

        const box2 = page.getByLabel('Bentuk logaritma', { exact: true });
        await box2.click();
        const keypad2 = page.getByRole('region', { name: 'Keypad rumus untuk Bentuk logaritma' });
        await expect(keypad2).toBeVisible();
        await keypad2.getByRole('button', { name: 'Logaritma dengan basis', exact: true }).click();
        await keypad2.getByRole('button', { name: '2', exact: true }).click();
        await keypad2.getByRole('button', { name: 'Geser kursor ke kanan', exact: true }).click();
        await keypad2.getByRole('button', { name: '8', exact: true }).click();
        await expect(
          page.getByText('Pratinjau rumus:').last().locator('..').locator('.katex').first(),
        ).toBeVisible();

        await keypad2.getByRole('button', { name: /^(Papan ketik|Ketik)$/ }).click();
        await expect(page.getByRole('button', { name: 'Keypad rumus', exact: true })).toBeVisible();
        await page.getByRole('button', { name: 'Keypad rumus', exact: true }).click();
        await expect(keypad2).toBeVisible();

        await keypad2.getByRole('button', { name: 'Cek jawaban', exact: true }).click();
        await expect(page.getByRole('heading', { name: 'Benar', exact: true })).toBeVisible();
      } else {
        await page
          .getByLabel('Jawaban uraian', { exact: true })
          .fill('Karena 2^n dibagi 2^n sama dengan 2^(n-n) = 2^0 = 1.');
        await page.getByRole('button', { name: 'Kirim', exact: true }).click();
        await expect(
          page.getByRole('heading', { name: 'Menunggu penilaian guru', exact: true }),
        ).toBeVisible();
      }

      await page
        .getByRole('button', { name: isLast ? 'Lihat hasil' : 'Lanjut', exact: true })
        .click();
    }

    // S4 Summary view (50% -> below 70% threshold, so no celebration sheet)
    await expect(page.getByRole('heading', { name: 'Sesi selesai', exact: true })).toBeVisible();
    await expect(page.getByText('50%', { exact: true })).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Soal untuk diulang', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Latihan remedial soal keliru', exact: true }),
    ).toBeVisible();

    // Restart session -> answer 1 question -> reload -> verifies automatic resume at 2 dari 4
    await page.getByRole('button', { name: 'Ulangi sesi', exact: true }).click();
    await expect(page.getByRole('banner').getByText('1 dari 4', { exact: true })).toBeVisible();

    if (await page.getByRole('radiogroup', { name: 'Pilihan jawaban' }).isVisible()) {
      await page.getByRole('radio').first().click();
      await page.getByRole('button', { name: 'Cek', exact: true }).click();
    } else if (await page.getByText('Pilih semua yang benar', { exact: true }).isVisible()) {
      await page.getByRole('checkbox').first().click();
      await page.getByRole('button', { name: 'Cek', exact: true }).click();
    } else if (await page.getByLabel('Nilai pecahan', { exact: true }).isVisible()) {
      await page.getByLabel('Nilai pecahan', { exact: true }).click();
      await page
        .getByRole('region', { name: 'Keypad rumus untuk Nilai pecahan' })
        .getByRole('button', { name: /^(Papan ketik|Ketik)$/ })
        .click();
      await page.getByLabel('Nilai pecahan', { exact: true }).fill('0.5');
      await page.getByLabel('Bentuk logaritma', { exact: true }).fill('log_2(8)');
      await page.getByRole('button', { name: 'Cek', exact: true }).click();
    } else {
      await page.getByLabel('Jawaban uraian', { exact: true }).fill('Jawaban uji resume.');
      await page.getByRole('button', { name: 'Kirim', exact: true }).click();
    }

    await expect(page.getByRole('button', { name: 'Lanjut', exact: true })).toBeVisible();
    await page.reload();
    await expect(
      page.getByRole('main').getByText('Melanjutkan sesi sebelumnya.', { exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('banner').getByText('2 dari 4', { exact: true })).toBeVisible();

    // Restart via confirmation dialog ("Mulai sesi baru" -> abandoned)
    await page.getByRole('button', { name: 'Mulai sesi baru', exact: true }).click();
    const restartDialog = page.getByRole('dialog');
    await expect(restartDialog).toBeVisible();
    await restartDialog.getByRole('button', { name: 'Mulai sesi baru', exact: true }).click();
    await expect(restartDialog).toBeHidden();
    await expect(page.getByRole('banner').getByText('1 dari 4', { exact: true })).toBeVisible();
  });

  test('resolves previously missed questions via /belajar/remedial with zero key leak (Stage 2B)', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await signInAsStudent(page);

    // /belajar shows calm remediation prompt when wrong questions exist
    await expect(page.getByRole('link', { name: 'Latihan remedial', exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Latihan remedial', exact: true }).click();
    await expect(page).toHaveURL(/\/belajar\/remedial$/);
    await expect(
      page.getByRole('heading', { name: 'Latihan remedial', exact: true }),
    ).toBeVisible();
    await assertNoOverflowAndTouchTargets(page);

    // Start remediation session
    await page.getByRole('button', { name: /Mulai latihan remedial/i }).click();
    await expect(
      page.getByRole('progressbar', { name: 'Kemajuan sesi latihan remedial' }),
    ).toBeVisible({
      timeout: 15_000,
    });

    const remHtml = await page.content();
    expect(remHtml).not.toContain('PENJELASAN_RAHASIA_Q1');
    expect(remHtml).not.toContain('PENJELASAN_RAHASIA_Q2');
    expect(remHtml).not.toContain('correctOptionIds');
    expect(remHtml).not.toContain('answer_spec');

    const totalMatch =
      (await page
        .getByRole('banner')
        .getByText(/1 dari \d+/)
        .textContent()) ?? '1 dari 2';
    const total = Number(totalMatch.split('dari')[1]?.trim() ?? '2');
    for (let step = 0; step < total; step++) {
      await expect(
        page.getByRole('banner').getByText(`${step + 1} dari ${total}`, { exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole('region', { name: `Soal ${step + 1}`, exact: true }),
      ).toBeVisible();
      const isLast = step === total - 1;
      if (await page.getByRole('radiogroup', { name: 'Pilihan jawaban' }).isVisible()) {
        await page.getByRole('radio', { name: /8/ }).click();
      } else if (
        await page
          .getByRole('main')
          .getByText('Pilih semua yang benar', { exact: true })
          .isVisible()
      ) {
        await page.getByRole('checkbox', { name: /^2$/ }).click();
        await page.getByRole('checkbox', { name: /^3$/ }).click();
      }
      await page.getByRole('button', { name: 'Cek', exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Benar', exact: true })).toBeVisible();
      await page
        .getByRole('button', { name: isLast ? 'Lihat hasil' : 'Lanjut', exact: true })
        .click();
    }

    await expect(
      page.getByRole('heading', { name: 'Latihan remedial selesai', exact: true }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(
      page
        .getByRole('main')
        .getByText(new RegExp(`${total} dari ${total} soal berhasil diperbaiki`)),
    ).toBeVisible();
    await assertNoOverflowAndTouchTargets(page);
  });

  test('achieves FND >= 70% with celebration sheet, unlocks APP, enforces locked server guard, and updates /kemajuan (M5)', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await signInAsStudent(page);

    // S1 checks: recommendation chip, curve map, grade filter, and Drawer Detail Bab
    await expect(page.getByText(/Saran guru/i).first()).toBeVisible();
    await page.getByRole('button', { name: 'Kelas XI', exact: true }).click();
    await expect(page.getByText('Belum ada bab pada kelas ini', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Semua', exact: true }).click();
    await assertNoOverflowAndTouchTargets(page);

    // Navigate to /belajar/X-01 (redirects to /belajar?bab=X-01 drawer) and verify APP is locked
    await page.goto('/belajar/X-01');
    await expect(page).toHaveURL(/\/belajar\?bab=X-01/);
    const lockedAppItem = page.locator('li[data-level="APP"]').first();
    await expect(lockedAppItem).toBeVisible();
    await expect(lockedAppItem.getByText(/Selesaikan Level 1: Dasar dulu/)).toBeVisible();
    const lockedAppId = await lockedAppItem.getAttribute('data-activity-id');
    expect(lockedAppId).toBeTruthy();

    await page.goto(`/belajar/X-01/${lockedAppId}`);
    await expect(
      page.getByRole('main').getByText('Sesi belum dapat dimulai', { exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('main').getByText(/masih terkunci/i)).toBeVisible();

    // Go back to X-01 drawer and open FND quiz
    await page.goto('/belajar?bab=X-01');
    const fndItem = page.locator('li[data-level="FND"]').first();
    await fndItem.getByRole('link').click();
    await expect(page.getByRole('progressbar', { name: 'Kemajuan sesi soal' })).toBeVisible({
      timeout: 15_000,
    });

    if (
      await page
        .getByRole('main')
        .getByText('Melanjutkan sesi sebelumnya.', { exact: true })
        .isVisible()
    ) {
      await page.getByRole('button', { name: 'Mulai sesi baru', exact: true }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await dialog.getByRole('button', { name: 'Mulai sesi baru', exact: true }).click();
      await expect(dialog).toBeHidden();
    }

    // Answer all 4 questions correctly (100% >= 70%)
    for (let step = 0; step < 4; step++) {
      await expect(
        page.getByRole('banner').getByText(`${step + 1} dari 4`, { exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole('region', { name: `Soal ${step + 1}`, exact: true }),
      ).toBeVisible();
      await expect(page.getByRole('button', { name: /^(Cek|Kirim)$/ })).toBeVisible();
      const isLast = step === 3;

      if (await page.getByRole('radiogroup', { name: 'Pilihan jawaban' }).isVisible()) {
        await page.getByRole('radio', { name: /8/ }).click();
        await page.getByRole('button', { name: 'Cek', exact: true }).click();
        await expect(page.getByRole('heading', { name: 'Benar', exact: true })).toBeVisible();
      } else if (await page.getByText('Pilih semua yang benar', { exact: true }).isVisible()) {
        await page.getByRole('checkbox', { name: /^2$/ }).click();
        await page.getByRole('checkbox', { name: /^3$/ }).click();
        await page.getByRole('button', { name: 'Cek', exact: true }).click();
        await expect(page.getByRole('heading', { name: 'Benar', exact: true })).toBeVisible();
      } else if (await page.getByLabel('Nilai pecahan', { exact: true }).isVisible()) {
        await page.getByLabel('Nilai pecahan', { exact: true }).click();
        await page
          .getByRole('region', { name: 'Keypad rumus untuk Nilai pecahan' })
          .getByRole('button', { name: /^(Papan ketik|Ketik)$/ })
          .click();
        await page.getByLabel('Nilai pecahan', { exact: true }).fill('0.5');
        await page.getByLabel('Bentuk logaritma', { exact: true }).fill('log_2(8)');
        await page.getByRole('button', { name: 'Cek', exact: true }).click();
        await expect(page.getByRole('heading', { name: 'Benar', exact: true })).toBeVisible();
      } else {
        await page
          .getByLabel('Jawaban uraian', { exact: true })
          .fill('2^0 = 2^(n-n) = 2^n / 2^n = 1.');
        await page.getByRole('button', { name: 'Kirim', exact: true }).click();
        await expect(
          page.getByRole('heading', { name: 'Menunggu penilaian guru', exact: true }),
        ).toBeVisible();
      }

      await page
        .getByRole('button', { name: isLast ? 'Lihat hasil' : 'Lanjut', exact: true })
        .click();
    }

    // S4 Celebration sheet appears for newly achieved Level 1
    const celebrationDialog = page.getByRole('dialog');
    await expect(celebrationDialog).toBeVisible();
    await expect(
      celebrationDialog.getByRole('heading', { name: 'Level 1 tercapai.', exact: true }),
    ).toBeVisible();
    await expect(celebrationDialog.getByText('Level 2: Penerapan sekarang terbuka')).toBeVisible();
    await celebrationDialog.getByRole('button', { name: 'Lanjut', exact: true }).click();
    await expect(celebrationDialog).toBeHidden();

    // Verify S4 summary shows 100% & earned XP
    await expect(page.getByText('100%', { exact: true })).toBeVisible();
    await expect(page.getByText('Poin didapat sesi ini', { exact: true })).toBeVisible();

    // Verify APP is now unlocked in Drawer (/belajar?bab=X-01)
    await page.goto('/belajar?bab=X-01');
    const unlockedAppItem = page.locator('li[data-level="APP"]').first();
    await expect(unlockedAppItem.getByRole('link')).toBeVisible();

    // Verify /kemajuan (S5) shows XP, streak, 7-day strip, achieved indicator, & completed recommendation
    await page.goto('/kemajuan');
    await expect(
      page.getByRole('heading', { name: 'Kemajuan belajar', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('main').getByText('Rangkaian 1 hari', { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('main').getByText('Selesai', { exact: true }).first(),
    ).toBeVisible();
    await assertNoOverflowAndTouchTargets(page);

    // Verify /profil (S6) shows teacher & explicit Keluar action
    await page.goto('/profil');
    await expect(page.getByRole('main').getByText('Guru Uji E2E', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Keluar', exact: true }).first()).toBeVisible();
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    for (const vp of VIEWPORTS) {
      test(`S1, S2, S5, S6 render cleanly without overflow or small targets (${vp.name}, ${colorScheme})`, async ({
        page,
      }) => {
        await page.emulateMedia({ colorScheme });
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await signInAsStudent(page);

        for (const route of [
          '/belajar',
          '/belajar/X-01',
          '/belajar/remedial',
          '/kemajuan',
          '/profil',
        ]) {
          await page.goto(route);
          await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
          await assertNoOverflowAndTouchTargets(page);
        }
      });
    }
  }
});
