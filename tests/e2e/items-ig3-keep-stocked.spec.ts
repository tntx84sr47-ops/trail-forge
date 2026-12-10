import { test, expect, type Page } from '@playwright/test';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * (base: items-if5-chains.spec.ts) ITEMS I-G3 at 956x440 touch: Ridge, my smelter box holds 6 ingots. Workshops → Forge shows «📦 From my boxes here»;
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

test('I-G3: keep stocked — 🎯 target, pauses at the target, shows on the board', async () => {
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
    s.coins = Math.max(s.coins, 300);
    s.market.prod ??= { seq: 0, t: s.simTime, jobs: [], box: {} };
    ((s.market.prod.box[s.activeId] ??= {})[`smelter:${vil.id}`] ??= {}).ingot = 12;
    return vil.id as string;
  });
  await tapSel(page, cdp, '#tf-shop-chip');
  await tapSel(page, cdp, '[data-ws="tab"][data-id^="forge:"]');
  await tapSel(page, cdp, '#tf-workshop [data-ws="src"][data-id="box"]');
  await tapSel(page, cdp, '#tf-workshop [data-ws="rep"][data-n="3"]');
  await tapSel(page, cdp, '#tf-workshop [data-ws="u"][data-n="1"]');
  await expect(page.locator('#tf-workshop [data-ws-keep]')).toBeVisible();
  await tapSel(page, cdp, '#tf-workshop [data-ws="keep"][data-n="2"]');
  await expect(page.locator('#tf-workshop [data-ws-rep-note]')).toContainText('Pauses when your boxes here hold');
  await page.locator('#tf-workshop [data-ws-keep]').evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: 'docs/shots/items-ig3-keep-en-956x440.png' });
  await tapSel(page, cdp, '#tf-workshop [data-ws="start"]');
  const until = await page.evaluate((vid) => {
    const s = (window as unknown as { __tf: TF }).__tf.state;
    const j = s.market.prod.jobs.find((x: { site: string; pid: string }) => x.site === `forge:${vid}` && x.pid === s.activeId);
    return j ? { until: j.until, rep: j.rep } : null;
  }, v);
  expect(until).not.toBeNull();
  expect(until!.rep).toBe(3);
  expect(until!.until).toBeGreaterThan(0);
  // the first batch is done and my boxes here already hold the target → the order pauses (stocked)
  await page.evaluate(
    ([vid, n]) => {
      const tf = (window as unknown as { __tf: TF }).__tf;
      const s = tf.state;
      const j = s.market.prod.jobs.find((x: { site: string; pid: string }) => x.site === `forge:${vid}` && x.pid === s.activeId);
      const out = 'iron_rod'; // the forge's default recipe craft_iron_rod
      const box = ((s.market.prod.box[s.activeId] ??= {})[`forge:${vid}`] ??= {});
      for (const k of Object.keys(box)) delete box[k];
      box[out] = n;
      j.done = j.units;
      j.state = 'running';
    },
    [v, until!.until] as const,
  );
  await expect
    .poll(() => page.evaluate((vid) => (window as unknown as { __tf: TF }).__tf.state.market.prod.jobs.find((x: { site: string }) => x.site === `forge:${vid}`)?.state, v), { timeout: 15_000 })
    .toBe('stocked');
  await expect(page.locator('#tf-workshop [data-job]').first()).toContainText('stock reached');
  await tapSel(page, cdp, '#tf-workshop [data-items-board]');
  const row = page.locator(`#tf-prod [data-bd-site="forge:${v}"] [data-why="stocked"]`);
  await expect(row).toContainText('stock reached');
  await expect(row.locator(`[data-bd-until="${until!.until}"]`)).toBeVisible();
  await page.locator('[data-act="lang"]').click({ force: true }).catch(() => undefined);
  await expect(row).toContainText('запас набран');
  await row.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: 'docs/shots/items-ig3-keep-ru-956x440.png' });
  expect(errs).toEqual([]);
  await browser.close();
});
