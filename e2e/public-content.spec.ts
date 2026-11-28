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
      await expect(
        page.getByRole('heading', { name: /Belajar matematika SMA selangkah demi selangkah/i }),
      ).toBeVisible();
      await expect(page.getByRole('link', { name: /Mulai belajar/i })).toBeVisible();

      const overflowHome = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflowHome).toBe(false);

      const smallTargetsHome = await page.evaluate(() => {
        const els = Array.from(document.querySelectorAll('a, button, input'));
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
      expect(smallTargetsHome).toEqual([]);

      await page.goto('/unit');
      await expect(page.getByRole('heading', { name: /Katalog unit belajar/i })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Kelas X', exact: true })).toBeVisible();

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
  await expect(page.getByRole('link', { name: 'Kelas X', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );

  const response = await page.goto('/unit/UNIT-TIDAK-ADA');
  expect([200, 404]).toContain(response?.status());
  await expect(
    page.getByRole('heading', { name: /Unit belum tersedia untuk publik/i }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: /Lihat katalog unit/i })).toBeVisible();
});
