import { test, expect } from '@playwright/test';
import { pointerDrag } from './helpers.js';

/** Count the tracks in a computed `grid-template-columns` value. */
function trackCount(value: string): number {
  return value.trim() === '' || value === 'none' ? 0 : value.trim().split(/\s+/).length;
}

test.describe('Publish workflow', () => {
  test('build a responsive grid, preview it, and verify structure + CSS', async ({ page }) => {
    await page.goto('/');

    // 1. Build: a grid container with three text boxes.
    await pointerDrag(page, page.locator('[data-block="Container"]'), page.locator('[data-canvas]'));
    await page.locator('[data-control="display"] [data-value="grid"]').click();
    const addCol = page.locator('[data-control="gridTemplateColumns"] [data-track-add]');
    await addCol.click();
    await addCol.click();
    await addCol.click(); // 3 columns on desktop

    // 1 column on mobile.
    await page.locator('[data-device="mobile"]').click();
    await page.locator('[data-control="gridTemplateColumns"] [data-track-remove="2"]').click();
    await page.locator('[data-control="gridTemplateColumns"] [data-track-remove="1"]').click();
    await page.locator('[data-device="desktop"]').click();

    for (let i = 0; i < 3; i++) {
      await pointerDrag(
        page,
        page.locator('[data-block="Text"]'),
        page.locator('[data-component-type="Container"]'),
      );
    }

    // 2. Publish → preview (the iframe srcDoc is the exact rendered output).
    await page.locator('[data-action="toggle-preview"]').click();
    const frame = page.frameLocator('[data-preview-frame]');

    // 3. Verify HTML structure inside the published document.
    await expect(frame.locator('[data-cid]').first()).toBeVisible();
    await expect(frame.locator('p')).toHaveCount(3);

    // 4. Verify responsive CSS: 3 columns on desktop.
    await page.locator('[data-preview-device="desktop"]').click();
    const desktopCols = await frame
      .locator('[data-cid]')
      .first()
      .evaluate((el) => getComputedStyle(el).gridTemplateColumns);
    expect(trackCount(desktopCols)).toBe(3);

    // 5. …and 1 column on mobile.
    await page.locator('[data-preview-device="mobile"]').click();
    const mobileCols = await frame
      .locator('[data-cid]')
      .first()
      .evaluate((el) => getComputedStyle(el).gridTemplateColumns);
    expect(trackCount(mobileCols)).toBe(1);
  });

  test('preview mode hides editor chrome and shows a read-only frame', async ({ page }) => {
    await page.goto('/');
    // The palette + canvas are visible in edit mode.
    await expect(page.locator('[data-canvas]')).toBeVisible();
    await expect(page.locator('[data-block="Heading"]')).toBeVisible();

    await page.locator('[data-action="toggle-preview"]').click();

    // In preview mode the editor chrome is gone and the frame is present.
    await expect(page.locator('[data-preview-frame]')).toBeVisible();
    await expect(page.locator('[data-canvas]')).toHaveCount(0);
    await expect(page.locator('[data-block="Heading"]')).toHaveCount(0);
  });
});
