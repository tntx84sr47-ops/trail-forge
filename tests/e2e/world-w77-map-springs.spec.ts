/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD W77 (S-95cff9a) in the real client, world v2 map: the roadside springs (WQ4 A2, 💧 Drink) show as small 💧
 * discs, each clear of every name and counter (one that would cover a name is left out). v1 has no roads: none.
 * 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-w77-map-springs-956x440.png.
 */
async function open(q: string, kid: boolean) {
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, q);
  await page.evaluate((k) => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    if (k) tf.command({ type: 'setChildMode', on: true });
  }, kid);
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await page.waitForTimeout(1000);
  const d = await page.evaluate(() => document.getElementById('mapV2Canvas')!.dataset.springs ?? '');
  return { browser, page, d };
}

test('v2 map: roadside springs as 💧, clear of the names', async () => {
  test.setTimeout(240_000);
  let { browser, page, d } = await open('?world=2', true);
  console.log('W77 kid', d);
  const [shown, total] = d.split('/').map(Number);
  expect(total).toBeGreaterThan(5);
  expect(shown).toBeGreaterThan(total! / 2); // most fit; a spring under a name is left out
  await page.screenshot({ path: 'docs/shots/world-w77-map-springs-956x440.png' });
  await browser.close();
  ({ browser, page, d } = await open('?world=2', false));
  console.log('W77 adult', d);
  expect(Number(d.split('/')[0])).toBeGreaterThan(0);
  await browser.close();
});
