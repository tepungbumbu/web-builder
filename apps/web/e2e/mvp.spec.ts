import { test, expect } from '@playwright/test';
import { pointerDrag } from './helpers.js';

test.describe('MVP Editor', () => {
  test('user can build a simple landing page', async ({ page }) => {
    await page.goto('/');

    // 1. Drag a Container onto the empty canvas.
    await pointerDrag(page, page.locator('[data-block="Container"]'), page.locator('[data-canvas]'));
    await expect(page.locator('[data-component-type="Container"]')).toHaveCount(1);

    // 2. Drag a Heading inside the Container.
    await pointerDrag(
      page,
      page.locator('[data-block="Heading"]'),
      page.locator('[data-component-type="Container"]'),
    );
    await expect(page.locator('[data-canvas] h1')).toHaveCount(1);

    // 3. Edit the heading text via the property panel (auto-selected on drop).
    await page.locator('[data-component-type="Heading"]').click();
    const textField = page.locator('[data-property="text"]');
    await textField.fill('Welcome');
    await expect(page.locator('[data-canvas] h1')).toHaveText('Welcome');

    // 4. Drag a Button into the Container.
    await pointerDrag(
      page,
      page.locator('[data-block="Button"]'),
      page.locator('[data-component-type="Container"]'),
    );
    await expect(page.locator('[data-canvas] a')).toBeVisible();

    // 5. Export and verify the downloaded JSON structure.
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('[data-action="export"]').click(),
    ]);
    const stream = await download.createReadStream();
    const chunks: Buffer[] = [];
    for await (const chunk of stream) chunks.push(chunk as Buffer);
    const doc = JSON.parse(Buffer.concat(chunks).toString('utf-8')) as {
      version: number;
      rootIds: string[];
      nodes: Record<string, { type: string }>;
    };

    expect(doc.version).toBe(1);
    expect(doc.rootIds).toHaveLength(1);
    const types = Object.values(doc.nodes).map((n) => n.type);
    expect(types).toContain('Container');
    expect(types).toContain('Heading');
    expect(types).toContain('Button');
  });

  test('persisted state loads on refresh', async ({ page }) => {
    await page.goto('/');
    await pointerDrag(page, page.locator('[data-block="Heading"]'), page.locator('[data-canvas]'));
    await page.locator('[data-component-type="Heading"]').click();
    await page.locator('[data-property="text"]').fill('Persisted');
    await expect(page.locator('[data-canvas] h1')).toHaveText('Persisted');

    // Autosave debounces at 2s; wait past it, then reload.
    await page.waitForTimeout(2500);
    await page.reload();

    await expect(page.locator('[data-canvas] h1')).toHaveText('Persisted');
  });
});
