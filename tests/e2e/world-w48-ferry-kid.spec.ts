/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD W48 (S-a98038a) in the real client: on the child's world map the ferry wait at the child's own pier (the camp
 * landing, nearest) is big, on a pill, «⛴ in 12 s» / «⛴ now!» (v2); the far pier keeps the small label. 956x440 emulated touch (not an iPhone).
 * Shots: docs/shots/world-w48-ferry-kid-956x440.png (whole map), -zoom-956x440.png (🔍 2×).
 */
test('the child map shows the ferry wait in big words at both piers', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2');
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    tf.command({ type: 'setChildMode', on: true });
    for (let k = 0; k < 4; k++) tf.tick(0.05); // the host's tick places the ferry and its piers
  });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.ferryKid === 'landing', null, { timeout: 10_000 });
  const ferry = await page.evaluate(() => document.getElementById('mapV2Canvas')!.dataset.ferry!);
  expect(ferry).toMatch(/^lakeside:\d+,landing:\d+$/);
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/shots/world-w48-ferry-kid-956x440.png' });
  const zb = (await page.locator('#mapZoom').boundingBox())!;
  await tap(cdp, { x: zb.x + zb.width / 2, y: zb.y + zb.height / 2 });
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'docs/shots/world-w48-ferry-kid-zoom-956x440.png' });
  await browser.close();
});
