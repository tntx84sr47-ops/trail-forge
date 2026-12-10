import { test, expect, type Page } from '@playwright/test';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * ITEMS W2-07 stage 1 at 956x440 touch: the first sale at the nearest village market with the starting bag. Real taps:
 * amount ×10 → the treasury (80) cannot pay for 10 wood, so the wood row offers «Sell ×k» for the part it can pay (W2-07
 * stage 2); a tap sells k, paid from the treasury coin for coin (purse up = treasury down); Buy ×1 food spends coins.
 * Shots: docs/shots/items-w207-sale-{en,ru}-956x440.png.
 */
const VP = { width: 956, height: 440 };
type TF = { state: any; game: { heightAt(x: number, z: number): number }; command(c: unknown): unknown }; // eslint-disable-line @typescript-eslint/no-explicit-any
async function tapSel(page: Page, cdp: unknown, sel: string) {
  await page.waitForSelector(sel, { state: 'visible', timeout: 15_000 });
  await page.evaluate((q) => (document.querySelector(q) as HTMLElement | null)?.scrollIntoView({ block: 'center' }), sel);
  await page.waitForTimeout(150);
  await tap(cdp as never, await centerOf(page, sel), 70);
  await page.waitForTimeout(300);
}
const read = (page: Page) =>
  page.evaluate(() => {
    const s = (window as unknown as { __tf: TF }).__tf.state;
    const v = s.villages.find((x: { id: string }) => x.id === 'meadow');
    return { coins: s.coins, treasury: Math.floor(v.stock.coins), wood: s.inventory.filter((r: { id: string }) => r.id === 'wood').reduce((a: number, r: { qty: number }) => a + r.qty, 0) };
  });

test('W2-07: the first sale at the village market (up to the treasury, real taps)', async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await launch(VP);
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const tf = (window as unknown as { __tf: TF }).__tf;
    const s = tf.state;
    if (s.story) s.story.card = null;
    const v = s.villages.find((x: { id: string }) => x.id === 'meadow');
    s.player.position.x = v.center.x;
    s.player.position.z = v.center.z;
    s.player.position.y = tf.game.heightAt(v.center.x, v.center.z) + 1;
    for (const h of s.horses ?? []) if (Math.hypot(h.x - v.center.x, h.z - v.center.z) < 40) h.x += 80;
    // the starting bag's wood, the village as it starts a new world (stock 4, treasury 80)
    s.inventory = s.inventory.filter((r: { id: string }) => r.id !== 'wood');
    s.inventory.push({ id: 'wood', qty: 24 });
    v.stock.wood = 4;
    v.stock.coins = 80;
    tf.command({ type: 'closePanel' });
    tf.command({ type: 'openPanel', panel: 'market' });
  });
  const row = page.locator('[data-k="wood"]').first();
  await expect(row).toBeVisible({ timeout: 15_000 });
  await tapSel(page, cdp, '[data-mq="10"]');
  // stage 2: the treasury (80) cannot pay for 10 wood — the button offers the part it can pay for
  const sell = row.locator('[data-ms="wood"]');
  await expect(sell).toBeEnabled();
  await expect(sell).toHaveAttribute('data-part', '1');
  const k = Number(await sell.getAttribute('data-n'));
  expect(k).toBeGreaterThan(0);
  expect(k).toBeLessThan(10);
  await expect(sell).toContainText(`×${k}`);
  await page.evaluate(() => document.querySelectorAll('#panel *').forEach((e) => ((e as HTMLElement).scrollTop = 0)));
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'docs/shots/items-w207-sale-en-956x440.png' });
  const a = await read(page);
  await tapSel(page, cdp, '[data-k="wood"] [data-ms="wood"]');
  await expect.poll(async () => (await read(page)).wood).toBe(a.wood - k);
  const b = await read(page);
  expect(b.coins - a.coins).toBeGreaterThan(0);
  expect(b.coins - a.coins).toBe(a.treasury - b.treasury); // the village paid it, coin for coin
  await tapSel(page, cdp, '[data-mq="1"]');
  await tapSel(page, cdp, '[data-k="food"] [data-mb="food"]');
  await expect.poll(async () => (await read(page)).coins).toBeLessThan(b.coins);
  await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'closePanel' }));
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    const b = [...document.querySelectorAll<HTMLButtonElement>('[data-act="lang"]')].find((x) => x.offsetParent !== null) ?? document.querySelector<HTMLButtonElement>('[data-act="lang"]');
    b?.click();
  });
  await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'openPanel', panel: 'market' }));
  await expect(page.locator('[data-treasury]').first()).toContainText('Казна');
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'docs/shots/items-w207-sale-ru-956x440.png' });
  expect(errs).toEqual([]);
  await browser.close();
});
