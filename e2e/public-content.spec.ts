import { expect, test } from '@playwright/test';

const VIEWPORTS = [
  { name: 'mobile-360', width: 360, height: 800 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'desktop-1024', width: 1024, height: 768 },
] as const;

for (const colorScheme of ['light', 'dark'] as const) {
  for (const vp of VIEWPORTS) {
    test(`public L1 and L2 render cleanly without overflow or small touch targets (${vp.name}, ${colorScheme})`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme });
      await page.setViewportSize({ width: vp.width, height: vp.height });

      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1, name: /NalaMatika/i })).toBeVisible();
      await expect(page.getByRole('link', { name: /Lihat Katalog Bab/i }).first()).toBeVisible();
      await expect(page.getByRole('link', { name: /Jelajahi semua widget/i })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Widget', exact: true }).first()).toBeVisible();

      const overflowHome = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflowHome).toBe(false);

      const smallTargetsHome = await page.evaluate(() => {
        const els = Array.from(document.querySelectorAll('a, button, input'));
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
      expect(smallTargetsHome).toEqual([]);

      await page.goto('/widget');
      await expect(
        page.getByRole('heading', { level: 1, name: /Pustaka widget interaktif/i }),
      ).toBeVisible();

      const overflowWidgets = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflowWidgets).toBe(false);

      const smallTargetsWidgets = await page.evaluate(() => {
        const els = Array.from(document.querySelectorAll('a, button, input, select'));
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
      expect(smallTargetsWidgets).toEqual([]);

      const htmlWidgets = await page.content();
      expect(htmlWidgets).not.toContain('question_keys');
      expect(htmlWidgets).not.toContain('correct_option_ids');
      expect(htmlWidgets).not.toContain('answer_spec');

      await page.goto('/unit');
      await expect(page).toHaveURL(/\/#katalog/);
      await expect(
        page.getByRole('heading', { name: /Pilih kelas dan langsung baca materinya/i }),
      ).toBeVisible();
      await expect(page.getByRole('button', { name: /Kelas X/i }).first()).toBeVisible();

      const overflowCatalog = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflowCatalog).toBe(false);

      // Verify zero question/key payloads appear in public HTML
      const html = await page.content();
      expect(html).not.toContain('question_keys');
      expect(html).not.toContain('correct_option_ids');
      expect(html).not.toContain('answer_spec');
    });
  }
}

test('L2 grade filter and L3 unavailable unit state behave properly', async ({ page }) => {
  await page.goto('/unit?kelas=10');
  await expect(page).toHaveURL(/\/\?kelas=10#katalog/);
  await expect(page.getByRole('button', { name: /Kelas X/i }).first()).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  const response = await page.goto('/unit/UNIT-TIDAK-ADA');
  expect([200, 404]).toContain(response?.status());
  await expect(
    page.getByRole('heading', { name: /Bab belum tersedia untuk publik/i }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: /Kembali ke katalog bab/i })).toBeVisible();
});

test('public /widget library supports filtering, pagination, and interactive modal sandbox without teacher actions', async ({
  page,
}) => {
  await page.goto('/widget');
  await expect(
    page.getByRole('heading', { level: 1, name: /Pustaka widget interaktif/i }),
  ).toBeVisible();
  await expect(page.getByText(/12 dari 12 widget/i)).toBeVisible();

  // Navigasi ke halaman 2 paginasi lalu filter
  await page.getByRole('button', { name: 'Halaman 2', exact: true }).click();
  await expect(page.getByText(/Menampilkan 7–12 dari 12 widget/i)).toBeVisible();

  await page.getByLabel('Filter berdasarkan bab').selectOption('X-10');
  await expect(page.getByText(/1 dari 12 widget/i)).toBeVisible();

  await page.getByRole('button', { name: /Reset filter/i }).click();
  await expect(page.getByText(/12 dari 12 widget/i)).toBeVisible();

  await page.getByLabel('Cari widget di pustaka').fill('Peluang');
  await expect(page.getByText(/1 dari 12 widget/i)).toBeVisible();

  // Buka modal sandbox fokus showcase (tanpa CTA distraksi maupun aksi guru)
  await page
    .getByRole('button', { name: /Coba & lihat detail/i })
    .first()
    .click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText(/Tips eksplorasi/i)).toBeVisible();
  await expect(dialog.locator('svg[role="img"]').first()).toBeVisible();

  await expect(dialog.getByRole('button', { name: /Salin tautan/i })).toHaveCount(0);
  await expect(dialog.getByRole('link', { name: /Masuk untuk latihan soal/i })).toHaveCount(0);
  await expect(dialog.getByText(/Cara menyematkan ke materi pelajaran/i)).toHaveCount(0);
  await expect(dialog.getByRole('link', { name: /Buka manajemen konten/i })).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'Tutup', exact: true })).toHaveCount(0);

  await dialog.getByRole('button', { name: 'Tutup dialog' }).click();
  await expect(dialog).toBeHidden();
});
