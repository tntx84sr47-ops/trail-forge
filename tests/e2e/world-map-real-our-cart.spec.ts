import { test, expect, type Page } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD MAP-REAL-33: the family's own cart on the big map (v2 and the family v1 map) with its load, an adult's tap card
 * «Our cart · 🪵 40 🪨 12 · N m ↗ · parked», and on the HUD minimap (a 🛒 on the rim when it is out of range).
 */
async function openMap(page: Page, cdp: any): Promise<void> {
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 60_000 });
  for (let i = 0; i < 6; i++) {
    await page.evaluate(() => document.querySelectorAll('button').forEach((b) => { if (/Skip all/.test(b.textContent ?? '')) (b as HTMLButtonElement).click(); }));
    const ob = (await page.locator('#mapV2Open').boundingBox())!;
    await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
    if (await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 8_000 }).then(() => true, () => false)) return;
  }
}
async function placeCart(page: Page, dx: number, dz: number): Promise<void> {
  await page.evaluate(([ddx, ddz]) => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    if (tf.state.story) tf.state.story.card = null;
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard,#tf-region-card,#pwaHint').forEach((e) => e.remove());
    const p = tf.state.player.position;
    const x = p.x + ddx!, z = p.z + ddz!;
    tf.state.cart = { id: 'cart1', x, y: tf.heightAt(x, z), z, yaw: 0.6, hitchedHorseId: null, cargo: { wood: 40, stone: 12 } };
    (window as any).__pin33 = setInterval(() => { const s = (window as any).__tf.state; if (s.cart) Object.assign(s.cart, { x, z }); else s.cart = { id: 'cart1', x, y: 0, z, yaw: 0.6, hitchedHorseId: null, cargo: { wood: 40, stone: 12 } }; }, 200);
  }, [dx, dz]);
}
async function tapCartCard(page: Page, cdp: any): Promise<string> {
  for (let i = 0; i < 4; i++) {
    const cp = await page.evaluate(() => {
      const c = document.getElementById('mapV2Canvas')!;
      const r = c.getBoundingClientRect();
      const s = r.width / parseFloat(c.style.width);
      const o = (window as any).__tfOurCart;
      return o.drawn ? { x: r.left + o.px * s, y: r.top + o.py * s } : null;
    });
    if (!cp) { await page.waitForTimeout(500); continue; }
    await tap(cdp, cp);
    const t = await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.caravanCard === 'our-cart' ? document.getElementById('mapV2Canvas')!.dataset.caravanCardText : '', null, { timeout: 5_000, polling: 200 }).then((h) => h.jsonValue() as Promise<string>, () => '');
    if (t) return t;
  }
  return '';
}

