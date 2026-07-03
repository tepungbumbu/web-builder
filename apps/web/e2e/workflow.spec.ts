import { test, expect } from '@playwright/test';
import { pointerDrag } from './helpers.js';

/**
 * QG3 end-to-end: a full editing workflow exercising build → undo/redo →
 * duplicate → delete, all via keyboard where possible, verifying document
 * consistency at each step. Grants clipboard permissions so Cmd+C/V hit the
 * real OS clipboard path.
 */
test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

const mod = process.platform === 'darwin' ? 'Meta' : 'Control';

test('full editing workflow: build, undo, redo, duplicate, delete', async ({ page }) => {
  await page.goto('/');
  const headings = page.locator('[data-canvas] h1');

  // Build: drop three headings at the root.
  for (let i = 0; i < 3; i++) {
    await pointerDrag(page, page.locator('[data-block="Heading"]'), page.locator('[data-canvas]'));
  }
  await expect(headings).toHaveCount(3);

  // Undo twice → 1 heading; redo once → 2. Keyboard history is used here (the
  // toolbar buttons are covered separately) with an assertion between steps.
  await page.keyboard.press(`${mod}+z`);
  await expect(headings).toHaveCount(2);
  await page.keyboard.press(`${mod}+z`);
  await expect(headings).toHaveCount(1);
  await page.keyboard.press(`${mod}+Shift+z`);
  await expect(headings).toHaveCount(2);

  // Select the first heading and duplicate it with Cmd+D → 3.
  await page.locator('[data-component-type="Heading"]').first().click();
  await page.keyboard.press(`${mod}+d`);
  await expect(headings).toHaveCount(3);

  // Delete the current selection with the Delete key → 2.
  await page.keyboard.press('Delete');
  await expect(headings).toHaveCount(2);

  // Undo the delete → 3 (state stays consistent across mixed operations).
  await page.keyboard.press(`${mod}+z`);
  await expect(headings).toHaveCount(3);

  // Escape clears the selection (no selected outline remains).
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-canvas] [data-selected="true"]')).toHaveCount(0);
});

test('toolbar undo/redo buttons work', async ({ page }) => {
  await page.goto('/');
  await pointerDrag(page, page.locator('[data-block="Heading"]'), page.locator('[data-canvas]'));
  await expect(page.locator('[data-canvas] h1')).toHaveCount(1);

  await page.locator('[data-action="undo"]').click();
  await expect(page.locator('[data-canvas] h1')).toHaveCount(0);
  await page.locator('[data-action="redo"]').click();
  await expect(page.locator('[data-canvas] h1')).toHaveCount(1);
});

test('copy and paste duplicates a component', async ({ page }) => {
  await page.goto('/');
  await pointerDrag(page, page.locator('[data-block="Button"]'), page.locator('[data-canvas]'));
  await page.locator('[data-component-type="Button"]').first().click();

  await page.keyboard.press(`${mod}+c`);
  await page.keyboard.press(`${mod}+v`);
  await expect(page.locator('[data-canvas] a')).toHaveCount(2);
});
