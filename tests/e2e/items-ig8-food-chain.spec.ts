import { test, expect, type Page } from '@playwright/test';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * (base: items-if5-chains.spec.ts) ITEMS I-G8 at 956x440 touch: Lakeside, empty village store, fiber in the bag. The 📋 board, «Here» tab:
 * the mill → bakery chain card shows «🍞 Village food for N days» (red), «▶ Run the whole chain» says it keeps the village fed;
 * a real tap starts both orders, the bakery one with feed. Kid mode with bread in the bag: one big «Give bread to the village» tile. Shots: docs/shots/items-ig8-food-{en,ru,kid}-956x440.png.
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


test('I-G8: food chain card, run keeps the village fed, kid «give bread» tile', async () => {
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
    s.inventory = s.inventory.filter((x: { id: string }) => x.id !== 'fiber' && x.id !== 'bread');
    s.inventory.push({ id: 'fiber', qty: 30 });
    s.market.prod ??= { seq: 0, t: s.simTime, jobs: [], box: {} };
    vil.stock.food = 0;
    vil.stock.coins = Math.max(vil.stock.coins, 400);
    (window as unknown as { __vil: unknown }).__vil = vil;
    // keep the store empty for the shots (the village's own farms refill it)
    setInterval(() => {
      vil.stock.food = 0;
    }, 100);
  });
  await tapSel(page, cdp, '#tf-shop-chip');
  await tapSel(page, cdp, '#tf-workshop [data-items-board]');
  await tapSel(page, cdp, '#tf-prod [data-bd="tab"][data-id="here"]');
  const card = page.locator('#tf-prod [data-bd-chain="lakeside"]');
  await expect(card.locator('[data-bd-food]')).toContainText('Village food for');
  await expect(card.locator('[data-bd-food]')).toHaveClass(/bad/);
  await expect(card.locator('[data-bd-run]')).toContainText('keep the village fed to 40');
  await card.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: 'docs/shots/items-ig8-food-en-956x440.png' });
  await tapSel(page, cdp, '#tf-prod [data-bd-chain="lakeside"] [data-bd="run"]');
  const jobs = await page.evaluate(() => {
    const s = (window as unknown as { __tf: TF }).__tf.state;
    return s.market.prod.jobs.filter((j: { pid: string }) => j.pid === s.activeId).map((j: { site: string; feed?: number }) => [j.site, j.feed ?? 0]);
  });
  expect(jobs).toEqual([
    ['mill:lakeside', 0],
    ['bakery:lakeside', 40],
  ]);
  await tapSel(page, cdp, '#tf-prod [data-bd="tab"][data-id="mine"]');
  await page.locator('[data-act="lang"]').click({ force: true }).catch(() => undefined);
  await expect(card.locator('[data-bd-food]')).toContainText('Еды в деревне на');
  await card.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: 'docs/shots/items-ig8-food-ru-956x440.png' });
  // kid mode: bread in the bag, the village hungry → one big tile; a tap feeds it
  await page.evaluate(() => {
    const s = (window as unknown as { __tf: TF }).__tf.state;
    s.inventory.push({ id: 'bread', qty: 4 });
    s.childMode = true;
  });
  const tile = page.locator('#tf-prod.kid [data-bd-kidfeed="lakeside"]');
  await expect(tile).toContainText('Дай хлеб деревне', { timeout: 10_000 });
  await tile.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: 'docs/shots/items-ig8-food-kid-956x440.png' });
  await tapSel(page, cdp, '#tf-prod [data-bd-kidfeed="lakeside"]');
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.inventory.filter((x: { id: string }) => x.id === 'bread').reduce((a: number, x: { qty: number }) => a + x.qty, 0)))
    .toBe(0);
  expect(errs).toEqual([]);
  await browser.close();
});
