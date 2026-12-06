import { test, expect, type Page } from '@playwright/test';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * ITEMS I-A1 at 956x440, real CDP taps, fresh world, nobody used the exchange: after the first minute the hub's exchange
 * has asks and bids (caravan + village), prices in whole coins; Buy IOC fills; when the caravan's ingot is bought out, the
 * panel says why and when the next caravan comes instead of "No liquidity". SHOT=before renders the same view on old code.
 */
const VP = { width: 956, height: 440 };
type TF = { state: any; game: { tick(dt: number): void; heightAt(x: number, z: number): number }; command(c: unknown): unknown }; // eslint-disable-line @typescript-eslint/no-explicit-any
const tag = process.env.SHOT ?? 'after';

async function tapSel(page: Page, cdp: unknown, sel: string) {
  await page.waitForSelector(sel, { timeout: 15_000 });
  await page.evaluate((q) => (document.querySelector(q) as HTMLElement | null)?.scrollIntoView({ block: 'center' }), sel);
  await page.waitForTimeout(120);
  await tap(cdp as never, await centerOf(page, sel), 70);
  await page.waitForTimeout(300);
}

test('I-A1: exchange usable from minute one; empty side explained', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(VP);
  await page.evaluate(() => localStorage.setItem('tf.uiTier', 'full')); // ITEMS I-A2: I-A1 checks the FULL sheet; LITE has its own spec
  const hub = await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    if (st.story) st.story.card = null;
    for (let i = 0; i < 70; i++) tf.game.tick(1); // the first minute of a fresh world
    const hubId: string = Object.keys(st.market?.book?.car ?? {})[0] ?? st.villages[0].id;
    const v = st.villages.find((x: { id: string }) => x.id === hubId);
    st.player.position.x = v.center.x;
    st.player.position.z = v.center.z;
    st.player.position.y = tf.game.heightAt(v.center.x, v.center.z) + 1;
    st.coins = 400;
    return hubId;
  });
  await page.waitForSelector('#tf-book-chip', { state: 'visible', timeout: 30_000 });
  await tapSel(page, cdp, '#tf-book-chip');
  await tapSel(page, cdp, '[data-bk="item"][data-id="ingot"]');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `docs/shots/items-ia1-exchange-${tag}-956x440.png` });
  if (tag !== 'after') return void (await browser.close());

  const depth = await page.evaluate((h) => {
    const st = (window as unknown as { __tf: TF }).__tf.state;
    const o = (st.market.book.orders as { v: string; item: string; side: string }[]).filter((x) => x.v === h && x.item === 'ingot');
    return { asks: o.filter((x) => x.side === 'sell').length, bids: o.filter((x) => x.side === 'buy').length };
  }, hub);
  expect(depth.asks).toBeGreaterThan(0);
  expect(depth.bids).toBeGreaterThan(0);
  // real tap: Buy IOC ×1 ingot
  const coins0 = await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.coins);
  await tapSel(page, cdp, '[data-bk="side"][data-side="buy"]');
  await tapSel(page, cdp, '[data-bk="qty"][data-n="1"]');
  await tapSel(page, cdp, '[data-bk="buy"]');
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.coins)).toBeLessThan(coins0);
  // buy the caravan's ingot out (the village sells none), then ask again in the UI
  await page.evaluate((h) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    tf.state.coins = 50_000;
    for (let k = 0; k < 6; k++) tf.command({ type: 'orderPlace', villageId: h, side: 'buy', item: 'ingot', qty: 50, price: 200, ioc: true, txId: `ia1-${k}` });
  }, hub);
  await tapSel(page, cdp, '[data-bk="qty"][data-n="10"]');
  await page.waitForTimeout(300);
  await expect(page.locator('#tf-book [data-why]')).toContainText(/Next caravan in \d+ min/);
  await page.evaluate(() => document.querySelector('#tf-book [data-why]')?.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'docs/shots/items-ia1-exchange-why-956x440.png' });
  await browser.close();
});
