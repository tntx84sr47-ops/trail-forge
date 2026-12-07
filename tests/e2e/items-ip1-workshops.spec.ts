import { test, expect, type Page } from '@playwright/test';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * ITEMS IP1 at 956x440 (SwiftShader: layout only, no phone claim): in the forest village the «Workshops» chip opens the
 * tannery / kiln panel; real taps: ×5 hides → Start → the crew tans → Claim puts leather in the bag. RU shot too.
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

test('IP1: Workshops chip → tannery job with real taps → leather in the bag (956x440, EN + RU)', async () => {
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
    const v = s.villages.find((x: { id: string }) => x.id === 'forest') ?? s.villages[0];
    s.player.position.x = v.center.x;
    s.player.position.z = v.center.z;
    s.player.position.y = tf.game.heightAt(v.center.x, v.center.z) + 1;
    s.coins = 300;
    const r = s.inventory.find((x: { id: string; uid?: string }) => x.id === 'hide' && !x.uid);
    if (r) r.qty = 20;
    else s.inventory.push({ id: 'hide', qty: 20 });
  });
  await tapSel(page, cdp, '#tf-shop-chip');
  await expect(page.locator('#tf-workshop')).toBeVisible();
  // two workshops here (tannery + kiln): pick the tannery tab if shown
  if (await page.locator('[data-ws="tab"][data-id^="tannery:"]').count()) await tapSel(page, cdp, '[data-ws="tab"][data-id^="tannery:"]');
  await expect(page.locator('#tf-workshop h3')).toContainText('Tannery');
  await tapSel(page, cdp, '[data-ws="u"][data-n="5"]');
  await expect(page.locator('[data-ws-quote]')).toContainText('−10');
  await tapSel(page, cdp, '[data-ws="start"]');
  await expect.poll(async () => (await st(page)).inventory.filter((x: { id: string; uid?: string }) => x.id === 'hide' && !x.uid).reduce((a: number, x: { qty: number }) => a + x.qty, 0)).toBe(10);
  await page.screenshot({ path: 'docs/shots/items-ip1-workshop-en-956x440.png' });
  // the crew works: run the world clock forward (5 units × 3 s)
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    for (let i = 0; i < 40; i++) tf.game.tick(0.5);
  });
  await expect(page.locator('[data-ws-box]')).toContainText('5', { timeout: 20_000 });
  await tapSel(page, cdp, '[data-ws="claim"]');
  await expect
    .poll(async () => (await st(page)).inventory.filter((x: { id: string; uid?: string }) => x.id === 'leather' && !x.uid).reduce((a: number, x: { qty: number }) => a + x.qty, 0))
    .toBeGreaterThanOrEqual(5);
  await tapSel(page, cdp, '[data-ws="x"]');
  await page.locator('[data-act="lang"]').click({ force: true }).catch(() => undefined);
  await page.waitForTimeout(300);
  await tapSel(page, cdp, '#tf-shop-chip');
  await expect(page.locator('#tf-workshop')).toContainText('Бригада');
  await page.screenshot({ path: 'docs/shots/items-ip1-workshop-ru-956x440.png' });
  expect(errs).toEqual([]);
  await browser.close();
});
