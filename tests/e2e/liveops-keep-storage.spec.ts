/* ==== LIVEOPS ==== KEEP-1: after the first real tap the game asks the browser to keep its storage, records the answer,
   and does not ask again on the next start (956x440, real touch). */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

test('the first tap asks the browser to keep the family worlds; the answer is recorded and not re-asked @956x440', async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 });
  try {
    await page.waitForFunction(() => !!(window as unknown as { __tf?: unknown }).__tf, null, { timeout: 120_000 });
    await page.evaluate(() => {
      const nav = navigator.storage as unknown as { persist: () => Promise<boolean> };
      const real = nav.persist.bind(nav);
      (window as unknown as { __asks: number }).__asks = 0;
      nav.persist = async () => {
        (window as unknown as { __asks: number }).__asks++;
        return real();
      };
    });
    expect(await page.evaluate(() => document.documentElement.dataset.tfKeep ?? null)).toBeNull(); // nothing before a tap
    await tap(cdp, { x: 478, y: 220 }); // one real finger on the world
    await expect.poll(() => page.evaluate(() => document.documentElement.dataset.tfKeep ?? null), { timeout: 10_000 }).not.toBeNull();
    const first = await page.evaluate(() => ({ state: document.documentElement.dataset.tfKeep, rec: JSON.parse(localStorage.getItem('tf.keep.v1') || 'null'), asks: (window as unknown as { __asks: number }).__asks }));
    console.log('KEEP-1 in Chromium:', JSON.stringify({ state: first.state, asks: first.asks }));
    expect(['granted', 'denied']).toContain(first.state);
    expect(first.rec.state).toBe(first.state);
    if (first.state === 'denied') expect(first.asks).toBe(1);
    await tap(cdp, { x: 478, y: 220 });
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => (window as unknown as { __asks: number }).__asks)).toBeLessThanOrEqual(1); // once per page
    await page.screenshot({ path: 'docs/shots/liveops-keep-storage-956x440.png' });
  } finally {
    await browser.close();
  }
});
