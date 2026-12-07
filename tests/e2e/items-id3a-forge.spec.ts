import { test, expect, type Page } from '@playwright/test';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * ITEMS I-D3a at 956x440 (SwiftShader: layout only, no phone claim): Ridge → Workshops → Forge shows a recipe row
 * (Iron rod / Iron sheet / Rivets); a real tap on Rivets switches the recipe line and quote; Start takes ingots; the crew
 * forges; Claim puts rivets in the bag. RU shot of the recipe row.
 */
const VP = { width: 956, height: 440 };
type TF = { state: any; game: { tick(dt: number): void; heightAt(x: number, z: number): number } }; // eslint-disable-line @typescript-eslint/no-explicit-any
const st = (page: Page) => page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state);
async function tapSel(page: Page, cdp: unknown, sel: string) {
  await page.waitForSelector(sel, { state: 'visible', timeout: 15_000 });
  await page.evaluate((q) => (document.querySelector(q) as HTMLElement | null)?.scrollIntoView({ block: 'center' }), sel);
  await page.waitForTimeout(150);
  await tap(cdp as never, await centerOf(page, sel), 70);
  await page.waitForTimeout(300);
}
const qty = async (page: Page, id: string) => (await st(page)).inventory.filter((x: { id: string; uid?: string }) => x.id === id && !x.uid).reduce((a: number, x: { qty: number }) => a + x.qty, 0);

test('I-D3a: forge recipe picker — rivets with real taps (956x440, EN + RU)', async () => {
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
    const r = s.inventory.find((x: { id: string; uid?: string }) => x.id === 'ingot' && !x.uid);
    if (r) r.qty = 10;
    else s.inventory.push({ id: 'ingot', qty: 10 });
  });
  await tapSel(page, cdp, '#tf-shop-chip');
  await tapSel(page, cdp, '[data-ws="tab"][data-id^="forge:"]');
  await expect(page.locator('#tf-workshop h3')).toContainText('Forge');
  await expect(page.locator('[data-ws="rec"]')).toHaveCount(4); // + Horseshoes (I-E1)
  await tapSel(page, cdp, '[data-ws="rec"][data-id="craft_rivet"]');
  await expect(page.locator('[data-ws="rec"].on')).toHaveAttribute('data-id', 'craft_rivet');
  await expect(page.locator('[data-ws-recipe]')).toContainText('Rivets');
  await tapSel(page, cdp, '[data-ws="u"][data-n="5"]');
  await expect(page.locator('[data-ws-quote]')).toContainText('+40');
  await page.screenshot({ path: 'docs/shots/items-id3a-forge-en-956x440.png' });
  await tapSel(page, cdp, '[data-ws="start"]');
  await expect.poll(() => qty(page, 'ingot')).toBe(5);
  const r0 = await qty(page, 'rivet');
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    for (let i = 0; i < 80; i++) tf.game.tick(0.5);
  });
  await expect(page.locator('[data-ws-box]')).toContainText('40', { timeout: 20_000 });
  await tapSel(page, cdp, '[data-ws="claim"]');
  await expect.poll(() => qty(page, 'rivet')).toBe(r0 + 40);
  await page.locator('[data-act="lang"]').click({ force: true }).catch(() => undefined);
  await expect(page.locator('[data-ws="rec"][data-id="craft_rivet"]')).toContainText('Заклёпки', { timeout: 10_000 });
  await page.screenshot({ path: 'docs/shots/items-id3a-forge-ru-956x440.png' });
  expect(errs).toEqual([]);
  await browser.close();
});
