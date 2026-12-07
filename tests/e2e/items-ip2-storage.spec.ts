import { test, expect, type Page } from '@playwright/test';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * ITEMS IP2 at 956x440 (SwiftShader: layout only, no phone claim): a finished tannery job in the forest village and goods in
 * an exchange box in another village → the «Take N» chip appears in the forest; «My storage» lists both villages (the far one
 * with distance, no Take button); «Take here» with a real tap puts the leather in the bag. RU shot too.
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
const leather = async (page: Page) => (await st(page)).inventory.filter((x: { id: string; uid?: string }) => x.id === 'leather' && !x.uid).reduce((a: number, x: { qty: number }) => a + x.qty, 0);

test('IP2: My storage — Take chip, villages with distance, Take here (956x440, EN + RU)', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(VP);
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  const ok = await page.evaluate(() => {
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
    s.inventory.push({ id: 'hide', qty: 6 });
    tf.command({ type: 'jobStart', site: `tannery:${v.id}`, units: 3, txId: 'e2e-ip2' });
    for (let i = 0; i < 40; i++) tf.game.tick(0.5);
    const other = s.villages.find((x: { id: string }) => x.id !== v.id);
    const book = s.market?.book;
    if (book && other) ((book.box[s.activeId] ??= {})[other.id] = { wood: 4 });
    return !!s.market?.prod?.box?.[s.activeId];
  });
  expect(ok).toBe(true);
  await tapSel(page, cdp, '#tf-store-chip');
  await expect(page.locator('#tf-storage')).toBeVisible();
  await expect(page.locator('#tf-storage h3')).toContainText('My storage');
  await expect(page.locator('#tf-storage .st-v.near [data-st-src="workshop"]')).toContainText('×3');
  expect(await page.locator('#tf-storage .st-v').count()).toBeGreaterThanOrEqual(2);
  await expect(page.locator('#tf-storage .st-v:not(.near) [data-st="take"]')).toHaveCount(0);
  await page.screenshot({ path: 'docs/shots/items-ip2-storage-en-956x440.png' });
  const l0 = await leather(page);
  await tapSel(page, cdp, '#tf-storage [data-st="take"]');
  await expect.poll(() => leather(page)).toBe(l0 + 3);
  await expect(page.locator('#tf-storage .st-v.near')).toHaveCount(0);
  await tapSel(page, cdp, '#tf-storage [data-st="x"]');
  await page.locator('[data-act="lang"]').click({ force: true }).catch(() => undefined);
  await page.waitForTimeout(300);
  await page.evaluate(() => (document.querySelector('[data-items-storage]') as HTMLElement | null)?.click() ?? document.getElementById('tf-store-chip')?.click());
  await page.evaluate(() => {
    const el = document.getElementById('tf-storage');
    if (el?.hidden) {
      const b = document.createElement('button');
      b.dataset.itemsStorage = '1';
      document.body.appendChild(b);
      b.click();
      b.remove();
    }
  });
  await expect(page.locator('#tf-storage h3')).toContainText('Мои склады');
  await page.screenshot({ path: 'docs/shots/items-ip2-storage-ru-956x440.png' });
  expect(errs).toEqual([]);
  await browser.close();
});
