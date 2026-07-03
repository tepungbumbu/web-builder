import type { Locator, Page } from '@playwright/test';

/**
 * Drive a `@dnd-kit` drag with real pointer events. dnd-kit's PointerSensor
 * ignores native HTML5 drag-and-drop, so we move the mouse manually: press,
 * nudge past the 4px activation distance, glide to the target, then release
 * and move away (a captured pointer otherwise suppresses the next click).
 */
export async function pointerDrag(page: Page, source: Locator, target: Locator): Promise<void> {
  // Sidebar palettes can scroll; make sure the source block is in view first.
  await source.scrollIntoViewIfNeeded();
  const from = await source.boundingBox();
  const to = await target.boundingBox();
  if (!from || !to) throw new Error('drag source/target has no bounding box');

  const sx = from.x + from.width / 2;
  const sy = from.y + from.height / 2;
  const tx = to.x + to.width / 2;
  const ty = to.y + to.height / 2;

  await page.mouse.move(sx, sy);
  await page.mouse.down();
  await page.mouse.move(sx + 8, sy + 8, { steps: 5 });
  await page.mouse.move(tx, ty, { steps: 15 });
  await page.mouse.move(tx, ty, { steps: 5 });
  await page.mouse.up();
  await page.mouse.move(2, 2);
}
