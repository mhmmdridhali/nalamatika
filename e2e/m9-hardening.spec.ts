import { expect, test, type Page } from '@playwright/test';

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD;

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

for (const colorScheme of ['light', 'dark'] as const) {
  for (const vp of VIEWPORTS) {
    test(`privacy policy and auth Helpdesk notice render cleanly (${vp.name}, ${colorScheme})`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme });
      await page.setViewportSize({ width: vp.width, height: vp.height });

      await page.goto('/kebijakan-privasi');
      await expect(
        page.getByRole('heading', { name: /Kebijakan privasi Nalamatika/i }),
      ).toBeVisible();
      await expect(
        page.getByRole('heading', { name: /Perlindungan siswa di bawah 18 tahun/i }),
      ).toBeVisible();
      await expect(
        page.locator('#hapus-data').getByText(/Helpdesk Resmi Nalamatika/i),
      ).toBeVisible();
      await assertNoOverflowAndTouchTargets(page);

      await page.goto('/masuk');
      await expect(
        page
          .getByText(/Helpdesk Resmi Nalamatika/i)
          .filter({ visible: true })
          .first(),
      ).toBeVisible();
      await expect(
        page
          .getByRole('link', { name: /Kebijakan privasi/i })
          .filter({ visible: true })
          .first(),
      ).toBeVisible();
      await assertNoOverflowAndTouchTargets(page);

      await page.goto('/daftar');
      await expect(
        page
          .getByText(/Helpdesk Resmi Nalamatika/i)
          .filter({ visible: true })
          .first(),
      ).toBeVisible();
      await assertNoOverflowAndTouchTargets(page);
    });
  }
}

test('security headers, health no-store, and /admin/sistem guest redirect are enforced', async ({
  page,
  request,
}) => {
  const homeRes = await request.get('/');
  expect(homeRes.status()).toBe(200);
  const headers = homeRes.headers();
  expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
  expect(headers['x-frame-options']).toBe('DENY');
  expect(headers['strict-transport-security']).toContain('max-age=');

  const healthRes = await request.get('/api/health');
  expect(healthRes.status()).toBe(200);
  expect(healthRes.headers()['cache-control']).toContain('no-store');

  await page.goto('/admin/sistem');
  await expect(page).toHaveURL(/\/masuk\?next=%2Fadmin%2Fsistem/);
});

test.describe('superadmin /admin/sistem management E2E (M9)', () => {
  test.skip(!ADMIN_EMAIL || !ADMIN_PASSWORD, 'Membutuhkan akun superadmin E2E lokal (CI).');

  test('superadmin monitors heartbeat, imports, and updates app_settings cleanly', async ({
    page,
  }) => {
    await page.goto('/masuk');
    await page.getByLabel('Email', { exact: true }).fill(ADMIN_EMAIL!);
    await page.getByLabel('Kata sandi', { exact: true }).fill(ADMIN_PASSWORD!);
    await page.getByRole('button', { name: 'Masuk', exact: true }).click();
    await expect(page).toHaveURL(/\/admin$/);

    await page.getByRole('link', { name: 'Sistem', exact: true }).first().click();
    await expect(page).toHaveURL(/\/admin\/sistem$/);
    await expect(
      page.getByRole('heading', { name: /Kesehatan dan pengaturan sistem/i }),
    ).toBeVisible();

    await page.getByRole('button', { name: /Perbarui heartbeat/i }).click();
    await expect(page.getByText(/Heartbeat database diperbarui/i)).toBeVisible();

    const sessionSizeInput = page.getByLabel('Ukuran sesi soal');
    await sessionSizeInput.fill('9');
    await page.getByRole('button', { name: /Simpan pengaturan/i }).click();
    await expect(page.getByText(/Pengaturan sistem disimpan/i)).toBeVisible();

    // Kembalikan ke default 8 agar tes lain tidak terpengaruh
    await sessionSizeInput.fill('8');
    await page.getByRole('button', { name: /Simpan pengaturan/i }).click();
    await expect(page.getByText(/Pengaturan sistem disimpan/i).last()).toBeVisible();
    await expect(page.getByText(/8 soal\/sesi/i)).toBeVisible();
  });
});
