/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD W34 (S-f7f82dc) in the real client: at camp the v1 map's "You" no longer sits on the "Camp" name (it moves
 * above / aside). 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-w34-map-labels-956x440.png.
 */
test('v1 map at camp: "You" keeps off the Camp label', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=1');
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    const c = tf.state.camp;
    Object.assign(tf.state.player.position, { x: c.x + 2, z: c.z + 3 }); // at the tent
  });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await page.waitForFunction(() => !!document.getElementById('mapV2Canvas')!.dataset.you, null, { timeout: 10_000 });
  const you = await page.evaluate(() => document.getElementById('mapV2Canvas')!.dataset.you!);
  console.log('you offset', you);
  expect(you).not.toBe('0,16'); // the old spot, right on "Camp"
  await page.screenshot({ path: 'docs/shots/world-w34-map-labels-956x440.png' });
  await browser.close();
});
