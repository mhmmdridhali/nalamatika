import { expect, test } from '@playwright/test';

const VIEWPORTS = [
  { name: 'mobile-360', width: 360, height: 800 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'desktop-1024', width: 1024, height: 768 },
  { name: 'desktop-1280', width: 1280, height: 800 },
] as const;

for (const colorScheme of ['light', 'dark'] as const) {
  for (const vp of VIEWPORTS) {
    test(`auth pages render cleanly without horizontal overflow (${vp.name}, ${colorScheme})`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme });
      await page.setViewportSize({ width: vp.width, height: vp.height });

      await page.goto('/masuk');
      await expect(page.getByRole('heading', { name: /Masuk ke Nalamatika/i })).toBeVisible();
      await expect(page.getByRole('button', { name: /Lanjut dengan Google/i })).toBeVisible();

      const overflowMasuk = await page.evaluate(() => {
        return document.documentElement.scrollWidth > document.documentElement.clientWidth;
      });
      expect(overflowMasuk).toBe(false);

      // Pastikan seluruh tombol & link interaktif pada /masuk memenuhi target sentuh >= 44px
      const smallTargets = await page.evaluate(() => {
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
      expect(smallTargets).toEqual([]);

      // Switch to Daftar tab
      await page.getByRole('tab', { name: 'Daftar' }).click();
      await expect(page.getByRole('heading', { name: /Buat akun Nalamatika/i })).toBeVisible();

      const overflowDaftar = await page.evaluate(() => {
        return document.documentElement.scrollWidth > document.documentElement.clientWidth;
      });
      expect(overflowDaftar).toBe(false);
    });
  }
}

test('protected routes redirect unauthenticated guests to /masuk with internal next param', async ({
  page,
}) => {
  for (const protectedPath of [
    '/gabung',
    '/belajar',
    '/guru/konten',
    '/guru/pengaturan',
    '/admin',
    '/admin/guru',
    '/admin/siswa',
    '/admin/konten',
    '/admin/sistem',
  ]) {
    await page.goto(protectedPath);
    await expect(page).toHaveURL(new RegExp(`/masuk\\?next=${encodeURIComponent(protectedPath)}`));
  }
});

test('external next parameter is ignored safely on /masuk', async ({ page }) => {
  await page.goto('/masuk?next=https://evil.example.com');
  await expect(page.getByRole('heading', { name: /Masuk ke Nalamatika/i })).toBeVisible();
  const hiddenNext = await page.locator('input[name="next"]').first().inputValue();
  expect(hiddenNext).toBe('');
});
