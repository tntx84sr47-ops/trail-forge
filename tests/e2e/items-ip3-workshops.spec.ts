import { test, expect, type Page } from '@playwright/test';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * ITEMS IP3 at 956x440 (SwiftShader: layout only, no phone claim): in the ridge village the «Workshops» chip shows the
 * smelter tab; real taps: ×5 → Start takes scrap AND charcoal → the crew smelts → Claim puts ingots in the bag. RU shot too.
 */
const VP = { width: 956, height: 440 };
type TF = { state: any; game: { tick(dt: number): void; heightAt(x: number, z: number): number }; command(c: unknown): unknown }; // eslint-disable-line @typescript-eslint/no-explicit-any
const st = (page: Page) => page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state);
async function tapSel(page: Page, cdp: unknown, sel: string) {
  await page.waitForSelector(sel, { state: 'visible', timeout: 15_000 });
  await page.evaluate((q) => (document.querySelector(q) as HTMLElement | null)?.scrollIntoView({ block: 'center' }), sel);
  await page.waitForTimeout(150);
  await tap(cdp as never, await centerOf(page, sel), 70);
  await page.waitForTimeout(300);
}
const qty = async (page: Page, id: string) => (await st(page)).inventory.filter((x: { id: string; uid?: string }) => x.id === id && !x.uid).reduce((a: number, x: { qty: number }) => a + x.qty, 0);

test('IP3: smelter in the ridge village — scrap + charcoal → ingots with real taps (956x440, EN + RU)', async () => {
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
    const v = s.villages.find((x: { id: string }) => x.id === 'ridge') ?? s.villages[0];
    s.player.position.x = v.center.x;
    s.player.position.z = v.center.z;
    s.player.position.y = tf.game.heightAt(v.center.x, v.center.z) + 1;
    s.coins = 300;
    for (const [id, n] of [['scrap', 20], ['charcoal', 10]] as const) {
      const r = s.inventory.find((x: { id: string; uid?: string }) => x.id === id && !x.uid);
      if (r) r.qty = n;
      else s.inventory.push({ id, qty: n });
    }
  });
  await tapSel(page, cdp, '#tf-shop-chip');
  await expect(page.locator('#tf-workshop')).toBeVisible();
  if (await page.locator('[data-ws="tab"][data-id^="smelter:"]').count()) await tapSel(page, cdp, '[data-ws="tab"][data-id^="smelter:"]');
  await expect(page.locator('#tf-workshop h3')).toContainText('Smelter');
  await tapSel(page, cdp, '[data-ws="u"][data-n="5"]');
  await expect(page.locator('[data-ws-quote]')).toContainText('−10');
  await tapSel(page, cdp, '[data-ws="start"]');
  await expect.poll(() => qty(page, 'scrap')).toBe(10);
  expect(await qty(page, 'charcoal')).toBe(5);
  await page.screenshot({ path: 'docs/shots/items-ip3-smelter-en-956x440.png' });
  const i0 = await qty(page, 'ingot');
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    for (let i = 0; i < 80; i++) tf.game.tick(0.5);
  });
  await expect(page.locator('[data-ws-box]')).toContainText('5', { timeout: 20_000 });
  await tapSel(page, cdp, '[data-ws="claim"]');
  await expect.poll(() => qty(page, 'ingot')).toBe(i0 + 5);
  await tapSel(page, cdp, '[data-ws="x"]');
  await page.locator('[data-act="lang"]').click({ force: true }).catch(() => undefined);
  await page.waitForTimeout(300);
  await tapSel(page, cdp, '#tf-shop-chip');
  if (await page.locator('[data-ws="tab"][data-id^="smelter:"]').count()) await tapSel(page, cdp, '[data-ws="tab"][data-id^="smelter:"]');
  await expect(page.locator('#tf-workshop h3')).toContainText('Плавильня');
  await page.screenshot({ path: 'docs/shots/items-ip3-smelter-ru-956x440.png' });
  expect(errs).toEqual([]);
  await browser.close();
});
