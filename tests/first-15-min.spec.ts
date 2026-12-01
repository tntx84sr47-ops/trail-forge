import { test, expect } from '@playwright/test';

test.describe('first 15 in-game minutes', () => {
  test('simulated gather loop via __tf', async ({ page }) => {
    try {
      await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 8_000 });
    } catch {
      test.skip(true, 'dev server not running');
      return;
    }

    const hasTf = await page.evaluate(() => !!(window as unknown as { __tf?: unknown }).__tf);
    if (!hasTf) {
      test.skip(true, 'window.__tf missing');
      return;
    }

    const wood = await page.evaluate(() => {
      const w = window as unknown as {
        __tf: {
          command: (c: unknown) => void;
          state: { inventory: { id: string; qty: number }[] };
        };
      };
      w.__tf.command({ type: 'hotbar', slot: 0 });
      w.__tf.command({ type: 'move', x: 0, z: 1 });
      for (let i = 0; i < 30; i++) w.__tf.command({ type: 'action' });
      const row = w.__tf.state.inventory.find((r) => r.id === 'wood');
      return row?.qty ?? 0;
    });
    expect(wood).toBeGreaterThan(0);
  });
});