import { test, expect } from '@playwright/test';
import { pointerDrag } from './helpers.js';

/** Read the inline `grid-template-columns` of the (single) rendered container. */
async function containerColumns(page: import('@playwright/test').Page): Promise<string> {
  return page.locator('[data-component-type="Container"] [data-empty]').first().evaluate((el) => {
    return (el as HTMLElement).style.gridTemplateColumns;
  });
}

test.describe('Responsive layout', () => {
  test('user builds a responsive grid that changes per breakpoint', async ({ page }) => {
    await page.goto('/');

    // 1. Add a Container (auto-selected) and make it a grid.
    await pointerDrag(page, page.locator('[data-block="Container"]'), page.locator('[data-canvas]'));
    await page.locator('[data-control="display"] [data-value="grid"]').click();

    // 2. Set 3 columns on desktop (default breakpoint).
    const addColumn = page.locator('[data-control="gridTemplateColumns"] [data-track-add]');
    await addColumn.click();
    await addColumn.click();
    await addColumn.click();
    expect(await containerColumns(page)).toBe('1fr 1fr 1fr');

    // 3. Switch to mobile and reduce to 1 column (writes the mobile override).
    await page.locator('[data-device="mobile"]').click();
    await expect(page.locator('[data-editing-breakpoint="mobile"]')).toBeVisible();
    // Remove the last two tracks (indices shift as we remove from the end).
    await page.locator('[data-control="gridTemplateColumns"] [data-track-remove="2"]').click();
    await page.locator('[data-control="gridTemplateColumns"] [data-track-remove="1"]').click();

    // 4. Verify the grid differs per breakpoint.
    expect(await containerColumns(page)).toBe('1fr'); // mobile
    await page.locator('[data-device="desktop"]').click();
    expect(await containerColumns(page)).toBe('1fr 1fr 1fr'); // desktop preserved

    // 5. Add 3 Images into the container.
    for (let i = 0; i < 3; i++) {
      await pointerDrag(
        page,
        page.locator('[data-block="Image"]'),
        page.locator('[data-component-type="Container"]'),
      );
    }
    await expect(page.locator('[data-canvas] img')).toHaveCount(3);
  });

  test('flexbox centering applies', async ({ page }) => {
    await page.goto('/');
    await pointerDrag(page, page.locator('[data-block="Container"]'), page.locator('[data-canvas]'));

    await page.locator('[data-control="display"] [data-value="flex"]').click();
    await page.locator('[data-control="justifyContent"]').selectOption('center');
    await page.locator('[data-control="alignItems"]').selectOption('center');

    const box = page.locator('[data-component-type="Container"] [data-empty]').first();
    await expect(box).toHaveCSS('justify-content', 'center');
    await expect(box).toHaveCSS('align-items', 'center');
  });
});
