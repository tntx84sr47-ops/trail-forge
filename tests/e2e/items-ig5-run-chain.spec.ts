import { test, expect, type Page } from '@playwright/test';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * (base: items-if5-chains.spec.ts) ITEMS I-G5 at 956x440 touch: Ridge, my smelter box holds 6 ingots. Workshops → Forge shows «📦 From my boxes here»;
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

test('I-G5: ▶ run the whole chain from the board (kiln → smelter → forge)', async () => {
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
    const vil = s.villages.find((x: { id: string }) => x.id === 'ridge');
    s.player.position.x = vil.center.x;
    s.player.position.z = vil.center.z;
    s.player.position.y = tf.game.heightAt(vil.center.x, vil.center.z) + 1;
    for (const h of s.horses ?? []) if (Math.hypot(h.x - vil.center.x, h.z - vil.center.z) < 40) h.x += 80;
    s.coins = Math.max(s.coins, 300);
    s.inventory = s.inventory.filter((x: { id: string }) => x.id !== 'wood' && x.id !== 'scrap');
    s.inventory.push({ id: 'wood', qty: 20 }, { id: 'scrap', qty: 30 });
    s.market.prod ??= { seq: 0, t: s.simTime, jobs: [], box: {} };
  });
  await tapSel(page, cdp, '#tf-shop-chip');
  await tapSel(page, cdp, '#tf-workshop [data-items-board]');
  await tapSel(page, cdp, '#tf-prod [data-bd="tab"][data-id="here"]');
  const card = page.locator('#tf-prod [data-bd-chain="ridge"]');
  await expect(card.locator('[data-bd="run"]')).toBeEnabled();
  await expect(card.locator('[data-bd-run]')).toContainText('wages and goods come back on cancel');
  await card.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: 'docs/shots/items-ig5-run-en-956x440.png' });
  await tapSel(page, cdp, '#tf-prod [data-bd-chain="ridge"] [data-bd="run"]');
  const jobs = await page.evaluate(() => {
    const s = (window as unknown as { __tf: TF }).__tf.state;
    return s.market.prod.jobs.filter((j: { pid: string }) => j.pid === s.activeId).map((j: { site: string; chain?: boolean; units: number }) => [j.site, !!j.chain, j.units]);
  });
  expect(jobs).toEqual([
    ['kiln:ridge', true, 1],
    ['smelter:ridge', true, 2],
    ['forge:ridge', true, 2],
  ]);
  // the chain is mine now: «Mine» shows it, the run button is gone (every step runs)
  await tapSel(page, cdp, '#tf-prod [data-bd="tab"][data-id="mine"]');
  await expect(card).toBeVisible();
  await expect(card.locator('[data-bd="run"]')).toHaveCount(0);
  await expect(card.locator('[data-bd-step="forge"]')).toContainText('waits for feed'); // the chain flows: no alarm, no fix row
  await expect(card.locator('[data-bd-chain-fix]')).toHaveCount(0);
  await page.locator('[data-act="lang"]').click({ force: true }).catch(() => undefined);
  await expect(card).toContainText('Цепочка');
  await card.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: 'docs/shots/items-ig5-run-ru-956x440.png' });
  expect(errs).toEqual([]);
  await browser.close();
});