test('MAP-REAL-33/34/35: our cart on the v2 map, its way by trail (big map + minimap), and the minimap rim', async () => {
  test.setTimeout(300_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2&bgfast=1');
  await placeCart(page, 260, -40); // beyond the minimap range
  await page.waitForFunction(() => (document.getElementById('minimap')?.dataset.cart ?? '').startsWith('edge:'), null, { timeout: 60_000, polling: 250 });
  await page.screenshot({ path: 'docs/shots/world-map-real-our-cart-minimap-956x440.png' });
  await page.waitForFunction(() => ((window as any).__tfRelief?.readyMs ?? -1) >= 0, null, { timeout: 180_000, polling: 250 });
  await openMap(page, cdp);
  await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.ourCart === '1', null, { timeout: 20_000, polling: 250 });
  const text = await tapCartCard(page, cdp);
  console.log('MAP-REAL-33 v2 card', text);
  // MAP-REAL-34: the tap also draws the way back to the cart along trails; the card gives the walk «by trail»
  expect(text).toMatch(/^Our cart · 🪵 40 🪨 12 · \d+ m by trail . · (≈ \d+ min|< 1 min) 🚶( \/ (≈ \d+ min|< 1 min) 🐴)? · parked$/); // MAP-REAL-38: + travel time
  const way = await page.waitForFunction(() => { const w = document.getElementById('mapV2Canvas')!.dataset.cartWay ?? '0,0'; return +w.split(',')[0]! >= 2 ? w : ''; }, null, { timeout: 10_000, polling: 200 }).then((h) => h.jsonValue() as Promise<string>);
  console.log('MAP-REAL-34 way', way);
  const [, metres] = way.split(',').map(Number);
  const straight = Number(/ (\d+) m by trail/.exec(text)![1]);
  expect(metres!).toBeGreaterThanOrEqual(260); // the cart is ~263 m away; the way is never shorter
  expect(Math.abs(straight - metres!)).toBeLessThanOrEqual(15); // the card shows the way's metres (re-planned within 15 m)
  await page.screenshot({ path: 'docs/shots/world-map-real-our-cart-card-956x440.png' });
  // a second tap hides the way
  const cp = await page.evaluate(() => { const c = document.getElementById('mapV2Canvas')!; const r = c.getBoundingClientRect(); const s = r.width / parseFloat(c.style.width); const o = (window as any).__tfOurCart; return { x: r.left + o.px * s, y: r.top + o.py * s }; });
  await tap(cdp, cp);
  await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.cartWay === '0,0', null, { timeout: 5_000, polling: 200 });
  // MAP-REAL-35: on again, close the map — the HUD minimap keeps the blue way until you reach the cart
  await tap(cdp, cp);
  await page.waitForFunction(() => +(document.getElementById('mapV2Canvas')!.dataset.cartWay ?? '0').split(',')[0]! >= 2, null, { timeout: 5_000, polling: 200 });
  const xb = (await page.locator('#mapV2Close').boundingBox())!;
  await tap(cdp, { x: xb.x + xb.width / 2, y: xb.y + xb.height / 2 });
  await page.waitForFunction(() => (document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  const mini = await page.waitForFunction(() => { const v = document.getElementById('minimap')?.dataset.cartWay ?? ''; return +(v.split(',')[0] || 0) >= 1 ? v : ''; }, null, { timeout: 10_000, polling: 200 }).then((h) => h.jsonValue() as Promise<string>);
  console.log('MAP-REAL-35 minimap way', mini);
  const ro = await page.evaluate(() => document.getElementById('minimap')?.dataset.wayReadout ?? '');
  console.log('MAP-REAL-39 readout', ro);
  expect(ro).toMatch(/^🛒 (≈ \d+ min|< 1 min)$/); // MAP-REAL-39: the cart way wins over the goal route
  await page.screenshot({ path: 'docs/shots/world-map-real-our-cart-way-minimap-956x440.png' });
  // MAP-REAL-40: a tap on the «🛒» pill stops the cart way without opening the big map
  const pill = await page.evaluate(() => {
    const c = document.getElementById('minimap') as HTMLCanvasElement;
    const [x0, y0, x1, y1] = (c.dataset.readoutBox ?? '').split(',').map(Number);
    const r = c.getBoundingClientRect();
    const k = r.width / c.width;
    return { x: r.left + ((x0! + x1!) / 2) * k, y: r.top + ((y0! + y1!) / 2) * k };
  });
  await tap(cdp, pill);
  await page.waitForFunction(() => (document.getElementById('minimap') as HTMLCanvasElement).dataset.wayStops === '1' && !(window as any).__tfCartWay.on, null, { timeout: 5_000, polling: 200 });
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => (document.getElementById('mapV2') as HTMLElement).hidden)).toBe(true);
  await page.waitForFunction(() => !((document.getElementById('minimap') as HTMLCanvasElement).dataset.wayReadout ?? '').startsWith('🛒'), null, { timeout: 5_000, polling: 200 });
  await page.screenshot({ path: 'docs/shots/world-map-real-way-stopped-956x440.png' });
  // on again (the big map), so the walk-to-the-cart check below still has a way to end
  await openMap(page, cdp);
  await tap(cdp, await page.evaluate(() => { const c = document.getElementById('mapV2Canvas')!; const r = c.getBoundingClientRect(); const s = r.width / parseFloat(c.style.width); const o = (window as any).__tfOurCart; return { x: r.left + o.px * s, y: r.top + o.py * s }; }));
  await page.waitForFunction(() => (window as any).__tfCartWay.on, null, { timeout: 5_000, polling: 200 });
  const xb2 = (await page.locator('#mapV2Close').boundingBox())!;
  await tap(cdp, { x: xb2.x + xb2.width / 2, y: xb2.y + xb2.height / 2 });
  await page.waitForFunction(() => (document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await page.evaluate(() => { const s = (window as any).__tf.state; s.player.position.x = s.cart.x + 3; s.player.position.z = s.cart.z; });
  await page.waitForFunction(() => (document.getElementById('minimap')?.dataset.cartWay ?? 'x') === '' && !(window as any).__tfCartWay.on && !(document.getElementById('minimap')?.dataset.wayReadout ?? '').startsWith('🛒'), null, { timeout: 10_000, polling: 200 });
  await browser.close();
});

test('MAP-REAL-33: our cart on the family (v1) map', async () => {
  test.setTimeout(300_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=1');
  await placeCart(page, 30, 20);
  await openMap(page, cdp);
  await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.ourCart === '1', null, { timeout: 20_000, polling: 250 });
  const text = await tapCartCard(page, cdp);
  console.log('MAP-REAL-33 v1 card', text);
  expect(text).toMatch(/^Our cart · 🪵 40 🪨 12 · \d+ m . · parked$/);
  await page.screenshot({ path: 'docs/shots/world-map-real-our-cart-v1-956x440.png' });
  await browser.close();
});
