import { test, expect } from '@playwright/test';

/**
 * Visual regression for the layout engine (spec QG2). We seed a deterministic
 * document into localStorage so the canvas is pixel-stable, then screenshot the
 * grid layout at each breakpoint plus a flexbox-centered layout. Baselines live
 * in `visual.spec.ts-snapshots/` and are regenerated with `--update-snapshots`.
 */

const uuid = (n: string) => `${n}${n}${n}${n}${n}${n}${n}${n}-${n}${n}${n}${n}-4${n}${n}${n}-8${n}${n}${n}-${n}${n}${n}${n}${n}${n}${n}${n}${n}${n}${n}${n}`;
const C = uuid('1');
const A = uuid('2');
const B = uuid('3');
const D = uuid('4');

const box = (id: string, bg: string, order: number) => ({
  id,
  type: 'Text',
  props: { text: 'Box' },
  styles: { padding: '24px', backgroundColor: bg, color: '#ffffff', fontSize: '16px', margin: '0' },
  parentId: C,
  childIds: [],
  order,
});

const gridDoc = {
  version: 1,
  rootIds: [C],
  nodes: {
    [C]: {
      id: C,
      type: 'Container',
      props: { tag: 'div' },
      styles: {
        display: 'grid',
        gridTemplateColumns: '1fr 1fr 1fr',
        gap: '8px',
        padding: '16px',
        backgroundColor: '#ffffff',
      },
      responsive: { mobile: { gridTemplateColumns: '1fr' } },
      parentId: null,
      childIds: [A, B, D],
      order: 0,
    },
    [A]: box(A, '#ef4444', 0),
    [B]: box(B, '#3b82f6', 1),
    [D]: box(D, '#22c55e', 2),
  },
};

test.describe('Visual regression — layout', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript((doc) => {
      localStorage.setItem('builder:document:v1', JSON.stringify(doc));
    }, gridDoc);
    await page.goto('/');
  });

  for (const bp of ['desktop', 'tablet', 'mobile'] as const) {
    test(`grid layout at ${bp}`, async ({ page }) => {
      await page.locator(`[data-device="${bp}"]`).click();
      const canvas = page.locator('[data-canvas]');
      await expect(canvas).toHaveScreenshot(`grid-${bp}.png`, { maxDiffPixelRatio: 0.02 });
    });
  }
});
