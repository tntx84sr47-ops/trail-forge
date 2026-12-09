/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD W70 (S-2e0e132, S-8aabb38) in the real client, world v2:
 * 1) gentle worlds name the pool «Тёплый омут / Warm swimming hole» (W60 keeps it warm there); Hardcore keeps
 *    «Swimming hole»;
 * 2) on the kid map a dungeon name that still covers another label shows its short form (the last word).
 * 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-w70-map-warm-short-956x440.png.
 */
async function openMap(kid: boolean, hardcore: boolean) {
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2');
  await page.evaluate(
    ({ k, h }) => {
      const tf = (window as any).__tf;
      document.getElementById('tutSkip')?.click();
      if (tf.state.story) tf.state.story.card = null;
      if (h) tf.state.parental.hardcoreUnlocked = true;
      if (k) tf.command({ type: 'setChildMode', on: true });
    },
    { k: kid, h: hardcore },
  );
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await page.waitForTimeout(800);
  return { browser, page };
}

test('kid map: warm pool name; crowded door names shortened', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await openMap(true, false);
  const d = await page.evaluate(() => {
    const c = document.getElementById('mapV2Canvas')!;
    return { warm: c.dataset.poolWarm, short: c.dataset.doorShort, labels: c.dataset.doorLabels, off: c.dataset.doorOffEdge };
  });
  console.log('W70 kid', JSON.stringify(d));
  expect(d.warm).toBe('1');
  // the east-coast Sunken Galleon ran off the map's edge before W70 — now every door name stays inside the map (short
  // or moved: W72's shorter village names can free its spot)
  expect(d.off).toBe('0');
  for (const id of (d.short ?? '').split(',').filter(Boolean)) expect(d.labels).toContain(`${id}:`);
  await page.screenshot({ path: 'docs/shots/world-w70-map-warm-short-956x440.png' });
  await browser.close();
});

test('hardcore: the pool is just a swimming hole; adults never get short names', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await openMap(false, true);
  const d = await page.evaluate(() => {
    const c = document.getElementById('mapV2Canvas')!;
    return { warm: c.dataset.poolWarm, short: c.dataset.doorShort };
  });
  console.log('W70 hardcore', JSON.stringify(d));
  expect(d.warm).toBe('');
  expect(d.short).toBe('');
  await browser.close();
});
