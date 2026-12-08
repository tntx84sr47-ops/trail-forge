/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD W38 (S-3ca8d7b) in the real client: the world map shows the Lakeside ferry — both piers, the boat, and
 * "⛴ in N s" / "⛴ now" at each pier — on the v2 map and the v1 map. 956x440 emulated touch (not an iPhone).
 * Shots: docs/shots/world-w38-ferry-map-v{1,2}-956x440.png.
 */
for (const wv of [1, 2] as const) {
  test(`world v${wv}: the map shows the ferry and its next departure at both piers`, async () => {
    test.setTimeout(240_000);
    const { browser, page, cdp } = await launch({ width: 956, height: 440 }, `?world=${wv}`);
    await page.evaluate(() => {
      const tf = (window as any).__tf;
      document.getElementById('tutSkip')?.click();
      if (tf.state.story) tf.state.story.card = null;
      for (let k = 0; k < 4; k++) tf.tick(0.05); // the host's tick places the ferry and its piers
    });
    await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
    const ob = (await page.locator('#mapV2Open').boundingBox())!;
    await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
    await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
    await page.waitForFunction(() => !!document.getElementById('mapV2Canvas')!.dataset.ferry, null, { timeout: 10_000 });
    const ferry = await page.evaluate(() => document.getElementById('mapV2Canvas')!.dataset.ferry!);
    console.log('ferry', ferry);
    expect(ferry).toMatch(/^lakeside:\d+,landing:\d+$/);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `docs/shots/world-w38-ferry-map-v${wv}-956x440.png` });
    await browser.close();
  });
}
