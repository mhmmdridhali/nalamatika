import { expect, test, type Page } from '@playwright/test';

const VIEWPORTS = [
  { name: 'mobile-360', width: 360, height: 800 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'desktop-1024', width: 1024, height: 768 },
] as const;

async function assertNoOverflowAndTouchTargets(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);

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
}

test.describe('EkspoLog interactive widgets E2E (M8)', () => {
  test.skip(!process.env.E2E_STUDENT_EMAIL, 'Membutuhkan seed E2E lokal (CI).');

  for (const colorScheme of ['light', 'dark'] as const) {
    for (const vp of VIEWPORTS) {
      test(`X-01 and X-02 interactive widgets render cleanly without overflow or small targets (${vp.name}, ${colorScheme})`, async ({
        page,
      }) => {
        await page.emulateMedia({ colorScheme });
        await page.setViewportSize({ width: vp.width, height: vp.height });

        // 1. Unit X-01: Pohon Pembelahan & Eksplorasi Pertumbuhan Eksponen
        await page.goto('/unit/X-01');
        await expect(
          page.getByRole('heading', { name: /Pohon pembelahan eksponen/i }),
        ).toBeVisible();
        await expect(
          page.getByRole('heading', { name: /Eksplorasi pertumbuhan eksponen/i }),
        ).toBeVisible();
        await expect(page.locator('.katex').first()).toBeVisible();
        await expect(page.locator('svg[role="img"]').first()).toBeVisible();
        await assertNoOverflowAndTouchTargets(page);

        // Interaksi pada X-01 widget
        await page.getByRole('button', { name: 'n = 3', exact: true }).click();
        await expect(page.getByText(/8 simpul aktif/i)).toBeVisible();

        await page.getByRole('button', { name: 'Peluruhan (b = 0,5)' }).click();
        await expect(page.getByText(/Peluruhan \(monoton turun\)/i)).toBeVisible();

        // 2. Unit X-02: Jembatan Eksponen-Logaritma & Hubungan Invers
        await page.goto('/unit/X-02');
        await expect(
          page.getByRole('heading', { name: /Jembatan eksponen dan logaritma/i }),
        ).toBeVisible();
        await expect(
          page.getByRole('heading', { name: /Hubungan eksponen dan logaritma/i }),
        ).toBeVisible();
        await expect(page.locator('.katex').first()).toBeVisible();
        await expect(page.locator('svg[role="img"]').first()).toBeVisible();
        await assertNoOverflowAndTouchTargets(page);

        // Interaksi pada X-02 widget
        await page.getByRole('button', { name: 'Tambah Pangkat c' }).click();
        await expect(page.getByText(/Numerus \/ hasil = 16/i)).toBeVisible();

        await page.getByRole('button', { name: 'Basis 3', exact: true }).click();
        await expect(page.getByText(/P\(1; 3\)/i)).toBeVisible();
      });
    }
  }
});
