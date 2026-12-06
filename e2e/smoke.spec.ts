import { expect, test } from '@playwright/test';

const VIEWPORTS = [
  { name: 'mobile-360', width: 360, height: 800 },
  { name: 'desktop-1280', width: 1280, height: 800 },
] as const;

for (const vp of VIEWPORTS) {
  test(`landing page renders cleanly without horizontal overflow (${vp.name})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto('/');

    await expect(page.getByRole('heading', { level: 1, name: /NalaMatika/i })).toBeVisible();
    await expect(page.getByText(/Bernalar dengan Matematika/i).first()).toBeVisible();

    await expect(page.getByRole('button', { name: /Level 1 · Dasar/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Level 4 · Mahir/i })).toBeVisible();

    const overflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth;
    });
    expect(overflow).toBe(false);
  });
}

test('GET /api/health returns 200 ok', async ({ request }) => {
  const response = await request.get('/api/health');
  expect(response.status()).toBe(200);
  const body = await response.json();
  expect(body).toMatchObject({
    ok: true,
    service: 'nalamatika',
    status: 'ok',
  });
  expect(typeof body.timestamp).toBe('string');
});
