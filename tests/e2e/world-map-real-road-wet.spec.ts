import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD MAP-REAL-32: in a storm the v2 big map's cart roads turn to mud (darker band, puddle glints) and a cart's card
 * says «muddy road»; the HUD minimap draws cart roads a pixel wider than foot trails.
 */
test('MAP-REAL-32: muddy cart roads on the v2 map in a storm, with the cart card', async () => {
  test.setTimeout(300_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2&bgfast=1');
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    if (tf.state.story) tf.state.story.card = null;
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard,#tf-region-card,#pwaHint').forEach((e) => e.remove());
    const vs = tf.state.villages;
    const a = vs.find((q: any) => q.id === 'meadow') ?? vs[0];
    const b = vs.find((q: any) => q !== a);
    tf.state.caravans.push({ id: 'cv-t32', fromId: a.id, toId: b.id, x: a.center.x + (b.center.x - a.center.x) * 0.4, z: a.center.z + (b.center.z - a.center.z) * 0.4, yaw: 0, cargo: { wood: 9 }, progress: 0.4, members: [], horse: true });
    // a storm that has been going a while: the roads are soaked (the tracker keeps them so while it storms)
    (window as any).__pin32 = setInterval(() => { tf.state.weather = 'storm'; }, 100);
    (window as any).__tfRoadWet.w = 0.95;
  });
  await page.waitForFunction(() => ((window as any).__tfRelief?.readyMs ?? -1) >= 0, null, { timeout: 180_000, polling: 250 });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 30_000 });
  for (let i = 0; i < 6; i++) {
    await page.evaluate(() => document.querySelectorAll('button').forEach((b) => { if (/Skip all/.test(b.textContent ?? '')) (b as HTMLButtonElement).click(); }));
    const ob = (await page.locator('#mapV2Open').boundingBox())!;
    await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
    if (await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 8_000 }).then(() => true, () => false)) break;
  }
  await page.waitForFunction(() => (document.getElementById('mapV2Canvas')!.dataset.roadWet ?? '').startsWith('3,'), null, { timeout: 20_000, polling: 250 });
  const wet = await page.evaluate(() => ({ wet: document.getElementById('mapV2Canvas')!.dataset.roadWet, carts: document.getElementById('mapV2Canvas')!.dataset.cartRoads, w: (window as any).__tfRoadWet.w }));
  console.log('MAP-REAL-32 wet', JSON.stringify(wet));
  expect(Number(wet.wet!.split(',')[1])).toBeGreaterThan(5);
  expect(Number(wet.carts)).toBeGreaterThan(3);
  await page.screenshot({ path: 'docs/shots/world-map-real-road-wet-956x440.png' });
  let text = '';
  for (let i = 0; i < 4 && !/muddy road/.test(text); i++) {
    const cp = await page.evaluate(() => {
      const c = document.getElementById('mapV2Canvas')!;
      const r = c.getBoundingClientRect();
      const h = (window as any).__tfMapLife.hits.find((q: any) => q.id === 'cv-t32');
      const s = r.width / parseFloat(c.style.width);
      return h ? { x: r.left + h.px * s, y: r.top + h.py * s } : null;
    });
    if (!cp) { await page.waitForTimeout(500); continue; }
    await tap(cdp, cp);
    text = await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.caravanCardText || '', null, { timeout: 5_000, polling: 200 }).then((h) => h.jsonValue() as Promise<string>, () => '');
  }
  console.log('MAP-REAL-32 card', text);
  expect(text).toMatch(/· muddy road$/);
  await page.screenshot({ path: 'docs/shots/world-map-real-road-wet-card-956x440.png' });
  await browser.close();
});
