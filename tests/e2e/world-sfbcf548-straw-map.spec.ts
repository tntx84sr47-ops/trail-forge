/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD S-fbcf548: the village straw targets (COMBAT S-fbd6b06) as a 🎯 disc on the world map (v1 child map, v2) and on
 * the minimap. 956x440 emulated touch. Shots: docs/shots/world-sfbcf548-{kid-map,v2-map,minimap}-956x440.png.
 */
type Box = [number, number, number, number];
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
  const d = await page.evaluate(() => {
    const c = document.getElementById('mapV2Canvas')!;
    return { straw: c.dataset.straw ?? '', all: Number(c.dataset.strawAll ?? 0), rendered: (window as any).__tfB1?.straw?.targets ?? -1, villages: (window as any).__tf.state.villages.length as number, labels: c.dataset.labelBoxes ?? '[]' };
  });
  return { browser, page, d };
}

test('S-fbcf548: 🎯 straw targets on the child map, the v2 map and the minimap', async () => {
  test.setTimeout(240_000);
  // v1 child map (the default family world)
  let { browser, page, d } = await open('', true);
  console.log('S-fbcf548 v1', JSON.stringify(d));
  const v1 = d.straw.split(';').filter(Boolean);
  expect(d.all).toBeGreaterThan(0);
  expect(v1.length, 'every village target gets its 🎯, pushed off the icons and names').toBe(d.all);
  await page.screenshot({ path: 'docs/shots/world-sfbcf548-kid-map-956x440.png' });
  await browser.close();

  // v2 map: the discs keep off every name box
  ({ browser, page, d } = await open('?world=2', false));
  console.log('S-fbcf548 v2', JSON.stringify(d.straw));
  const v2 = d.straw.split(';').filter(Boolean).map((s) => s.split(',').map(Number) as [number, number]);
  expect(v2.length).toBe(d.all);
  const labels = JSON.parse(d.labels) as Box[];
  for (const [x, y] of v2) for (const [x0, y0, x1, y1] of labels) expect(x > x0 + 2 && x < x1 - 2 && y > y0 + 2 && y < y1 - 2, `🎯 at ${x},${y} sits on a name`).toBe(false);
  await page.screenshot({ path: 'docs/shots/world-sfbcf548-v2-map-956x440.png' });
  await browser.close();

  // minimap: standing 25 m from a target, it shows on the minimap
  const l = await launch({ width: 956, height: 440 });
  page = l.page;
  const n = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    await new Promise((r) => setTimeout(r, 800));
    const v = (window as any).__tfB1?.straw?.list?.[0];
    if (!v) return { err: 'no straw target drawn in 3D' };
    const p = tf.state.player.position;
    p.x = v.x + 25; p.z = v.z; p.y = tf.game.heightAt(p.x, p.z) + 0.1;
    await new Promise((r) => setTimeout(r, 1200));
    return { n: Number(document.getElementById('minimap')!.dataset.straw ?? '0') };
  });
  console.log('S-fbcf548 minimap', JSON.stringify(n));
  expect((n as { n: number }).n).toBeGreaterThan(0);
  await page.screenshot({ path: 'docs/shots/world-sfbcf548-minimap-956x440.png' });
  await l.browser.close();
});
