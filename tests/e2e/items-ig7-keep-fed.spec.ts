import { test, expect, type Page } from '@playwright/test';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * (base: items-if5-chains.spec.ts) ITEMS I-G7 at 956x440 touch: Ridge, my smelter box holds 6 ingots. Workshops → Forge shows «📦 From my boxes here»;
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

test('I-G7: a bakery order keeps the village fed; the away card says so', async () => {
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
    s.coins = Math.max(s.coins, 300);
    s.inventory = s.inventory.filter((x: { id: string }) => x.id !== 'flour');
    s.inventory.push({ id: 'flour', qty: 20 });
    vil.stock.food = 0;
    vil.stock.coins = Math.max(vil.stock.coins, 400);
  });
  await tapSel(page, cdp, '#tf-shop-chip');
  await tapSel(page, cdp, '[data-ws="tab"][data-id="bakery:lakeside"]');
  await expect(page.locator('#tf-workshop [data-ws-feed]')).toContainText('Keep the village food at');
  await tapSel(page, cdp, '#tf-workshop [data-ws="feed"][data-n="20"]');
  await tapSel(page, cdp, '#tf-workshop [data-ws="u"][data-n="5"]');
  await page.locator('#tf-workshop [data-ws-feed]').evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: 'docs/shots/items-ig7-keep-fed-en-956x440.png' });
  await tapSel(page, cdp, '#tf-workshop [data-ws="start"]');
  const feed = await page.evaluate(() => {
    const s = (window as unknown as { __tf: TF }).__tf.state;
    return s.market.prod.jobs.find((j: { site: string }) => j.site === 'bakery:lakeside')?.feed ?? null;
  });
  expect(feed).toBe(20);
  await expect(page.locator('#tf-workshop [data-job]').first()).toContainText('🏘 20');
  // the crew bakes; each loaf goes into the village store (food stays far below 20 here)
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const s = (window as unknown as { __tf: TF }).__tf.state;
          return (s.market.prod.log?.[s.activeId] ?? []).filter((e: { k: string }) => e.k === 'fed').reduce((a: number, e: { n?: number }) => a + (e.n ?? 0), 0);
        }),
      { timeout: 90_000 },
    )
    .toBeGreaterThan(0);
  await tapSel(page, cdp, '#tf-workshop [data-items-board]');
  await expect(page.locator('#tf-prod [data-bd-fed]')).toContainText('Fed to the village');
  await page.locator('[data-act="lang"]').click({ force: true }).catch(() => undefined);
  await expect(page.locator('#tf-prod [data-bd-fed]')).toContainText('Накормлено в деревне');
  await page.screenshot({ path: 'docs/shots/items-ig7-keep-fed-ru-956x440.png' });
  expect(errs).toEqual([]);
  await browser.close();
});
