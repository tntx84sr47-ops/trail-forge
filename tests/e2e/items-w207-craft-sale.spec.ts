import { test, expect, type Page } from '@playwright/test';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * ITEMS W2-07 stage 3 at 956x440 touch: earned coins from a crafted good. Craft a hammer (2 plank + 2 stone, no station),
 * walk-in to Lakeside (a funded treasury), the market's «tools» row now counts the crafted hammer (it carries a uid and full
 * durability — before, the row saw 0 and could never buy it), tap Sell ×1: the hammer leaves the bag, the village pays
 * coin for coin. Shot: docs/shots/items-w207-tools-en-956x440.png.
 */
const VP = { width: 956, height: 440 };
type TF = { state: any; game: { heightAt(x: number, z: number): number }; command(c: unknown): unknown; tick?(dt: number): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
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
    const v = s.villages.find((x: { id: string }) => x.id === 'lakeside');
    const hs = s.inventory.filter((r: { id: string }) => r.id === 'hammer');
    return { coins: s.coins, treasury: Math.floor(v.stock.coins), hammers: hs.length, made: hs.filter((r: { by?: string }) => r.by).length };
  });

test('W2-07 s3: a crafted hammer sells at the village market (real tap)', async () => {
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
    s.inventory = s.inventory.filter((r: { id: string }) => r.id !== 'plank');
    s.inventory.push({ id: 'plank', qty: 2 });
    tf.command({ type: 'craftQueue', recipeId: 'craft_hammer', qty: 1 });
  });
  await expect.poll(async () => (await read(page)).made, { timeout: 20_000 }).toBe(1);
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const s = tf.state;
    const v = s.villages.find((x: { id: string }) => x.id === 'lakeside');
    s.player.position.x = v.center.x;
    s.player.position.z = v.center.z;
    s.player.position.y = tf.game.heightAt(v.center.x, v.center.z) + 1;
    for (const h of s.horses ?? []) if (Math.hypot(h.x - v.center.x, h.z - v.center.z) < 40) h.x += 80;
    tf.command({ type: 'closePanel' });
    tf.command({ type: 'openPanel', panel: 'market' });
  });
  const row = page.locator('[data-k="tools"]').first();
  await expect(row).toBeVisible({ timeout: 15_000 });
  await tapSel(page, cdp, '[data-mq="1"]');
  const a = await read(page);
  // the start hammer + the crafted one: both like new, both count
  await expect(row).toContainText(`${a.hammers}`);
  const sell = row.locator('[data-ms="tools"]');
  await expect(sell).toBeEnabled();
  await page.evaluate(() => document.querySelector('[data-k="tools"]')?.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'docs/shots/items-w207-tools-en-956x440.png' });
  await tapSel(page, cdp, '[data-k="tools"] [data-ms="tools"]');
  await expect.poll(async () => (await read(page)).hammers).toBe(a.hammers - 1);
  const b = await read(page);
  expect(b.made).toBe(0); // the newest (crafted) one went; the start hammer stays
  expect(b.coins - a.coins).toBeGreaterThan(0);
  expect(b.coins - a.coins).toBe(a.treasury - b.treasury);
  expect(errs).toEqual([]);
  await browser.close();
});
