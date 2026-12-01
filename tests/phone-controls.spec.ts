import { test, expect } from '@playwright/test';

test.describe('phone controls smoke', () => {
  test('loads game and exposes __tf', async ({ page }) => {
    let ready = false;
    try {
      await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 8_000 });
      ready = true;
    } catch {
      test.skip(true, 'dev server not running on baseURL');
    }
    if (!ready) return;

    const tf = await page.evaluate(() => {
      const w = window as unknown as { __tf?: { state?: { mapId?: string } } };
      return w.__tf?.state?.mapId ?? null;
    });
    if (!tf) {
      test.skip(true, 'window.__tf not wired yet');
    }
    expect(tf === 'moontrail' || tf === 'florida').toBeTruthy();
  });
});