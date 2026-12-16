import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD MAP-REAL-29: the v2 big map's close-up draws the bridges the 3D world lays (plank deck, rails, posts) at their true
 * size, and an adult's tap on one names it («Plank bridge · 9 m · Quiet stream»).
 */
test('MAP-REAL-29: bridges on the v2 map close-up, with a tap card', async () => {
  test.setTimeout(300_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2&bgfast=1');
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    if (tf.state.story) tf.state.story.card = null;
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard,#tf-region-card,#pwaHint').forEach((e) => e.remove());
  });
  await page.waitForFunction(() => ((window as any).__tfRelief?.readyMs ?? -1) >= 0, null, { timeout: 180_000, polling: 250 });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 30_000 });
  for (let i = 0; i < 6; i++) {
    await page.evaluate(() => document.querySelectorAll('button').forEach((b) => { if (/Skip all/.test(b.textContent ?? '')) (b as HTMLButtonElement).click(); }));
    const ob = (await page.locator('#mapV2Open').boundingBox())!;
    await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
    if (await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 8_000 }).then(() => true, () => false)) break;
  }
  await page.waitForFunction(() => ((window as any).__tfMapBridges?.all?.length ?? 0) > 0, null, { timeout: 20_000, polling: 250 });
  // jump up close to the first plank bridge (the map's own «look here» event, as the 🔧 chip uses)
  const spot = await page.evaluate(() => {
    const all = (window as any).__tfMapBridges.all;
    const b = all[0];
    window.dispatchEvent(new CustomEvent('tf:map-repair', { detail: { uid: 'b29', x: b.x, z: b.z } }));
    return b;
  });
  await page.waitForFunction(() => Number(document.getElementById('mapV2Canvas')!.dataset.bridges ?? '0') >= 1, null, { timeout: 20_000, polling: 250 });
  await page.waitForTimeout(800);
  const hit = await page.evaluate(() => {
    const c = document.getElementById('mapV2Canvas')!;
    const r = c.getBoundingClientRect();
    const s = r.width / parseFloat(c.style.width);
    const h = (window as any).__tfMapBridges.hits[0];
    return { x: r.left + h.px * s, y: r.top + h.py * s, n: (window as any).__tfMapBridges.drawn };
  });
  console.log('MAP-REAL-29 spot', JSON.stringify(spot), 'drawn', hit.n);
  await page.screenshot({ path: 'docs/shots/world-map-real-bridges-close-956x440.png' });
  let text = '';
  for (let i = 0; i < 4 && !text; i++) {
    await tap(cdp, hit);
    text = await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.bridgeCard ? document.getElementById('mapV2Canvas')!.dataset.buildCardText : '', null, { timeout: 6_000, polling: 200 }).then((h) => h.jsonValue() as Promise<string>, () => '');
  }
  await page.screenshot({ path: 'docs/shots/world-map-real-bridges-card-956x440.png' });
  console.log('MAP-REAL-29 card', text);
  expect(text).toMatch(/(Plank bridge|Stone bridge|Bridge) · \d+ m/);
  // MAP-REAL-30: walk up to the bridge — the HUD minimap shows the deck across the river too
  const cb = (await page.locator('#mapV2Close').boundingBox())!;
  for (let i = 0; i < 4; i++) {
    await tap(cdp, { x: cb.x + cb.width / 2, y: cb.y + cb.height / 2 });
    if (await page.waitForFunction(() => (document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 5_000 }).then(() => true, () => false)) break;
  }
  await page.evaluate((b) => {
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    p.x = b.x - 14; p.z = b.z - 14; p.y = tf.heightAt(p.x, p.z) + 0.2;
  }, spot);
  await page.waitForFunction(() => Number(document.getElementById('minimap')?.dataset.bridges ?? '0') >= 1 && document.getElementById('minimap')?.dataset.relief === '1', null, { timeout: 90_000, polling: 500 });
  await page.waitForTimeout(1500);
  console.log('MAP-REAL-30 minimap bridges', await page.evaluate(() => document.getElementById('minimap')!.dataset.bridges));
  await page.screenshot({ path: 'docs/shots/world-map-real-bridges-minimap-956x440.png' });
  await browser.close();
});
