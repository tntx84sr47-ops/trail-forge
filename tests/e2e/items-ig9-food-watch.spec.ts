import { test, expect, type Page } from '@playwright/test';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * (base: items-if5-chains.spec.ts) ITEMS I-G9 at 956x440 touch: my boxes at the Lakeside mill and the Ridge kiln, both
 * villages out of food. The dock chip counts them; the 📋 board lists «🍞 Lakeside: no food» with «Feed the village» (bread in
 * the bag) and «🍞 Ridge» with a Route; a real tap feeds Lakeside and its row goes. Kid mode: Ridge as a big ➜ tile.
 * Shots: docs/shots/items-ig9-watch-{en,ru,kid}-956x440.png.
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


test('I-G9: hungry villages I work in show on the board and the chip; feed here, route there', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(VP);
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const w = window as unknown as { __tf: TF; __fed?: boolean };
    const tf = w.__tf;
    const s = tf.state;
    if (s.story) s.story.card = null;
    const lake = s.villages.find((x: { id: string }) => x.id === 'lakeside');
    const ridge = s.villages.find((x: { id: string }) => x.id === 'ridge');
    s.player.position.x = lake.center.x;
    s.player.position.z = lake.center.z;
    s.player.position.y = tf.game.heightAt(lake.center.x, lake.center.z) + 1;
    for (const h of s.horses ?? []) if (Math.hypot(h.x - lake.center.x, h.z - lake.center.z) < 40) h.x += 80;
    s.inventory = s.inventory.filter((x: { id: string }) => x.id !== 'bread' && x.id !== 'vegetables' && x.id !== 'jerky');
    s.inventory.push({ id: 'bread', qty: 4 });
    s.market.prod ??= { seq: 0, t: s.simTime, jobs: [], box: {} };
    const box = (s.market.prod.box[s.activeId] ??= {});
    box['mill:lakeside'] = { flour: 2 };
    box['kiln:ridge'] = { charcoal: 3 };
    lake.stock.coins = Math.max(lake.stock.coins, 400);
    // both villages out of food until Lakeside is fed (the farms would refill them)
    setInterval(() => {
      ridge.stock.food = 0;
      ridge.foodDays = 0;
      lake.foodDays = 10;
      if (!w.__fed) lake.stock.food = 0;
    }, 100);
  });
  const chip = page.locator('#tf-prod-chip');
  await expect(chip).toBeVisible({ timeout: 15_000 });
  await expect(chip).toContainText('⚠ 3'); // Lakeside + Ridge hungry, + my goods wait at Ridge (I-F4)
  await tapSel(page, cdp, '#tf-prod-chip');
  await tapSel(page, cdp, '#tf-prod [data-bd="tab"][data-id="mine"]');
  const lake = page.locator('#tf-prod [data-bd-hungry="lakeside"]');
  const ridge = page.locator('#tf-prod [data-bd-hungry="ridge"]');
  await expect(lake).toContainText('no food — the workshops slow down');
  await expect(lake.locator('[data-bd="feed"]')).toContainText('Feed the village');
  await expect(ridge.locator('[data-bd="guide"]')).toContainText('Route');
  await lake.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: 'docs/shots/items-ig9-watch-en-956x440.png' });
  await page.evaluate(() => {
    (window as unknown as { __fed: boolean }).__fed = true;
  });
  await tapSel(page, cdp, '#tf-prod [data-bd-hungry="lakeside"] [data-bd="feed"]');
  await expect(lake).toHaveCount(0);
  await expect(ridge).toBeVisible();
  await page.locator('[data-act="lang"]').click({ force: true }).catch(() => undefined);
  await expect(ridge).toContainText('еды нет — мастерские работают медленнее');
  await ridge.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: 'docs/shots/items-ig9-watch-ru-956x440.png' });
  await page.evaluate(() => {
    (window as unknown as { __tf: TF }).__tf.state.childMode = true;
  });
  const tile = page.locator('#tf-prod.kid [data-bd-hungry="ridge"]');
  await expect(tile).toContainText('голодает', { timeout: 10_000 });
  await page.screenshot({ path: 'docs/shots/items-ig9-watch-kid-956x440.png' });
  expect(errs).toEqual([]);
  await browser.close();
});
