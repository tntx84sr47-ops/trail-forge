import { test, expect, type Page } from '@playwright/test';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * (base: items-if5-chains.spec.ts) ITEMS I-G6 at 956x440 touch: Ridge, my smelter box holds 6 ingots. Workshops → Forge shows «📦 From my boxes here»;
 * real taps: that source, «🔁 1», ×1, Start → the forge job takes its ingots from the smelter box (the bag keeps its own),
 * holds the wage for both batches, and the 📋 board shows the order with 🔁. Shots: docs/shots/items-if5-chain-{en,ru}-956x440.png.
 */
const VP = { width: 956, height: 440 };
type TF = { state: any; game: { tick(dt: number): void; heightAt(x: number, z: number): number }; command(c: unknown): unknown }; // eslint-disable-line @typescript-eslint/no-explicit-any
async function tapSel(page: Page, cdp: unknown, sel: string) {
  await page.waitForSelector(sel, { state: 'visible', timeout: 15_000 });
  await page.evaluate((q) => (document.querySelector(q) as HTMLElement | null)?.scrollIntoView({ block: 'center' }), sel);
  await page.waitForTimeout(150);
  await tap(cdp as never, await centerOf(page, sel), 70);
  await page.waitForTimeout(300);
}

test('I-G6: feed the hungry village with bread from my bakery box', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(VP);
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const tf = (window as unknown as { __tf: TF }).__tf;
    const s = tf.state;
    if (s.story) s.story.card = null;
    const vil = s.villages.find((x: { id: string }) => x.id === 'lakeside');
    s.player.position.x = vil.center.x;
    s.player.position.z = vil.center.z;
    s.player.position.y = tf.game.heightAt(vil.center.x, vil.center.z) + 1;
    for (const h of s.horses ?? []) if (Math.hypot(h.x - vil.center.x, h.z - vil.center.z) < 40) h.x += 80;
    vil.stock.food = 0;
    vil.stock.coins = Math.max(vil.stock.coins, 400);
    s.market.prod ??= { seq: 0, t: s.simTime, jobs: [], box: {} };
    ((s.market.prod.box[s.activeId] ??= {})['bakery:lakeside'] ??= {}).bread = 4;
  });
  // keep the village hungry while the sheet opens (its own day tick may move the stock)
  await tapSel(page, cdp, '#tf-shop-chip');
  await tapSel(page, cdp, '#tf-workshop [data-items-board]');
  await tapSel(page, cdp, '#tf-prod [data-bd="tab"][data-id="mine"]');
  const btn = page.locator('#tf-prod [data-bd-box="bakery:lakeside"] [data-bd="feed"]');
  await expect(btn).toContainText('Feed the village');
  await expect(btn).toHaveAttribute('data-src', 'box');
  await expect(page.locator('#tf-prod [data-bd-site="bakery:lakeside"] [data-bd-block="hungry"]')).toBeVisible();
  await expect(page.locator('#tf-prod [data-bd-site="bakery:lakeside"] [data-bd="feed"]')).toHaveCount(1); // one button, on the box row
  await btn.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: 'docs/shots/items-ig6-feed-en-956x440.png' });
  const before = await page.evaluate(() => {
    const s = (window as unknown as { __tf: TF }).__tf.state;
    return { food: s.villages.find((x: { id: string }) => x.id === 'lakeside').stock.food, coins: s.coins };
  });
  await tapSel(page, cdp, '#tf-prod [data-bd-box="bakery:lakeside"] [data-bd="feed"]');
  const after = await page.evaluate(() => {
    const s = (window as unknown as { __tf: TF }).__tf.state;
    return { food: s.villages.find((x: { id: string }) => x.id === 'lakeside').stock.food, coins: s.coins, bread: s.market.prod.box[s.activeId]?.['bakery:lakeside']?.bread ?? 0 };
  });
  expect(after.bread).toBe(0);
  expect(after.food - before.food).toBeGreaterThanOrEqual(11); // 4 bread = 12 food (the village may eat a little meanwhile)
  expect(after.coins).toBeGreaterThan(before.coins);
  // fed: the bakery left «Mine» (its box is empty); on «Here» it is fed again, no hungry row
  await tapSel(page, cdp, '#tf-prod [data-bd="tab"][data-id="here"]');
  await expect(page.locator('#tf-prod [data-bd-site="bakery:lakeside"]')).toBeVisible();
  await expect(page.locator('#tf-prod [data-bd-site="bakery:lakeside"] [data-bd-block="hungry"]')).toHaveCount(0);
  await page.locator('[data-act="lang"]').click({ force: true }).catch(() => undefined);
  await expect(page.locator('#tf-prod .bd-tab.on')).toContainText('Здесь');
  await page.locator('#tf-prod [data-bd-site="bakery:lakeside"]').evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: 'docs/shots/items-ig6-feed-ru-956x440.png' });
  expect(errs).toEqual([]);
  await browser.close();
});
