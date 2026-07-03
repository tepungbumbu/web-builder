import { test, expect } from '@playwright/test';
import galleryDoc from './gallery-doc.json' assert { type: 'json' };

/**
 * QG6 visual regression: a gallery containing one of every component type,
 * seeded into the editor and screenshotted through the preview (which renders
 * the real static output) in both light and dark themes. Baselines regenerate
 * with `--update-snapshots`.
 */
for (const mode of ['light', 'dark'] as const) {
  test(`component gallery — ${mode} theme`, async ({ page }) => {
    await page.addInitScript((doc) => {
      localStorage.setItem('builder:document:v1', JSON.stringify(doc));
    }, galleryDoc);
    await page.goto('/');

    if (mode === 'dark') {
      await page.locator('[data-action="toggle-theme-mode"]').click();
    }
    await page.locator('[data-action="toggle-preview"]').click();

    const frame = page.frameLocator('[data-preview-frame]');
    // Sanity: all 35 root components rendered (each root node carries data-cid).
    await expect(frame.locator('body > [data-cid]')).toHaveCount(35);

    await expect(page.locator('[data-preview-frame]')).toHaveScreenshot(`gallery-${mode}.png`, {
      maxDiffPixelRatio: 0.03,
    });
  });
}
