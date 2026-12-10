import { test, expect, type Page } from '@playwright/test';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * ITEMS I-F5 at 956x440 touch: Ridge, my smelter box holds 6 ingots. Workshops → Forge shows «📦 From my boxes here»;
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

test('I-F5: forge takes the smelter’s ingots from my box, standing order 🔁 1', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(VP);
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  const v = await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const tf = (window as unknown as { __tf: TF }).__tf;
    const s = tf.state;
    if (s.story) s.story.card = null;
    const vil = s.villages.find((x: { id: string }) => x.id === 'ridge') ?? s.villages[0];
    s.player.position.x = vil.center.x;
    s.player.position.z = vil.center.z;
    s.player.position.y = tf.game.heightAt(vil.center.x, vil.center.z) + 1;
    for (const h of s.horses ?? []) if (Math.hypot(h.x - vil.center.x, h.z - vil.center.z) < 40) h.x += 80;
    s.coins = Math.max(s.coins, 200);
    s.inventory = s.inventory.filter((x: { id: string }) => x.id !== 'ingot');
    s.inventory.push({ id: 'ingot', qty: 2 });
    s.market.prod ??= { seq: 0, t: s.simTime, jobs: [], box: {} };
    ((s.market.prod.box[s.activeId] ??= {})[`smelter:${vil.id}`] ??= {}).ingot = 6;
    return vil.id as string;
  });
  await tapSel(page, cdp, '#tf-shop-chip');
  await tapSel(page, cdp, '[data-ws="tab"][data-id^="forge:"]');
  const order = page.locator('#tf-workshop [data-ws-order]');
  await expect(order.locator('[data-ws="src"][data-id="box"]')).toContainText('From my boxes here');
  await tapSel(page, cdp, '#tf-workshop [data-ws="src"][data-id="box"]');
  await tapSel(page, cdp, '#tf-workshop [data-ws="rep"][data-n="1"]');
  await tapSel(page, cdp, '#tf-workshop [data-ws="u"][data-n="1"]');
  await expect(page.locator('#tf-workshop [data-ws-rep-note]')).toContainText(/Repeats 1/);
  await expect(page.locator('#tf-workshop [data-ws="start"]')).toBeEnabled();
  await page.locator('#tf-workshop [data-ws-order]').evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: 'docs/shots/items-if5-chain-en-956x440.png' });
  await tapSel(page, cdp, '#tf-workshop [data-ws="start"]');
  const job = await page.evaluate((vid) => {
    const s = (window as unknown as { __tf: TF }).__tf.state;
    const j = s.market.prod.jobs.find((x: { site: string; pid: string }) => x.site === `forge:${vid}` && x.pid === s.activeId);
    const box = s.market.prod.box[s.activeId]?.[`smelter:${vid}`]?.ingot ?? 0;
    const bag = s.inventory.filter((x: { id: string }) => x.id === 'ingot').reduce((a: number, x: { qty: number }) => a + x.qty, 0);
    return j ? { src: j.src, rep: j.rep, units: j.units, esc: j.esc, box, bag } : null;
  }, v);
  expect(job).not.toBeNull();
  expect(job!.src).toBe('box');
  expect(job!.rep).toBe(1);
  expect(job!.units).toBe(1);
  expect(job!.box).toBe(5); // one ingot for the first batch came out of the smelter box
  expect(job!.bag).toBe(2); // the bag kept its own
  expect(job!.esc).toBeGreaterThan(0);
  await expect(page.locator('#tf-workshop [data-job]').first()).toContainText('🔁 1');
  // the board shows the standing order
  await tapSel(page, cdp, '#tf-workshop [data-items-board]');
  await expect(page.locator(`#tf-prod [data-bd-site="forge:${v}"] [data-bd-rep="1"]`)).toBeVisible();
  await page.locator('[data-act="lang"]').click({ force: true }).catch(() => undefined);
  await expect(page.locator('#tf-prod .bd-tab.on')).toContainText('Мои');
  await page.screenshot({ path: 'docs/shots/items-if5-chain-ru-956x440.png' });
  expect(errs).toEqual([]);
  await browser.close();
});
