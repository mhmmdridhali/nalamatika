import { expect, test, type Page } from '@playwright/test';

const STUDENT_EMAIL = process.env.E2E_STUDENT_EMAIL;
const STUDENT_PASSWORD = process.env.E2E_STUDENT_PASSWORD;

const VIEWPORTS = [
  { name: 'mobile-360', width: 360, height: 800 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'desktop-1024', width: 1024, height: 768 },
] as const;

test('unauthenticated guests are redirected from student session routes with zero key leakage', async ({
  page,
}) => {
  for (const path of ['/belajar/X-01', '/belajar/X-01/00000000-0000-4000-8000-000000000001']) {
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
  await expect(page).toHaveURL(/\/belajar$/);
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
        return rect.width > 0 && rect.height > 0 && rect.height < 44;
      })
      .map((el) => ({
        tag: el.tagName,
        text: el.textContent?.trim(),
        h: el.getBoundingClientRect().height,
      }));
  });
  expect(smallTargets).toEqual([]);
}

test.describe('full student quiz session E2E (M4)', () => {
  test.skip(!STUDENT_EMAIL || !STUDENT_PASSWORD, 'Requires seeded local E2E student credentials');

  test('runs a complete session across all 4 question types with keypad, zero key leak, summary, resume, and restart', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signInAsStudent(page);

    // S1 -> S2
    await page.getByRole('link', { name: /X-01/i }).click();
    await expect(page).toHaveURL(/\/belajar\/X-01$/);
    await expect(page.getByText('Foundation')).toBeVisible();
    await expect(page.getByText('Mastery')).toBeVisible();
    await assertNoOverflowAndTouchTargets(page);

    // S2 -> MAT activity -> Lanjut (FR-LRN-3) -> QUIZ
    await page
      .getByRole('link', { name: /Lanjutkan|Mulai|Ulangi/i })
      .first()
      .click();
    await expect(page).toHaveURL(/\/belajar\/X-01\/[0-9a-f-]+$/);
    await expect(page.getByRole('heading', { name: 'Pengantar Eksponen Dummy' })).toBeVisible();
    await page.getByRole('button', { name: 'Lanjut', exact: true }).click();

    // Now on S3 QUIZ session
    await expect(page.getByText(/1 dari 4/)).toBeVisible();

    // Verify ZERO key leakage before answering any question
    const initialHtml = await page.content();
    expect(initialHtml).not.toContain('PENJELASAN_RAHASIA_Q1');
    expect(initialHtml).not.toContain('PENJELASAN_RAHASIA_Q2');
    expect(initialHtml).not.toContain('PENJELASAN_RAHASIA_Q3');
    expect(initialHtml).not.toContain('correctOptionIds');
    expect(initialHtml).not.toContain('answer_spec');

    // Answer all 4 questions regardless of random shuffle order
    for (let step = 0; step < 4; step++) {
      await expect(page.getByText(new RegExp(`${step + 1} dari 4`))).toBeVisible();
      const isLast = step === 3;

      if (await page.getByRole('radiogroup', { name: 'Pilihan jawaban' }).isVisible()) {
        // MCQ: intentionally pick '6' to verify optionFeedback, Lihat langkah, and S4 review list
        await page.getByRole('radio', { name: /6/ }).click();
        await page.getByRole('button', { name: 'Cek', exact: true }).click();
        await expect(page.getByRole('heading', { name: 'Belum tepat' })).toBeVisible();
        await expect(
          page.getByText('Pangkat berarti perkalian berulang, bukan 2 dikali 3.'),
        ).toBeVisible();
        await page.getByRole('button', { name: 'Lihat langkah' }).click();
        await expect(page.getByText(/2 dikalikan 3 kali menghasilkan 8/)).toBeVisible();
      } else if (await page.getByText('Pilih semua yang benar').isVisible()) {
        // MCQ Complex: pick only '2' (partial credit!)
        await page.getByRole('checkbox', { name: /^2$/ }).click();
        await page.getByRole('button', { name: 'Cek', exact: true }).click();
        await expect(page.getByRole('heading', { name: 'Sebagian benar' })).toBeVisible();
      } else if (await page.getByLabel('Nilai pecahan').isVisible()) {
        // Short answer multi-box + custom < 5 KB MathKeypad + KaTeX log preview
        const box1 = page.getByLabel('Nilai pecahan');
        await box1.click();
        const keypad1 = page.getByRole('region', { name: 'Keypad rumus untuk Nilai pecahan' });
        await expect(keypad1).toBeVisible();
        await keypad1.getByRole('button', { name: '1', exact: true }).click();
        await keypad1.getByRole('button', { name: 'Pecahan' }).click();
        await keypad1.getByRole('button', { name: '2', exact: true }).click();
        await expect(
          page.getByText('Pratinjau rumus:').first().locator('..').locator('.katex'),
        ).toBeVisible();

        const box2 = page.getByLabel('Bentuk logaritma');
        await box2.click();
        const keypad2 = page.getByRole('region', { name: 'Keypad rumus untuk Bentuk logaritma' });
        await expect(keypad2).toBeVisible();
        await keypad2.getByRole('button', { name: 'Logaritma dengan basis' }).click();
        await keypad2.getByRole('button', { name: '2', exact: true }).click();
        await keypad2.getByRole('button', { name: 'Geser kursor ke kanan' }).click();
        await keypad2.getByRole('button', { name: '8', exact: true }).click();
        await expect(
          page.getByText('Pratinjau rumus:').last().locator('..').locator('.katex'),
        ).toBeVisible();

        // Test toggling to system keyboard and back
        await keypad2.getByRole('button', { name: 'Papan ketik' }).click();
        await expect(page.getByRole('button', { name: 'Keypad rumus' })).toBeVisible();
        await page.getByRole('button', { name: 'Keypad rumus' }).click();
        await page.getByLabel('Bentuk logaritma').click();

        await page
          .getByRole('region', { name: 'Keypad rumus untuk Bentuk logaritma' })
          .getByRole('button', { name: 'Cek jawaban' })
          .click();
        await expect(page.getByRole('heading', { name: 'Benar' })).toBeVisible();
      } else {
        // Essay
        await page
          .getByLabel('Jawaban uraian')
          .fill('Karena 2^n dibagi 2^n sama dengan 2^(n-n) = 2^0 = 1.');
        await page.getByRole('button', { name: 'Kirim', exact: true }).click();
        await expect(page.getByRole('heading', { name: 'Menunggu penilaian guru' })).toBeVisible();
      }

      await page
        .getByRole('button', { name: isLast ? 'Lihat hasil' : 'Lanjut', exact: true })
        .click();
    }

    // S4 Summary view
    await expect(page.getByRole('heading', { name: 'Sesi selesai' })).toBeVisible();
    await expect(page.getByText('50%')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Soal untuk diulang' })).toBeVisible();
    await expect(
      page.getByText(/Terdapat jawaban uraian yang menunggu penilaian guru/),
    ).toBeVisible();

    // Restart session -> answer 1 question -> reload -> verifies automatic resume at 2 dari 4
    await page.getByRole('button', { name: 'Ulangi sesi' }).click();
    await expect(page.getByText('1 dari 4')).toBeVisible();

    if (await page.getByRole('radiogroup', { name: 'Pilihan jawaban' }).isVisible()) {
      await page.getByRole('radio').first().click();
      await page.getByRole('button', { name: 'Cek', exact: true }).click();
    } else if (await page.getByText('Pilih semua yang benar').isVisible()) {
      await page.getByRole('checkbox').first().click();
      await page.getByRole('button', { name: 'Cek', exact: true }).click();
    } else if (await page.getByLabel('Nilai pecahan').isVisible()) {
      await page.getByLabel('Nilai pecahan').click();
      await page
        .getByRole('region', { name: 'Keypad rumus untuk Nilai pecahan' })
        .getByRole('button', { name: 'Papan ketik' })
        .click();
      await page.getByLabel('Nilai pecahan').fill('0.5');
      await page.getByLabel('Bentuk logaritma').fill('log_2(8)');
      await page.getByRole('button', { name: 'Cek', exact: true }).click();
    } else {
      await page.getByLabel('Jawaban uraian').fill('Jawaban uji resume.');
      await page.getByRole('button', { name: 'Kirim', exact: true }).click();
    }

    await expect(page.getByRole('button', { name: 'Lanjut', exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByText('Melanjutkan sesi sebelumnya.')).toBeVisible();
    await expect(page.getByText('2 dari 4')).toBeVisible();

    // Restart via confirmation dialog ("Mulai sesi baru" -> abandoned)
    await page.getByRole('button', { name: 'Mulai sesi baru' }).click();
    const restartDialog = page.getByRole('dialog');
    await expect(restartDialog).toBeVisible();
    await restartDialog.getByRole('button', { name: 'Mulai sesi baru' }).click();
    await expect(page.getByText('1 dari 4')).toBeVisible();
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    for (const vp of VIEWPORTS) {
      test(`S2 unit detail renders cleanly without overflow or small targets (${vp.name}, ${colorScheme})`, async ({
        page,
      }) => {
        await page.emulateMedia({ colorScheme });
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await signInAsStudent(page);
        await page.goto('/belajar/X-01');
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await assertNoOverflowAndTouchTargets(page);
      });
    }
  }
});
