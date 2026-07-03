import { test, expect } from '@playwright/test';
import { pointerDrag } from './helpers.js';

/**
 * QG7 multi-page: create pages in the UI and verify per-page documents are
 * preserved when switching (spec 7.3).
 */
test('create pages and switch between them, preserving content', async ({ page }) => {
  await page.goto('/');

  // Home starts with one page.
  await expect(page.locator('[data-page-select] option')).toHaveCount(1);

  // Add content on Home.
  await pointerDrag(page, page.locator('[data-block="Heading"]'), page.locator('[data-canvas]'));
  await expect(page.locator('[data-canvas] h1')).toHaveCount(1);

  // Add two more pages.
  await page.locator('[data-action="add-page"]').click();
  await page.locator('[data-action="add-page"]').click();
  await expect(page.locator('[data-page-select] option')).toHaveCount(3);

  // The newest page is empty.
  await expect(page.locator('[data-canvas] h1')).toHaveCount(0);

  // Switch back to Home (first option) — its heading is preserved.
  const homeValue = await page.locator('[data-page-select] option').first().getAttribute('value');
  await page.locator('[data-page-select]').selectOption(homeValue ?? '');
  await expect(page.locator('[data-canvas] h1')).toHaveCount(1);
});
