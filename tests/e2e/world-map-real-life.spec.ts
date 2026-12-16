/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD MAP-REAL-24 «living map»: a village caravan on the trail shows on the world map (a cart, its cargo as emoji, a
 * dotted line to where it goes); on the ×4 close-up the village people show as small figures by what they do.
 * MAP-REAL-25: a tap on a cart shows «Meadow → Lakeside · 🪵 12 🍞 6»; carts on one spot fan out.
 * 956x440 emulated touch. Shots: docs/shots/world-map-real-life-{whole,card,close}-956x440.png.
 */
test('MAP-REAL-24: caravans on the world map, village people on the close-up', async () => {
  test.setTimeout(480_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2&bgfast=1');
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard,#tf-region-card,#pwaHint').forEach((e) => e.remove());
    const vs = tf.state.villages;
    const a = vs.find((q: any) => q.id === 'meadow') ?? vs[0];
    const b = vs.find((q: any) => q !== a);
    const p = tf.state.player.position;
    p.x = a.center.x + 25; p.z = a.center.z + 25; p.y = tf.heightAt(p.x, p.z) + 0.1;
    // a caravan a third of the way from the Meadow to the next village (the sim moves it on along its way)
    const x = a.center.x + (b.center.x - a.center.x) * 0.33, z = a.center.z + (b.center.z - a.center.z) * 0.33;
    // MAP-REAL-25: two carts waiting at the same spot by the Meadow fan out round it
    for (const id of ['cv-t25a', 'cv-t25b']) tf.state.caravans.push({ id, fromId: a.id, toId: b.id, x: a.center.x - 60, z: a.center.z - 60, yaw: 0, cargo: { stone: 4 }, progress: 0, members: [], horse: false });
    tf.state.caravans.push({ id: 'cv-t24', fromId: a.id, toId: b.id, x, z, yaw: Math.atan2(b.center.x - a.center.x, b.center.z - a.center.z), cargo: { wood: 12, food: 6 }, progress: 0.33, members: [], horse: true });
  });
  await page.waitForFunction(() => ((window as any).__tfRelief?.readyMs ?? -1) >= 0, null, { timeout: 180_000, polling: 250 });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 30_000 });
  for (let i = 0; i < 6; i++) {
    await page.evaluate(() => document.querySelectorAll('button').forEach((b) => { if (/Skip all/.test(b.textContent ?? '')) (b as HTMLButtonElement).click(); }));
    const ob = (await page.locator('#mapV2Open').boundingBox())!;
    await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
    if (await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 8_000 }).then(() => true, () => false)) break;
  }
  await page.waitForFunction(() => Number((document.getElementById('mapV2Canvas')!.dataset.life ?? '0').split(',')[0]) >= 1, null, { timeout: 20_000, polling: 250 });
  const whole = await page.evaluate(() => ({ life: document.getElementById('mapV2Canvas')!.dataset.life, stats: { ...(window as any).__tfMapLife }, left: (window as any).__tf.state.caravans.some((c: any) => c.id === 'cv-t24') }));
  console.log('MAP-REAL-24 whole', JSON.stringify(whole));
  expect(whole.stats.cargo).toContain('🪵');
  expect(whole.stats.roads).toBeGreaterThanOrEqual(1); // MAP-REAL-26: on v2 the dotted line follows the trails ahead
  await page.screenshot({ path: 'docs/shots/world-map-real-life-whole-956x440.png' });
  // MAP-REAL-25: tap the big cart → «Meadow → … · 🪵 12 🍞 6»
  const cp = await page.evaluate(() => {
    const c = document.getElementById('mapV2Canvas')!;
    const r = c.getBoundingClientRect();
    const st = (window as any).__tfMapLife;
    const h = st.hits.find((q: any) => q.id === 'cv-t24');
    const s = r.width / parseFloat(c.style.width);
    return h ? { x: r.left + h.px * s, y: r.top + h.py * s, fanned: st.fanned } : null;
  });
  expect(cp, 'the test cart is on the map').toBeTruthy();
  console.log('MAP-REAL-25 fanned', cp!.fanned);
  expect(cp!.fanned).toBeGreaterThanOrEqual(2);
  await tap(cdp, cp!);
  await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.caravanCard === 'cv-t24', null, { timeout: 10_000, polling: 200 });
  await page.screenshot({ path: 'docs/shots/world-map-real-life-card-956x440.png' });
  const ctext = await page.evaluate(() => document.getElementById('mapV2Canvas')!.dataset.caravanCardText);
  console.log('MAP-REAL-25 card', ctext);
  expect(ctext).toMatch(/→ .+ · 🪵 \d+ 🍞 \d+ · (~\d+|<1) min/); // MAP-REAL-27: ETA by road
  const zb = (await page.locator('#mapZoom').boundingBox())!;
  for (const z of ['2', '4']) {
    await tap(cdp, { x: zb.x + zb.width / 2, y: zb.y + zb.height / 2 });
    await page.waitForFunction((zz) => document.getElementById('mapV2Canvas')!.dataset.zoom === zz, z, { timeout: 5_000 });
  }
  await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.reliefWin === '1', null, { timeout: 180_000, polling: 250 });
  await page.waitForFunction(() => Number((document.getElementById('mapV2Canvas')!.dataset.life ?? '0,0').split(',')[1]) >= 2, null, { timeout: 20_000, polling: 250 });
  await page.waitForTimeout(600);
  const close = await page.evaluate(() => ({ life: document.getElementById('mapV2Canvas')!.dataset.life, stats: { ...(window as any).__tfMapLife } }));
  console.log('MAP-REAL-24 close', JSON.stringify(close));
  expect(close.stats.people).toBeGreaterThanOrEqual(2);
  await page.screenshot({ path: 'docs/shots/world-map-real-life-close-956x440.png' });
  await browser.close();
});
