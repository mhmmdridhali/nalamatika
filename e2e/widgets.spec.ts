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

test.describe('EkspoLog & Kelas X interactive widgets E2E', () => {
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
        await expect(page.getByRole('main').getByText(/8 simpul aktif/i)).toBeVisible();

        await page.getByRole('button', { name: 'Peluruhan (b = 0,5)' }).click();
        await expect(
          page.getByRole('main').getByText(/Peluruhan \(monoton turun\)/i),
        ).toBeVisible();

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
        await expect(page.getByRole('main').getByText(/Numerus \/ hasil = 16/i)).toBeVisible();

        await page.getByRole('button', { name: 'Basis 3', exact: true }).click();
        await expect(page.getByRole('main').getByText(/P\(1; 3\)/i)).toBeVisible();
      });

      test(`X-03, X-04, X-05, and X-08 interactive widgets render cleanly without overflow or small targets (${vp.name}, ${colorScheme})`, async ({
        page,
      }) => {
        await page.emulateMedia({ colorScheme });
        await page.setViewportSize({ width: vp.width, height: vp.height });

        // 3. Unit X-03: Barisan dan Deret
        await page.goto('/unit/X-03');
        await expect(
          page.getByRole('heading', { name: /Eksplorasi barisan dan deret/i }),
        ).toBeVisible();
        await expect(page.locator('.katex').first()).toBeVisible();
        await expect(page.locator('svg[role="img"]').first()).toBeVisible();
        await assertNoOverflowAndTouchTargets(page);

        await page.getByRole('button', { name: 'Geometri konvergen' }).click();
        await expect(
          page.getByRole('main').getByText(/Konvergen \(\|r\| = 0,5 < 1\)/i),
        ).toBeVisible();
        await page.getByRole('button', { name: 'Panduan' }).first().click();
        await expect(page.getByRole('main').getByText(/Cara kustomisasi widget/i)).toBeVisible();
        await page
          .getByRole('button', { name: /Atur nilai presisi/i })
          .first()
          .click();
        await expect(page.getByRole('slider', { name: /Suku pertama a/i })).toBeVisible();
        await assertNoOverflowAndTouchTargets(page);

        // 4. Unit X-04: Garis Bilangan Pertidaksamaan & Nilai Mutlak
        await page.goto('/unit/X-04');
        await expect(
          page.getByRole('heading', { name: /Garis bilangan pertidaksamaan & nilai mutlak/i }),
        ).toBeVisible();
        await expect(page.locator('.katex').first()).toBeVisible();
        await expect(page.locator('svg[role="img"]').first()).toBeVisible();
        await assertNoOverflowAndTouchTargets(page);

        await page.getByRole('button', { name: /\|x - 2\| < 3/i }).click();
        await expect(
          page
            .getByRole('region', { name: 'Garis bilangan pertidaksamaan' })
            .getByText(/Memenuhi HP/i),
        ).toBeVisible();
        await assertNoOverflowAndTouchTargets(page);

        // 5. Unit X-05: SPLDV & PtLDV
        await page.goto('/unit/X-05');
        await expect(
          page.getByRole('heading', { name: /Eksplorasi SPLDV dan daerah penyelesaian PtLDV/i }),
        ).toBeVisible();
        await expect(page.locator('.katex').first()).toBeVisible();
        await expect(page.locator('svg[role="img"]').first()).toBeVisible();
        await assertNoOverflowAndTouchTargets(page);

        await page.getByRole('button', { name: 'DHP 2 pertidaksamaan' }).click();
        await expect(page.getByRole('main').getByText(/Titik Uji di Dalam DHP/i)).toBeVisible();
        await assertNoOverflowAndTouchTargets(page);

        // 6. Unit X-08: Lingkaran Satuan & Sudut Istimewa
        await page.goto('/unit/X-08');
        await expect(
          page.getByRole('heading', { name: /Lingkaran satuan dan sudut istimewa/i }),
        ).toBeVisible();
        await expect(page.locator('.katex').first()).toBeVisible();
        await expect(page.locator('svg[role="img"]').first()).toBeVisible();
        await assertNoOverflowAndTouchTargets(page);

        await page.getByRole('button', { name: '90°', exact: true }).click();
        await expect(page.getByRole('main').getByText(/Tak terdefinisi/i)).toBeVisible();
        await assertNoOverflowAndTouchTargets(page);
      });

      test(`X-06, X-07, X-09, and X-10 interactive widgets render cleanly without overflow or small targets (${vp.name}, ${colorScheme})`, async ({
        page,
      }) => {
        await page.emulateMedia({ colorScheme });
        await page.setViewportSize({ width: vp.width, height: vp.height });

        // 7. Unit X-06: Relasi, Fungsi, dan Grafik
        await page.goto('/unit/X-06');
        await expect(
          page.getByRole('heading', { name: /Eksplorasi relasi, fungsi, dan grafik/i }),
        ).toBeVisible();
        await expect(page.locator('.katex').first()).toBeVisible();
        await expect(page.locator('svg[role="img"]').first()).toBeVisible();
        await assertNoOverflowAndTouchTargets(page);

        await page.getByRole('button', { name: 'Uji Garis Vertikal' }).click();
        await page.getByRole('button', { name: /Lingkaran/i }).click();
        await expect(page.getByRole('main').getByText(/Gagal Uji Garis Vertikal/i)).toBeVisible();
        await assertNoOverflowAndTouchTargets(page);

        // 8. Unit X-07: Grafik Fungsi Kuadrat
        await page.goto('/unit/X-07');
        await expect(
          page.getByRole('heading', { name: /Eksplorasi grafik fungsi kuadrat/i }),
        ).toBeVisible();
        await expect(page.locator('.katex').first()).toBeVisible();
        await expect(page.locator('svg[role="img"]').first()).toBeVisible();
        await assertNoOverflowAndTouchTargets(page);

        await page.getByRole('button', { name: /D = 0/i }).click();
        await expect(page.getByRole('main').getByText(/menyinggung sumbu-x/i)).toBeVisible();
        await assertNoOverflowAndTouchTargets(page);

        // 9. Unit X-09: Statistika & Sebaran Data
        await page.goto('/unit/X-09');
        await expect(
          page.getByRole('heading', { name: /Eksplorasi statistika dan sebaran data/i }),
        ).toBeVisible();
        await expect(page.locator('.katex').first()).toBeVisible();
        await expect(page.locator('svg[role="img"]').first()).toBeVisible();
        await assertNoOverflowAndTouchTargets(page);

        await page.getByRole('button', { name: /Uji pencilan/i }).click();
        await expect(page.getByRole('main').getByText(/Condong ke kanan/i)).toBeVisible();
        await assertNoOverflowAndTouchTargets(page);

        // 10. Unit X-10: Simulasi Peluang Dasar
        await page.goto('/unit/X-10');
        await expect(
          page.getByRole('heading', { name: /Simulasi lempar koin, dadu, dan peluang dasar/i }),
        ).toBeVisible();
        await expect(page.locator('.katex').first()).toBeVisible();
        await expect(page.locator('svg[role="img"]').first()).toBeVisible();
        await assertNoOverflowAndTouchTargets(page);

        await page.getByRole('button', { name: 'Lempar 10×' }).click();
        await expect(page.getByRole('main').getByText(/N = 10 percobaan/i)).toBeVisible();
        await assertNoOverflowAndTouchTargets(page);
      });
    }
  }
});
