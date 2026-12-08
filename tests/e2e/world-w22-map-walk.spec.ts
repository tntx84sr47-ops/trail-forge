/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD W22 (S-415d853) in the real client: world v2, child mode. A real touch on the world map at the Meadow village
 * starts the walk (route along trails), the map closes, the child sets off; reopening the map shows the dashed route
 * and the red flag. 956x440 emulated touch (not an iPhone). Shots: docs/shots/world-w22-map-walk-*-956x440.png.
 */
for (const wv of [2, 1] as const) {
// W23: the family v1 world gets the child map too (shots *-v1-*)
const TAG = wv === 2 ? '' : '-v1';
test(`child mode (world v${wv}): tap the world map, the child walks there`, async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, `?world=${wv}`);
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.command({ type: 'setChildMode', on: true });
  });
  expect(await page.evaluate(() => (window as any).__tf.state.worldV)).toBe(wv);
  // open the map with a real tap on the minimap opener
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  expect(ob.width).toBeGreaterThan(40);
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await page.waitForTimeout(400);
  const title = await page.evaluate(() => document.getElementById('mapV2')!.textContent ?? '');
  expect(title).toMatch(/tap where to go|нажми, куда идти/);
  await page.screenshot({ path: `docs/shots/world-w22-map-walk${TAG}-open-956x440.png` });
  // v2: the Meadow village; v1: Lakeside (on the far side of the lake from camp) — screen pixels by the map's own formula
  const at = await page.evaluate((vid) => {
    const tf = (window as any).__tf;
    const v = tf.state.villages.find((x: any) => x.id === vid);
    const c = document.getElementById('mapV2Canvas')!;
    const r = c.getBoundingClientRect();
    const p = tf.state.player.position;
    return { v: [v.center.x, v.center.z], r: [r.left, r.top, r.width], p: [p.x, p.z] };
  }, wv === 2 ? 'meadow' : 'lakeside');
  const half = Number(await page.evaluate(() => document.getElementById('mapV2Canvas')!.dataset.half));
  expect(half).toBeGreaterThan(100);
  const [vcx, vcz] = await page.evaluate(() => { const d = document.getElementById('mapV2Canvas')!.dataset; return [Number(d.cx ?? 0), Number(d.cz ?? 0)]; });
  const sx = at.r[0] + ((at.v[0] - vcx + half) / (2 * half)) * at.r[2];
  const sy = at.r[1] + ((at.v[1] - vcz + half) / (2 * half)) * at.r[2];
  await tap(cdp, { x: sx, y: sy });
  await page.waitForTimeout(150);
  const started = await page.evaluate(() => ({ tap: document.getElementById('mapV2Canvas')!.dataset.tap ?? '', wt: (window as any).__tf.state.walkTarget }));
  console.log('tap', JSON.stringify(started), 'village', at.v.map(Math.round).join(','));
  expect(started.tap).not.toBe('');
  expect(started.wt).not.toBeNull();
  await page.waitForFunction(() => (document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 5_000 });
  const p0 = await page.evaluate(() => ({ ...(window as any).__tf.state.player.position }));
  await page.waitForTimeout(8000);
  const p1 = await page.evaluate(() => ({ ...(window as any).__tf.state.player.position, walking: !!(window as any).__tf.state.walkTarget }));
  const moved = Math.hypot(p1.x - p0.x, p1.z - p0.z);
  console.log('moved', moved.toFixed(2), 'walking', p1.walking);
  expect(moved).toBeGreaterThan(0.3);
  // the child's map button (K5 hides the minimap in child mode)
  expect(await page.evaluate(() => document.getElementById('mapV2Open')!.dataset.kid)).toBe('1');
  await page.screenshot({ path: `docs/shots/world-w22-map-walk${TAG}-walking-956x440.png` });
  // reopen: dashed route + red flag at the goal
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await page.waitForTimeout(600);
  const walk = await page.evaluate(() => document.getElementById('mapV2Canvas')!.dataset.walk ?? '');
  console.log('walk', walk);
  expect(walk).not.toBe('');
  await page.screenshot({ path: `docs/shots/world-w22-map-walk${TAG}-route-956x440.png` });
  await browser.close();
});
}
